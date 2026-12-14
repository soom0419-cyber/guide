// 상품 설명집 탭: 시즌 탭 > 기획명/복종 필터 > 스토리 박스(소개 문구 + 아이템 카드, 출고 순).
// generate_html.py가 바잉 마스터파일 스크립트에 끼워 넣는다(TREE/STYLES/STORIES와 fmtNum·rrpDisplay·mmdd·korMmdd 등 공용 함수를 사용).
(function () {
  const state = { view: (() => { try { return localStorage.getItem('dg_view') === 'list' ? 'list' : 'map'; } catch (e) { return 'map'; } })(), sub: 'products', material: null, ch: 'ALL', plan: 'ALL', body: 'ALL', attr: 'ALL', month: 'ALL', grp: 'ALL', search: '', color: null, story: null };
  let ready = false;
  const attr = t => String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  const esc = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  // ---------------- 기획명 / 복종 / 소재 필터 ----------------
  const BODY_GROUP = { '바이저중간챙': '바이저', '바이저큰챙': '바이저', '클로슈작은챙': '클로슈', '클로슈중간챙': '클로슈', '클로슈큰챙': '클로슈',
    '버킷큰챙': '버킷', '페도라작은챙': '페도라', '페도라중간챙': '페도라' };
  const FILTER_ORDER = { '모자': ['바이저', '클로슈', '버킷', '카스켓', '보터햇', '캡', '페도라', '헌팅캡', '베레', '비니'],
    '가방': ['숄더백', '토트백', '크로스바디', '클러치'], '액세서리': ['스카프', '글로브', '액세서리'],
    '의류': ['아우터자켓', '재킷', '가디건', '판초', '베스트', '우븐드레스', '니트드레스', '니트탑', '우븐탑', '져지탑', '셔츠', '우븐팬츠', '우븐스커트', '니트팬츠'] };
  const PLANS = ['모자', '가방', '액세서리'];
  const hasApparel = m => { let f = false; eachStyle(m, s => { if (s.plan === '의류') f = true; }); return f; };
  const plansOf = () => state.material === 'APPAREL' ? ['의류'] : PLANS.concat(hasApparel(state.material) ? ['의류'] : []);
  // 소재 필터 라벨(입판재 "속성명" 원본 -> 한글 표기) — MAP과 동일한 매핑
  const ATTR_LABEL = {
    'BRAID (CLASSIC)': '브레이드', 'BRAID (LACE)': '브레이드', 'BRAID (LIGHT)': '라이트 브레이드',
    'BRAID (SCALLOP)': '스캘롭 브레이드', 'BRAID (WIDE)': '와이드 브레이드', 'CROCHET': '크로셰', 'ETC': '기타',
    'FABRIC (BOUCLE)': '부클', 'FABRIC (CORDUROY)': '코듀로이', 'FABRIC (COTTON)': '코튼', 'FABRIC (ETC)': '기타',
    'FABRIC (KNIT)': '니트', 'FABRIC (LINEN)': '린넨', 'FABRIC (NYLON)': '나일론', 'FABRIC (WOOL)': '울',
    'FINE WOOL FELT': '울펠트', 'FUR': '퍼', 'LEATHER': '레더', 'PANAMA': '파나마', 'WOOL FELT': '울펠트',
    'CROCHET&FABRIC': '크로셰&패브릭',
    // SS27 의류 소재 구분
    // 혼방은 같은 소재 그룹으로(린넨 혼방→린넨, 실크 혼방→실크, 울 혼방→울), 리싸이클 나일론→나일론, 시퀸·비스코스→기타
    'COTTON': '코튼', 'LINEN': '린넨', 'LINEN BLEND': '린넨', 'SILK': '실크', 'SILK BLEND': '실크', 'WOOL': '울', 'WOOL BLEND': '울',
    'COTTON BLEND': '코튼', 'DENIM': '데님', 'MIXED FABRIC': '기타', 'COOL-TOUCH': '기타',
    // AW26 의류: 캐시미어 혼방·캐시미어→캐시미어, 린넨 프린트→린넨, 시어링→울, 스웨이드→레더, 벨벳→코튼
    'CASHMERE BLEND': '캐시미어', 'CASHMERE': '캐시미어', 'LINEN PRINTED': '린넨', 'SHEARLING': '울', 'SUEDE': '레더', 'VELVET': '코튼',
    'RECYCLED NYLON': '나일론', 'RECYCLED POLYESTER': '기타', 'SEQUIN': '기타', 'VISCOSE': '기타',
  };
  const bodyGroup = s => BODY_GROUP[s.body] || s.body;
  // 의류 복종 그룹 버튼(2026-12-10 확정): 아우터·원피스·상의·하의 (룩북 정렬 분류와 동일)
  const APPAREL_BODY_GROUPS = { '아우터': ['아우터자켓', '재킷', '가디건', '판초', '베스트'], '원피스': ['우븐드레스', '니트드레스'],
    '상의': ['우븐탑', '니트탑', '져지탑', '셔츠'], '하의': ['우븐팬츠', '우븐스커트', '니트팬츠'] };
  const bodyOk = s => state.body === 'ALL' || bodyGroup(s) === state.body || (APPAREL_BODY_GROUPS[state.body] || []).includes(bodyGroup(s));
  const attrLabel = s => ATTR_LABEL[s.attr] || s.attr || '';
  const ATTR_MULTI = { 'COTTON LINEN BLEND': ['코튼', '린넨'], 'CASHMERE BLEND & WOOL': ['캐시미어', '울'] };   // 두 소재에 중복으로 들어가는 혼방
  const attrLabelsOf = s => ATTR_MULTI[s.attr] || [attrLabel(s)].filter(Boolean);
  // 기준 = 혼용률(material_main/material_full)에 '라피아', 또는 품명에 RAFFIA/PANAMA(파나마 햇 포함)가 들어가면 라피아, 그 외 전부 CMT (혼용률 비어 있어도 품명으로 판정)
  const SS27_GROUPS = ['라피아', 'CMT'];
  const ssGroupOf = s => s.plan === '의류' ? null : (/라피아/.test((s.material_full || '') + ' ' + (s.material_main || '') + ' ' + (s.name_kr || '')) || /RAFFIA|PANAMA/i.test(s.name_sjg || '') || s.attr === 'PANAMA') ? '라피아' : 'CMT';
  const attrOk = s => state.attr === 'ALL' || (ICONIC_NEW.includes(state.attr) ? newKind(s) === state.attr : SS27_GROUPS.includes(state.attr) ? (s.season_tab === 'SS27' && ssGroupOf(s) === state.attr) : attrLabelsOf(s).includes(state.attr));
  // 출고월(컬렉션) / 코어·NEW(아이코닉) 필터
  const MONTH_OF = {};
  Object.entries(TREE).forEach(([mat, months]) => { if (mat !== 'ICONIC') Object.entries(months).forEach(([mo, weeks]) => Object.values(weeks).forEach(w => w.stories.forEach(g => g.styles.forEach(c => { MONTH_OF[c] = mo; })))); });
  const monthOf = s => MONTH_OF[s.item_code];
  const monthOk = s => state.month === 'ALL' || String(monthOf(s)) === state.month;
  const CHANNELS = ['오프라인·자사몰 단독', '온라인 단독', '아울렛 전용'];
  const colorOk = s => !state.color || s.colors.some(c => state.color.codes.includes(c.color_code));   // 시즌 컬러칩 필터(시즌 테마 탭에서 선택)
  const chOk = s => state.ch === 'ALL' || s.channel === state.ch || (state.ch === '오프라인·자사몰 단독' && !!s.offline);
  const CG_OF = { '코어': '코어', 'NEW': 'NEW 시즌' };
  const grpOk = s => state.grp === 'ALL' || s.material !== 'ICONIC' || (state.grp === '단종' ? DISC_MAP.has(s.name_sjg) : s.colors.some(c => c.cgroup === CG_OF[state.grp]));
  // 아이코닉: 단종 예정 12개(AW27 중단 / ERIN만 AW28 중단) — '단종 예정' 구분 버튼에서만 보이고 딱지가 붙는다
  const DISC = [['BIANCA 8', 'AW27'], ['BESA 6', 'AW27'], ['BESA 9', 'AW27'], ['NEWPORT', 'AW27'], ['VILLA 6', 'AW27'], ['VILLA 9', 'AW27'], ['PROVENCE LOGO 10', 'AW27'],
    ['ROSALIE LINEN', 'AW27'], ['NISIDA BUCKET', 'AW27'], ['NALIN RAFFIA CROCHET CROSSBODY', 'AW27'], ['AMPARA RAFFIA CROCHET CHARM', 'AW27'], ['ERIN', 'AW28']];
  const DISC_MAP = new Map(DISC);
  // 아이코닉 소재 그룹 버튼: NEW ICONIC = 'R27·SS27 신상' 그룹 / NEW COLOR = 그 외 상품 중 NEW 시즌 컬러가 있는 것
  const ICONIC_NEW = ['NEW ICONIC', 'NEW COLOR'], NEW_ICONIC_STORY = 'R27·SS27 신상';
  const ICONIC_STORY = {};
  Object.values(TREE.ICONIC || {}).forEach(w => Object.values(w).forEach(x => x.stories.forEach(g => g.styles.forEach(c => { if (STYLES[c]) ICONIC_STORY[STYLES[c].name_sjg] = g.story; }))));
  const newKind = s => s.material !== 'ICONIC' ? null : ICONIC_STORY[s.name_sjg] === NEW_ICONIC_STORY ? 'NEW ICONIC' : s.colors.some(c => c.cgroup === 'NEW 시즌') ? 'NEW COLOR' : null;
  const monthRank = mo => { const n = parseInt(mo, 10); return n === 12 ? -1 : n; };
  const norm = t => String(t || '').toLowerCase().replace(/\s+/g, '');
  const searchOk = s => {
    const q = norm(state.search);
    if (!q) return true;
    if (norm([s.name_sjg, s.name_kr, s.item_code, s.display_code, s.aw26_item_code, s.ss27_item_code].join(' ')).includes(q)) return true;
    // 품번 검색: 11자리 품번이면 5~10째 자리(시즌·연도·성별 등을 뺀 핵심부)가 같은 상품도 찾는다 (예: HXWHE100113 → HXWHE100110)
    const c = q.replace(/[^a-z0-9]/g, '');
    return c.length >= 10 && [s.item_code, s.display_code, s.aw26_item_code, s.ss27_item_code].some(x => x && String(x).toLowerCase().slice(4, 10) === c.slice(4, 10));
  };
  // 검색어가 있으면(사이트에서 window.CATALOG_GLOBAL_SEARCH 켠 경우) 탭·필터와 상관없이 전체 시즌/기획을 대상으로 검색
  const globalSearch = () => !!window.CATALOG_GLOBAL_SEARCH && !!state.search.trim();
  const matches = s => globalSearch() ? searchOk(s) : (state.plan === 'ALL' || s.plan === state.plan) && bodyOk(s)
    && attrOk(s) && monthOk(s) && grpOk(s) && chOk(s) && searchOk(s) && colorOk(s);

  function eachStyle(material, fn) {
    Object.values(TREE[material] || {}).forEach(weeks => Object.values(weeks).forEach(w => w.stories.forEach(g => g.styles.forEach(c => { if (STYLES[c]) fn(STYLES[c]); }))));
  }
  function filterMonth(monthData) {
    const out = {};
    Object.entries(monthData || {}).forEach(([wk, w]) => {
      const list = w.stories.map(g => ({ ...g, styles: g.styles.filter(c => STYLES[c] && matches(STYLES[c])) })).filter(g => g.styles.length);
      if (list.length) out[wk] = { thursday: w.thursday, stories: list };
    });
    return out;
  }

  // 출고월(구분) 줄은 줄바꿈 없이 한 줄 — 그 폭(과 기획명 줄 폭 중 큰 쪽)을 왼쪽 블록 폭으로 맞춰, 채널 칩·복종 칩이 같은 시작점에서 이어지게 한다
  function syncLeftWidth() {
    const f = document.querySelector('.filters'), a = document.getElementById('catPlanRow'), b = document.querySelector('.fpair .fl');
    if (!f || !a) return;
    f.style.removeProperty('--lw');
    f.style.setProperty('--lw', Math.ceil(Math.max(a.scrollWidth, b ? b.scrollWidth : 0)) + 'px');
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => syncLeftWidth());

  function renderFilters() {
    const pc = {}, bc = {};
    eachStyle(state.material, s => {
      pc[s.plan] = (pc[s.plan] || 0) + 1;
      if (state.plan === 'ALL' || s.plan === state.plan) bc[bodyGroup(s)] = (bc[bodyGroup(s)] || 0) + 1;
    });
    const total = Object.values(pc).reduce((a, b) => a + b, 0);
    const chip = (kind, val, label, n, on) => `<button class="fchip${on ? ' active' : ''}${n ? '' : ' zero'}" data-k="${kind}" data-v="${attr(val)}">${label}</button>`;
    const planRow = `<span class="flabel">기획명</span>${chip('plan', 'ALL', '전체', total, state.plan === 'ALL')}${plansOf().map(p => chip('plan', p, p, pc[p] || 0, state.plan === p)).join('')}`;
    let html = '', topRow = '';
    const rest = (s, skip) => (skip === 'month' || state.month === 'ALL' || String(monthOf(s)) === state.month) && (skip === 'grp' || grpOk(s));
    if (state.material === 'ICONIC') {
      const gcnt = { '코어': 0, 'NEW': 0 }, gall = [], dn = new Set();
      eachStyle(state.material, s => { if (!((state.plan === 'ALL' || s.plan === state.plan) && bodyOk(s))) return; gall.push(s);
        ['코어', 'NEW'].forEach(k => { if (s.colors.some(c => c.cgroup === CG_OF[k])) gcnt[k]++; }); if (DISC_MAP.has(s.name_sjg)) dn.add(s.name_sjg); });
      topRow = `<span class="flabel">구분</span>${chip('grp', 'ALL', '전체', gall.length, state.grp === 'ALL')}${['코어', 'NEW'].map(k => chip('grp', k, k, gcnt[k], state.grp === k)).join('')}${chip('grp', '단종', '단종 예정', dn.size, state.grp === '단종')}`;
    } else {
      const mc = {}; let mt = 0;
      eachStyle(state.material, s => { if (!((state.plan === 'ALL' || s.plan === state.plan) && bodyOk(s))) return; mc[monthOf(s)] = (mc[monthOf(s)] || 0) + 1; mt++; });
      const months = Object.keys(TREE[state.material] || {}).filter(m => m !== '99').sort((a, b) => monthRank(a) - monthRank(b));
      topRow = `<span class="flabel">출고월</span>${chip('month', 'ALL', '전체', mt, state.month === 'ALL')}${months.map(m => chip('month', m, m + '월', mc[m] || 0, state.month === m)).join('')}`;
    }
    let bodyRow = '';   // 복종 칩은 기획명 줄 아래(의류는 아우터·원피스·상의·하의 그룹 칩 포함)
    if (state.plan !== 'ALL') {
      const known = FILTER_ORDER[state.plan] || [];
      const list = known.concat(Object.keys(bc).filter(g => !known.includes(g)));
      const bgrp = state.plan === '의류' ? Object.keys(APPAREL_BODY_GROUPS).map(g => { const n = Object.keys(bc).filter(b => APPAREL_BODY_GROUPS[g].includes(b)).reduce((a, b) => a + bc[b], 0); return `<button class="fchip group${state.body === g ? ' active' : ''}${n ? '' : ' zero'}" data-k="body" data-v="${g}">${g}</button>`; }).join('') : '';
      bodyRow = `<span class="flabel">복종</span>${chip('body', 'ALL', '전체', pc[state.plan] || 0, state.body === 'ALL')}${bgrp}${list.map(g => chip('body', g, g, bc[g] || 0, state.body === g)).join('')}`;
    }
    html += `<div class="fpair"><div class="fl fchips">${planRow}</div></div>${bodyRow ? `<div class="fchips">${bodyRow}</div>` : ''}`;
    const ac = {}, gc = {};
    eachStyle(state.material, s => {
      if (!((state.plan === 'ALL' || s.plan === state.plan) && bodyOk(s))) return;
      attrLabelsOf(s).forEach(label => { ac[label] = (ac[label] || 0) + 1; });
      gc[ssGroupOf(s)] = (gc[ssGroupOf(s)] || 0) + 1;
      if (newKind(s)) gc[newKind(s)] = (gc[newKind(s)] || 0) + 1;
    });
    const attrLabels = Object.keys(ac).sort((a, b) => ac[b] - ac[a]);
    const attrTotal = Object.values(ac).reduce((a, b) => a + b, 0);
    if (attrLabels.length) {
      const gchip = g => `<button class="fchip group${state.attr === g ? ' active' : ''}${gc[g] ? '' : ' zero'}" data-k="attr" data-v="${g}">${g}</button>`;
      const groupChips = state.material === 'COLLECTION_SS27' && (gc['라피아'] || gc['CMT']) ? SS27_GROUPS.map(gchip).join('') : state.material === 'ICONIC' ? ICONIC_NEW.map(gchip).join('') : '';
      html += `<div class="fchips"><span class="flabel">소재</span>${chip('attr', 'ALL', '전체', attrTotal, state.attr === 'ALL')}${groupChips}${attrLabels.map(l => chip('attr', l, l, ac[l], state.attr === l)).join('')}</div>`;
    }
    let chRow = '';
    if (state.material === 'COLLECTION_SS27') {   // 채널: 오프라인·자사몰 단독 / 온라인 단독 / 아울렛 전용(해당 상품이 없는 칩은 흐리게)
      const cc = {}; eachStyle(state.material, s => { if (s.channel) cc[s.channel] = (cc[s.channel] || 0) + 1; if (s.offline) cc['오프라인·자사몰 단독'] = (cc['오프라인·자사몰 단독'] || 0) + 1; });
      chRow = `<span class="flabel">채널</span>${chip('ch', 'ALL', '전체', 1, state.ch === 'ALL')}${CHANNELS.map(c => chip('ch', c, c, cc[c] || 0, state.ch === c)).join('')}`;
    }
    document.getElementById('catPlanRow').innerHTML = topRow;
    document.getElementById('catChRow').innerHTML = chRow;  // 검색창은 이 행의 오른쪽에 고정 배치(입력 중 다시 그려지지 않도록 별도 요소)
    document.getElementById('catFilters').innerHTML = html;
    syncLeftWidth();
    document.querySelectorAll('#catPlanRow button, #catChRow button, #catFilters button').forEach(b => b.onclick = () => {
      state.story = null;
      if (b.dataset.k === 'month') { state.month = b.dataset.v; }
      else if (b.dataset.k === 'grp') { state.grp = b.dataset.v; }
      else if (b.dataset.k === 'ch') { state.ch = b.dataset.v; }
      else if (b.dataset.k === 'plan') { state.plan = b.dataset.v; state.body = 'ALL'; state.attr = 'ALL'; }
      else if (b.dataset.k === 'body') { state.body = b.dataset.v; state.attr = 'ALL'; }
      else { state.attr = b.dataset.v; }
      renderAll();
    });
  }

  // ---------------- 카드: 영문명/한글명/이미지/사이즈/가격/컬러(스와치+한글컬러명)만 남김 ----------------
  function renderCard(s) {
    const hero = (state.grp !== 'ALL' && s.colors.find(c => c.image && c.cgroup === CG_OF[state.grp])) || s.colors.find(c => c.image);
    const chipOf = c => `
      <span class="swatch-chip${c.image ? ' has-img' : ' off'}"${c.image ? ` data-img="${attr(c.image)}" role="button" tabindex="0"` : ' aria-disabled="true" title="이미지 준비 중"'} onclick="event.stopPropagation();catChip(this)">${(() => { const core = s.material === 'ICONIC' && c.cgroup === '코어';   // 아이코닉 코어 컬러: 품번·컬러코드 메뉴의 칩 색 + 컬러코드만 표기(상세 화면은 그대로)
        const bg = s.material === 'ICONIC' ? ((window.REF_COLORS || {})[c.color_code] || c.swatch) : c.swatch;   // 아이코닉은 코어/NEW/구 시즌 모두 품번·컬러코드 메뉴 칩 색
        return (bg ? `<span class="swatch-dot" style="background:${bg}"></span>` : '') + c.color_code + (!core && c.color_kr ? ' · ' + c.color_kr : ''); })()}</span>`;
    const cgs = cgGroups(s.colors);   // ICONIC: 코어 / NEW 시즌 / 구 시즌(기본 접힘). 구분 필터를 고르면 그 그룹을 맨 위로
    if (cgs && state.grp !== 'ALL') cgs.sort((a, b) => (b.label === CG_OF[state.grp]) - (a.label === CG_OF[state.grp]));
    const chips = cgs ? cgs.map(g => g.label === '구 시즌'
      ? `<details class="cg-old-box" onclick="event.stopPropagation()"><summary>${g.label} ${g.colors.length}</summary><div class="swatch-row">${g.colors.map(chipOf).join('')}</div></details>`
      : `<div class="cg-line"><span class="cg-label">${g.label}</span><div class="swatch-row">${g.colors.map(chipOf).join('')}</div></div>`).join('')
      : `<div class="swatch-row">${s.colors.map(chipOf).join('')}</div>`;
    return `
    <div class="simple-card" onclick="openDetailProduct('${s.item_code}')">
      <div class="simple-thumb${s.plan === '의류' ? ' apparel' + (s.season_tab === 'AW26' ? ' sq' : '') : ''}">${(s.plan === '의류' ? s.image : (hero && hero.image)) ? `<img src="${s.plan === '의류' ? s.image : hero.image}" alt="${attr(s.name_sjg)}">` : '<div class="noimg"></div>'}${s.plan === '의류' && s.channel ? `<span class="ch-chip">${s.channel}</span>` : ''}${s.plan !== '의류' && s.op ? `<span class="ch-chip">${esc(s.op[0])}${s.op.length > 1 ? ' 외' : ''}</span>` : ''}${rmBadge(s.item_code)}</div>
      <div class="simple-body">
        <div class="simple-name">${s.name_sjg}${s.seasons && s.seasons.includes('R27') ? ' <span class="season-badge">R27</span>' : ''}</div>
        <div class="simple-name-kr">${s.name_kr}</div>
        <div class="simple-size">사이즈 ${s.sizes.join('/')}</div>
        ${s.plan === '의류' ? `<div class="simple-ship">출고 ${s.ship_date ? mmdd(s.ship_date) : '-'}</div>` : ''}
        <div class="simple-price">${rrpDisplay(s)}</div>
        ${chips}
      </div>
    </div>`;
  }

  // 카드의 컬러칩: 누르면 그 컬러 사진으로 썸네일 교체(사진이 없는 컬러는 비활성 — 사진이 들어오면 빌드 때 자동으로 활성)
  window.catChip = el => {
    if (!el.dataset.img) return;
    const th = el.closest('.simple-card').querySelector('.simple-thumb');
    let im = th.querySelector('img');
    if (!im) { im = document.createElement('img'); const n = th.querySelector('.noimg'); if (n) n.replaceWith(im); else th.prepend(im); }
    im.src = el.dataset.img;
    el.closest('.simple-card').querySelectorAll('.swatch-chip').forEach(c => c.classList.toggle('on', c === el));
  };

  // ---------------- 스토리 박스 ----------------
  const SEASON_LABEL = { AW26: 'AW26', SS27: 'SS27' };
  function seasonLabel(s) {
    if (s.season_tab === 'SS27' && s.item_code.startsWith('HYR')) return 'R27 COLLECTION';
    return SEASON_LABEL[s.season_tab] || 'COLLECTION';
  }
  function storyBox(g) {
    const cards = g.styles.map(c => STYLES[c]);
    const first = cards[0];
    const isIconic = first.material === 'ICONIC';
    const info = STORIES[g.story];
    const tags = [...new Set(cards.flatMap(c => c.seasons || []))];
    const eyebrow = info && info.eyebrow ? info.eyebrow : (isIconic ? 'ICONIC · ' + [...new Set(cards.map(c => c.plan))].join(' · ') : (tags.length > 1 ? tags.join(' · ') + ' COLLECTION' : seasonLabel(first)));
    const points = info && info.plain && info.bullets && info.bullets.length
      ? `<div class="story-plain">${info.bullets.map(b => `<p>${b}</p>`).join('')}</div>`
      : info && info.bullets && info.bullets.length
      ? `<ul class="story-points">${info.bullets.map(b => `<li>${b}</li>`).join('')}</ul>`
      : (isIconic ? '<div class="story-plain">시즌에 관계없이 상시 판매되는 아이코닉 상품입니다.</div>' : '');
    return `
    <div class="story-box" data-box="${attr(g.story)}">
      <div class="sb-head">
        <div class="sb-eyebrow">${eyebrow}</div>
        <div class="sb-title">${g.story}</div>
        ${points ? `<div class="sb-desc">${points}</div>` : ''}
      </div>
      <div class="sb-cards">${cards.map(c => renderCard(c)).join('')}</div>
    </div>`;
  }

  // ---------------- 나열 / 탭 ----------------
  function seasonMonthRank(mo) { const n = parseInt(mo, 10); return n === 12 ? -1 : n; }
  function monthKeys(material) {
    const obj = TREE[material] || {};
    if (material === 'ICONIC') return Object.keys(obj);
    return Object.keys(obj).sort((a, b) => material === 'COLLECTION_SS27' ? seasonMonthRank(a) - seasonMonthRank(b) : a - b);
  }
  // 출고월/주차 구분 없이 전부 나열하되 순서는 출고 순(월 > 주차). 컬렉션은 같은 스토리를 박스 하나로 합치고, 아이코닉은 기획명별로 나눈다.
  function collectStories() {
    const order = ['COLLECTION', 'COLLECTION_SS27', 'ICONIC', 'APPAREL'];
    const mats = globalSearch() ? Object.keys(TREE).sort((a, b) => order.indexOf(a) - order.indexOf(b)) : [state.material];
    return mats.flatMap(collectStoriesOf);
  }
  function collectStoriesOf(material) {
    const obj = TREE[material] || {};
    const isIconic = material === 'ICONIC';
    const boxes = [], byStory = {};
    monthKeys(material).forEach(mo => {
      const data = filterMonth(obj[mo]);
      const weekKeys = Object.keys(data);
      if (!isIconic) weekKeys.sort((a, b) => a - b);
      weekKeys.forEach(wk => data[wk].stories.forEach(g => {
        if (!isIconic && byStory[g.story]) { byStory[g.story].styles = byStory[g.story].styles.concat(g.styles); return; }
        const box = { story: g.story, styles: g.styles.slice(), category: mo };
        boxes.push(box);
        if (!isIconic) byStory[g.story] = box;
      }));
    });
    if (state.story) { for (let i = boxes.length - 1; i >= 0; i--) if (boxes[i].story !== state.story) boxes.splice(i, 1); }
    boxes.forEach(b => { b.styles = sortStyleCodes(b.styles); });
    if (isIconic && state.grp !== 'ALL') boxes.forEach(b => { const n = c => (STYLES[c].colors.filter(x => x.cgroup === CG_OF[state.grp]).length); b.styles.sort((x, y) => n(y) - n(x)); });  // 스토리 안 기본 정렬(모자 > 가방 > 액세서리 > 그 외, 클로슈 > 버킷 > 보터, 발주 많은 순)
    if (!isIconic) { const isAp = b => b.styles.length && STYLES[b.styles[0]].plan === '의류'; return boxes.filter(b => !isAp(b)).concat(boxes.filter(isAp)); }
    return boxes;
  }
  // ---------------- 출고월 '전체' = 월별 맵판(이미지+상품명만, 그룹 단위로 이어서 나열) ----------------
  const mapOn = () => state.sub === 'products' && !state.story && !globalSearch() && (state.material === 'ICONIC' ? (state.plan === 'ALL' || state.grp === '단종') : state.month === 'ALL' && state.view === 'map');
  const viewTog = () => state.sub === 'products' && !state.story && !globalSearch() && state.material !== 'ICONIC' && state.month === 'ALL';
  const moLabel = mo => mo === '99' ? '출고월 미정' : parseInt(mo, 10) + '월 출고';
  // 그룹명: 기본은 스토리명. group_names.json(빌드 시 반영) < admin이 이 브라우저에서 고친 값
  const GN_KEY = 'dg_group_names';
  const gnLocal = () => { try { return JSON.parse(localStorage.getItem(GN_KEY) || '{}'); } catch (e) { return {}; } };
  const groupName = st => { const l = gnLocal(); return l[st] || (window.GROUP_NAMES || {})[st] || st; };
  const isAdmin = () => rmViewer() === 'ALL';
  function mapTile(s, g, first, tone, badge) {
    const hero = s.plan === '의류' ? s.image : ((s.colors.find(c => c.image) || {}).image);
    const ic = s.material === 'ICONIC';
    const dots = ic ? [] : s.colors.filter(c => c.image);
    const dh = dots.slice(0, 7).map(c => `<button type="button" class="map-dot" data-img="${attr(c.image)}" title="${attr(c.color_kr || c.color_code)}" aria-label="${attr(c.color_kr || c.color_code)}" style="background:${c.swatch || '#ddd'}"></button>`).join('') + (dots.length > 7 ? `<span class="map-more">+${dots.length - 7}</span>` : '');
    const dd = ic ? iconicDots(s) : (dh ? { dots: dh, pop: '' } : null);
    return `<div class="map-tile t${tone}${first ? ' first' : ''}" data-story="${attr(g ? g.story : '')}" data-code="${s.item_code}">
      <div class="map-open"><div class="map-imgbox"><div class="map-img">${hero ? `<img src="${attr(hero)}" alt="${attr(s.name_sjg)}" loading="lazy">` : '<div class="noimg"></div>'}${badge ? `<span class="map-badge">${badge} 중단 예정</span>` : ''}${dd ? `<span class="map-dots">${dd.dots}</span>` : ''}</div>${dd && dd.pop ? dd.pop : ''}</div>
      <div class="map-name">${esc(s.name_sjg)}</div></div></div>`;
  }
  // 아이코닉 컬러칩(컬러가 많음): 대표 4개 + '+N' → 누르면 코어 / NEW 시즌 / 구 시즌으로 묶인 전체 컬러 팝업. 사진 있는 컬러만 누르면 썸네일 교체
  const colorBg = (s, c) => (s.material === 'ICONIC' ? ((window.REF_COLORS || {})[c.color_code] || c.swatch) : c.swatch) || '#ddd';
  function iconicDots(s) {
    const cgs = cgGroups(s.colors) || [{ label: '', colors: s.colors }];
    const flat = cgs.flatMap(g => g.colors);
    if (!flat.length) return null;
    const one = c => `<button type="button" class="map-dot${c.image ? '' : ' off'}"${c.image ? ` data-img="${attr(c.image)}"` : ''} title="${attr(c.color_code)}" aria-label="${attr(c.color_code)}" style="background:${colorBg(s, c)}"></button>`;
    const dots = flat.slice(0, 4).map(one).join('') + (flat.length > 4 ? `<button type="button" class="map-morebtn" aria-label="컬러 전체 보기">+${flat.length - 4}</button>` : '');
    const pop = flat.length > 4 ? `<div class="map-pop" hidden>${cgs.map(g => `<div class="map-pgrp">${g.label ? `<span class="map-plabel">${g.label === 'NEW 시즌' ? 'NEW' : g.label}</span>` : ''}${g.colors.map(c => `<span class="map-pchip${c.image ? ' has-img' : ' off'}"${c.image ? ` data-img="${attr(c.image)}"` : ''}><i style="background:${colorBg(s, c)}"></i>${esc(c.color_code)}</span>`).join('')}</div>`).join('')}</div>` : '';
    return { dots, pop };
  }
  function renderIconicMap() {
    const groups = [], by = {};
    Object.keys(TREE.ICONIC || {}).forEach(cat => { const data = filterMonth(TREE.ICONIC[cat]); Object.keys(data).forEach(wk => data[wk].stories.forEach(g => {
      if (by[g.story]) by[g.story].styles = by[g.story].styles.concat(g.styles); else { by[g.story] = { story: g.story, styles: g.styles.slice() }; groups.push(by[g.story]); }
    })); });
    groups.sort((a, b) => (a.story === '중단 스타일') - (b.story === '중단 스타일'));
    groups.forEach(g => { const seen = new Set(); g.styles = g.styles.filter(c => { const n = STYLES[c].name_sjg; if (seen.has(n)) return false; seen.add(n); return true; }); });
    if (!groups.length) return '';
    return `<section class="map-month"><div class="map-grid">${groups.map((g, gi) => `<div class="map-group" style="--n:${g.styles.length}"><div class="map-ghead" title="${attr(groupName(g.story))}"><span class="map-gname">${esc(groupName(g.story))}</span></div>${g.styles.map((c, i) => mapTile(STYLES[c], g, i === 0, gi % 2)).join('')}</div>`).join('')}</div></section>`;
  }
  // 단종 예정 구분: 그룹명·설명 없이 한 상자에 썸네일+품명만, AW27/AW28 중단 예정 딱지(이 화면에서만)
  function renderDisc() {
    const byName = {};
    Object.values(STYLES).forEach(s => { if (s.material === 'ICONIC' && DISC_MAP.has(s.name_sjg) && matches(s) && !byName[s.name_sjg]) byName[s.name_sjg] = s; });
    const list = DISC.map(d => byName[d[0]]).filter(Boolean);
    if (!list.length) return '';
    return `<section class="map-month map-disc"><div class="map-grid"><div class="map-group" style="--n:${list.length}"><div class="map-ghead"><span class="map-gname">AW27-SS28 중단 예정 스타일</span></div>${list.map(s => mapTile(s, null, false, 0, DISC_MAP.get(s.name_sjg))).join('')}</div></div></section>`;
  }
  function renderMap() {
    const obj = TREE[state.material] || {};
    return monthKeys(state.material).map(mo => {
      const data = filterMonth(obj[mo]), groups = [], by = {};
      Object.keys(data).sort((a, b) => a - b).forEach(wk => data[wk].stories.forEach(g => {
        if (by[g.story]) by[g.story].styles = by[g.story].styles.concat(g.styles); else { by[g.story] = { story: g.story, styles: g.styles.slice() }; groups.push(by[g.story]); }
      }));
      if (!groups.length) return '';
      groups.forEach(g => { g.styles = sortStyleCodes(g.styles); });
      const ap = g => STYLES[g.styles[0]].plan === '의류' ? 1 : 0;   // 월 안: 모자·가방·액세서리 그룹 → 의류 그룹 순, 각각 큰 그룹부터(한 줄에 여러 그룹이 빈칸 없이 들어가게)
      groups.sort((x, y) => ap(x) - ap(y) || y.styles.length - x.styles.length);
      return `<section class="map-month"><h3 class="map-mo">${moLabel(mo)}</h3><div class="map-grid">${groups.map((g, gi) => `<div class="map-group" style="--n:${g.styles.length}"><div class="map-ghead" title="${attr(groupName(g.story))}"><span class="map-gname">${esc(groupName(g.story))}</span>${isAdmin() ? `<button type="button" class="map-gedit" data-gedit="${attr(g.story)}" aria-label="그룹명 수정">✎</button>` : ''}</div>${g.styles.map((c, i) => mapTile(STYLES[c], g, i === 0, gi % 2)).join('')}</div>`).join('')}</div></section>`;
    }).join('');
  }
  function renderStories() {
    const bar = (state.story || state.color) ? `<div class="map-bar">${state.story ? `<button type="button" class="map-back" data-mapback="1">${state.material === 'ICONIC' ? '← 전체 보기' : '← 월별 전체 보기'}</button><span class="map-cur">그룹 · ${esc(groupName(state.story))}</span>` : ''}${state.color ? `<button type="button" class="map-colorbar" data-colorclear="1"><span class="tc-dot" style="background:${state.color.hex}"></span>${esc(state.color.name)} ✕</button>` : ''}</div>` : '';
    let body;
    if (mapOn()) body = (state.material === 'ICONIC' ? (state.grp === '단종' ? renderDisc() : renderIconicMap()) : renderMap()) || '<div class="empty">해당 조건의 상품이 없습니다.</div>';
    else { const boxes = collectStories(); body = boxes.length ? boxes.map(storyBox).join('') : '<div class="empty">해당 조건의 상품이 없습니다.</div>'; }
    const nloc = Object.keys(gnLocal()).length;
    const exp = mapOn() && isAdmin() ? `<div class="map-bar"><button type="button" class="map-back" data-gexport="1">그룹명 JSON 복사${nloc ? ' · 이 브라우저에서 바꾼 ' + nloc + '건' : ''}</button><span class="map-cur">✎로 그룹명을 고친 뒤 복사해서 전달하면 전체 매장에 반영됩니다</span></div>` : '';
    const tog = viewTog() ? `<div class="map-bar"><span class="view-tog" role="group" aria-label="보기 방식"><button type="button" data-view="map" class="${state.view === 'map' ? 'on' : ''}">미니맵</button><button type="button" data-view="list" class="${state.view === 'list' ? 'on' : ''}">그룹별 목록</button></span></div>` : '';
    document.getElementById('catStories').innerHTML = tog + exp + bar + body;
  }
  document.addEventListener('click', e => { if (!e.target.closest('.map-pop, .map-morebtn')) document.querySelectorAll('.map-pop').forEach(x => { x.hidden = true; }); });
  // 맵판 상호작용: 컬러 점 = 그 컬러 사진으로 교체 / 그림·이름 = 해당 그룹 열기 / (admin) ✎ = 그룹명 수정
  document.getElementById('catStories').addEventListener('click', e => {
    const vb = e.target.closest('[data-view]');
    if (vb) { state.view = vb.dataset.view; try { localStorage.setItem('dg_view', state.view); } catch (x) {} renderAll(); return; }
    const pchip = e.target.closest('.map-pchip');
    if (pchip) { if (pchip.dataset.img) { const t = pchip.closest('.map-tile'); t.querySelector('.map-img img').src = pchip.dataset.img; t.querySelectorAll('.map-pchip').forEach(d => d.classList.toggle('on', d === pchip)); } return; }
    const more = e.target.closest('.map-morebtn');
    if (more) {
      const pop = more.closest('.map-tile').querySelector('.map-pop'), was = pop.hidden;
      document.querySelectorAll('.map-pop').forEach(x => { x.hidden = true; });
      if (was) { pop.hidden = false; pop.style.left = '0'; pop.style.right = 'auto'; const r = pop.getBoundingClientRect(); if (r.right > innerWidth - 8) { pop.style.left = 'auto'; pop.style.right = '0'; } }
      return;
    }
    if (e.target.closest('.map-pop')) return;
    const dot = e.target.closest('.map-dot');
    if (dot && !dot.dataset.img) return;
    if (dot) { const t = dot.closest('.map-tile'); t.querySelector('.map-img img').src = dot.dataset.img; t.querySelectorAll('.map-dot').forEach(d => d.classList.toggle('on', d === dot)); return; }
    const ed = e.target.closest('[data-gedit]');
    if (ed) {
      const st = ed.dataset.gedit, v = prompt('맵에 표시할 그룹명 (비우면 원래 이름으로)', groupName(st));
      if (v === null) return;
      const l = gnLocal(); if (v.trim() && v.trim() !== st) l[st] = v.trim(); else delete l[st];
      try { localStorage.setItem(GN_KEY, JSON.stringify(l)); } catch (x) {}
      renderAll(); return;
    }
    if (e.target.closest('[data-gexport]')) {
      const txt = JSON.stringify(Object.assign({}, window.GROUP_NAMES || {}, gnLocal()), null, 1);
      (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => alert('그룹명 JSON을 복사했습니다. Claude에게 붙여넣고 "그룹명 반영해줘"라고 하면 모든 매장에 적용됩니다.'), () => prompt('복사해서 전달하세요', txt));
      return;
    }
    if (e.target.closest('[data-mapback]')) { state.story = null; renderAll(); return; }
    if (e.target.closest('[data-colorclear]')) { state.color = null; renderAll(); return; }
    const tile = e.target.closest('.map-open');
    if (tile && tile.closest('.map-disc')) { openDetailProduct(tile.closest('.map-tile').dataset.code); return; }
    if (tile) { state.story = tile.closest('.map-tile').dataset.story; renderAll(); window.scrollTo(0, 0); }
  });

  const MATERIAL_LABELS = { COLLECTION: 'AW26', COLLECTION_SS27: 'SS27', ICONIC: 'ICONIC', APPAREL: '의류' };
  function renderMaterialTabs() {
    const order = ['COLLECTION', 'COLLECTION_SS27', 'ICONIC', 'APPAREL'];
    const materials = Object.keys(TREE).sort((a, b) => order.indexOf(a) - order.indexOf(b));
    if (!state.material) state.material = TREE.COLLECTION_SS27 ? 'COLLECTION_SS27' : materials[0];
    const el = document.getElementById('catMaterialTabs');
    el.innerHTML = materials.map(m => {
      let n = 0;
      eachStyle(m, s => { if (matches(s)) n++; });
      return `<button data-mat="${m}" class="${m === state.material && !globalSearch() ? 'active' : ''}">${MATERIAL_LABELS[m] || m}</button>`;
    }).join('');
    el.querySelectorAll('button').forEach(b => b.onclick = () => {
      if (globalSearch()) { state.search = ''; document.getElementById('catSearch').value = ''; }
      state.material = b.dataset.mat; state.sub = 'products'; state.plan = 'ALL'; state.body = 'ALL'; state.attr = 'ALL'; state.month = 'ALL'; state.grp = 'ALL'; state.ch = 'ALL'; state.color = null; state.story = null; renderAll();
    });
  }


  // ---------------- 내부 리마크: admin = 전체 / 김수용 = 의류 리마크만 (그 외·로그인 없음 = 안 보임). 화면에서만 제어하는 수준(로그인 게이트와 동일) ----------------
  const REMARK_SCOPES = { '김수용': ['apparel'] };
  const RM_CLS = { '확인 필요': 'chk', '업데이트 필요': 'upd', '오류 수정': 'err' };
  const RM = { list: [], by: {}, all: false, type: 'ALL', scope: 'ALL' };
  function rmViewer() {
    try {
      const t = JSON.parse(localStorage.getItem('dg_auth_v1') || 'null');
      if (!t || !(t.exp > Date.now())) return null;
      const users = window.USERS || (window.parent && window.parent.USERS) || [];
      const u = users.find(x => x.code === t.code && x.hash === t.h);
      if (!u) return null;
      return u.role === 'admin' ? 'ALL' : (REMARK_SCOPES[u.code] || null);
    } catch (e) { return null; }
  }
  const rmItems = x => (x.items || []).map(c => STYLES[c]).filter(Boolean);
  const rmBadge = code => {
    const n = (RM.by[code] || []).filter(x => x.badge !== false).length;
    return n ? `<span class="rm-badge" title="내부 리마크 ${n}건">!</span>` : '';
  };
  window.catRemarkHtml = code => {
    const a = RM.by[code] || [];
    if (!a.length) return '';
    return `<div class="rm-box"><div class="rm-title">내부 리마크 <small>${RM.all ? 'admin' : '의류 담당'}만 보임</small></div>${a.map(x => `<div class="rm-row ${RM_CLS[x.type]}"><span class="rm-pill">${x.type}</span><span>${esc(x.text)}</span></div>`).join('')}</div>`;
  };
  const rmPanel = document.createElement('div');
  rmPanel.className = 'rm-panel'; rmPanel.hidden = true;
  document.body.appendChild(rmPanel);
  function rmRender() {
    const list = RM.list.filter(x => (RM.type === 'ALL' || x.type === RM.type) && (RM.scope === 'ALL' || x.scope === RM.scope));
    const chip = (k, v, l) => `<button type="button" class="fchip${RM[k] === v ? ' active' : ''}" data-rk="${k}" data-rv="${v}">${l}</button>`;
    const cnt = t => RM.list.filter(x => x.type === t).length;
    const row = x => {
      const items = rmItems(x);
      const links = items.length ? `<div class="rm-links">${items.slice(0, 8).map(s => `<button type="button" class="rm-link" data-open="${s.item_code}">${esc(s.name_sjg)}</button>`).join('')}${items.length > 8 ? `<span class="rm-more">외 ${items.length - 8}개</span>` : ''}</div>` : '';
      return `<div class="rm-row ${RM_CLS[x.type]}"><span class="rm-pill">${x.type}</span><div class="rm-body"><div>${esc(x.text)}${x.scope === 'general' ? ' <small>(전체)</small>' : ''}</div>${links}</div></div>`;
    };
    rmPanel.innerHTML = `<div class="rm-sheet"><div class="rm-head"><b>내부 리마크 ${RM.list.length}건</b><button type="button" class="rm-x" aria-label="닫기">×</button></div>
      <div class="fchips">${chip('type', 'ALL', '전체')}${['확인 필요', '업데이트 필요', '오류 수정'].map(t => chip('type', t, `${t} ${cnt(t)}`)).join('')}</div>
      ${RM.all ? `<div class="fchips">${chip('scope', 'ALL', '전체')}${chip('scope', 'apparel', '의류')}${chip('scope', 'general', '그 외')}</div>` : ''}
      <div class="rm-list">${list.map(row).join('') || '<div class="empty">해당 리마크가 없습니다.</div>'}</div></div>`;
  }
  rmPanel.addEventListener('click', e => {
    const k = e.target.closest('[data-rk]'), o = e.target.closest('[data-open]');
    if (k) { RM[k.dataset.rk] = k.dataset.rv; rmRender(); }
    else if (o) { rmPanel.hidden = true; openDetailProduct(o.dataset.open); }
    else if (e.target.closest('.rm-x') || e.target === rmPanel) rmPanel.hidden = true;
  });
  function rmLoad() {
    const sc = rmViewer();
    if (!sc) return;
    fetch('remarks.json', { cache: 'no-store' }).then(r => r.ok ? r.json() : []).then(list => {
      RM.all = sc === 'ALL';
      RM.list = list.filter(x => RM.all || sc.includes(x.scope));
      RM.by = {};
      RM.list.forEach(x => (x.items || []).forEach(c => { (RM.by[c] = RM.by[c] || []).push(x); }));
      const b = document.getElementById('catRemarkBtn');
      if (b) { b.hidden = !RM.list.length; b.innerHTML = `리마크 <b>${RM.list.length}</b>건`; b.onclick = () => { rmRender(); rmPanel.hidden = false; }; }
      if (ready) renderAll();
    }).catch(() => {});
  }
  rmLoad();

  // ---------------- SS27 탭 전용: 마우스 커서 오른쪽 아래에 딸기·나비 장식 (마우스가 있는 화면만, 터치 기기는 해당 없음) ----------------
  const berry = (() => {
    if (!window.matchMedia || !matchMedia('(hover: hover) and (pointer: fine)').matches) return null;
    const el = document.createElement('img');
    el.src = 'guide-img/berry-butterfly.png'; el.alt = ''; el.className = 'cursor-berry'; el.hidden = true;
    document.body.appendChild(el);
    let x = 0, y = 0, raf = 0, on = false;
    const draw = () => { raf = 0; el.style.transform = `translate(${x + 8}px, ${y + 15}px)`; };
    document.addEventListener('mousemove', e => { x = e.clientX; y = e.clientY; if (!raf) raf = requestAnimationFrame(draw); if (on) el.style.opacity = 1; }, { passive: true });
    document.documentElement.addEventListener('mouseleave', () => { el.style.opacity = 0; });
    return { set(v) { on = v; el.hidden = !v; el.style.opacity = 0; } };
  })();

  // ---------------- 사진 확대 보기 ----------------
  let lbSet = [], lbIdx = 0;
  const lb = document.createElement('div');
  lb.className = 'cat-lb'; lb.hidden = true;
  lb.innerHTML = '<button type="button" class="lb-x" aria-label="닫기">×</button><button type="button" class="lb-nav lb-prev" aria-label="이전 사진">‹</button><img alt=""><button type="button" class="lb-nav lb-next" aria-label="다음 사진">›</button><div class="lb-cap" hidden></div>';
  document.body.appendChild(lb);
  const lbImg = lb.querySelector('img'), lbCap = lb.querySelector('.lb-cap');
  function lbShow(i) {
    if (!lbSet.length) return;
    lbIdx = (i + lbSet.length) % lbSet.length;
    lbImg.src = lbSet[lbIdx].full;
    const cap = [lbSet[lbIdx].label, lbSet.length > 1 ? `${lbIdx + 1} / ${lbSet.length}` : ''].filter(Boolean).join('   ');
    lbCap.textContent = cap; lbCap.hidden = !cap;
    lb.querySelectorAll('.lb-nav').forEach(b => b.hidden = lbSet.length < 2);
    lb.hidden = false; document.body.classList.add('lb-open');
  }
  function lbClose() { lb.hidden = true; lbImg.removeAttribute('src'); document.body.classList.remove('lb-open'); }
  lb.addEventListener('click', e => {
    if (lb._swiped) return;
    if (e.target.closest('.lb-prev')) lbShow(lbIdx - 1);
    else if (e.target.closest('.lb-next')) lbShow(lbIdx + 1);
    else lbClose();      // 바깥 · 사진 · × 어디를 눌러도 닫힘(이전/다음 제외)
  });
  document.addEventListener('keydown', e => {
    if (lb.hidden) return;
    if (e.key === 'Escape') lbClose(); else if (e.key === 'ArrowLeft') lbShow(lbIdx - 1); else if (e.key === 'ArrowRight') lbShow(lbIdx + 1);
  });
  // 상품 상세 사진: 누르면 확대, 좌우로 다른 컬러 사진으로 넘어감(화살표·방향키·스와이프)
  document.getElementById('dview-product').addEventListener('click', e => {
    const img = e.target.closest('.gallery-list-item img, .product-gallery .cell img');
    if (!img) return;
    const st = detailState && detailState.product ? STYLES[detailState.product] : null;
    const all = [...document.querySelectorAll('#dview-product .gallery-list-item img, #dview-product .product-gallery .cell img')];
    lbSet = all.map(im => {
      const code = (im.parentElement.querySelector('.tag') || {}).textContent || '';
      const c = st && st.colors.find(x => x.color_code === code);
      return { full: im.currentSrc || im.src, label: code ? code + (c && c.color_kr ? ' · ' + c.color_kr : '') : '' };
    });
    lbShow(all.indexOf(img));
  });
  let lbTouchX = null;
  lb.addEventListener('touchstart', e => { lbTouchX = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
  lb.addEventListener('touchend', e => {
    if (lbTouchX == null) return;
    const dx = e.changedTouches[0].clientX - lbTouchX; lbTouchX = null;
    if (Math.abs(dx) > 50 && lbSet.length > 1) { lbShow(lbIdx + (dx < 0 ? 1 : -1)); lb._swiped = true; setTimeout(() => { lb._swiped = false; }, 350); }
  });
  document.getElementById('catTheme').addEventListener('click', e => {
    const sc = e.target.closest('[data-sc]');
    if (sc) { const g = guideOf(); const c = g && (g.colors || [])[parseInt(sc.dataset.sc, 10)]; if (c) { state.color = c; state.sub = 'products'; state.plan = 'ALL'; state.body = 'ALL'; state.attr = 'ALL'; state.month = 'ALL'; state.story = null; renderAll(); window.scrollTo(0, 0); } return; }
    const b = e.target.closest('[data-lb]'); if (b) lbShow(parseInt(b.dataset.lb, 10));
  });

  // ---------------- 시즌 가이드: 시즌 테마 / 상품 / 룩북 (SEASON_GUIDE에 자료가 있는 시즌만) ----------------
  const GUIDE_KEY = { COLLECTION: 'AW26', COLLECTION_SS27: 'SS27' };
  const SUBS = [['theme', '시즌 테마'], ['products', '상품'], ['look', '룩북']];
  function guideOf() {
    const k = GUIDE_KEY[state.material], G = window.SEASON_GUIDE || {};
    return !globalSearch() && k && G[k] ? Object.assign({ key: k }, G[k]) : null;
  }
  function renderSubTabs(g) {
    const el = document.getElementById('catSubTabs');
    el.hidden = !g;
    if (!g) return;
    let n = 0; eachStyle(state.material, s => { if (matches(s)) n++; });
    el.innerHTML = SUBS.map(([k, l]) => `<button data-sub="${k}" class="${state.sub === k ? 'active' : ''}">${l}</button>`).join('');
    el.querySelectorAll('button').forEach(b => b.onclick = () => { state.sub = b.dataset.sub; renderAll(); window.scrollTo(0, 0); });
  }
  function renderGuidePages(g) {
    const th = document.getElementById('catTheme'), lk = document.getElementById('catLook');
    th.hidden = !g || state.sub !== 'theme'; lk.hidden = !g || state.sub !== 'look';
    if (!g) return;
    const T = g.theme || {}, L = (g.look && g.look.images) || [];
    const hero = T.image ? { thumb: T.image, full: T.imageFull || T.image } : null;
    lbSet = [hero].concat(T.refs || []).filter(Boolean);
    const off = hero ? 1 : 0;
    th.innerHTML = `<article class="theme${hero ? ' has-img' : ''}"><div class="theme-media">${hero ? `<button type="button" class="theme-hero" data-lb="0" aria-label="사진 크게 보기"><img src="${attr(hero.thumb)}" alt="${attr(T.title)}"></button>` : ''}` +
      `${(T.refs || []).length ? `<div class="theme-refs">${T.refs.map((r, i) => `<button type="button" class="theme-ref" data-lb="${i + off}" aria-label="참고 사진 ${i + 1} 크게 보기"><img src="${attr(r.thumb)}" alt="" loading="lazy"></button>`).join('')}</div>` : ''}</div>` +
      `<div class="theme-text"><h2 class="theme-title">${esc(T.title)}</h2><p class="theme-lead">${esc(T.lead)}</p>${(T.paragraphs || []).map(p => `<p>${esc(p)}</p>`).join('')}${(g.colors || []).length ? `<div class="theme-colors"><div class="tc-label">SEASON COLOR</div><div class="tc-row">${g.colors.map((c, i) => `<button type="button" class="tc-chip" data-sc="${i}" title="${attr(c.name)} 상품 보기"><span class="tc-dot" style="background:${c.hex}"></span><span class="tc-name">${esc(c.name)}</span></button>`).join('')}</div></div>` : ''}</div></article>`;
    if (lookbookOf(g.key)) { renderLookbook(lk, g.key); return; }
    lk.innerHTML = L.length ? `<div class="look-grid">${L.map(src => `<figure class="look-item"><img src="${attr(src)}" alt="" loading="lazy"></figure>`).join('')}</div>` : '<div class="empty">룩북은 준비 중입니다.</div>';
  }


  // ---------------- 룩북 아카이브(AW26): 이미지만 격자(웹 4 / 태블릿 3 / 모바일 2) → 누르면 그 착장 상세 페이지(큰 사진 + 아이템 목록) → 아이템을 누르면 상품 상세 ----------------
  const lookbookOf = k => { const L = (window.LOOKBOOK || {})[k]; return L && L.looks && L.looks.length ? L : null; };
  const lkBest = c => c && ((c.gallery && c.gallery[0]) || c.image);   // 목록 타일: 고화질(상세용 900px) 우선, 없으면 작은 이미지
  const lkItemImg = (s, color) => { if (!s) return null; const c = color && s.colors.find(x => x.color_code === color && x.image); return c ? lkBest(c) : (s.plan === '의류' ? s.image : lkBest(s.colors.find(x => x.image))); };
  let lkKey = null, lkIdx = 0;
  const LK_TYPE = {"AW26:1":"CITY","AW26:2":"WEEKEND","AW26:3":"CITY","AW26:4":"WEEKEND","AW26:5":"WEEKEND","AW26:6":"WEEKEND","AW26:7":"CITY","AW26:8":"CITY","AW26:9":"CITY","AW26:10":"CITY","AW26:12":"CITY","AW26:13":"CITY","AW26:14":"WEEKEND","AW26:15":"CITY","AW26:16":"WEEKEND","AW26:17":"WEEKEND","AW26:18":"WEEKEND","AW26:19":"WEEKEND","AW26:20":"CITY","AW26:21":"WEEKEND","AW26:22":"CITY","AW26:23":"WEEKEND","AW26:24":"CITY","AW26:25":"ELEVATED","AW26:26":"ELEVATED","AW26:27":"CITY","AW26:28":"WEEKEND","AW26:29":"WEEKEND","AW26:30":"WEEKEND","AW26:31":"CITY","AW26:32":"CITY","SS27:1":"CITY","SS27:2":"CITY","SS27:3":"WEEKEND","SS27:4":"WEEKEND","SS27:5":"WEEKEND","SS27:6":"WEEKEND","SS27:7":"WEEKEND","SS27:8":"CITY","SS27:9":"CITY","SS27:10":"CITY","SS27:11":"WEEKEND","SS27:12":"WEEKEND","SS27:13":"CITY","SS27:14":"VACANCE","SS27:15":"CITY","SS27:16":"WEEKEND","SS27:17":"WEEKEND","SS27:18":"CITY","SS27:19":"CITY","SS27:20":"CITY","SS27:21":"WEEKEND","SS27:22":"CITY","SS27:23":"ELEVATED","SS27:24":"ELEVATED","SS27:25":"CITY","SS27:26":"CITY","SS27:27":"ELEVATED","SS27:28":"CITY","SS27:29":"WEEKEND","SS27:30":"VACANCE","SS27:31":"CITY","SS27:32":"VACANCE","SS27:33":"VACANCE","SS27:34":"WEEKEND","SS27:35":"VACANCE","SS27:36":"VACANCE","SS27:37":"WEEKEND","SS27:38":"CITY","SS27:39":"WEEKEND","SS27:40":"WEEKEND"};   // 룩북 무드 구분 (엑셀 기준)
  const LK_TYPES = ['WEEKEND', 'ELEVATED', 'CITY', 'VACANCE'], lkFilter = {};
  const lkOk = (k, l) => !lkFilter[k] || LK_TYPE[k + ':' + l.no] === lkFilter[k];
  const LK_RANK = { '아우터': 0, '드레스': 1, '상의': 2, '하의': 3 };   // ALL 보기: 의류 출고 순서(아우터>원피스>상의>하의) 기준, 같은 순위는 저장된 순서 유지
  const lkRank = l => Math.min(9, ...l.items.map(it => LK_RANK[it.grp] ?? 9));
  const lkList = k => { const ls = lookbookOf(k).looks, ix = ls.map((l, i) => i).filter(i => lkOk(k, ls[i])); return lkFilter[k] ? ix : ix.sort((a, b) => lkRank(ls[a]) - lkRank(ls[b]) || a - b); };
  const lkNum = (k, i) => { const ls = lookbookOf(k).looks; return ls.map((l, j) => j).sort((a, b) => lkRank(ls[a]) - lkRank(ls[b]) || a - b).indexOf(i) + 1; };   // 표시용 룩 번호 = ALL 보기 순번 (l.no는 착장 데이터 키라 그대로)
  const lkStep = (d, from) => { const ix = lkList(lkKey), q = ix.indexOf(from == null ? lkIdx : from) + d; return q >= 0 && q < ix.length ? ix[q] : -1; };

  // ---------------- 룩북 아이템 편집: ADMIN·김수용만. 저장 = 구글 시트(Apps Script). LK_API 비면 이 브라우저(localStorage)에만 저장 ----------------
  const LK_API = 'https://script.google.com/macros/s/AKfycbzfNTr_tU2NK-blzl84lpD7CiKrCQWtivi7cB4riFP8F5euZD0kbeIRuMZ250Yy0GDy/exec';   // ponytail: 배포한 Apps Script /exec URL을 여기에 (apps-script/lookbook_Code.gs 참고). 키 없이 공개 — 필요하면 토큰 추가
  const LK_GROUPS = ['모자', '아우터', '상의', '하의', '드레스', '가방', '액세서리'];
  function lkCanEdit() {
    try {
      const t = JSON.parse(localStorage.getItem('dg_auth_v1') || 'null');
      if (!t || !(t.exp > Date.now())) return false;
      const u = (window.USERS || (window.parent && window.parent.USERS) || []).find(x => x.code === t.code && x.hash === t.h);
      return !!u && (u.role === 'admin' || u.code === '김수용');
    } catch (e) { return false; }
  }
  function lkGuessGrp(code) {
    const c = code.replace(/^ICONIC_/, '');
    if (/^H..H/.test(c)) return '모자'; if (/^H..B/.test(c)) return '가방'; if (/^H..A/.test(c)) return '액세서리';
    const k = c.slice(4, 6);
    return { JK: '아우터', CT: '아우터', CD: '아우터', PC: '아우터', VT: '아우터', PD: '아우터', JT: '상의', NT: '상의', SH: '상의', WT: '상의', WP: '하의', WS: '하의', NP: '하의', NS: '하의', WD: '드레스', ND: '드레스' }[k] || '액세서리';
  }
  const lkLocal = () => { try { return JSON.parse(localStorage.getItem('lk_items_v1') || '{}'); } catch (e) { return {}; } };
  function lkApply(map) {   // map: {"SS27:3":[{grp,code,color?}]}
    Object.keys(map || {}).forEach(k => { const [season, no] = k.split(':'), L = (window.LOOKBOOK || {})[season]; const l = L && L.looks.find(x => String(x.no) === no); if (l && Array.isArray(map[k])) l.items = map[k].filter(it => STYLES[it.code]); });
  }
  // 룩 순서: 기존 Apps Script 그대로 쓰려고 "SEASON:9NN"(NN=조각번호) 키에 룩 번호를 12개씩 끊어 저장 (code="3,1,2,...")
  function lkApplyOrder(map) {
    Object.keys(window.LOOKBOOK || {}).forEach(season => {
      const L = window.LOOKBOOK[season]; if (!L || !L.looks) return;
      const ks = Object.keys(map || {}).filter(k => k.indexOf(season + ':') === 0 && /^9[0-9][0-9]$/.test(k.split(':')[1])).sort();
      if (!ks.length) return;
      if (!L.orig) L.orig = L.looks.slice();
      const ord = []; ks.forEach(k => (map[k] || []).forEach(it => String(it.code).split(',').forEach(n => n && ord.push(n))));
      const pos = n => { const i = ord.indexOf(String(n)); return i < 0 ? 1e6 : i; };
      L.looks = L.orig.slice().sort((a, b) => pos(a.no) - pos(b.no));   // 정렬은 안정 정렬: 목록에 없는 룩은 원래 순서로 뒤에
    });
  }
  const lkRefresh = () => { if (lkEl && lkEl.isConnected && lkKey && !lkSorting) renderLookbook(lkEl, lkKey); };
  lkApply(lkLocal()); lkApplyOrder(lkLocal());
  if (LK_API) fetch(LK_API, { cache: 'no-store' }).then(r => r.json()).then(m => { lkApply(m); lkApplyOrder(m); lkRefresh(); if (lkKey && !document.getElementById('lkView').hidden) openLook(lkIdx); }).catch(() => {});
  function lkPut(key, items) {
    if (LK_API) return fetch(LK_API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ key, items }) }).then(r => r.json()).then(r => { if (!r.ok) throw new Error(r.error || 'fail'); });
    const m = lkLocal(); m[key] = items; localStorage.setItem('lk_items_v1', JSON.stringify(m)); return Promise.resolve();
  }
  function lkSave(l, items) { l.items = items; return lkPut(lkKey + ':' + l.no, items); }
  let lkEl = null, lkSorting = false, lkOrderTimer = 0;
  function lkSaveOrder() {
    clearTimeout(lkOrderTimer);
    lkOrderTimer = setTimeout(() => {
      const nos = lookbookOf(lkKey).looks.map(l => l.no), season = lkKey, hint = lkEl && lkEl.querySelector('.lk-sorthint');
      const jobs = []; for (let i = 0; i * 12 < nos.length; i++) jobs.push(lkPut(season + ':' + (900 + i), [{ grp: '순서', code: nos.slice(i * 12, i * 12 + 12).join(',') }]));
      Promise.all(jobs).then(() => { if (hint) hint.textContent = '순서가 저장되었습니다.'; }).catch(() => { if (hint) hint.textContent = '순서 저장에 실패했습니다. 다시 옮겨 주세요.'; });
    }, 700);
  }
  function lkEdit() {
    const l = lookbookOf(lkKey).looks[lkIdx];
    let items = l.items.map(x => ({ grp: x.grp, code: x.code, color: x.color }));
    const el = lkOverlay(), box = document.createElement('div'); box.className = 'lk-edit';
    const draw = (res) => {
      box.innerHTML = `<div class="lk-edit-in"><b>LOOK ${lkNum(lkKey, lkIdx)} 아이템 편집</b>${LK_API ? '' : '<small> (서버 미연동: 이 브라우저에만 저장)</small>'}
        <div class="lk-edit-list">${items.map((it, n) => `<div class="lk-edit-row"><select data-n="${n}">${LK_GROUPS.map(g => `<option${g === it.grp ? ' selected' : ''}>${g}</option>`).join('')}</select><select class="lk-edit-col" data-c="${n}"><option value="">대표 컬러</option>${((STYLES[it.code] || {}).colors || []).map(c => `<option value="${attr(c.color_code)}"${c.color_code === it.color ? ' selected' : ''}>${esc(c.color_code + (c.color_kr ? ' ' + c.color_kr : ''))}</option>`).join('')}</select><span>${esc(STYLES[it.code] ? STYLES[it.code].name_kr : it.code)} <small>${esc(it.code.replace(/^ICONIC_.*/, 'ICONIC'))}</small></span><button type="button" data-del="${n}">✕</button></div>`).join('') || '<small>아이템 없음</small>'}</div>
        <input type="search" id="lkq" placeholder="상품명 또는 품번으로 검색해 추가" autocomplete="off" value="${attr(res ? res.q : '')}">
        <div class="lk-edit-res">${res ? res.list.map(c => `<button type="button" data-add="${attr(c)}">${esc(STYLES[c].name_kr)} <small>${esc(c.replace(/^ICONIC_.*/, 'ICONIC'))}</small></button>`).join('') || '<small>검색 결과 없음</small>' : ''}</div>
        <div class="lk-edit-act"><button type="button" data-x="cancel">취소</button><button type="button" data-x="save" class="pri">저장</button></div></div>`;
      const q = box.querySelector('#lkq'); if (res) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
    };
    box.onchange = e => { const t = e.target; if (t.matches('select[data-n]')) items[+t.dataset.n].grp = t.value; else if (t.matches('select[data-c]')) { const it = items[+t.dataset.c]; if (t.value) it.color = t.value; else delete it.color; } };
    box.oninput = e => { if (e.target.id !== 'lkq') return; const q = e.target.value.trim().toLowerCase().replace(/[\s-]/g, ''); draw({ q: e.target.value, list: q.length < 2 ? [] : Object.keys(STYLES).filter(c => [c, STYLES[c].name_kr, STYLES[c].name_sjg].some(v => v && String(v).toLowerCase().replace(/[\s-]/g, '').includes(q))).slice(0, 8) }); };
    box.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.del != null) { items.splice(+b.dataset.del, 1); draw(); }
      else if (b.dataset.add) { items.push({ grp: lkGuessGrp(b.dataset.add), code: b.dataset.add }); draw(); }
      else if (b.dataset.x === 'cancel') box.remove();
      else if (b.dataset.x === 'save') { b.disabled = true; lkSave(l, items).then(() => { box.remove(); openLook(lkIdx); }).catch(() => { b.disabled = false; alert('저장에 실패했습니다. 잠시 후 다시 시도해 주세요.'); }); }
    };
    draw(); el.appendChild(box);
  }
  function renderLookbook(lk, key) {
    lkKey = key; lkEl = lk;
    const looks = lookbookOf(key).looks, can = lkCanEdit();
    const types = LK_TYPES.filter(t => looks.some(l => LK_TYPE[key + ':' + l.no] === t)), cur = lkFilter[key] || '';
    if (cur && !types.includes(cur)) lkFilter[key] = '';
    const fbar = types.length ? `<div class="lk-filter">${['', ...types].map(t => `<button type="button" data-f="${t}" class="${(lkFilter[key] || '') === t ? 'on' : ''}">${t || 'ALL'}</button>`).join('')}</div>` : '';
    lk.innerHTML = `${fbar}${looks.some(l => l.items.length) ? '<p class="lk-hint">모델컷을 누르면 착장 정보를 확인할 수 있습니다.</p>' : ''}${can && lkFilter[key] ? `<div class="lk-sortbar"><button type="button" class="lk-sortbtn">${lkSorting ? '순서 편집 완료' : '순서 편집'}</button><span class="lk-sorthint">${lkSorting ? '룩을 끌어서 원하는 위치에 놓으세요.' : ''}</span></div>` : ''}<div class="lk-grid${lkSorting ? ' sorting' : ''}">${lkList(key).map(i => { const l = looks[i]; return `<button type="button" class="lk-card" data-i="${i}" ${lkSorting ? 'draggable="true"' : ''} aria-label="룩 ${lkNum(key, i)} 보기"><span class="lk-img">${l.thumb ? `<img src="${attr(l.thumb)}" alt="" loading="lazy" draggable="false">` : ''}</span><span class="lk-no">LOOK ${lkNum(key, i)}</span></button>`; }).join('')}</div>`;
    lk.querySelectorAll('.lk-filter button').forEach(b => b.onclick = () => { lkFilter[key] = b.dataset.f; lkSorting = false; renderLookbook(lk, key); });
    lk.querySelectorAll('.lk-card').forEach(b => b.onclick = () => { if (!lkSorting) openLook(+b.dataset.i); });
    const sb = lk.querySelector('.lk-sortbtn'); if (sb) sb.onclick = () => { lkSorting = !lkSorting; renderLookbook(lk, key); };
    if (!lkSorting) return;
    let from = -1;
    lk.querySelectorAll('.lk-card').forEach(b => {
      b.ondragstart = e => { from = +b.dataset.i; b.classList.add('drag'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', String(from)); } catch (x) {} };
      b.ondragend = () => b.classList.remove('drag');
      b.ondragover = e => { e.preventDefault(); lk.querySelectorAll('.over').forEach(x => x.classList.remove('over')); b.classList.add('over'); };
      b.ondrop = e => {
        e.preventDefault(); const to = +b.dataset.i; if (from < 0 || from === to) return;
        const L = lookbookOf(key); L.looks.splice(to, 0, L.looks.splice(from, 1)[0]); from = -1;
        const y = window.scrollY; renderLookbook(lk, key); window.scrollTo(0, y);
        const h = lk.querySelector('.lk-sorthint'); if (h) h.textContent = '저장 중…'; lkSaveOrder();
      };
    });
  }
  function lkOverlay() {
    let el = document.getElementById('lkView');
    if (el) return el;
    el = document.createElement('div'); el.id = 'lkView'; el.className = 'lk-view'; el.hidden = true;
    document.body.appendChild(el);
    el.addEventListener('click', e => {
      const a = e.target.closest('[data-act]'); if (!a) return;
      const act = a.dataset.act;
      if (act === 'close') closeLook();
      else if (act === 'prev') openLook(lkStep(-1));
      else if (act === 'next') openLook(lkStep(1));
      else if (act === 'item') openDetailProduct(a.dataset.code);
      else if (act === 'edit') lkEdit();
      else if (act === 'sprev' || act === 'snext') { const st = el.querySelector('.lk-strip'); if (st) st.scrollBy({ left: (act === 'snext' ? 1 : -1) * st.clientWidth, behavior: 'smooth' }); }
    });
    document.addEventListener('keydown', e => {
      if (el.hidden || document.getElementById('detail-overlay').classList.contains('active')) return;
      if (e.key === 'Escape') closeLook(); else if (e.key === 'ArrowLeft') openLook(lkStep(-1)); else if (e.key === 'ArrowRight') openLook(lkStep(1));
    });
    window.addEventListener('popstate', () => { if (!el.hidden && !(history.state && history.state.lk != null)) hideLook(); });   // 브라우저 뒤로가기 = 룩북 목록으로
    return el;
  }
  function openLook(i) {
    const looks = lookbookOf(lkKey).looks;
    if (i < 0 || i >= looks.length) return;
    const el = lkOverlay(), wasOpen = !el.hidden;
    lkIdx = i;
    const l = looks[i], groups = [];
    const LK_ORDER = ['모자', '아우터', '드레스', '상의', '하의', '가방', '액세서리'], lkRank = g => { const r = LK_ORDER.indexOf(g); return r < 0 ? 99 : r; };
    l.items = l.items.slice().sort((x, y) => lkRank(x.grp) - lkRank(y.grp));   // 모자 > 아우터 > 원피스 > 상의 > 하의 > 가방 > 액세서리(같은 분류는 기존 순서 유지)
    l.items.forEach(it => { let g = groups.find(x => x.grp === it.grp); if (!g) groups.push(g = { grp: it.grp, items: [] }); g.items.push(it); });
    el.innerHTML = `
      <div class="lk-top"><button type="button" class="lk-back" data-act="close" aria-label="룩북 목록으로">←</button>
        ${lkCanEdit() ? '<button type="button" class="lk-editbtn" data-act="edit">편집</button>' : ''}<div class="lk-nav"><button type="button" data-act="prev" aria-label="이전 룩" ${lkStep(-1, i) < 0 ? 'disabled' : ''}>‹</button><button type="button" data-act="next" aria-label="다음 룩" ${lkStep(1, i) < 0 ? 'disabled' : ''}>›</button></div></div>
      <div class="lk-body${l.items.length ? '' : ' no-items'}">
        <div class="lk-photo">${(l.gallery && l.gallery.length > 1) ? `<div class="lk-strip">${l.gallery.map((u, k) => `<img class="lk-main" src="${attr(u)}" alt="" ${k ? 'loading="lazy"' : ''}>`).join('')}</div><span class="lk-count">1 / ${l.gallery.length}</span><button type="button" class="lk-sp" data-act="sprev" aria-label="이전 사진">‹</button><button type="button" class="lk-sn" data-act="snext" aria-label="다음 사진">›</button>` : l.image ? `<img class="lk-main" src="${attr(l.image)}" alt="">` : ''}</div>
        <div class="lk-items" style="--n:${l.items.length};--cols:${l.items.length <= 4 ? 2 : 3}">${l.items.map(it => { const s = STYLES[it.code]; if (!s) return ''; const im = lkItemImg(s, it.color);
          return `<button type="button" class="lk-item" data-act="item" data-code="${attr(it.code)}"><span class="lk-thumb">${im ? `<img src="${attr(im)}" alt="" loading="lazy">` : ''}</span>${it.q ? '<span class="lk-q" title="컬러 추정(확인 필요)">?</span>' : ''}<span class="lk-info"><b>${esc(s.name_kr || s.name_sjg)}</b><i>${esc(it.grp)}</i></span></button>`; }).join('')}</div>
      </div>`;
    const st = el.querySelector('.lk-strip');
    if (st) st.addEventListener('scroll', () => { const k = Math.round(st.scrollLeft / st.clientWidth), c = el.querySelector('.lk-count'); if (c) c.textContent = (k + 1) + ' / ' + st.children.length; const pv = el.querySelector('.lk-sp'), nx = el.querySelector('.lk-sn'); if (pv) pv.hidden = k === 0; if (nx) nx.hidden = k === st.children.length - 1; }, { passive: true });
    { const pv = el.querySelector('.lk-sp'); if (pv) pv.hidden = true; }
    el.hidden = false; document.body.classList.add('lk-open'); el.scrollTop = 0;
    try { if (wasOpen) history.replaceState({ lk: i }, '', location.href); else history.pushState({ lk: i }, '', location.href); } catch (e) {}
  }
  function hideLook() { const el = document.getElementById('lkView'); if (el) el.hidden = true; document.body.classList.remove('lk-open'); }
  function closeLook() { if (history.state && history.state.lk != null) history.back(); else hideLook(); }

  function renderAll() {
    ready = true; renderMaterialTabs();
    if (berry) berry.set(state.material === 'COLLECTION_SS27');
    const g = guideOf(), onProducts = !g || state.sub === 'products';
    renderSubTabs(g); renderGuidePages(g);
    renderFilters(); renderStories();
    const pb = document.getElementById('catPdf');   // PDF 다운: 켜 둔 탭(시즌)의 미리 만든 PDF
    if (pb) { const k = { COLLECTION: 'AW26', COLLECTION_SS27: 'SS27', ICONIC: 'ICONIC' }[state.material]; pb.hidden = !k; if (k) { pb.href = 'pdf/' + k + '.pdf'; pb.setAttribute('download', '상품설명집_' + k + '.pdf'); } }
    document.getElementById('catStories').hidden = !onProducts;
    const fl = document.querySelector('.filters'); if (fl && window.CATALOG_GLOBAL_SEARCH) fl.hidden = !onProducts;
    // 전체 검색 중에는 필터 칩만 숨기고 검색창은 그대로 둔다(검색창이 .filters 안에 있어 통째로 숨기면 사라짐)
    ['catPlanRow', 'catChRow', 'catFilters'].forEach(id => { const e = document.getElementById(id); if (e) e.hidden = !!window.CATALOG_GLOBAL_SEARCH && globalSearch(); });
    const cnt = document.getElementById('catSearchCount');
    if (cnt) cnt.textContent = '';
  }
  document.getElementById('catSearch').oninput = e => { state.search = e.target.value; renderAll(); };

  // ---------------- PDF용 인쇄 화면(?print=AW26|SS27|ICONIC): A4 가로, 그룹 단위 줄넘김, 한 줄 3장 ----------------
  const PRINT = new URLSearchParams(location.search).get('print');
  const PRINT_MAT = { AW26: 'COLLECTION', SS27: 'COLLECTION_SS27', ICONIC: 'ICONIC' };
  function printHero(s) { return s.plan === '의류' ? s.image : ((s.colors.find(c => c.image) || {}).image); }
  function printDesc(s) {
    const d = Array.isArray(s.desc) ? s.desc : String(s.desc || '').split('\n');
    return d.map(x => String(x).trim()).filter(x => x && x.toUpperCase() !== 'TBD');
  }
  function printCard(s, iconic) {
    const img = printHero(s);
    const kv = (k, v) => `<tr><th>${k}</th><td>${v}</td></tr>`;
    let colorBlock = '';
    if (iconic) {
      const cgs = cgGroups(s.colors) || [{ label: '', colors: s.colors }];
      colorBlock = `<div class="pc-cg">${cgs.map(g => `<div class="pc-cgl${g.label === '구 시즌' ? ' old' : ''}">${g.label ? `<span class="pc-cgn">${g.label === 'NEW 시즌' ? 'NEW' : g.label}</span>` : ''}${g.colors.map(c => `<span class="pc-chip"><i style="background:${colorBg(s, c)}"></i>${esc(c.color_code)}</span>`).join('')}</div>`).join('')}</div>`;
    } else {
      const qs = s.colors.map(c => Number(c.order) || 0), tot = qs.reduce((a, b) => a + b, 0);
      colorBlock = `<table class="pc-qty"><tr><th>컬러</th>${s.colors.map(c => `<td><i style="background:${c.swatch || '#ddd'}"></i>${esc(c.color_code)}</td>`).join('')}<th>TOTAL</th></tr>` +
        `<tr><th>수량</th>${qs.map(q => `<td>${q ? fmtNum(q) : '-'}</td>`).join('')}<td class="tot">${tot ? fmtNum(tot) : '-'}</td></tr></table>`;
    }
    const mix = s.material_full || s.material_main || '';
    const desc = printDesc(s);
    return `<div class="pc${iconic ? ' ic' : ''}">
      <div class="pc-h"><b>${esc(s.name_sjg)}</b><span>${esc(s.name_kr || '')}</span></div>
      <div class="pc-b"><div class="pc-img">${img ? `<img src="${attr(img)}" alt="">` : ''}</div>
        <table class="pc-kv">${kv('품번', esc(s.display_code && s.display_code !== 'None' ? s.display_code : s.item_code))}${kv('사이즈', esc((s.sizes || []).join('/')))}${iconic ? '' : kv('출고일', s.ship_date ? mmdd(s.ship_date) : '-')}<tr class="pr-price"><th>가격</th><td>${rrpDisplay(s)}</td></tr></table></div>
      ${colorBlock}
      ${iconic ? '' : `<div class="pc-mix"><b>혼용</b>${esc(mix)}</div><ul class="pc-desc">${desc.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`}
    </div>`;
  }
  function printRows(cards) {
    const rows = [];
    for (let i = 0; i < cards.length; i += 3) rows.push(`<div class="pr">${cards.slice(i, i + 3).join('')}</div>`);
    return rows;
  }
  function printGroup(label, tag, cards) {
    const rows = printRows(cards);
    return `<section class="pg"><div class="pgwrap"><div class="pg-h"><b>${esc(label)}</b>${tag ? `<span>${esc(tag)}</span>` : ''}</div>${rows[0] || ''}</div>${rows.slice(1).join('')}</section>`;
  }
  function renderPrint() {
    const mat = PRINT_MAT[PRINT];
    if (!mat) return;
    state.material = mat;
    const iconic = mat === 'ICONIC';
    let html = '';
    if (iconic) {
      const groups = [], by = {};
      Object.keys(TREE.ICONIC || {}).forEach(cat => { const data = filterMonth(TREE.ICONIC[cat]); Object.keys(data).forEach(wk => data[wk].stories.forEach(g => {
        if (by[g.story]) by[g.story].styles = by[g.story].styles.concat(g.styles); else { by[g.story] = { story: g.story, styles: g.styles.slice() }; groups.push(by[g.story]); }
      })); });
      groups.sort((a, b) => (a.story === '중단 스타일') - (b.story === '중단 스타일'));
      groups.forEach(g => { const seen = new Set(); g.styles = g.styles.filter(c => { const n = STYLES[c].name_sjg; if (seen.has(n)) return false; seen.add(n); return true; }); });
      html = groups.map(g => printGroup(groupName(g.story), '', g.styles.map(c => printCard(STYLES[c], true)))).join('');
    } else {
      const obj = TREE[mat] || {}, plain = [], apparel = [];   // 모자·가방·액세서리 전체(출고 순) → 의류 전체(출고 순)
      monthKeys(mat).forEach(mo => {
        const data = filterMonth(obj[mo]), groups = [], by = {};
        Object.keys(data).sort((a, b) => a - b).forEach(wk => data[wk].stories.forEach(g => {
          if (by[g.story]) by[g.story].styles = by[g.story].styles.concat(g.styles); else { by[g.story] = { story: g.story, styles: g.styles.slice() }; groups.push(by[g.story]); }
        }));
        groups.forEach(g => { g.styles = sortStyleCodes(g.styles); g.mo = mo; (STYLES[g.styles[0]].plan === '의류' ? apparel : plain).push(g); });
      });
      html = plain.concat(apparel).map(g => printGroup(groupName(g.story), moLabel(g.mo), g.styles.map(c => printCard(STYLES[c], false)))).join('');
    }
    document.body.classList.add('print-mode');
    const doc = document.createElement('div');
    doc.id = 'printDoc';
    doc.innerHTML = `<div class="pd-title">${esc(MATERIAL_LABELS[mat] || mat)} 상품 설명집</div>` + html;
    document.body.appendChild(doc);
    // 설명이 칸을 넘으면 마지막 줄부터 통째로 덜어낸다(반쯤 잘린 줄이 안 생기게)
    doc.querySelectorAll('.pc-desc').forEach(ul => { let cut = false; while (ul.scrollHeight > ul.clientHeight + 1 && ul.children.length > 1) { ul.lastElementChild.remove(); cut = true; } if (cut) ul.lastElementChild.textContent += ' …'; });
  }

  // ---------------- 바깥에서 호출 ----------------
  function materialOfStyle(s) { return s.material === 'APPAREL' ? 'APPAREL' : s.material === 'ICONIC' ? 'ICONIC' : (s.season_tab === 'SS27' ? 'COLLECTION_SS27' : 'COLLECTION'); }
  function materialOfStory(name) {
    return Object.keys(TREE).find(m => Object.values(TREE[m]).some(weeks => Object.values(weeks).some(w => w.stories.some(g => g.story === name))));
  }
  window.catalogShow = () => { if (PRINT) { renderPrint(); return; } if (!ready) renderAll(); };
  // MAP에서 스토리/상품을 눌렀을 때: 설명집 탭이 보이는 상태에서 호출 — 스토리는 해당 박스로 스크롤, 상품은 상세 화면 열기
  window.catalogLand = (kind, value) => {
    if (kind === 'product' && STYLES[value]) {
      state.material = materialOfStyle(STYLES[value]); state.sub = 'products'; state.plan = 'ALL'; state.body = 'ALL'; state.attr = 'ALL'; state.month = 'ALL'; state.grp = 'ALL'; state.ch = 'ALL'; state.color = null; state.story = null;
      renderAll();
      openDetailProduct(value);
    } else if (kind === 'story') {
      const m = materialOfStory(value);
      if (!m) { window.catalogShow(); return; }
      state.material = m; state.sub = 'products'; state.plan = 'ALL'; state.body = 'ALL'; state.attr = 'ALL'; state.month = 'ALL'; state.grp = 'ALL'; state.ch = 'ALL'; state.color = null; state.story = null;
      renderAll();
      const box = [...document.querySelectorAll('#catStories .story-box')].find(b => b.dataset.box === value);
      if (box) { box.scrollIntoView({ block: 'start' }); box.classList.add('flash'); setTimeout(() => box.classList.remove('flash'), 2200); }
    }
  };
})();

// 맨 위로 버튼(우측 하단): 조금 내려가면 나타남
(function () {
  const b = document.createElement('button');
  b.type = 'button'; b.id = 'toTop'; b.setAttribute('aria-label', '맨 위로'); b.hidden = true; b.textContent = '↑';
  b.onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' });
  document.body.appendChild(b);
  const upd = () => { b.hidden = window.scrollY < 400; };
  window.addEventListener('scroll', upd, { passive: true }); upd();
})();
