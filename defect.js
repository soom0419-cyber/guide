// 불량 가이드: 구분(카테고리) 탭 → 왼쪽 정사각 사진(하단에 이슈명) / 오른쪽 수선증 작성 예시(캔버스로 생성).
// admin 로그인: 사진 추가·삭제, 사진별 구분/항목명 수정 (저장: 구글 시트 + 드라이브 Apps Script, DG_API가 비면 이 브라우저에만 저장)
(function () {
  'use strict';
  var P = document.getElementById('panel-defect');
  if (!P || !window.DG_BASE || !window.DG_CATS) return;
  var DG_API = '';   // ponytail: Apps Script 배포 후 /exec URL을 여기에 (_build/apps-script_defect.gs)
  var CATS = window.DG_CATS, OV_LS = 'dg_defect_v1', KEY_LS = 'dg_edit_key';

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function canEdit() {
    try {
      var t = JSON.parse(localStorage.getItem('dg_auth_v1') || 'null');
      if (!t || !(t.exp > Date.now())) return false;
      var u = (window.USERS || []).find(function (x) { return x.code === t.code && x.hash === t.h; });
      return !!u && u.role === 'admin';
    } catch (e) { return false; }
  }
  var catOf = function (n) { return CATS.find(function (c) { return c.n === n; }) || CATS[0]; };

  // ---- 데이터: 기본(DG_BASE) + 서버/로컬 행(rows: id → {cat,issue,img,del}) ----
  var rows = {};
  try { rows = JSON.parse(localStorage.getItem(OV_LS) || '{}'); } catch (e) {}
  function items() {
    var out = [];
    window.DG_BASE.forEach(function (b) {
      var r = rows[b.id] || {};
      if (r.del) return;
      out.push({ id: b.id, cat: r.cat || b.cat, issue: r.issue || b.issue, img: b.img });
    });
    Object.keys(rows).filter(function (k) { return k.charAt(0) === 'u' && rows[k].img && !rows[k].del; })
      .sort().forEach(function (k) { out.push({ id: k, cat: rows[k].cat, issue: rows[k].issue, img: rows[k].img }); });
    return out;
  }
  function tilesOf(n) {   // 같은 항목명은 붙여서(처음 나온 순서), 그 안에서는 등록 순서
    var list = items().filter(function (i) { return i.cat === n; }), order = [], out = [];
    list.forEach(function (i) { if (order.indexOf(i.issue) < 0) order.push(i.issue); });
    order.forEach(function (t) { list.forEach(function (i) { if (i.issue === t) out.push(i); }); });
    return out;
  }
  function issuesOf(n) { var o = []; items().filter(function (i) { return i.cat === n; }).forEach(function (i) { if (o.indexOf(i.issue) < 0) o.push(i.issue); }); return o; }
  function saveLocal() { try { localStorage.setItem(OV_LS, JSON.stringify(rows)); } catch (e) {} }

  function post(body, retry) {
    if (!DG_API) return Promise.reject(new Error('noapi'));
    body.key = localStorage.getItem(KEY_LS) || '';
    return fetch(DG_API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); })
      .then(function (r) {
        if (!r.ok && r.error === 'key' && !retry) {
          var k = window.prompt('편집 키를 입력하세요 (Apps Script에 설정한 값)');
          if (!k) throw new Error('key'); localStorage.setItem(KEY_LS, k); return post(body, true);
        }
        if (!r.ok) { if (r.error === 'key') localStorage.removeItem(KEY_LS); throw new Error(r.error || 'fail'); }
        return r;
      });
  }
  function setRow(id, patch) {
    rows[id] = Object.assign({}, rows[id] || {}, patch);
    saveLocal();
    return DG_API ? post({ op: 'set', id: id, cat: rows[id].cat, issue: rows[id].issue, del: rows[id].del ? 1 : 0 }) : Promise.resolve();
  }

  // ---- 수선증 예시(캔버스): 빈 수선증 위에 고객명·접수내용을 써서 만든다 ----
  var slipCache = {}, blankImg = null;
  function blank() {
    if (blankImg) return blankImg;
    blankImg = new Promise(function (ok, no) { var im = new Image(); im.onload = function () { ok(im); }; im.onerror = no; im.src = 'guide-img/slip-blank.webp'; });
    return blankImg;
  }
  function slip(cat, issue) {
    var key = cat + '|' + issue; if (slipCache[key]) return slipCache[key];
    return slipCache[key] = Promise.all([blank(), document.fonts && document.fonts.load ? document.fonts.load('700 52px "IBM Plex Sans KR"') : 0]).then(function (a) {
      var S = 1.6, im = a[0], c = document.createElement('canvas'); c.width = Math.round(im.width * S); c.height = Math.round(im.height * S);
      var g = c.getContext('2d'); g.drawImage(im, 0, 0, c.width, c.height);
      var px = g.getImageData(300 * S, 800 * S, 1, 1).data; g.fillStyle = 'rgb(' + px[0] + ',' + px[1] + ',' + px[2] + ')'; g.fillRect(76 * S, 646 * S, 136 * S, 30 * S);
      var font = function (sz) { return '700 ' + sz * S + 'px "IBM Plex Sans KR","Malgun Gothic","Noto Sans KR",sans-serif'; };
      g.fillStyle = '#000'; g.textBaseline = 'top'; g.font = font(38); g.fillText('크레딧불량', 205 * S, 398 * S);
      var fit = function (t) { var sz = 52; g.font = font(sz); while (sz > 22 && g.measureText(t).width > 750 * S) { sz -= 2; g.font = font(sz); } };
      var l1 = cat.n + '. ' + cat.name; fit(l1); g.fillText(l1, 100 * S, 670 * S); fit(issue); g.fillText(issue, 100 * S, 744 * S);
      g.strokeStyle = '#e80000'; g.lineWidth = 6 * S; g.strokeRect(192 * S, 386 * S, 272 * S, 68 * S); g.strokeRect(64 * S, 636 * S, 804 * S, 492 * S);
      return c.toDataURL('image/jpeg', 0.85);
    });
  }

  // ---- 화면 ----
  P.classList.add('dg-host');
  var box = document.createElement('div'); box.className = 'dg';
  box.innerHTML = '<div class="dg-tabs" role="tablist">' + CATS.map(function (c) { return '<button type="button" class="dg-tab" role="tab" data-g="' + c.n + '">' + c.n + '. ' + esc(c.name) + '</button>'; }).join('') + '</div><div class="dg-body"></div>';
  P.insertBefore(box, P.firstChild);
  [].slice.call(P.children).forEach(function (c) { if (c !== box) c.classList.add('dg-old'); });
  var body = box.querySelector('.dg-body');
  var lb = document.createElement('div'); lb.className = 'dg-lb'; lb.innerHTML = '<img alt="">'; document.body.appendChild(lb);
  lb.addEventListener('click', function () { lb.classList.remove('on'); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { lb.classList.remove('on'); closeDlg(); } });
  function zoom(src) { lb.firstChild.src = src; lb.classList.add('on'); }

  var cur = 1, sel = 0, edit = false, tok = 0;
  function showSlip() {
    var list = tilesOf(cur), t = list[sel], r = body.querySelector('.dg-right'), my = ++tok;
    [].slice.call(body.querySelectorAll('.dg-tile')).forEach(function (b, i) { b.classList.toggle('on', i === sel); });
    if (!t) { r.innerHTML = ''; return; }
    slip(catOf(cur), t.issue).then(function (u) {
      if (my !== tok) return;
      r.innerHTML = '<button type="button" class="dg-slip" data-z="' + u + '"><img src="' + u + '" alt="' + esc(cur + '. ' + catOf(cur).name + ' ' + t.issue) + ' 수선증 작성 예시"><span class="dg-scap">수선증 작성 예시 · ' + esc(cur + '. ' + catOf(cur).name) + ' / ' + esc(t.issue) + '</span></button>';
    });
  }
  function render(n, keepSel) {
    cur = n; if (!keepSel) sel = 0;
    var c = catOf(n), list = tilesOf(n); if (sel >= list.length) sel = 0;
    [].slice.call(box.querySelectorAll('.dg-tab')).forEach(function (b) { b.setAttribute('aria-selected', +b.getAttribute('data-g') === n ? 'true' : 'false'); });
    var ed = canEdit();
    body.innerHTML = '<div class="dg-head"><span class="dg-big">' + n + '</span><h3>' + esc(c.name) + '</h3><span class="dg-en">' + esc(c.en) + '</span>' + (ed ? '<button type="button" class="dg-editbtn' + (edit ? ' on' : '') + '" data-act="toggle">' + (edit ? '편집 끝내기' : '편집') + '</button>' : '') + '</div>'
      + '<p class="dg-hint">' + (edit && ed ? '사진의 ✎로 구분·항목명을 고치고 ✕로 삭제합니다. 맨 끝 칸에서 사진을 추가합니다.' : '사진을 누르면 오른쪽에 해당 불량의 수선증 작성 예시가 나옵니다. 선택한 사진을 한 번 더 누르면 크게 볼 수 있습니다.') + '</p>'
      + '<div class="dg-main"><div class="dg-grid">' + list.map(function (t, k) {
        return '<div class="dg-tile" tabindex="0" data-k="' + k + '"><span class="dg-sq' + (t.img ? '' : ' none') + '">' + (t.img ? '<img src="' + esc(t.img) + '" alt="' + esc(t.issue) + '" loading="lazy">' : '사진 예정') + '</span><span class="dg-cap">' + esc(t.issue) + '</span>'
          + (edit && ed ? '<span class="dg-tools"><button type="button" data-act="edit" data-id="' + t.id + '" aria-label="수정">✎</button><button type="button" data-act="del" data-id="' + t.id + '" aria-label="삭제">✕</button></span>' : '') + '</div>';
      }).join('') + (edit && ed ? '<button type="button" class="dg-addtile" data-act="add"><span>＋</span>사진 추가</button>' : '') + '</div><div class="dg-right"></div></div>';
    showSlip();
  }

  // ---- 편집 대화상자 ----
  var dlg = null;
  function closeDlg() { if (dlg) { dlg.remove(); dlg = null; } }
  function dialog(opts) {   // opts: {title, id?, cat, issue, files?:true}
    closeDlg();
    dlg = document.createElement('div'); dlg.className = 'dg-dlg';
    dlg.innerHTML = '<div class="dg-dlg-in" role="dialog" aria-modal="true"><b>' + esc(opts.title) + '</b>'
      + (opts.files ? '<label>사진 (여러 장 가능)<input type="file" id="dg-f" accept="image/*" multiple></label>' : '')
      + '<label>구분<select id="dg-c">' + CATS.map(function (c) { return '<option value="' + c.n + '"' + (c.n === opts.cat ? ' selected' : '') + '>' + c.n + '. ' + esc(c.name) + '</option>'; }).join('') + '</select></label>'
      + '<label>항목명 (목록에서 고르거나 새로 입력)<input type="text" id="dg-i" list="dg-dl" value="' + esc(opts.issue || '') + '" autocomplete="off" maxlength="40"></label><datalist id="dg-dl"></datalist>'
      + '<p class="dg-msg" id="dg-m"></p><div class="dg-dlg-act"><button type="button" data-d="cancel">취소</button><button type="button" data-d="ok" class="pri">저장</button></div></div>';
    document.body.appendChild(dlg);
    var sc = dlg.querySelector('#dg-c'), dl = dlg.querySelector('#dg-dl');
    var fill = function () { dl.innerHTML = issuesOf(+sc.value).map(function (t) { return '<option value="' + esc(t) + '">'; }).join(''); };
    sc.onchange = fill; fill();
    dlg.addEventListener('click', function (e) {
      var d = e.target.getAttribute && e.target.getAttribute('data-d');
      if (d === 'cancel' || e.target === dlg) return closeDlg();
      if (d === 'ok') opts.ok(+sc.value, dlg.querySelector('#dg-i').value.trim(), dlg.querySelector('#dg-f'), dlg.querySelector('#dg-m'), e.target);
    });
  }
  function shrink(file) {   // 긴 변 1400px JPEG로 줄여 base64 반환
    return new Promise(function (ok, no) {
      var im = new Image(), u = URL.createObjectURL(file);
      im.onload = function () {
        var k = Math.min(1, 1400 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', 0.82).split(',')[1]);
      };
      im.onerror = function () { no(new Error('img')); }; im.src = u;
    });
  }
  function doEdit(id) {
    var t = items().find(function (i) { return i.id === id; }); if (!t) return;
    dialog({ title: '구분·항목명 수정', cat: t.cat, issue: t.issue, ok: function (cat, issue, f, msg, btn) {
      if (!issue) { msg.textContent = '항목명을 입력해 주세요.'; return; }
      btn.disabled = true; msg.textContent = '저장 중…';
      setRow(id, { cat: cat, issue: issue }).then(function () { closeDlg(); render(cur, true); }).catch(function () { btn.disabled = false; msg.textContent = '저장에 실패했습니다. 잠시 후 다시 시도해 주세요.'; });
    } });
  }
  function doDel(id) {
    var t = items().find(function (i) { return i.id === id; }); if (!t) return;
    if (!window.confirm('이 사진을 삭제할까요?\n' + catOf(t.cat).name + ' / ' + t.issue)) return;
    var p = id.charAt(0) === 'u' ? (delete rows[id], saveLocal(), DG_API ? post({ op: 'del', id: id }) : Promise.resolve()) : setRow(id, { del: 1 });
    p.then(function () { render(cur); }).catch(function () { window.alert('삭제에 실패했습니다. 잠시 후 다시 시도해 주세요.'); render(cur); });
  }
  function doAdd() {
    if (!DG_API) { window.alert('사진 추가는 저장 서버(Apps Script) 연동 후 사용할 수 있습니다.'); return; }
    dialog({ title: '사진 추가', files: true, cat: cur, issue: '', ok: function (cat, issue, f, msg, btn) {
      var files = [].slice.call(f.files || []);
      if (!files.length) { msg.textContent = '사진을 선택해 주세요.'; return; }
      if (!issue) { msg.textContent = '항목명을 입력해 주세요.'; return; }
      btn.disabled = true; var n = 0;
      files.reduce(function (p, file) {
        return p.then(function () { msg.textContent = '업로드 중… (' + (++n) + '/' + files.length + ')'; return shrink(file); })
          .then(function (b64) { return post({ op: 'add', name: file.name, data: b64, cat: cat, issue: issue }); })
          .then(function (r) { rows[r.row.id] = r.row; saveLocal(); });
      }, Promise.resolve()).then(function () { closeDlg(); cur = cat; render(cat); })
        .catch(function () { btn.disabled = false; msg.textContent = '업로드에 실패했습니다. 사진 크기나 연결을 확인해 주세요.'; });
    } });
  }

  box.addEventListener('click', function (e) {
    var a = e.target.closest('[data-act]');
    if (a) {
      var act = a.getAttribute('data-act');
      if (act === 'toggle') { edit = !edit; render(cur, true); } else if (act === 'edit') doEdit(a.getAttribute('data-id')); else if (act === 'del') doDel(a.getAttribute('data-id')); else if (act === 'add') doAdd();
      return;
    }
    var tb = e.target.closest('.dg-tab'); if (tb) { render(+tb.getAttribute('data-g')); return; }
    var z = e.target.closest('.dg-slip'); if (z) { zoom(z.getAttribute('data-z')); return; }
    var t = e.target.closest('.dg-tile'); if (!t) return;
    var k = +t.getAttribute('data-k');
    if (k === sel) { var im = t.querySelector('img'); if (im && !edit) zoom(im.src); return; }
    sel = k; showSlip();
    if (window.matchMedia('(max-width:820px)').matches) body.querySelector('.dg-right').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
  box.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('dg-tile')) { e.preventDefault(); e.target.click(); } });

  render(1);
  if (DG_API) fetch(DG_API, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (m) {
    if (m && m.rows) { rows = m.rows; saveLocal(); if (!dlg) render(cur, true); }
  }).catch(function () {});
})();
