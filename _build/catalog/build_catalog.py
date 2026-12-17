# -*- coding: utf-8 -*-
# 상품 설명집 원본 엔진(= 이 사이트가 원본). 대시보드는 이 사이트로 링크만 건다.
#  - 엔진 코드: _build/catalog/engine/ (catalog_view.js, catalog_detail.js, *.css, base.css)
#  - 데이터: 작업 폴더(DATA)의 flat_styles.json / tree.json / stories.json (build_data~build_nested 체인이 만든다) + 의류_입력양식.xlsx(build_apparel.py)
#  - 출력: catalog.html + catalog-img/ (매출·입고·재고 등 내부 데이터는 빼고 카탈로그 필드만, 이미지는 파일로 분리)
import json, os, re, hashlib, base64, shutil

HERE = os.path.dirname(os.path.abspath(__file__))
BASE = os.environ.get("CATALOG_DATA") or r"C:\Users\-\Desktop\코워크\Artifacts\헬렌 AW26"   # 데이터(작업 폴더)
OUT = os.environ.get("CATALOG_OUT") or os.path.abspath(os.path.join(HERE, "..", ".."))           # 사이트 repo 루트
rd = lambda n: open(os.path.join(HERE, "engine", n), encoding="utf-8").read()

flat = json.load(open(os.path.join(BASE, "flat_styles.json"), encoding="utf-8"))
tree = json.load(open(os.path.join(BASE, "tree.json"), encoding="utf-8"))
stories = json.load(open(os.path.join(BASE, "stories.json"), encoding="utf-8"))
guide = json.load(open(os.path.join(HERE, "season_guide.json"), encoding="utf-8"))   # 시즌 테마·룩북(시즌별)

IMG_DIR = os.path.join(OUT, "catalog-img")
shutil.rmtree(IMG_DIR, ignore_errors=True)
os.makedirs(IMG_DIR)
_seen = {}

def ext_img(v):
    if not isinstance(v, str) or not v.startswith("data:image"):
        return v
    if v in _seen:
        return _seen[v]
    m = re.match(r"data:image/(\w+);base64,(.+)$", v, re.S)
    raw = base64.b64decode(m.group(2))
    ext = "jpg" if m.group(1) in ("jpeg", "jpg") else m.group(1)
    name = hashlib.sha1(raw).hexdigest()[:12] + "." + ext
    p = os.path.join(IMG_DIR, name)
    if not os.path.exists(p):
        open(p, "wb").write(raw)
    _seen[v] = "catalog-img/" + name
    return _seen[v]

# 상세 갤러리는 고화질본(thumbs_hq_big, build_hq_images.py가 생성)으로 — 같은 파일명의 작은 썸네일 바이트로 찾아 대체. 없으면 썸네일 그대로.
_thumb_names = {}
_td = os.path.join(BASE, "thumbs_hq")
for _fn in os.listdir(_td):
    _thumb_names[hashlib.sha1(open(os.path.join(_td, _fn), "rb").read()).hexdigest()] = _fn
n_big = 0

def ext_gallery(v):
    global n_big
    if not isinstance(v, str) or not v.startswith("data:image"):
        return v
    raw = base64.b64decode(v.split(",", 1)[1])
    fn = _thumb_names.get(hashlib.sha1(raw).hexdigest())
    bp = os.path.join(BASE, "thumbs_hq_big", fn) if fn else None
    if not bp or not os.path.exists(bp):
        return ext_img(v)
    bigraw = open(bp, "rb").read()
    name = hashlib.sha1(bigraw).hexdigest()[:12] + ".jpg"
    if not os.path.exists(os.path.join(IMG_DIR, name)):
        open(os.path.join(IMG_DIR, name), "wb").write(bigraw)
        n_big += 1
    return "catalog-img/" + name

# 상세 화면 사진: 컬러마다 1장 — 파일명이 _1로 끝나는 사진(없으면 가장 앞 번호 1장). hq_image_map.json의 파일 순서 = gallery 순서
hq_map = json.load(open(os.path.join(BASE, "hq_image_map.json"), encoding="utf-8"))
def pick_gallery(s, c):
    g = c.get("gallery") or []
    if len(g) <= 1:
        return g
    cc = c["color_code"]
    fn = hq_map.get(f"{s['item_code']}|{cc}") or hq_map.get("ICONIC_" + str(s.get("name_sjg", "")).replace(" ", "_") + "|" + cc)
    idx = 0
    if fn and len(fn) == len(g):
        for i, f in enumerate(fn):
            if re.search(r"_1\.jpe?g$", f, re.I):
                idx = i
                break
    return [g[idx]]

KEEP = ["item_code", "display_code", "aw26_item_code", "ss27_item_code", "material", "season_tab", "seasons", "story", "plan", "body", "attr", "name_sjg", "name_kr",
        "rrp", "price_increase", "brim", "dustbag", "origin", "desc", "material_main", "material_full", "care", "tags",
        "ship_date", "sizes", "has_hq_gallery", "transition_note", "image", "length_cm", "fit", "lining"]
styles = {}
cache = {}
for code, s in flat.items():
    k = id(s)
    if k not in cache:
        o = {f: s[f] for f in KEEP if f in s}
        o["image"] = ext_img(o.get("image"))
        o["total"] = {"order": (s.get("total") or {}).get("order", 0)}
        o["colors"] = [{"color_code": c["color_code"], "color_kr": c.get("color_kr") or "", "image": ext_img(c.get("image")),
                        "swatch": c.get("swatch"), "cgroup": c.get("cgroup"), "gallery": [ext_gallery(g) for g in pick_gallery(s, c)] or None,
                        "order": c.get("order", 0), "op_channel": c.get("op_channel", "")} for c in s["colors"]]
        cache[k] = o
    styles[code] = cache[k]

# 운영 채널 표기: '백화점몰 제외' = 백화점 온라인몰만 빼고 판매(사용자 확정 2026-12-10). 카드 배지용 s["op"] = 컬러별 운영 채널(전 채널 제외) 중복 제거
for _s in styles.values():
    for _c in _s["colors"]:
        if _c.get("op_channel") == "백화점몰 제외": _c["op_channel"] = "백화점 온라인몰 제외"
    _op = list(dict.fromkeys(c["op_channel"] for c in _s["colors"] if c.get("op_channel")))
    if _op: _s["op"] = _op
# 오프라인·자사몰 단독 칩: 운영 채널이 '백화점·자사몰 단독'인 컬러가 하나라도 있는 상품(사용자 확정 2026-12-10)
for _s in styles.values():
    if any(c.get("op_channel") == "백화점·자사몰 단독" for c in _s["colors"]): _s["offline"] = 1

# ---- 의류: 의류_입력양식.xlsx + 사진 폴더 -> 같은 STYLES/TREE/STORIES 모양으로 합친다(데이터가 있을 때만 의류 탭이 생김) ----
import sys; sys.path.insert(0, HERE)
import build_apparel
ap_styles, ap_tree, ap_stories = build_apparel.build(os.environ.get("APPAREL_DATA") or BASE, IMG_DIR)
if ap_styles:
    styles.update(ap_styles); tree["APPAREL"] = ap_tree; stories.update(ap_stories)

# ---- SS27 의류(SS27 의류 상품설명.xlsx + SS27 의류 이미지): 사이트 SS27 탭 안에 그룹(ROMA, SOFIA …) 박스로 포함 ----
import build_apparel_ss27
ss_styles, ss_tree, ss_stories, ss_facts = build_apparel_ss27.build(IMG_DIR)
if ss_styles:
    styles.update(ss_styles)
    _t = tree.setdefault("COLLECTION_SS27", {})
    for _mo, _wk, _g, _code, _d in ss_tree:
        _w = _t.setdefault(_mo, {}).setdefault(_wk, {"thursday": _d or "2027-12-31", "stories": []})
        _box = next((x for x in _w["stories"] if x["story"] == _g), None)
        if not _box:
            _box = {"story": _g, "total_order": 0, "styles": []}
            _w["stories"].append(_box)
        _box["styles"].append(_code)
    stories.update(ss_stories)

# ---- AW26 의류(AW26 의류 상품설명.xlsx): 사이트 AW26 탭(COLLECTION) 안에 그룹 박스로 포함. 사진은 아직 없음 ----
aw_styles, aw_tree, aw_stories, aw_facts = build_apparel_ss27.build(IMG_DIR, "AW26")
if aw_styles:
    _clash = [c for c in aw_styles if c in styles]
    if _clash: print("[의류 AW26] 품번 중복(건너뜀):", _clash)
    styles.update({c: v for c, v in aw_styles.items() if c not in styles})
    _t = tree.setdefault("COLLECTION", {})
    for _mo, _wk, _g, _code, _d in aw_tree:
        if _code in _clash: continue
        _w = _t.setdefault(_mo, {}).setdefault(_wk, {"thursday": _d or "2026-12-31", "stories": []})
        _box = next((x for x in _w["stories"] if x["story"] == _g), None)
        if not _box:
            _box = {"story": _g, "total_order": 0, "styles": []}
            _w["stories"].append(_box)
        _box["styles"].append(_code)
    for _g, _v in aw_stories.items(): stories.setdefault(_g, _v)
    if ss_facts is not None and aw_facts:
        ss_facts = dict(ss_facts) if ss_facts else {"products": {}, "extra_photos": [], "mix_nonstandard": []}
        ss_facts["products"] = {**ss_facts.get("products", {}), **aw_facts["products"]}
        ss_facts["mix_nonstandard"] = list(ss_facts.get("mix_nonstandard", [])) + aw_facts["mix_nonstandard"]

# ---- 같은 그룹명이 여러 출고주에 걸쳐 같은 상품이 중복 표기되면, 가장 빠른 출고주에만 남긴다(예: WINTER BOUCLE TEDDY) ----
for _tk, _months in tree.items():
    _first = {}   # (그룹명, 품번) -> 가장 빠른 thursday
    for _mo in _months.values():
        for _w in _mo.values():
            for _g in _w["stories"]:
                for _c in _g["styles"]:
                    _k = (_g["story"], _c)
                    if _k not in _first or _w["thursday"] < _first[_k]: _first[_k] = _w["thursday"]
    _n = 0
    for _mo in _months.values():
        for _w in _mo.values():
            for _g in _w["stories"]:
                _keep = [_c for _c in dict.fromkeys(_g["styles"]) if _first[(_g["story"], _c)] == _w["thursday"]]
                _n += len(_g["styles"]) - len(_keep); _g["styles"] = _keep
            _w["stories"] = [_g for _g in _w["stories"] if _g["styles"]]
    if _n: print("[중복 정리]", _tk, _n, "개")

# ---- 사진만 먼저 반영하는 컬러(전산 데이터는 나중에): (품명키, 컬러, 사진). 컬러가 있으면 사진만 교체, 없으면 새 컬러로 추가 ----
_HQ = r"Z:\★브랜드 기획실\기획\2. ORDER_BY SEASON\23. SS 2027\1. 바잉 (모자)\7. HQ 사진\ICONIC"
for _key, _cc, _src in [("ICONIC_NALIN_RAFFIA_CROCHET_CROSSBODY", "NT", _HQ + r"\NALINA RAFFIA CROCHET CROSSBODY\NT.jpg"),
                        ("ICONIC_BIANCA", "SG", _HQ + r"\BIANCA\SG.jpg")]:
    _ns = styles.get(_key)
    if not (_ns and os.path.exists(_src)):
        continue
    from PIL import Image as _Im
    from io import BytesIO as _BIO
    def _nt_save(px, q, _src=_src):
        im = _Im.open(_src).convert("RGB"); im.thumbnail((px, px))
        b = _BIO(); im.save(b, "JPEG", quality=q); raw = b.getvalue()
        n = hashlib.sha1(raw).hexdigest()[:12] + ".jpg"; open(os.path.join(IMG_DIR, n), "wb").write(raw); return "catalog-img/" + n
    _c = next((c for c in _ns["colors"] if c["color_code"] == _cc), None)
    if _c is None:
        _ref = next((c for _x in styles.values() for c in _x["colors"] if c["color_code"] == _cc), {})
        _c = {"color_code": _cc, "color_kr": _ref.get("color_kr", ""), "swatch": _ref.get("swatch") or "#efdcc7", "cgroup": _ref.get("cgroup") or "코어", "order": 0, "op_channel": ""}
        _ns["colors"].append(_c)
    _c["image"] = _nt_save(280, 80); _c["gallery"] = [_nt_save(900, 82)]

# ---- ICONIC 수정(iconic_edit.json: 아이코닉_그룹_수정양식.xlsx에서 변환): 그룹명 변경 / 그룹 설명(점 없는 글) / 비어 있던 한글 품명 ----
_ie = os.path.join(HERE, 'iconic_edit.json')
if os.path.exists(_ie):
    _e = json.load(open(_ie, encoding='utf-8'))
    for _wks in tree.get('ICONIC', {}).values():
        for _w in _wks.values():
            for _g in _w['stories']:
                _old = _g['story']
                _g['story'] = _e['rename'].get(_old, _old)
                if _old in _e['desc'] or _old in _e['rename']:
                    stories[_g['story']] = dict(stories.get(_old) or {}, bullets=_e['desc'].get(_old) or (stories.get(_old) or {}).get('bullets') or [])
    for _s in styles.values():
        if _s.get('material') == 'ICONIC' and not _s.get('name_kr') and _s.get('name_sjg') in _e['name_kr']:
            _s['name_kr'] = _e['name_kr'][_s['name_sjg']]

# ---- 내부 리마크(remarks.json): 자동 점검 + remarks_manual.json. 화면 노출은 admin 전체 / 김수용 의류만(catalog_view.js) ----
import build_remarks
build_remarks.write(os.path.join(OUT, "remarks.json"), build_remarks.build(styles, ss_facts if (ss_styles or aw_styles) else {}))

# ---- 룩북(AW26): 착장 리스트 xlsx + lookbook/AW26 사진 -> LOOKBOOK ----
import build_lookbook
lookbook = build_lookbook.build(styles, IMG_DIR)

# ---- 시즌 컬러칩(시즌 테마 탭) + 맵 그룹명 오버라이드(group_names.json) ----
import season_colors
for _k, _v in season_colors.build().items():
    if _k in guide:
        guide[_k]['colors'] = _v
import ref_colors
ref_color_bg = ref_colors.build()
# 컬러칩 색이 비어 있는 컬러는 품번·컬러코드 메뉴(reference.html)의 칩 색으로 채운다
for _s in styles.values():
    for _c in _s.get("colors", []):
        if not _c.get("swatch") and ref_color_bg.get(_c.get("color_code")):
            _c["swatch"] = ref_color_bg[_c["color_code"]]
_gn = os.path.join(HERE, 'group_names.json')
group_names = json.load(open(_gn, encoding='utf-8')) if os.path.exists(_gn) else {}

# ---- 의류 세트 넘버(apparel_sets.json: 같은 세트는 그룹 안에서 옆으로 나열) — 품명 기준, '[STUDIO] ' 접두어는 무시 ----
_sp = os.path.join(HERE, 'apparel_sets.json')
if os.path.exists(_sp):
    _norm = lambda t: re.sub(r'\s+', ' ', re.sub(r'^\[STUDIO\]\s*', '', str(t).strip(), flags=re.I)).upper()
    _rows = json.load(open(_sp, encoding='utf-8'))
    _sets = {_norm(x['name']): (x['set'], i) for i, x in enumerate(_rows)}
    _fixed = {x['set'] for x in _rows if x.get('fixed')}   # 'fixed': 같은 세트를 목록에 적은 순서대로 나열
    for _s in styles.values():
        if _s.get('plan') == '의류' and _norm(_s.get('name_sjg')) in _sets:
            _s['set_no'], _s['set_ix'] = _sets[_norm(_s['name_sjg'])]
            if _s['set_no'] in _fixed: _s['set_fix'] = True
    _miss = [k for k in _sets if not any(_norm(v.get('name_sjg')) == k for v in styles.values() if v.get('plan') == '의류')]
    if _miss: print('[세트] 상품 못 찾음:', _miss)

# ---- 속성명(소재) 임시 오버라이드: 시트는 바뀌었는데 전산(입판재) 자료가 아직 옛값일 때 — 전산 갱신 후 파일에서 지워도 됨 ----
_ao = os.path.join(HERE, 'attr_override.json')
if os.path.exists(_ao):
    _ov = json.load(open(_ao, encoding='utf-8'))
    for _s in styles.values():
        if _s.get('name_sjg') in _ov:
            _s['attr'] = _ov[_s['name_sjg']]

n_img = len(os.listdir(IMG_DIR))
size = sum(os.path.getsize(os.path.join(IMG_DIR, f)) for f in os.listdir(IMG_DIR))

# ---- CSS: 대시보드 기본 CSS + 카탈로그 CSS ----
css = rd("base.css").replace("__CATALOG_CSS__", rd("catalog_detail.css") + "\n" + rd("catalog_view.css"))
css += """
/* 매장 배포 사이트: 블랙&화이트 */
:root { --bg: #fff; --surface: #fff; --surface-2: #f4f4f4; --ink: #111; --ink-soft: #666; --line: #e2e2e2; --line-strong: #8a8a8a;
  --accent: #111; --accent-soft: #f0f0f0; --good: #111; --good-bg: #f0f0f0; --warn: #111; --warn-bg: #f0f0f0; --crit: #111; --crit-bg: #eee; }
"""
css += """
button.fchip.group { background: #f0f0f0; border-color: #8a8a8a; color: #111; }
button.fchip.group .n { color: #111; }
button.fchip.group.active { background: #111; border-color: #111; color: #fff; }
button.fchip.group.active .n { color: #fff; }
header.cat-head { display: flex; align-items: center; justify-content: space-between; gap: 12px 20px; flex-wrap: wrap; }
header.cat-head h1 { margin: 0; }
header.cat-head .map-search { flex: 0 1 380px; min-width: 220px; }
header.cat-head .map-search input { width: 100%; }
/* 태블릿 이상: 스토리명(좌) + 스토리 설명(우) 한 줄, 아이템 카드는 그 아래 전체 폭 */
@media (min-width: 700px) {
  .story-box { grid-template-columns: minmax(0, 1fr); }
  .sb-head { display: grid; grid-template-columns: minmax(220px, 360px) minmax(0, 1fr); column-gap: 32px; align-items: start; }
  .sb-head > .sb-eyebrow, .sb-head > .sb-title, .sb-head > .sb-count { grid-column: 1; }
  .sb-head > .sb-desc { grid-column: 2; grid-row: 1 / span 3; margin-top: 0; }
}
"""
css += """
/* Airbnb 스타일 레이어(DESIGN.md 참고): 사진 중심 카드, 알약 필터, 흑백 한 톤. 사진은 contain 유지(잘리지 않음) */
.story-box { background: #f5f5f5; border: 0; border-radius: 32px; padding: 26px 26px 30px; margin-bottom: 22px; }
.simple-thumb { background: #fff; }
@media (max-width: 700px) { .story-box { border-radius: 24px; padding: 20px 16px 24px; } }
.sb-cards { gap: 28px 16px; }
.simple-card { background: transparent; border: 0; border-radius: 14px; overflow: visible; }
.simple-card:hover { border-color: transparent; }
.simple-card:hover .simple-thumb { filter: brightness(.96); }
.simple-thumb { border-radius: 14px; }
.simple-body { padding: 10px 2px 0; }
.simple-name { font-weight: 500; font-size: 14px; color: #222; }
.simple-name-kr { color: #6a6a6a; }
.simple-price { font-size: 15px; font-weight: 600; margin: 4px 0 8px; }
.swatch-chip { background: #fff; border: 1px solid #e5e5e5; border-radius: 9999px; padding: 3px 9px 3px 6px; }
button.fchip { border-radius: 9999px; padding: 6px 14px; border-color: #ddd; background: #fff; }
button.fchip:hover { border-color: #222; }
button.fchip.active, button.fchip.group.active { background: #222; border-color: #222; color: #fff; }
button.fchip.active .n, button.fchip.group.active .n { color: #ddd; }
button.fchip.group { background: #f7f7f7; border-color: #ddd; color: #222; }
.cg-tag { font-size: 10.5px; padding: 1px 7px; border-radius: 9999px; line-height: 1.5; }
.cg-tag.cg-old { font-size: 10px; padding: 1px 6px; }
"""
css += """
/* 폰트: Noto Sans KR 통일 */
:root { --font-body: 'Noto Sans KR', sans-serif; --font-display: 'Noto Sans KR', sans-serif; --font-mono: 'Noto Sans KR', sans-serif; }
*, *::before, *::after { font-family: 'Noto Sans KR', sans-serif !important; }
"""
css += """
html, body { -webkit-text-size-adjust: 100%; }
body { overscroll-behavior-y: none; -webkit-tap-highlight-color: transparent; }
.wrap { padding: 18px 20px 40px; }
.cat-top { margin: 0 -20px 10px; padding: 10px 20px; }
nav.materials { margin: 12px 0 8px; overflow-x: auto; white-space: nowrap; }
.detail-close { padding: 14px 20px; }
.detail-inner { padding: 20px 20px 80px; }
@media (min-width: 700px) { .wrap { padding: 24px 28px 48px; } .cat-top { margin: 0 -28px 10px; padding: 10px 28px; } }
"""

js_helpers = """
function fmtNum(n) { return (n || 0).toLocaleString('ko-KR'); }
function rrpDisplay(s) {
  if (s.price_increase && s.price_increase.from && s.price_increase.to) {
    return `₩${fmtNum(parseInt(s.price_increase.from))} <span class="price-up-arrow">→ ₩${fmtNum(parseInt(s.price_increase.to))}</span> <span class="price-up-badge">인상예정</span>`;
  }
  return `₩${fmtNum(parseInt(s.rrp || 0))}`;
}
function mmdd(iso) { const t = String(iso || '').match(/(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/); return t ? `${t[2].padStart(2, '0')}/${t[3].padStart(2, '0')}` : ''; }
function seasonMonthRank(mo) { const n = parseInt(mo, 10); return n === 12 ? -1 : n; }
const seasonBadge = s => (s.seasons && s.seasons.includes('R27')) ? `<span class="season-badge">R27</span>` : '';
let detailState = { story: null, product: null };
const STYLE_PLAN_RANK = { '모자': 0, '가방': 1, '액세서리': 2 };
const styleBodyRank = b => /^클로슈/.test(b) ? 0 : /^버킷/.test(b) ? 1 : /^보터/.test(b) ? 2 : 3;
function styleOrderKey(s, qty) {
  const sr = (s.seasons && s.seasons.length && !s.seasons.includes('R27')) ? 1 : 0;
  const pr = STYLE_PLAN_RANK[s.plan] !== undefined ? STYLE_PLAN_RANK[s.plan] : 3;
  return [sr, pr, pr === 0 ? styleBodyRank(s.body || '') : 0, -qty];
}
const cmpOrderKey = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || a[3] - b[3];
const APPAREL_CAT = { '아우터자켓': 0, '재킷': 0, '가디건': 0, '판초': 0, '베스트': 0, '우븐드레스': 1, '니트드레스': 1, '우븐탑': 2, '니트탑': 2, '져지탑': 2, '셔츠': 2, '우븐팬츠': 3, '우븐스커트': 3, '니트팬츠': 3 };
function sortStyleCodes(codes) {
  if (codes.some(c => STYLES[c] && STYLES[c].material === 'ICONIC')) return codes;
  if (codes.length && codes.every(c => STYLES[c] && STYLES[c].plan === '의류')) {   // 의류: 아울렛·온라인 단독은 그룹 맨 끝, 그다음 아우터 > 원피스 > 상의 > 하의 > 악세사리, 같은 분류는 품번순
    const k = c => [STYLES[c].channel ? 1 : 0, APPAREL_CAT[STYLES[c].body] !== undefined ? APPAREL_CAT[STYLES[c].body] : 4, c];
    const base = codes.slice().sort((x, y) => { const a = k(x), b = k(y); return a[0] - b[0] || a[1] - b[1] || (a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : 0); });
    // 세트 넘버: 기존 순서로 나열하다가 세트 상품이 나오면 같은 세트 상품을 바로 뒤로 끌어와 옆에 붙인다(같은 그룹 안에서)
    const out = [], used = new Set();
    base.forEach(c => {
      if (used.has(c)) return;
      out.push(c); used.add(c);
      const n = STYLES[c].set_no;
      if (n !== undefined) {
        const mem = base.filter(d => !used.has(d) && STYLES[d].set_no === n);
        if (STYLES[c].set_fix) mem.sort((x, y) => STYLES[x].set_ix - STYLES[y].set_ix);
        mem.forEach(d => { out.push(d); used.add(d); });
      }
    });
    return out;
  }
  const key = c => styleOrderKey(STYLES[c] || {}, (STYLES[c] && STYLES[c].total && STYLES[c].total.order) || 0);
  return codes.slice().sort((x, y) => cmpOrderKey(key(x), key(y)));
}
"""

html = """<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow">
<title>상품 설명집</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;600;700&display=swap">
<style>:root{color-scheme:light}[hidden]:not([hidden=until-found i]){display:none!important}img{max-width:100%}</style>
<style>__CSS__</style>
<script src="users.js"></script>
</head>
<body>
<div class="wrap">
  <header class="page cat-head"><h1>상품 설명집</h1><span class="cat-head-r"><button type="button" id="catRemarkBtn" class="rm-btn" hidden></button><a id="catPdf" class="pdf-btn" href="#" hidden>PDF 다운</a></span></header>
  <div class="page-view active" id="catalogView">
    <nav class="materials" id="catMaterialTabs"></nav>
    <div class="sub-row">
      <nav class="materials subtabs" id="catSubTabs" hidden></nav>
      <div class="map-search"><input type="search" id="catSearch" placeholder="전체 검색: 품명(영문·한글)/품번" autocomplete="off"><span class="map-search-count" id="catSearchCount"></span></div>
    </div>
    <div class="filters">
      <div class="cat-top"><div class="fchips" id="catPlanRow"></div><div class="fchips" id="catChRow"></div></div>
      <div class="filters-rest" id="catFilters"></div>
    </div>
    <div id="catStories"></div>
    <div id="catTheme" hidden></div>
    <div id="catLook" hidden></div>
  </div>
</div>
<div class="detail-overlay" id="detail-overlay">
  <button class="detail-close" onclick="closeDetail()">← 상품 설명집으로 돌아가기</button>
  <div class="detail-inner">
    <div class="crumb" id="crumb"></div>
    <section class="dview" id="dview-product"></section>
  </div>
</div>
<script>
window.CATALOG_GLOBAL_SEARCH = true;
window.SEASON_GUIDE = __GUIDE__;
window.LOOKBOOK = __LOOKBOOK__;
window.GROUP_NAMES = __GROUPNAMES__;
window.REF_COLORS = __REFCOLORS__;
const TREE = __TREE__;
const STYLES = __STYLES__;
const STORIES = __STORIES__;
__HELPERS__
__DETAIL_JS__
__VIEW_JS__
window.catalogShow();
// 대시보드 등에서 #product=품번 / #story=스토리명 으로 들어오면 해당 상품·스토리로 바로 이동
(function () { const m = decodeURIComponent(location.hash.slice(1)).match(/^(product|story)=(.+)$/); if (m) window.catalogLand(m[1], m[2]); })();
</script>
<script src="fs.js"></script>
</body>
</html>
"""
dumps = lambda o: json.dumps(o, ensure_ascii=False, separators=(",", ":"))
html = (html.replace("__CSS__", css).replace("__TREE__", dumps(tree)).replace("__STYLES__", dumps(styles))
        .replace("__STORIES__", dumps(stories)).replace("__GUIDE__", dumps(guide)).replace("__LOOKBOOK__", dumps(lookbook)).replace("__GROUPNAMES__", dumps(group_names)).replace("__REFCOLORS__", dumps(ref_color_bg)).replace("__HELPERS__", js_helpers)
        .replace("__DETAIL_JS__", rd("catalog_detail.js")).replace("__VIEW_JS__", rd("catalog_view.js")))
assert "data:image" not in html
open(os.path.join(OUT, "catalog.html"), "w", encoding="utf-8").write(html)
print("catalog.html", len(html) // 1024, "KB / 이미지", n_img, "장(고화질", n_big, "장)", size // 1024, "KB")
