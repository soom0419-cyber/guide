# -*- coding: utf-8 -*-
# AW26 룩북: ★모델이미지 폴더(번호별 폴더 = 한 착장, 안의 *_1000.jpg가 컷) + '★AW26 모델컷 폴더별 착장리스트.xlsx'(폴더별 아이템 한글 품명) -> 설명집 상품과 연결한 LOOKBOOK 데이터.
import json, os, re, hashlib
from io import BytesIO

MODEL_ROOT = os.environ.get("LOOKBOOK_AW26_IMG") or os.path.join("Z:" + os.sep, "온라인", "★헬렌카민스키", "이미지", "AW26", "☆ORDER_이미지", "▶HKK COLLECTION", "★모델이미지")
XLSX = os.path.join(MODEL_ROOT, "★AW26 모델컷 폴더별 착장리스트.xlsx")
HERE = os.path.dirname(os.path.abspath(__file__))

# 착장표 행 이름 -> 화면 그룹명
GROUP_OF_LABEL = [("HAT & BAG", "모자·가방"), ("HAT", "모자"), ("ACC&BAG", "가방·액세서리"), ("ACC", "액세서리"),
                  ("OUTER", "아우터"), ("TOP", "상의·원피스"), ("BOTTOM", "하의")]


def _norm(s):
    s = str(s or "").upper()
    s = re.sub(r"\[[^\]]*[가-힣][^\]]*\]", "", s)          # [에스티 와이드 …] 한글 설명
    s = re.sub(r"\[(STUDIO|스튜디오)\]", "", s)
    s = re.sub(r"\(M\)|\(U\)", "", s)
    return re.sub(r"[^A-Z0-9]", "", s)


def _split_cell(v):
    """'Cyrus Wool Bucket\\n(브러시드 울)' -> ('Cyrus Wool Bucket', '브러시드 울')"""
    t = [x.strip() for x in str(v).replace("\r", "").split("\n") if x.strip()]
    if not t:
        return None, ""
    name, hint = t[0], ""
    for x in t[1:]:
        m = re.match(r"^\(?(.*?)\)?$", x)
        hint += " " + m.group(1)
    m = re.match(r"^(.*?)\s*\(([^)]*[가-힣][^)]*)\)\s*$", name)   # 같은 줄 괄호 힌트
    if m:
        name, hint = m.group(1), m.group(2) + " " + hint
    return name.strip(), hint.strip()


def _pick(cands, hint, styles):
    if len(cands) == 1 or not hint:
        return cands[0]
    keys = [k for k in re.split(r"[\s,/]+", hint) if k]
    def score(code):
        s = styles[code]
        hay = " ".join(str(s.get(f) or "") for f in ("story", "name_kr", "material_full", "material_main", "attr", "desc"))
        return sum(1 for k in keys if k in hay)
    return max(cands, key=score)


# 폴더별 대표 컷 번호(_1000 파일 정렬 순서, 1부터). 기본 4 = 모자 쓴 첫 컷. 19·22·32번은 모자 컷이 없어 4번 유지
COVER = {16: 5}
EXCLUDE = {(6, "LXWRWP00070"), (20, "LXWRAC00040")}   # 사용자 확인: 이 착장에서 제외
EXTRA = {20: [("액세서리", "HXWAW200350")]}             # 사용자 확인: 착장 리스트에 없던 아이템 추가
COLORS = json.load(open(os.path.join(HERE, "lookbook_colors.json"), encoding="utf-8")) if os.path.exists(os.path.join(HERE, "lookbook_colors.json")) else {}   # "룩번호:품번" -> 컬러코드


# ---- SS27: 율리아 이신 촬영 셀렉 폴더(01~40)의 ● 파일 중 폴더당 1컷(전신 + 모자/가방 착용), 용량 줄여서 사용 ----
SS27_ROOT = os.environ.get("LOOKBOOK_SS27_IMG") or os.path.join("Z:" + os.sep, "★브랜드 기획실", "마케팅", "2. PR", "● 룩북", "SS27", "촬영 컷", "261126 율리아 이신", "셀렉")
SS27_PICK = {1: "0137", 2: "0192", 3: "0388", 4: "0509", 5: "0545", 6: "0751", 7: "0812", 8: "0850", 9: "0921", 10: "1016",
             11: "1055", 12: "1112", 13: "1202", 14: "1249", 15: "1324", 16: "1333", 17: "1371", 18: "1474", 19: "1525", 20: "1542",
             21: "1622", 22: "1699", 23: "1759", 24: "1781", 25: "1821", 26: "1901", 27: "1926", 28: "2035", 29: "2095", 30: "2111",
             31: "2149", 32: "2213", 33: "2228", 34: "2253", 35: "2327", 36: "2382", 37: "2427", 38: "2497", 39: "2531", 40: "2621"}


SS27_ITEMS = json.load(open(os.path.join(HERE, "lookbook_ss27_items.json"), encoding="utf-8")) if os.path.exists(os.path.join(HERE, "lookbook_ss27_items.json")) else {}


def _ss27(img_dir, styles):
    from PIL import Image, ImageOps
    Image.MAX_IMAGE_PIXELS = None
    looks = []
    for no, shot in SS27_PICK.items():
        d = os.path.join(SS27_ROOT, "%02d" % no)
        f = next((x for x in os.listdir(d) if x.startswith("●") and ("_" + shot + ".") in x), None) if os.path.isdir(d) else None
        if not f:
            print("[룩북 SS27] 파일 없음:", no, shot); continue
        im = Image.open(os.path.join(d, f)); im.draft("RGB", (2000, 2600)); im = ImageOps.exif_transpose(im).convert("RGB")
        outs = []
        for px, q in ((1800, 80), (800, 78)):                       # 대형 원본(약 20MB) -> 큰 사진 약 0.3MB / 썸네일 약 0.04MB
            t = im.copy(); t.thumbnail((px, px), Image.LANCZOS)
            b = BytesIO(); t.save(b, "JPEG", quality=q, optimize=True, progressive=True)
            raw = b.getvalue(); n = hashlib.sha1(raw).hexdigest()[:12] + ".jpg"
            fp = os.path.join(img_dir, n)
            if not os.path.exists(fp): open(fp, "wb").write(raw)
            outs.append("catalog-img/" + n)
        shots = [outs[0]]                                           # 같은 폴더의 ● 컷 전부(대표 컷이 맨 앞), 옆으로 넘겨 보기
        for g in sorted(x for x in os.listdir(d) if x.startswith("●") and x != f and x.lower().endswith((".jpg", ".jpeg"))):
            m = Image.open(os.path.join(d, g)); m.draft("RGB", (2000, 2600)); m = ImageOps.exif_transpose(m).convert("RGB"); m.thumbnail((1500, 1500), Image.LANCZOS)
            b = BytesIO(); m.save(b, "JPEG", quality=78, optimize=True, progressive=True)
            raw = b.getvalue(); n = hashlib.sha1(raw).hexdigest()[:12] + ".jpg"
            fp = os.path.join(img_dir, n)
            if not os.path.exists(fp): open(fp, "wb").write(raw)
            shots.append("catalog-img/" + n)
        items = []
        for grp, suf, q in SS27_ITEMS.get(str(no), []):          # 사진-상품 대조로 추정 매칭(q=1: 확인 필요 -> 화면에 ? 표시)
            c = suf if suf in styles else next((k for k in sorted(styles) if k[4:] == suf and styles[k].get("season_tab") == "SS27"), None)
            if not c: print("[룩북 SS27 미해결]", no, suf); continue
            it = {"grp": grp, "code": c}
            if q: it["q"] = 1
            items.append(it)
        looks.append({"no": no, "items": items, "image": outs[0], "thumb": outs[1], "gallery": shots})
    print(f"[룩북 SS27] 착장 {len(looks)}개 / 아이템 {sum(len(l['items']) for l in looks)}개(추정, ? {sum(1 for l in looks for i in l['items'] if i.get('q'))}개)")
    return {"SS27": {"looks": looks}}


def _kn(s):
    return re.sub(r"[\s()\[\]\.,]|\(M\)|\(U\)|스튜디오|STUDIO", "", str(s or "").upper())


def _shot(path, img_dir, thumb=True):
    from PIL import Image, ImageOps
    im = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
    outs = []
    for px, q in (((1500, 82), (800, 78)) if thumb else ((1500, 78),)):
        t = im.copy(); t.thumbnail((px, px), Image.LANCZOS)
        b = BytesIO(); t.save(b, "JPEG", quality=q, optimize=True, progressive=True)
        raw = b.getvalue(); n = hashlib.sha1(raw).hexdigest()[:12] + ".jpg"
        fp = os.path.join(img_dir, n)
        if not os.path.exists(fp):
            open(fp, "wb").write(raw)
        outs.append("catalog-img/" + n)
    return {"full": outs[0], "thumb": outs[1] if thumb else None}


def build(styles, img_dir):
    if not os.path.exists(XLSX):
        print("[룩북 AW26] 폴더별 착장 리스트 없음 ->", XLSX)
        return {}
    import openpyxl
    ws = openpyxl.load_workbook(XLSX, data_only=True).active
    by_kn = {}
    for code, s in styles.items():
        by_kn.setdefault(_kn(s.get("name_kr")), []).append(code)

    def prefer(cands):                                   # AW26 탭 상품을 먼저
        aw = [c for c in cands if styles[c].get("season_tab") == "AW26"]
        aw = aw or cands
        plain = [c for c in aw if "(M)" not in str(styles[c].get("name_sjg")) and "(U)" not in str(styles[c].get("name_sjg"))]   # 온라인·아울렛 전용(M/U)보다 일반 상품 우선
        return plain or aw

    looks, unmatched, ambiguous = {}, [], []
    rows = list(ws.iter_rows(min_row=1, max_row=ws.max_row))
    for ri, row in enumerate(rows):
        heads = {c.column: int(m.group(1)) for c in row for m in [re.match(r"^(\d+)\s*번\s*폴더", str(c.value or ""))] if m}
        if not heads:
            continue
        for col, no in heads.items():
            l = looks.setdefault(no, {"no": no, "items": []})
            for r2 in rows[ri + 2:]:
                if not any(c.value not in (None, "") for c in r2):
                    break
                grp = str(r2[col - 1].value or "").strip()          # 분류 열
                nm = str(r2[col].value or "").strip() if col < len(r2) else ""   # 상품명 열
                for nm in [x.strip() for x in re.split(r"[,\n]+", nm) if x.strip()]:    # 한 칸에 두 품목(쉼표/줄바꿈)
                    cands = prefer(by_kn.get(_kn(nm), []))
                    if not cands:
                        unmatched.append((no, grp, nm)); continue
                    if len(cands) > 1:
                        ambiguous.append((no, nm, cands))
                    if all(x["code"] != cands[0] for x in l["items"]):
                        it = {"grp": grp, "code": cands[0]}
                        cv = COLORS.get("%d:%s" % (no, cands[0]), "")
                        if cv.endswith("?"): it["q"] = 1; cv = cv[:-1]                 # 추정이 애매한 항목 표시
                        if cv: it["color"] = cv   # 착장에 입은 컬러(사진 대조)
                        l["items"].append(it)

    for no, l in looks.items():
        l["items"] = [i for i in l["items"] if (no, i["code"]) not in EXCLUDE]
        for grp, code in EXTRA.get(no, []):
            if code in styles and all(i["code"] != code for i in l["items"]):
                it = {"grp": grp, "code": code}; cv = COLORS.get("%d:%s" % (no, code))
                if cv: it["color"] = cv
                l["items"].append(it)
    n_shot = 0
    for no, l in looks.items():
        d = os.path.join(MODEL_ROOT, "%02d" % no)
        l["shots"] = []
        if os.path.isdir(d):
            fs = [f for f in sorted(os.listdir(d)) if re.search(r"_1000\.jpe?g$", f, re.I)]
            k = COVER.get(no, 4) - 1                         # 모자 쓴 첫 컷(대부분 4번째). 앞/옆/뒷모습은 쓰지 않음
            if fs:
                _f = fs[min(k, len(fs) - 1)]; _hi = os.path.join(d, re.sub(r"_1000(\.jpe?g)$", r"_1500\1", _f, flags=re.I))   # 1500px 원본이 있으면 그것으로
                l["shots"].append(_shot(_hi if os.path.exists(_hi) else os.path.join(d, _f), img_dir)); n_shot += 1
                gal = [l["shots"][0]["full"]]                # 룩 열면 옆으로 넘겨 보는 폴더 내 _1500 전체(대표 컷 먼저, 나머지 파일명순). 목록 썸네일은 기존 그대로
                for f in sorted(x for x in os.listdir(d) if re.search(r"_1500\.jpe?g$", x, re.I)):
                    if f == os.path.basename(_hi): continue
                    gal.append(_shot(os.path.join(d, f), img_dir, False)["full"])
                l["gallery"] = gal
        l["image"] = l["shots"][0]["full"] if l["shots"] else None
        l["thumb"] = l["shots"][0]["thumb"] if l["shots"] else None
    out = [l for no, l in sorted(looks.items()) if l["items"] or l["shots"]]
    print(f"[룩북 AW26] 착장 {len(out)}개 / 연결된 아이템 {sum(len(l['items']) for l in out)}개 / 설명집에 없는 아이템 {len(unmatched)}개 / 사진 {n_shot}장 (사진 없는 착장 {sum(1 for l in out if not l['shots'])}개)")
    for no, grp, nm in unmatched:
        print(f"[룩북 AW26 미연결] {no}번 {grp}: {nm}")
    for no, nm, c in ambiguous:
        print(f"[룩북 AW26 중복후보] {no}번 {nm}: {c}")
    res = {"AW26": {"looks": out}}
    res.update(_ss27(img_dir, styles))
    return res
