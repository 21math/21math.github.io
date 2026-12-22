/* ============================================================
   21math · 하을·가을 첫 5-1 연산 (초등 5-1 1단원 자연수의 혼합 계산) — 공통 앱 로직
   ------------------------------------------------------------
   - /m3-review/ 구조를 초등 저·중학년 눈높이로 이어받은 독립 폴더입니다.
     (m3-review 폴더는 건드리지 않습니다.)
   - 데이터: window.REVIEW_THEMES (data-unit01.js)
   - 기능: 5-1 로드맵 배지, 강의 목록, 핵심 개념 카드, 대표 예제(단계별 힌트),
           확인 퀴즈(소크라테스 힌트·오답 반문·개념 카드 점프),
           빠른 개념 찾아보기(검색 + 태그 + 홈 인라인/강의 중 시트),
           AI 음성 + 슬라이드 듣기
   - 저장 키(다른 앱과 충돌하지 않게 g51.* 사용):
       localStorage  g51.lec.c{id}, g51.lec.q{id}, g51.theme
   - 학습 기록(구글 시트): 이 샘플은 배포·승인 전이므로 RECORD_ENABLED = false 로 꺼 둡니다.
     전송을 켤 때는 RECORD_ENABLED 를 true 로만 바꾸면 되고, 구분자는 g5-1 입니다.
   ============================================================ */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var THEMES = window.REVIEW_THEMES || [];
  var ALL = [];
  THEMES.forEach(function (th) {
    th.lectures.forEach(function (l) {
      /* _theme 는 화면·검색에서만 쓰는 내부 연결이라 직렬화되지 않게 숨겨 둡니다. */
      Object.defineProperty(l, '_theme', { value: th, enumerable: false, configurable: true });
      ALL.push(l);
    });
  });

  var APP_TITLE = '21math · 하을·가을 첫 5-1 연산';
  /* 학습 기록 전송은 승인·배포 전까지 꺼 둡니다(테스트 행이 쌓이지 않게). 켤 때는 true 로. */
  var RECORD_ENABLED = false;
  var RECORD_META = { divider: 'g5-1', grade: '초5-1', app: '하을·가을 첫 5-1 연산' };

  /* ============================================================
     검색 색인 — 테마·강의 데이터에서 자동으로 만들어집니다.
     새 테마 파일을 추가하면 검색·태그도 자동으로 늘어납니다.
     ============================================================ */
  function escHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch];
    });
  }
  function plain(html) {
    return String(html || '')
      .replace(/<[^>]*>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"');
  }
  function norm(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/\s+/g, '');
  }

  var LEC_INFO = [];
  THEMES.forEach(function (th) {
    th.lectures.forEach(function (l) {
      var lecHay = norm([l.title, l.short, l.tag, (l.keywords || []).join(' '), l.intro].join(' '));
      var cards = l.concepts.map(function (c, ci) {
        var kw = c.keywords || [];
        return {
          theme: th, lec: l, ci: ci, k: c.k, title: c.t, keywords: kw,
          hay: norm([c.t, c.k, kw.join(' '), plain(c.h)].join(' '))
        };
      });
      LEC_INFO.push({ theme: th, lec: l, hay: lecHay, cards: cards });
    });
  });

  function findMatches(query) {
    var terms = String(query || '').trim().split(/\s+/).map(norm).filter(Boolean);
    if (!terms.length) return null;
    var groups = [];
    var cardCount = 0;
    LEC_INFO.forEach(function (info) {
      var cards = info.cards.filter(function (it) {
        return terms.every(function (t) { return it.hay.indexOf(t) !== -1; });
      });
      var lecHit = terms.every(function (t) { return info.hay.indexOf(t) !== -1; });
      if (cards.length || lecHit) {
        groups.push({ info: info, cards: cards, lecHit: lecHit });
        cardCount += cards.length;
      }
    });
    return { query: query, terms: terms, groups: groups, count: cardCount };
  }

  function hi(text, terms) {
    var s = String(text == null ? '' : text);
    var list = (terms || []).filter(Boolean).sort(function (a, b) { return b.length - a.length; });
    if (!list.length) return escHtml(s);
    var re;
    try {
      re = new RegExp('(' + list.map(function (t) { return t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|') + ')', 'gi');
    } catch (e) { return escHtml(s); }
    var out = '', last = 0, m;
    while ((m = re.exec(s))) {
      if (m.index > last) out += escHtml(s.slice(last, m.index));
      out += '<mark>' + escHtml(m[0]) + '</mark>';
      last = m.index + m[0].length;
      if (m[0].length === 0) re.lastIndex++;
    }
    out += escHtml(s.slice(last));
    return out;
  }

  /* ============================================================
     진행도 (localStorage · 기존 /m3/ 와 분리)
     ============================================================ */
  var done = {}, scores = {};

  function lsGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) {} }
  function ssGet(k) { try { return window.sessionStorage.getItem(k); } catch (e) { return null; } }
  function ssSet(k, v) { try { window.sessionStorage.setItem(k, v); } catch (e) {} }

  function readProgress() {
    ALL.forEach(function (l) {
      done[l.id] = lsGet('g51.lec.c' + l.id) === '1';
      scores[l.id] = lsGet('g51.lec.q' + l.id) || '';
    });
  }
  function themeById(id) {
    for (var i = 0; i < THEMES.length; i++) if (THEMES[i].id === id) return THEMES[i];
    return THEMES[0];
  }
  function lectureById(id) {
    for (var i = 0; i < ALL.length; i++) if (ALL[i].id === id) return ALL[i];
    return null;
  }
  var curThemeId = themeById(Number(ssGet('g51.theme'))).id;
  function curTheme() { return themeById(curThemeId); }

  function themeDoneCount(th) {
    var n = 0;
    th.lectures.forEach(function (l) { if (done[l.id]) n++; });
    return n;
  }

  function renderProgress() {
    var th = curTheme(), ls = th.lectures, n = themeDoneCount(th);
    $('#progNum').textContent = n + '/' + ls.length;
    var html = '';
    for (var i = 0; i < ls.length; i++) html += '<i class="' + (done[ls[i].id] ? 'on' : '') + '"></i>';
    $('#progBar').innerHTML = html;
    $('#listMeta').textContent = ls.length + '강 중 ' + n + '강 완료';
  }

  /* 초등 5-1 전체 연산 로드맵 배지 (theme.roadmap) */
  function renderRoadmap(th) {
    var box = $('#rmSteps');
    if (!box) return;
    var items = th.roadmap || [];
    if (!items.length) { box.innerHTML = ''; return; }
    box.innerHTML = items.map(function (r) {
      var now = r.state === 'now';
      return '<li class="rm-step' + (now ? ' now' : '') + '"' + (now ? ' aria-current="step"' : '') + '>' +
        '<span class="rm-no">' + escHtml(r.no) + '</span>' +
        '<span class="rm-name">' + escHtml(r.name) + '</span>' +
        (r.tag ? '<span class="rm-tag">' + escHtml(r.tag) + '</span>' : '') +
      '</li>';
    }).join('');
  }

  function renderTheme() {
    var th = curTheme();
    $('#heroEyebrow').textContent = th.eyebrow;
    $('#heroTitle').innerHTML = th.heroTitle;
    $('#heroSub').textContent = th.heroSub;
    $('#heroFormula').innerHTML = th.fx +
      '<svg class="scrawl" viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden="true"><path d="M2 8 C 40 2, 90 11, 130 4 S 176 2, 198 7"/></svg>';
    $('#listTitle').textContent = th.no + ' ' + th.name + ' 강의 목록';
    $('#brandSub').textContent = th.no + '. ' + th.name;
    document.title = APP_TITLE + ' — ' + th.no + '. ' + th.name;
    renderRoadmap(th);
    var tabs = $('#themeTabs');
    if (THEMES.length > 1) {
      tabs.hidden = false;
      tabs.innerHTML = THEMES.map(function (v) {
        var n = themeDoneCount(v);
        return '<button class="utab' + (v.id === curThemeId ? ' on' : '') + '" type="button" role="tab" aria-selected="' +
            (v.id === curThemeId ? 'true' : 'false') + '" data-theme="' + v.id + '">' +
            '<span class="ut-no">THEME ' + escHtml(v.no) + '</span>' +
            '<span class="ut-name">' + escHtml(v.name) + '</span>' +
            '<span class="ut-p">' + n + '/' + v.lectures.length + '강 완료</span>' +
          '</button>';
      }).join('');
    } else {
      tabs.hidden = true;
      tabs.innerHTML = '';
    }
  }

  function renderHome() {
    readProgress();
    renderTheme();
    renderProgress();
    var th = curTheme();
    $('#lecGrid').innerHTML = th.lectures.map(function (l) {
      var isDone = done[l.id];
      return '<li class="lec-card' + (isDone ? ' done' : '') + '">' +
        '<button class="lec-btn" type="button" data-id="' + l.id + '">' +
          '<span class="lec-no" aria-hidden="true">' + (isDone ? '✓' : l.no) + '</span>' +
          '<span class="lec-main">' +
            '<span class="lec-tag">' + escHtml(l.tag) + '</span>' +
            '<span class="lec-title">' + l.no + '강. ' + escHtml(l.title) + '</span>' +
            '<span class="lec-short">' + escHtml(l.short) + '</span>' +
          '</span>' +
          '<span class="lec-right">' +
            '<span class="lec-status' + (isDone ? ' ok' : '') + '">' + (isDone ? '완료' : '시작 전') + '</span>' +
            (l.audio ? '<span class="lec-audio" aria-label="AI 음성 강의 길이 ' + fmtTime(l.audio.sec || 0) + '">🎧 ' + fmtTime(l.audio.sec || 0) + '</span>' : '') +
            '<span class="lec-score">' + (isDone && scores[l.id] ? '퀴즈 ' + escHtml(scores[l.id]) : '퀴즈 -') + '</span>' +
          '</span>' +
        '</button></li>';
    }).join('');
  }

  function selectTheme(id) {
    curThemeId = themeById(id).id;
    ssSet('g51.theme', String(curThemeId));
    renderHome();
    buildFinders();
  }

  /* ============================================================
     강의 화면
     ============================================================ */
  var run = null;

  function nextTarget(l) {
    var th = l._theme, ls = th.lectures, i = ls.indexOf(l);
    if (i >= 0 && ls[i + 1]) return { lec: ls[i + 1], label: ls[i + 1].no + '강 보기 →' };
    var ti = THEMES.indexOf(th);
    if (ti >= 0 && THEMES[ti + 1]) {
      var nx = THEMES[ti + 1].lectures[0];
      if (nx) return { lec: nx, label: THEMES[ti + 1].no + ' 테마 1강 보기 →' };
    }
    return null;
  }

  function quizHTML(q, qi) {
    var head = '<div class="q-top">' +
        '<span class="q-no">Q' + (qi + 1) + '</span>' +
        '<span class="q-type">' + (q.t === 'mc' ? '객관식' : '숫자 입력') + '</span>' +
        '<button class="q-link" type="button" data-card="' + q.card + '" aria-label="Q' + (qi + 1) + ' 관련 개념 카드로 이동">개념 다시 보기 →</button>' +
      '</div>' +
      '<p class="q-text">' + q.q + '</p>' +
      '<div class="q-hint-row">' +
        '<button class="q-hint-btn" type="button" data-hint="' + qi + '" aria-expanded="false">힌트 보기</button>' +
        '<div class="q-hint" data-hintbox="' + qi + '" hidden></div>' +
      '</div>';
    var body;
    if (q.t === 'mc') {
      body = '<div class="opts">' + q.o.map(function (o, oi) {
        return '<button class="opt" type="button" data-q="' + qi + '" data-o="' + oi + '">' +
          '<span class="ok-k">' + '①②③④'.charAt(oi) + '</span><span class="ok-v">' + o + '</span></button>';
      }).join('') + '</div>';
    } else {
      body = '<div class="pad-wrap">' +
        '<div class="pad-val" data-padval="' + qi + '" aria-live="polite">?</div>' +
        '<div class="pad">' +
          ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0'].map(function (k) {
            return '<button class="pad-k" type="button" data-pad="' + qi + '" data-k="' + k + '">' + k + '</button>';
          }).join('') +
          '<button class="pad-k pad-ok" type="button" data-pad="' + qi + '" data-k="확인">확인</button>' +
        '</div></div>';
    }
    return '<article class="q" data-q="' + qi + '">' + head + body + '<div class="fb" hidden></div></article>';
  }

  function lectureHTML(l) {
    var th = l._theme, ls = th.lectures, nx = nextTarget(l);
    return '' +
      '<div class="lec-top">' +
        '<button class="back" id="backBtn" type="button">← 강의 목록</button>' +
        '<span class="lec-crumb">' + escHtml(th.no) + ' · ' + l.no + '강 / ' + ls.length + '강</span>' +
      '</div>' +
      '<div class="lec-head">' +
        '<h1>' + l.no + '강. ' + escHtml(l.title) + '</h1>' +
        '<p>' + l.intro + '</p>' +
        '<div class="lec-chips">' +
          '<span class="chip">' + escHtml(th.no + ' ' + th.name) + '</span>' +
          '<span class="chip">핵심 개념 ' + l.concepts.length + '</span>' +
          '<span class="chip">대표 예제 1</span>' +
          '<span class="chip">확인 퀴즈 ' + l.quiz.length + '</span>' +
          (done[l.id] ? '<span class="chip ok">완료 ' + escHtml(scores[l.id]) + '</span>' : '') +
        '</div>' +
      '</div>' +
      audioHTML(l) +
      '<section class="board sec-board" aria-label="핵심 개념">' +
        '<div class="sec-head"><span class="step">STEP 1</span><h2>핵심 개념</h2><span class="hint">카드를 눌러 펼쳐 보세요</span></div>' +
        '<div class="cc-list">' +
          l.concepts.map(function (c, i) {
            return '<article class="cc" data-cc="' + i + '">' +
              '<button class="cc-head" type="button" aria-expanded="false" aria-controls="ccb' + i + '">' +
                '<span class="cc-k">' + escHtml(c.k) + '</span>' +
                '<span class="cc-t">' + c.t + '</span>' +
                '<span class="cc-chev" aria-hidden="true"></span>' +
                '<svg class="cc-sc" viewBox="0 0 240 8" preserveAspectRatio="none" aria-hidden="true"><path d="M2 5 C 50 1, 110 8, 160 4 S 220 2, 238 5"/></svg>' +
              '</button>' +
              '<div class="cc-body" id="ccb' + i + '"><div class="cc-in">' + c.h + '</div></div>' +
            '</article>';
          }).join('') +
        '</div>' +
      '</section>' +
      '<section class="board sec-board" aria-label="대표 예제">' +
        '<div class="sec-head"><span class="step">STEP 2</span><h2>대표 예제</h2><span class="hint">힌트를 한 단계씩 열어 봅니다</span></div>' +
        '<div class="ex">' +
          '<p class="ex-q">' + l.example.q + '</p>' +
          '<div class="ex-tools">' +
            '<button class="concept-link" id="exConcept" type="button" data-card="' + l.example.card + '">개념 다시 보기 · ' + (l.example.card + 1) + '번 카드 ↺</button>' +
          '</div>' +
          '<ol class="ex-steps" id="exSteps"></ol>' +
          '<div class="ex-actions">' +
            '<button class="btn chalk" id="nextHint" type="button">힌트 1 보기 →</button>' +
            '<button class="btn ghost" id="resetHint" type="button" hidden>처음부터</button>' +
          '</div>' +
          '<div class="ex-concl" id="exConcl" hidden></div>' +
        '</div>' +
      '</section>' +
      '<section class="sec" id="quizSec" aria-label="개념 확인 퀴즈">' +
        '<div class="sec-head on-paper"><span class="step">STEP 3</span><h2>개념 확인 퀴즈</h2><span class="hint">틀리면 반문·힌트로 개념 카드에 다시 연결합니다</span></div>' +
        '<div class="qlist">' + l.quiz.map(function (q, qi) { return quizHTML(q, qi); }).join('') + '</div>' +
        '<div class="finish" id="finish" hidden></div>' +
      '</section>' +
      '<div class="lec-foot">' +
        '<button class="btn line" id="backBtn2" type="button">← 강의 목록</button>' +
        (nx ? '<button class="btn dark" id="nextLec" type="button" data-next="' + nx.lec.id + '">' + nx.label + '</button>' : '') +
      '</div>';
  }

  /* ============================================================
     AI 음성 + 슬라이드 듣기 (lecture.audio)
     - 재생/일시정지 · 시킹 바 · 배속(1.0x/1.25x/1.5x)
     - 음성 진행률에 맞춰 슬라이드 자동 전환 + 도트·이전/다음 수동 전환
     - 대본 보기/접기(<details>)
     ============================================================ */
  var AUDIO_RATES = [1, 1.25, 1.5];
  var audioState = null;

  function fmtTime(sec) {
    sec = Number(sec);
    if (!isFinite(sec) || sec < 0) sec = 0;
    var s = Math.round(sec);
    var m = Math.floor(s / 60);
    s = s - m * 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  function audioHTML(l) {
    var a = l.audio;
    if (!a) return '';
    var slides = a.slides || [];
    if (!slides.length) return '';
    var s0 = slides[0];
    return '' +
      '<section class="board audio-board" aria-label="AI 음성 강의">' +
        '<div class="sec-head audio-sec-head">' +
          '<span class="step">AUDIO</span>' +
          '<h2>🎧 AI 음성 + 슬라이드 듣기</h2>' +
          '<span class="hint">' + escHtml(a.voiceLabel || 'AI 선생님 음성') + ' · ' + fmtTime(a.sec || 0) + '</span>' +
        '</div>' +
        '<p class="audio-sub">귀로 먼저 핵심을 듣고, 아래 개념 카드와 확인 퀴즈로 직접 확인해 보세요.</p>' +
        (a.context ? '<p class="audio-context"><span class="ac-k">이어지는 길</span>' + escHtml(a.context) + '</p>' : '') +
        '<div class="audio-slide" aria-live="polite">' +
          '<div class="as-top"><span class="as-tag">' + escHtml(s0.tag) + '</span><span class="as-count">1 / ' + slides.length + '</span></div>' +
          '<h3 class="as-title">' + s0.t + '</h3>' +
          '<ul class="as-lines">' + s0.lines.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' +
        '</div>' +
        '<div class="audio-dots" role="group" aria-label="슬라이드 수동 전환">' +
          '<span class="audio-dot-list">' +
            slides.map(function (s, i) {
              return '<button class="audio-dot' + (i === 0 ? ' on' : '') + '" type="button" data-slide="' + i + '" aria-label="' +
                (i + 1) + '번 슬라이드 ' + escHtml(s.tag) + '"' + (i === 0 ? ' aria-current="true"' : '') + '></button>';
            }).join('') +
          '</span>' +
          '<span class="audio-pn">' +
            '<button class="audio-nav" type="button" data-nav="-1" aria-label="이전 슬라이드"' + (slides.length < 2 ? ' hidden' : '') + '>◀</button>' +
            '<button class="audio-nav" type="button" data-nav="1" aria-label="다음 슬라이드"' + (slides.length < 2 ? ' hidden' : '') + '>▶</button>' +
          '</span>' +
        '</div>' +
        '<div class="audio-ctrl">' +
          '<button class="audio-play" type="button" aria-label="AI 음성 재생" aria-pressed="false">' +
            '<span class="ap-ico" aria-hidden="true">▶</span><span class="ap-lbl">재생</span>' +
          '</button>' +
          '<div class="audio-track">' +
            '<input class="audio-seek" type="range" min="0" max="100" step="1" value="0" aria-label="음성 재생 위치">' +
            '<div class="audio-times"><span class="audio-cur">0:00</span><span class="audio-tot">' + fmtTime(a.sec || 0) + '</span></div>' +
          '</div>' +
          '<button class="audio-rate" type="button" aria-label="재생 속도 1배">1.0x</button>' +
        '</div>' +
        '<details class="audio-script">' +
          '<summary><span class="when-closed">대본 보기</span><span class="when-open">대본 접기</span></summary>' +
          '<div class="audio-script-body"><p>' + escHtml(a.script || '') + '</p></div>' +
        '</details>' +
        '<audio class="audio-el" preload="metadata" src="' + escHtml(a.src) + '"></audio>' +
      '</section>';
  }

  function stopAudio() {
    if (audioState && audioState.el) {
      try { audioState.el.pause(); } catch (e) {}
    }
    audioState = null;
  }

  function audioSlideAt(slides, frac) {
    var idx = 0;
    for (var i = 0; i < slides.length; i++) {
      if (frac + 0.0005 >= (slides[i].at || 0)) idx = i;
    }
    return idx;
  }

  function setupAudio(l) {
    stopAudio();
    var box = document.querySelector('#lecture .audio-board');
    if (!box || !l.audio) return;
    var slides = l.audio.slides || [];
    var el = box.querySelector('.audio-el');
    if (!slides.length || !el) return;
    var st = {
      el: el, slides: slides, idx: 0, drawn: false, rateIdx: 0, manualUntil: 0, dragging: false,
      box: box,
      playBtn: box.querySelector('.audio-play'),
      ico: box.querySelector('.ap-ico'),
      lbl: box.querySelector('.ap-lbl'),
      seek: box.querySelector('.audio-seek'),
      cur: box.querySelector('.audio-cur'),
      tot: box.querySelector('.audio-tot'),
      rateBtn: box.querySelector('.audio-rate'),
      slideBox: box.querySelector('.audio-slide'),
      tagEl: box.querySelector('.as-tag'),
      cntEl: box.querySelector('.as-count'),
      tEl: box.querySelector('.as-title'),
      linesEl: box.querySelector('.as-lines'),
      dots: $$('.audio-dot', box),
      navPrev: box.querySelector('.audio-nav[data-nav="-1"]'),
      navNext: box.querySelector('.audio-nav[data-nav="1"]')
    };
    audioState = st;

    function showSlide(idx, manual) {
      idx = Math.max(0, Math.min(slides.length - 1, idx));
      if (manual) st.manualUntil = Date.now() + 6000;
      if (idx === st.idx && st.drawn) return;
      st.idx = idx;
      st.drawn = true;
      var s = slides[idx];
      st.tagEl.textContent = s.tag;
      st.cntEl.textContent = (idx + 1) + ' / ' + slides.length;
      st.tEl.innerHTML = s.t;
      st.linesEl.innerHTML = s.lines.map(function (x) { return '<li>' + x + '</li>'; }).join('');
      st.dots.forEach(function (d, i) {
        d.classList.toggle('on', i === idx);
        if (i === idx) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current');
      });
      if (st.navPrev) st.navPrev.disabled = (idx === 0);
      if (st.navNext) st.navNext.disabled = (idx === slides.length - 1);
      st.slideBox.classList.remove('swap');
      void st.slideBox.offsetWidth;
      st.slideBox.classList.add('swap');
    }

    function sync() {
      var d = st.el.duration;
      var c = st.el.currentTime || 0;
      if (isFinite(d) && d > 0) {
        st.tot.textContent = fmtTime(d);
        var p = Math.max(0, Math.min(100, c / d * 100));
        if (!st.dragging) st.seek.value = p;
        st.seek.style.setProperty('--p', p.toFixed(1) + '%');
        if (!st.dragging && Date.now() >= st.manualUntil) {
          var idx = audioSlideAt(slides, c / d);
          if (idx !== st.idx) showSlide(idx, false);
        }
      }
      st.cur.textContent = fmtTime(c);
      var playing = !st.el.paused && !st.el.ended;
      st.playBtn.classList.toggle('playing', playing);
      st.ico.textContent = playing ? '❚❚' : '▶';
      st.lbl.textContent = playing ? '일시정지' : (st.el.ended ? '다시 듣기' : (c > 0.05 ? '이어듣기' : '재생'));
      st.playBtn.setAttribute('aria-label', playing ? 'AI 음성 일시정지' : 'AI 음성 재생');
      st.playBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
    }

    function togglePlay() {
      if (st.el.paused) {
        if (st.el.ended || (isFinite(st.el.duration) && st.el.currentTime >= st.el.duration - 0.05)) {
          try { st.el.currentTime = 0; } catch (e) {}
          st.manualUntil = 0;
          showSlide(0, false);
        }
        var pr = st.el.play();
        if (pr && pr.catch) pr.catch(function () {});
      } else {
        st.el.pause();
      }
    }

    st.playBtn.addEventListener('click', togglePlay);

    st.seek.addEventListener('input', function () {
      st.dragging = true;
      var d = st.el.duration;
      if (isFinite(d) && d > 0) {
        var p = Number(st.seek.value);
        var t = d * p / 100;
        st.cur.textContent = fmtTime(t);
        st.seek.style.setProperty('--p', p + '%');
        try { st.el.currentTime = t; } catch (e) {}
      }
    });
    st.seek.addEventListener('change', function () {
      st.dragging = false;
      st.manualUntil = 0;
      sync();
    });

    st.rateBtn.addEventListener('click', function () {
      st.rateIdx = (st.rateIdx + 1) % AUDIO_RATES.length;
      var r = AUDIO_RATES[st.rateIdx];
      st.el.playbackRate = r;
      st.rateBtn.textContent = r.toFixed(2).replace(/0$/, '') + 'x';
      st.rateBtn.setAttribute('aria-label', '재생 속도 ' + r + '배');
    });

    st.dots.forEach(function (d) {
      d.addEventListener('click', function () {
        showSlide(Number(d.getAttribute('data-slide')), true);
      });
    });
    if (st.navPrev) st.navPrev.addEventListener('click', function () { showSlide(st.idx - 1, true); });
    if (st.navNext) st.navNext.addEventListener('click', function () { showSlide(st.idx + 1, true); });

    el.addEventListener('loadedmetadata', sync);
    el.addEventListener('durationchange', sync);
    el.addEventListener('timeupdate', sync);
    el.addEventListener('play', sync);
    el.addEventListener('pause', sync);
    el.addEventListener('ended', function () { st.manualUntil = 0; sync(); });

    showSlide(0, false);
    sync();
  }

  /* ---------- 개념 카드 점프 (예제·퀴즈·검색 공통) ---------- */
  function openConcept(idx) {
    var card = document.querySelector('#lecture .cc[data-cc="' + idx + '"]');
    if (!card) return;
    if (!card.classList.contains('open')) {
      card.classList.add('open');
      var h = card.querySelector('.cc-head');
      if (h) h.setAttribute('aria-expanded', 'true');
    }
    try { card.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { card.scrollIntoView(); }
    card.classList.remove('flash');
    void card.offsetWidth;
    card.classList.add('flash');
    /* 같은 카드를 연달아 눌러도 앞선 타이머가 새 강조를 지우지 않게 카드별로 관리 */
    if (card._flashT) clearTimeout(card._flashT);
    card._flashT = setTimeout(function () { card.classList.remove('flash'); }, 1000);
  }

  /* ---------- 대표 예제: 단계별 힌트 ---------- */
  function renderHints(scrollNew) {
    var ex = run.l.example, ol = $('#exSteps');
    ol.innerHTML = '';
    for (var i = 0; i < run.hintShown; i++) {
      var h = ex.hints[i];
      var link = (h.card != null) ? '<button class="st-link" type="button" data-card="' + h.card + '">개념 ' + (h.card + 1) + '번 카드 다시 보기 ↺</button>' : '';
      var li = document.createElement('li');
      li.className = 'ex-step';
      li.innerHTML = '<span class="st-n" aria-hidden="true">' + (i + 1) + '</span><div class="st-b">' + h.t + (link ? '<br>' + link : '') + '</div>';
      ol.appendChild(li);
    }
    var total = ex.hints.length;
    var btn = $('#nextHint'), rst = $('#resetHint'), c = $('#exConcl');
    if (run.hintShown < total) {
      btn.hidden = false;
      btn.textContent = '힌트 ' + (run.hintShown + 1) + ' 보기 →';
    } else {
      btn.hidden = true;
    }
    rst.hidden = run.hintShown === 0;
    var all = run.hintShown >= total;
    c.hidden = !all;
    if (all) c.innerHTML = '<span class="concl-k">결론</span><div>' + ex.concl + '</div>';
    if (scrollNew && ol.lastElementChild) {
      try { ol.lastElementChild.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {}
    }
  }

  /* ---------- 확인 퀴즈: 소크라테스 힌트·오답 반문 ---------- */
  function cardLabel(idx) {
    var c = run.l.concepts[idx];
    return (idx + 1) + '번 카드 · ' + plain(c.t);
  }

  function toggleQuizHint(qi) {
    var q = run.l.quiz[qi];
    var art = document.querySelector('.q[data-q="' + qi + '"]');
    var btn = art.querySelector('.q-hint-btn'), box = art.querySelector('.q-hint');
    if (box.hidden) {
      if (!box.innerHTML) {
        box.innerHTML = '<span class="hint-k">HINT · 스스로 물어 보기</span><p>' + q.hint + '</p>' +
          '<button class="linkcard" type="button" data-card="' + q.card + '">' +
            '<span class="lkt"><span class="lb">' + cardLabel(q.card) + '</span>' +
            '<span class="sb">눌러서 개념 카드로 이동</span></span><span class="ar">→</span>' +
          '</button>';
      }
      box.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      btn.textContent = '힌트 숨기기';
    } else {
      box.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
      btn.textContent = '힌트 보기';
    }
  }

  function fbHTML(qi, ok, chosen) {
    var q = run.l.quiz[qi], st = run.quiz[qi];
    var link = '<button class="linkcard" type="button" data-card="' + q.card + '">' +
      '<span class="lkt"><span class="lb">' + cardLabel(q.card) + '</span>' +
      '<span class="sb">' + (ok ? '개념 카드 다시 보기' : '눌러서 개념 카드 다시 보기') + '</span></span>' +
      '<span class="ar">→</span></button>';
    if (ok) {
      return '<div class="fb-t"><span class="mk">✓</span>정답입니다</div>' +
        '<p>' + q.why + '</p>' +
        '<div class="ansline">정답 : ' + (q.t === 'mc' ? q.o[q.a] : q.a) + '</div>' +
        '<div class="btns">' + link + '</div>';
    }
    var hint = (q.t === 'mc' && q.miss && q.miss[chosen] != null) ? q.miss[chosen] : q.hint;
    var more = st.tries >= 2
      ? '<p class="fb-more">두 번 틀렸다면 답을 찾기보다 위의 <b>개념 카드</b>를 펼쳐 규칙을 다시 확인하고 풀어 보세요.</p>'
      : '';
    return '<div class="fb-t"><span class="mk">?</span>아직이에요 — 스스로 한 번 더 물어 보세요</div>' +
      '<p>' + hint + '</p>' + more +
      '<div class="btns">' + link +
        '<button class="retry" type="button" data-retry="' + qi + '">다시 풀기</button>' +
      '</div>';
  }

  function markSolved(qi) {
    run.quiz[qi].state = 'solved';
    var art = document.querySelector('.q[data-q="' + qi + '"]');
    if (art) art.classList.add('solved');
    checkFinish();
  }

  function answerMC(qi, oi) {
    var st = run.quiz[qi];
    if (st.state === 'solved') return;
    var q = run.l.quiz[qi];
    var ok = (oi === q.a);
    if (st.firstOk === null) st.firstOk = ok;
    var art = document.querySelector('.q[data-q="' + qi + '"]');
    var btns = art.querySelectorAll('.opt');
    for (var i = 0; i < btns.length; i++) btns[i].classList.remove('wrong', 'right');
    btns[oi].classList.add(ok ? 'right' : 'wrong');
    var fb = art.querySelector('.fb');
    fb.className = 'fb ' + (ok ? 'ok' : 'no');
    fb.hidden = false;
    if (ok) {
      fb.innerHTML = fbHTML(qi, true, null);
      markSolved(qi);
    } else {
      st.tries++;
      fb.innerHTML = fbHTML(qi, false, oi);
      fb.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }

  function padPress(qi, k) {
    var st = run.quiz[qi];
    if (st.state === 'solved') return;
    var box = document.querySelector('.q[data-q="' + qi + '"] [data-padval]');
    if (k === '⌫') { st.val = st.val.slice(0, -1); }
    else if (k === '−') { st.val = st.val.charAt(0) === '-' ? st.val.slice(1) : ('-' + st.val); }
    else if (k === '확인') { submitPad(qi); return; }
    else { if (st.val.replace('-', '').length < 3) st.val += k; }
    box.textContent = st.val === '' ? '?' : st.val;
    box.classList.toggle('filled', st.val !== '');
  }

  function submitPad(qi) {
    var st = run.quiz[qi];
    if (st.state === 'solved') return;
    if (st.val === '' || st.val === '-') return;
    var q = run.l.quiz[qi];
    var ok = (String(Number(st.val)) === String(Number(q.a)));
    if (st.firstOk === null) st.firstOk = ok;
    var art = document.querySelector('.q[data-q="' + qi + '"]');
    var fb = art.querySelector('.fb');
    fb.className = 'fb ' + (ok ? 'ok' : 'no');
    fb.hidden = false;
    if (ok) {
      fb.innerHTML = fbHTML(qi, true, null);
      markSolved(qi);
    } else {
      st.tries++;
      fb.innerHTML = fbHTML(qi, false, null);
      fb.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }

  function retryQuiz(qi) {
    var st = run.quiz[qi];
    var art = document.querySelector('.q[data-q="' + qi + '"]');
    var fb = art.querySelector('.fb');
    fb.className = 'fb'; fb.hidden = true; fb.innerHTML = '';
    $$('.opt', art).forEach(function (b) { b.classList.remove('wrong', 'right'); });
    var box = art.querySelector('[data-padval]');
    if (box) { box.textContent = '?'; box.classList.remove('filled'); st.val = ''; }
  }

  function checkFinish() {
    var all = run.quiz.every(function (s) { return s.state === 'solved'; });
    if (!all) return;
    var okCount = run.quiz.filter(function (s) { return s.firstOk === true; }).length;
    var total = run.l.quiz.length;
    var l = run.l, th = run.theme;
    var wasDone = done[l.id];
    var score = okCount + '/' + total;
    lsSet('g51.lec.c' + l.id, '1');
    lsSet('g51.lec.q' + l.id, score);
    done[l.id] = true;
    scores[l.id] = score;
    renderProgress();
    var f = $('#finish');
    if (f.dataset.shown === '1') return;
    f.dataset.shown = '1';

    /* 21math 기록 전송 — 확인 퀴즈를 마치면 선생님 구글 시트로 남깁니다.
       g5-1 샘플은 배포·승인 전이므로 RECORD_ENABLED = false (전송 안 함).
       켤 때 payload: grade '초5-1', app '하을·가을 첫 5-1 연산', unit 'g5-1 · 1단원 자연수의 혼합 계산 · n강 · 제목' */
    try {
      if (RECORD_ENABLED && window.MathRecord) {
        var wrongList = [];
        run.quiz.forEach(function (s, i) { if (s.firstOk !== true) wrongList.push((i + 1) + '번'); });
        MathRecord.submit({
          grade: RECORD_META.grade,
          app: RECORD_META.app,
          unit: RECORD_META.divider + ' · ' + th.no + ' ' + th.name + ' · ' + l.no + '강 · ' + l.title,
          score: okCount,
          total: total,
          wrong: wrongList.length ? wrongList.join(' · ') : '없음'
        });
      }
    } catch (e) {}

    var nx = nextTarget(l);
    f.hidden = false;
    f.innerHTML = '<div class="stamp" aria-hidden="true"><span>확인 완료</span><b>' + l.no + '강</b></div>' +
      '<div class="fin-body">' +
        '<p class="fin-t">' + (wasDone ? '다시 마쳤어요' : '이 강을 마쳤어요') + '</p>' +
        '<p class="fin-s">확인 퀴즈 ' + score + ' 정답 (첫 시도 기준)<br>' +
          (okCount < total ? '틀린 문항은 개념 카드를 다시 보고, 한 번 더 풀어 보세요.' : '모든 문항을 한 번에 맞혔어요. 다음 강으로 넘어가세요.') +
          '<br>진행도가 저장되어 다음에 열어도 그대로 남습니다.</p>' +
        '<div class="fin-btns">' +
          '<button class="btn line" type="button" data-go="home">강의 목록</button>' +
          (nx ? '<button class="btn dark" type="button" data-go="next" data-next="' + nx.lec.id + '">' + nx.label + '</button>' : '') +
        '</div>' +
      '</div>';
    setTimeout(function () { try { f.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {} }, 120);
  }

  function bindLecture() {
    var root = $('#lecture');
    root.onclick = function (ev) {
      var t = ev.target.closest ? ev.target.closest('button') : null;
      if (!t) return;
      if (t.classList.contains('cc-head')) {
        var card = t.parentNode;
        var open = card.classList.toggle('open');
        t.setAttribute('aria-expanded', open ? 'true' : 'false');
        return;
      }
      if (t.id === 'backBtn' || t.id === 'backBtn2') { showHome(); return; }
      if (t.id === 'nextLec') { openLecture(Number(t.getAttribute('data-next'))); return; }
      if (t.id === 'nextHint') {
        if (run.hintShown < run.l.example.hints.length) { run.hintShown++; renderHints(true); }
        return;
      }
      if (t.id === 'resetHint') { run.hintShown = 0; renderHints(); return; }
      if (t.classList.contains('concept-link') || t.classList.contains('st-link') ||
          t.classList.contains('q-link') || t.classList.contains('linkcard')) {
        openConcept(Number(t.getAttribute('data-card')));
        return;
      }
      if (t.classList.contains('q-hint-btn')) { toggleQuizHint(Number(t.getAttribute('data-hint'))); return; }
      if (t.classList.contains('opt')) { answerMC(Number(t.getAttribute('data-q')), Number(t.getAttribute('data-o'))); return; }
      if (t.classList.contains('pad-k')) { padPress(Number(t.getAttribute('data-pad')), t.getAttribute('data-k')); return; }
      if (t.classList.contains('retry')) { retryQuiz(Number(t.getAttribute('data-retry'))); return; }
      if (t.hasAttribute('data-go')) {
        if (t.getAttribute('data-go') === 'home') showHome();
        else if (t.getAttribute('data-go') === 'next') openLecture(Number(t.getAttribute('data-next')));
      }
    };
  }

  function openLecture(id, opts) {
    var l = lectureById(id);
    if (!l) return;
    var th = l._theme;
    var changedTheme = (th.id !== curThemeId);
    if (changedTheme) {
      curThemeId = th.id;
      ssSet('g51.theme', String(curThemeId));
    }
    readProgress();
    if (changedTheme) renderTheme();
    renderProgress();
    run = {
      l: l, theme: th, hintShown: 0,
      quiz: l.quiz.map(function () { return { state: 'idle', firstOk: null, val: '', tries: 0 }; })
    };
    var root = $('#lecture');
    stopAudio();
    root.innerHTML = lectureHTML(l);
    $('#home').hidden = true;
    root.hidden = false;
    bindLecture();
    setupAudio(l);
    renderHints();
    window.scrollTo(0, 0);
    if (opts && typeof opts.concept === 'number' && l.concepts[opts.concept]) {
      openConcept(opts.concept);
    } else {
      var first = document.querySelector('#lecture .cc[data-cc="0"]');
      if (first) {
        first.classList.add('open');
        var fh = first.querySelector('.cc-head');
        if (fh) fh.setAttribute('aria-expanded', 'true');
      }
    }
  }

  function showHome() {
    run = null;
    stopAudio();
    var root = $('#lecture');
    root.onclick = null;
    root.hidden = true;
    $('#home').hidden = false;
    renderHome();
    window.scrollTo(0, 0);
  }

  function jumpToConcept(lecId, ci) {
    openLecture(lecId, { concept: ci });
  }

  /* ============================================================
     빠른 개념 찾아보기 (검색 + 태그)
     인스턴스 2개: 홈 인라인(#finderHome), 강의 중 시트(#finderModal)
     ============================================================ */
  var FINDERS = [];
  var modalEl = null;

  function renderResults(inst, res) {
    var box = inst.resEl;
    if (!res) {
      box.hidden = true;
      box.innerHTML = '';
      inst.clearBtn.hidden = true;
      return;
    }
    inst.clearBtn.hidden = false;
    box.hidden = false;
    if (!res.groups.length) {
      box.innerHTML = '<div class="f-empty"><b>“' + escHtml(String(res.query).trim()) + '”</b>와 맞는 개념 카드를 찾지 못했어요.<br>' +
        '짧은 키워드로 다시 찾아보세요. 예: 앞에서부터, 곱셈 먼저, 괄호, 3단계</div>';
      return;
    }
    var html = '<div class="f-count">관련 강 ' + res.groups.length + '개 · 개념 카드 ' + res.count + '개</div>';
    res.groups.forEach(function (g) {
      var l = g.info.lec;
      html += '<div class="f-group">' +
        '<button class="f-lec" type="button" data-lec="' + l.id + '">' +
          '<span class="no">' + l.no + '강</span>' +
          '<b>' + hi(l.title, res.terms) + '</b>' +
          '<span class="ar">강 보기 →</span>' +
        '</button>';
      if (g.cards.length) {
        g.cards.forEach(function (it) {
          var kwLine = it.keywords.slice(0, 6).map(function (k) { return hi(k, res.terms); }).join(' · ');
          html += '<button class="f-item" type="button" data-lec="' + l.id + '" data-cc="' + it.ci + '">' +
            '<span class="k">' + escHtml(it.k) + '</span>' +
            '<span class="tx"><span class="t">' + hi(it.title, res.terms) + '</span>' +
              (kwLine ? '<span class="kw">' + kwLine + '</span>' : '') + '</span>' +
            '<span class="ar">→</span>' +
          '</button>';
        });
      } else {
        html += '<div class="f-note">이 강 전체가 관련 있어요. 강을 열어 개념 카드를 확인해 보세요.</div>';
      }
      html += '</div>';
    });
    box.innerHTML = html;
  }

  function makeFinder(root, key) {
    var th = curTheme();
    var tags = th.quickTags || [];
    root.innerHTML =
      '<div class="f-search">' +
        '<svg class="mag" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>' +
        '<input class="f-input" type="search" inputmode="search" enterkeyhint="search" autocomplete="off" ' +
          'placeholder="예: 앞에서부터, 곱셈 먼저, 괄호" aria-label="개념 키워드 검색">' +
        '<button class="f-clear" type="button" aria-label="검색어 지우기" hidden>✕</button>' +
      '</div>' +
      '<div class="f-tags" role="group" aria-label="추천 키워드">' +
        tags.map(function (t) {
          return '<button class="f-tag" type="button" data-tag="' + escHtml(t) + '">#' + escHtml(t) + '</button>';
        }).join('') +
      '</div>' +
      '<div class="f-res" hidden></div>';

    var inst = {
      key: key, root: root,
      input: $('.f-input', root),
      clearBtn: $('.f-clear', root),
      tagsEl: $('.f-tags', root),
      resEl: $('.f-res', root)
    };

    inst.apply = function (forceQuery) {
      var q = (forceQuery != null) ? forceQuery : inst.input.value;
      if (forceQuery != null) inst.input.value = forceQuery;
      var res = findMatches(q);
      renderResults(inst, res);
      var selected = String(q || '').trim();
      $$('.f-tag', inst.tagsEl).forEach(function (b) {
        b.classList.toggle('on', !!selected && b.getAttribute('data-tag') === selected);
      });
      inst.clearBtn.hidden = !selected;
    };

    inst.input.addEventListener('input', function () { inst.apply(); });
    inst.input.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        var first = $('.f-item, .f-lec', inst.resEl);
        if (first) first.click();
      } else if (ev.key === 'Escape' && key === 'modal') {
        closeFinderModal();
      }
    });
    inst.clearBtn.addEventListener('click', function () {
      inst.apply(''); inst.input.value = ''; inst.input.focus();
    });
    inst.tagsEl.addEventListener('click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('.f-tag') : null;
      if (!b) return;
      var t = b.getAttribute('data-tag');
      inst.apply(inst.input.value.trim() === t ? '' : t);
    });
    inst.resEl.addEventListener('click', function (ev) {
      var card = ev.target.closest ? ev.target.closest('.f-item') : null;
      if (card) {
        if (key === 'modal') closeFinderModal();
        jumpToConcept(Number(card.getAttribute('data-lec')), Number(card.getAttribute('data-cc')));
        return;
      }
      var lecBtn = ev.target.closest ? ev.target.closest('.f-lec') : null;
      if (lecBtn) {
        if (key === 'modal') closeFinderModal();
        openLecture(Number(lecBtn.getAttribute('data-lec')));
      }
    });
    FINDERS.push(inst);
    return inst;
  }

  function buildFinders() {
    FINDERS.length = 0;
    var homeBody = $('[data-finder="home"]');
    var modalBody = $('[data-finder="modal"]');
    if (homeBody) makeFinder(homeBody, 'home');
    if (modalBody) makeFinder(modalBody, 'modal');
  }

  function finderByKey(k) {
    for (var i = 0; i < FINDERS.length; i++) if (FINDERS[i].key === k) return FINDERS[i];
    return null;
  }

  function openFinderModal() {
    if (!modalEl) return;
    modalEl.hidden = false;
    document.documentElement.classList.add('modal-open');
    var f = finderByKey('modal');
    if (f) {
      f.apply(f.input.value);
      setTimeout(function () { try { f.input.focus(); } catch (e) {} }, 60);
    }
  }

  function closeFinderModal() {
    if (!modalEl || modalEl.hidden) return;
    modalEl.hidden = true;
    document.documentElement.classList.remove('modal-open');
    try { $('#findBtn').focus(); } catch (e) {}
  }

  /* ============================================================
     홈·전역 바인딩
     ============================================================ */
  function bindHome() {
    $('#lecGrid').addEventListener('click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('.lec-btn') : null;
      if (!b) return;
      openLecture(Number(b.getAttribute('data-id')));
    });
    $('#themeTabs').addEventListener('click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('.utab') : null;
      if (!b) return;
      var id = Number(b.getAttribute('data-theme'));
      if (id === curThemeId) return;
      selectTheme(id);
    });
    $('#brandBtn').addEventListener('click', function () {
      if (!$('#lecture').hidden) showHome();
      else window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  function bindGlobal() {
    modalEl = $('#finderModal');
    $('#findBtn').addEventListener('click', function () {
      var onHome = !$('#home').hidden && $('#lecture').hidden;
      if (onHome) {
        var f = finderByKey('home');
        var box = $('#finderHome');
        try { box.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) { box.scrollIntoView(); }
        if (f) setTimeout(function () { try { f.input.focus(); } catch (e) {} }, 120);
      } else {
        openFinderModal();
      }
    });
    $('#finderClose').addEventListener('click', closeFinderModal);
    modalEl.addEventListener('click', function (ev) {
      if (ev.target === modalEl) closeFinderModal();
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && modalEl && !modalEl.hidden) closeFinderModal();
    });
  }

  /* ---------- 시작 ---------- */
  readProgress();
  renderHome();
  buildFinders();
  bindHome();
  bindGlobal();
})();
