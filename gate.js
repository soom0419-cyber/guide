(function () {
  var KEY = 'dg_auth_v1';
  var DAYS = 30;

  var gate = document.getElementById('gate');
  var app = document.getElementById('app');
  var form = document.getElementById('gate-form');
  var codeInput = document.getElementById('gate-code');
  var pwInput = document.getElementById('gate-pw');
  var errBox = document.getElementById('gate-error');
  var btn = document.getElementById('gate-btn');
  var who = document.getElementById('who');
  var adminBtn = document.getElementById('admin-btn');
  var logoutBtn = document.getElementById('logout-btn');
  var modal = document.getElementById('admin-modal');
  var list = document.getElementById('admin-list');
  var closeBtn = document.getElementById('admin-close');

  function users() { return window.USERS || []; }
  function find(code) {
    var all = users();
    for (var i = 0; i < all.length; i++) if (all[i].code === code) return all[i];
    return null;
  }

  function hexToBytes(h) {
    var out = new Uint8Array(h.length / 2);
    for (var i = 0; i < out.length; i++) out[i] = parseInt(h.substr(i * 2, 2), 16);
    return out;
  }
  function bytesToHex(buf) {
    var a = new Uint8Array(buf), s = '';
    for (var i = 0; i < a.length; i++) s += ('0' + a[i].toString(16)).slice(-2);
    return s;
  }

  function derive(code, pw, saltHex, iter) {
    var enc = new TextEncoder();
    return crypto.subtle.importKey('raw', enc.encode(code + '\u0000' + pw), 'PBKDF2', false, ['deriveBits'])
      .then(function (key) {
        return crypto.subtle.deriveBits(
          { name: 'PBKDF2', hash: 'SHA-256', salt: hexToBytes(saltHex), iterations: iter }, key, 256);
      })
      .then(bytesToHex);
  }

  function showError(msg) {
    errBox.textContent = msg;
    errBox.hidden = false;
  }

  var cur = null;
  function enter(user) {
    cur = user;
    gate.hidden = true;
    app.hidden = false;
    who.textContent = user.role === 'store' && user.name ? user.code + ' · ' + user.name : user.code + (user.role === 'admin' ? ' (관리자)' : user.role === 'hq' ? ' (본사)' : '');
    adminBtn.hidden = user.role !== 'admin';
    var s = document.getElementById('scroller');
    if (s) s.scrollTop = 0;
    window.scrollTo(0, 0);
  }

  function leave() {
    try { localStorage.removeItem(KEY); } catch (e) {}
    app.hidden = true;
    gate.hidden = false;
    pwInput.value = '';
    errBox.hidden = true;
    codeInput.focus();
  }

  function restore() {
    try {
      var t = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (t && t.exp > Date.now()) {
        var u = find(t.code);
        if (u && u.hash === t.h) { enter(u); return true; }
      }
    } catch (e) {}
    try { localStorage.removeItem(KEY); } catch (e) {}
    return false;
  }

  if (!window.crypto || !crypto.subtle) {
    showError('이 주소에서는 로그인을 사용할 수 없습니다. https 주소로 접속해주세요.');
    btn.disabled = true;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    errBox.hidden = true;
    var code = codeInput.value.replace(/\s+/g, '').toUpperCase();
    var pw = pwInput.value;
    var user = find(code);
    btn.disabled = true;
    var done = function (ok) {
      btn.disabled = false;
      if (!ok) { showError('아이디 또는 비밀번호가 맞지 않습니다. 매장은 매장코드, 본사는 이름을 입력했는지 확인해주세요.'); pwInput.value = ''; }
    };
    if (!user) { setTimeout(function () { done(false); }, 600); return; }
    // 비밀번호는 대소문자 구분 없이 허용: 입력 그대로 → 안 맞으면 소문자로 한 번 더 (계정 비밀번호는 소문자로 저장해 둔 것만 해당)
    derive(code, pw, user.salt, user.iter).then(function (h) {
      return h === user.hash || pw === pw.toLowerCase() ? h : derive(code, pw.toLowerCase(), user.salt, user.iter);
    }).then(function (h) {
      if (h === user.hash) {
        try {
          localStorage.setItem(KEY, JSON.stringify({ code: user.code, h: user.hash, exp: Date.now() + DAYS * 86400000 }));
        } catch (err) {}
        btn.disabled = false;
        enter(user);
      } else {
        setTimeout(function () { done(false); }, 600);
      }
    }).catch(function () { btn.disabled = false; showError('로그인 중 오류가 발생했습니다. 다시 시도해주세요.'); });
  });

  logoutBtn.addEventListener('click', leave);

  // 비밀번호(계정 목록)가 바뀌면, 이미 열려 있는 화면도 곧바로 로그아웃한다.
  function checkStillValid() {
    if (!cur || app.hidden) return;
    fetch('users.js', { cache: 'no-store' }).then(function (r) { return r.text(); }).then(function (t) {
      var m = t.match(/window\.USERS\s*=\s*(\[[\s\S]*\]);?/);
      if (!m) return;
      var list = JSON.parse(m[1]), ok = false;
      for (var i = 0; i < list.length; i++) if (list[i].code === cur.code && list[i].hash === cur.hash) ok = true;
      if (!ok) { window.USERS = list; cur = null; leave(); showError('비밀번호가 변경되어 로그아웃되었습니다. 새 비밀번호로 다시 로그인해주세요.'); }
    }).catch(function () {});
  }
  // 상품 설명집(등) 화면이 열려 있는 동안 데이터가 새로 올라오면, 앱으로 돌아올 때 그 화면만 자동으로 다시 불러온다.
  var seen = {};
  function stampOf(src) {
    return fetch(src, { method: 'HEAD', cache: 'no-store' }).then(function (r) {
      return r.ok ? (r.headers.get('etag') || r.headers.get('last-modified') || '') : '';
    }).catch(function () { return ''; });
  }
  Array.prototype.forEach.call(document.querySelectorAll('.ipane'), function (p) {
    var f = p.querySelector('iframe'), src = p.getAttribute('data-src');
    if (f && src) f.addEventListener('load', function () { stampOf(src).then(function (t) { if (t) seen[src] = t; }); });
  });
  function refreshPanes() {
    if (app.hidden) return;
    Array.prototype.forEach.call(document.querySelectorAll('.ipane'), function (p) {
      var f = p.querySelector('iframe'), src = p.getAttribute('data-src');
      if (!f || !src || !f.getAttribute('src') || !seen[src]) return;
      stampOf(src).then(function (t) {
        if (t && t !== seen[src]) { seen[src] = t; try { f.contentWindow.location.reload(); } catch (e) { f.setAttribute('src', src); } }
      });
    });
  }
  Array.prototype.forEach.call(document.querySelectorAll('.bb-item'), function (b) { b.addEventListener('click', refreshPanes); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { checkStillValid(); refreshPanes(); } });
  setInterval(checkStillValid, 10 * 60 * 1000);

  adminBtn.addEventListener('click', function () {
    list.innerHTML = '';
    var n = { store: 0, hq: 0, admin: 0 };
    users().forEach(function (u) { n[u.role] = (n[u.role] || 0) + 1; });
    var sum = document.createElement('li');
    sum.textContent = '매장 ' + n.store + ' · 본사 ' + n.hq + ' · 관리자 ' + n.admin;
    sum.style.fontWeight = '700';
    list.appendChild(sum);
    users().forEach(function (u) {
      var li = document.createElement('li');
      li.textContent = u.code + (u.name ? ' · ' + u.name : '') + ' · ' + (u.role === 'admin' ? '관리자' : u.role === 'hq' ? '본사' : '매장');
      list.appendChild(li);
    });
    modal.hidden = false;
  });
  closeBtn.addEventListener('click', function () { modal.hidden = true; });
  var helpBtn = document.getElementById('gate-help'), helpTip = document.getElementById('gate-helptip');
  helpBtn.addEventListener('click', function () {
    helpTip.hidden = !helpTip.hidden;
    helpBtn.setAttribute('aria-expanded', String(!helpTip.hidden));
  });
  modal.addEventListener('click', function (e) { if (e.target === modal) modal.hidden = true; });

  if (!restore()) codeInput.focus();

  // 글자 크기 조절(가-/가+): fs.js가 각 문서의 --fs 배율을 바꾼다. 기기별로 기억.
  (function () {
    var LV = window.dgFsLevels || [1], K = window.dgFsKey || 'dg_fs_v1', i = 1;
    try { var v = parseInt(localStorage.getItem(K), 10); if (v >= 0 && v < LV.length) i = v; } catch (e) {}
    function sendTo(f) { try { if (f.contentWindow.dgFs) f.contentWindow.dgFs(LV[i]); } catch (e) {} }
    function apply() {
      if (window.dgFs) window.dgFs(LV[i]);
      Array.prototype.forEach.call(document.querySelectorAll('.ipane iframe'), sendTo);
      var d = document.getElementById('fs-down'), u = document.getElementById('fs-up');
      if (d) d.disabled = i === 0;
      if (u) u.disabled = i === LV.length - 1;
    }
    function step(n) { i = Math.max(0, Math.min(LV.length - 1, i + n)); try { localStorage.setItem(K, String(i)); } catch (e) {} apply(); }
    var d = document.getElementById('fs-down'), u = document.getElementById('fs-up');
    if (d) d.addEventListener('click', function () { step(-1); });
    if (u) u.addEventListener('click', function () { step(1); });
    Array.prototype.forEach.call(document.querySelectorAll('.ipane iframe'), function (f) { f.addEventListener('load', function () { sendTo(f); }); });
    apply();
  })();

  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
    // 새 서비스워커가 인계하면(사이트 업데이트 직후) 한 번만 새로고침해서 홈 화면 앱도 최신 화면으로 맞춘다.
    var hadCtl = !!navigator.serviceWorker.controller, reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () { if (hadCtl && !reloaded) { reloaded = true; location.reload(); } });
    navigator.serviceWorker.register('sw.js').catch(function () {});
  }
})();
