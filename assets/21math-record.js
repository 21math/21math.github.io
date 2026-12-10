/* ============================================================
   21math 이원수학 · 학습 기록 전송 (공용)
   ------------------------------------------------------------
   각 학습 앱이 학습을 마칠 때 부르는 한 줄짜리 도구입니다.

     MathRecord.submit({
       grade:  '초4',                  // 학년
       app:    '초4 연산 대모험',       // 프로그램 이름
       unit:   '곱셈 행성 · 타임어택',  // 단원 / 모드
       score:  8,                      // 맞힌 문항 수
       total:  10,                     // 전체 문항 수
       wrong:  '곱셈 · 나눗셈',         // 오답 내역(짧게)
       student:'하을',                  // (선택) 이미 아는 이름
       askName:true                    // (선택) false면 이름 묻지 않음
     });

   - 이름은 한 번 입력하면 이 기기(localStorage)에 기억되고, 칩의 ✎로 바꿀 수 있습니다.
   - 전송은 Apps Script 웹 앱으로 POST(no-cors, text/plain) 합니다.
   - 결과는 화면 아래 작은 칩으로만 알려 주고 학습 흐름을 막지 않습니다.
   ============================================================ */
(function () {
  'use strict';
  if (window.MathRecord) return;

  var ENDPOINT = 'https://script.google.com/macros/s/AKfycbwSjA3KtFWA9AsM5iu1kUuP6O01uS6yXGxpoj_0RWBFSV-d8VK5jkXaLujaq9Q5UdxY/exec';
  var NAME_KEY = 'm21.student.name';
  var MAX_WRONG = 300;

  /* ---------- 작은 도우미 ---------- */
  function str(v) { return v == null ? '' : String(v).replace(/\s+/g, ' ').trim(); }
  function clip(v, n) {
    var s = str(v);
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
  }
  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function readName() {
    try { return str(localStorage.getItem(NAME_KEY)); } catch (e) { return ''; }
  }
  function writeName(v) {
    try { localStorage.setItem(NAME_KEY, v); } catch (e) {}
  }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  /* ---------- 스타일 (한 번만 주입, 다른 앱 CSS와 섞이지 않게 #m21 로 시작) ---------- */
  var CSS = '' +
  '#m21rec-chip{position:fixed;left:50%;bottom:calc(14px + env(safe-area-inset-bottom,0px));transform:translateX(-50%) translateY(14px);z-index:2147483000;' +
    'display:flex;align-items:center;gap:8px;max-width:min(92vw,420px);padding:9px 14px;border-radius:999px;' +
    'font:500 13px/1.35 -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif;' +
    'background:#1f2937;color:#fff;box-shadow:0 10px 26px rgba(15,23,42,.28);opacity:0;pointer-events:none;' +
    'transition:opacity .22s ease,transform .22s ease;-webkit-user-select:none;user-select:none}' +
  '#m21rec-chip.is-on{opacity:1;transform:translateX(-50%) translateY(0);pointer-events:auto}' +
  '#m21rec-chip .m21-dot{width:14px;height:14px;border-radius:50%;flex:0 0 auto;border:2px solid rgba(255,255,255,.35);border-top-color:#fff;animation:m21spin .7s linear infinite}' +
  '#m21rec-chip[data-kind="ok"]{background:#0f6b4f}' +
  '#m21rec-chip[data-kind="ok"] .m21-dot{width:auto;height:auto;border:0;animation:none;font-size:13px}' +
  '#m21rec-chip[data-kind="err"]{background:#8f2d16}' +
  '#m21rec-chip[data-kind="err"] .m21-dot{width:auto;height:auto;border:0;animation:none;font-size:13px}' +
  '#m21rec-chip .m21-txt{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
  '#m21rec-chip .m21-btn{appearance:none;border:0;background:rgba(255,255,255,.18);color:#fff;border-radius:999px;' +
    'padding:5px 10px;font:600 12px/1 inherit;cursor:pointer;flex:0 0 auto;letter-spacing:0}' +
  '#m21rec-chip .m21-btn:active{transform:scale(.96)}' +
  '@keyframes m21spin{to{transform:rotate(360deg)}}' +
  '.m21-scrim{position:fixed;inset:0;z-index:2147483001;background:rgba(16,23,38,.45);display:flex;align-items:center;justify-content:center;padding:18px;' +
    'font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif;animation:m21fade .18s ease}' +
  '.m21-scrim[hidden]{display:none}' +
  '@keyframes m21fade{from{opacity:0}to{opacity:1}}' +
  '.m21-card{width:100%;max-width:340px;background:#fffdf8;color:#2b2438;border-radius:20px;padding:20px 18px 16px;' +
    'box-shadow:0 24px 60px rgba(15,23,42,.32);box-sizing:border-box}' +
  '.m21-card h3{margin:0 0 6px;font-size:16.5px;line-height:1.35;font-weight:800;letter-spacing:-.2px}' +
  '.m21-card p{margin:0 0 14px;font-size:12.5px;line-height:1.5;color:#6b6480}' +
  '.m21-card input{width:100%;box-sizing:border-box;padding:12px 13px;border-radius:12px;border:1.5px solid #ddd3c4;' +
    'background:#fff;color:#2b2438;font-size:16px;line-height:1.2;font-family:inherit;outline:none}' +
  '.m21-card input:focus{border-color:#7c6bb0;box-shadow:0 0 0 3px rgba(124,107,176,.15)}' +
  '.m21-acts{display:flex;gap:8px;margin-top:14px}' +
  '.m21-acts button{flex:1 1 0;appearance:none;border:0;border-radius:12px;padding:12px 10px;font:700 14px/1.2 inherit;cursor:pointer}' +
  '.m21-acts .m21-ok{background:#40356b;color:#fff}' +
  '.m21-acts .m21-no{background:#f0ece4;color:#5b5370}' +
  '.m21-acts button:active{transform:scale(.985)}' +
  '@media (prefers-color-scheme:dark){' +
    '.m21-card{background:#221d31;color:#f4efff}' +
    '.m21-card p{color:#b3a9c9}' +
    '.m21-card input{background:#171323;border-color:#443a5e;color:#f4efff}' +
    '.m21-acts .m21-ok{background:#8f7ce0;color:#17121f}' +
    '.m21-acts .m21-no{background:#332b47;color:#ccc2e0}' +
  '}';

  function ensureStyle() {
    if (document.getElementById('m21rec-style')) return;
    var s = document.createElement('style');
    s.id = 'm21rec-style';
    s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }

  /* ---------- 상태 칩 ---------- */
  var chipEl = null, chipTid = null;

  function chip() {
    if (chipEl && chipEl.parentNode) return chipEl;
    ensureStyle();
    chipEl = el('div');
    chipEl.id = 'm21rec-chip';
    chipEl.setAttribute('role', 'status');
    chipEl.setAttribute('aria-live', 'polite');
    document.body.appendChild(chipEl);
    return chipEl;
  }

  function hideChip() {
    if (!chipEl) return;
    chipEl.classList.remove('is-on');
  }

  function showChip(opts) {
    var c = chip();
    clearTimeout(chipTid);
    c.innerHTML = '';
    c.setAttribute('data-kind', opts.kind || 'busy');

    var dot = el('span', 'm21-dot', opts.glyph || (opts.kind === 'ok' ? '✓' : opts.kind === 'err' ? '!' : ''));
    c.appendChild(dot);
    c.appendChild(el('span', 'm21-txt', opts.text || ''));

    (opts.actions || []).forEach(function (a) {
      var b = el('button', 'm21-btn', a.label);
      b.type = 'button';
      b.addEventListener('click', function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        a.onClick();
      });
      c.appendChild(b);
    });

    requestAnimationFrame(function () { c.classList.add('is-on'); });
    if (opts.hideAfter) chipTid = setTimeout(hideChip, opts.hideAfter);
  }

  /* ---------- 이름 묻기 ---------- */
  var modalEl = null;

  function closeModal() {
    if (!modalEl) return;
    modalEl.hidden = true;
  }

  function openNameDialog(opts) {
    ensureStyle();
    opts = opts || {};
    if (!modalEl) {
      modalEl = el('div', 'm21-scrim');
      modalEl.hidden = true;
      modalEl.setAttribute('role', 'dialog');
      modalEl.setAttribute('aria-modal', 'true');
      modalEl.addEventListener('click', function (e) { if (e.target === modalEl) closeModal(); });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && modalEl && !modalEl.hidden) closeModal();
      });
      document.body.appendChild(modalEl);
    }

    modalEl.innerHTML = '';
    var card = el('div', 'm21-card');
    card.appendChild(el('h3', null, opts.title || '이름을 알려주세요'));
    card.appendChild(el('p', null, opts.desc ||
      '학습을 마치면 선생님 기록장(구글 시트)에 결과가 쌓여요. 이름은 이 기기에 기억됩니다.'));

    var input = el('input');
    input.type = 'text';
    input.maxLength = 20;
    input.autocomplete = 'name';
    input.enterKeyHint = 'done';
    input.placeholder = '학생 이름';
    input.value = opts.value || '';
    card.appendChild(input);

    var acts = el('div', 'm21-acts');
    var ok = el('button', 'm21-ok', opts.okLabel || '저장하고 보내기');
    ok.type = 'button';
    var no = el('button', 'm21-no', opts.noLabel || (opts.onSkip ? '이번만 건너뛰기' : '닫기'));
    no.type = 'button';
    acts.appendChild(ok);
    acts.appendChild(no);
    card.appendChild(acts);
    modalEl.appendChild(card);
    modalEl.hidden = false;

    ok.addEventListener('click', function () {
      var v = str(input.value);
      if (!v) { input.focus(); return; }
      writeName(v);
      closeModal();
      if (opts.onDone) opts.onDone(v);
    });
    no.addEventListener('click', function () {
      closeModal();
      if (opts.onSkip) opts.onSkip();
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); ok.click(); }
    });

    setTimeout(function () { try { input.focus(); input.select(); } catch (e) {} }, 80);
  }

  /* ---------- 전송 ---------- */
  function send(payload, ctx) {
    ctx = ctx || {};
    showChip({ kind: 'busy', text: payload.student + ' · 기록 보내는 중…' });

    var done = function (okFlag) {
      if (okFlag) {
        showChip({
          kind: 'ok',
          glyph: '✓',
          text: '기록 저장 완료 · ' + payload.student,
          hideAfter: 10000,
          actions: [{
            label: '이름 ✎',
            onClick: function () {
              hideChip();
              openNameDialog({
                title: '이름 바꾸기',
                desc: '다음 학습부터 이 이름으로 저장돼요.',
                value: readName() || payload.student,
                okLabel: '저장'
              });
            }
          }]
        });
      } else {
        showChip({
          kind: 'err',
          glyph: '!',
          text: '기록 전송에 실패했어요',
          actions: [{ label: '다시 보내기', onClick: function () { send(payload, ctx); } }]
        });
      }
    };

    try {
      fetch(ENDPOINT, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
      }).then(function () { done(true); }, function () { done(false); });
    } catch (e) {
      done(false);
    }
  }

  function submit(o) {
    o = o || {};
    var known = str(o.student) || readName();
    var payload = {
      grade: clip(o.grade, 20),
      student: clip(known, 20),
      app: clip(o.app, 40),
      unit: clip(o.unit, 60),
      score: num(o.score),
      total: num(o.total),
      wrong: clip(o.wrong, MAX_WRONG)
    };
    if (payload.student || o.askName === false) {
      payload.student = payload.student || '이름 미입력';
      send(payload, o);
      return;
    }
    openNameDialog({
      value: str(o.defaultName),
      title: o.dialogTitle,
      desc: o.dialogDesc,
      onDone: function (v) {
        payload.student = clip(v, 20);
        send(payload, o);
      },
      onSkip: function () {
        payload.student = clip(str(o.defaultName) || '이름 미입력', 20);
        send(payload, o);
      }
    });
  }

  window.MathRecord = {
    endpoint: ENDPOINT,
    submit: submit,
    name: readName,
    setName: writeName,
    askName: function (opts) { openNameDialog(opts || {}); }
  };
})();
