/* 21math 이원수학 · 정육면체 전개도 3D 실험실
   - 순수 HTML/CSS/JS, 외부 라이브러리 없음
   - 전개도 11종(정답) + 10종(함정) 데이터는 index.html 의 #net-data(JSON)에 있음 */
(function () {
  'use strict';

  const $id = (id) => document.getElementById(id);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  /* ================= data ================= */
  const NETS = JSON.parse($id('net-data').textContent);
  const BY_ID = new Map(NETS.map((n) => [n.id, n]));
  const VALID = NETS.filter((n) => n.valid);
  const INVALID = NETS.filter((n) => !n.valid);
  const TYPE_LABEL = { '141': '1-4-1형', '231': '2-3-1형', '222': '2-2-2형', '33': '3-3형', 'trap': '함정 전개도' };
  const COLORS = ['#FFC9A8', '#FFE29A', '#B5E6B5', '#A9D6F5', '#CDBDF2', '#F7B8D0'];
  const LS_DEX = '21math.cubenet.dex.v1';
  const LS_BEST = '21math.cubenet.quizbest.v1';

  /* ================= dom ================= */
  const stage = $id('stage'), scene = $id('scene'), world = $id('world');
  const stageChip = $id('stageChip'), ovPill = $id('ovPill'), foldPct = $id('foldPct');
  const stageNote = $id('stageNote'), stageTip = $id('stageTip'), stageLock = $id('stageLock');
  const tray = $id('tray'), foldRange = $id('foldRange'), foldBtn = $id('foldBtn');
  const lab = $id('lab');
  const tabs = $$('.mtab');

  /* ================= vector math (same as verify_cube_net.py) ================= */
  const V = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  };
  function rot(v, axis, phi) {
    const c = Math.cos(phi), s = Math.sin(phi);
    const ax = V.cross(axis, v), d = V.dot(axis, v);
    return [
      v[0] * c + ax[0] * s + axis[0] * d * (1 - c),
      v[1] * c + ax[1] * s + axis[1] * d * (1 - c),
      v[2] * c + ax[2] * s + axis[2] * d * (1 - c)
    ];
  }
  const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  /* ================= tree (hinge tree rooted at the most central cell) ================= */
  function buildTree(net) {
    const cells = net.cells, n = cells.length;
    const key = (r, c) => r + ',' + c;
    const idxOf = new Map(cells.map((c, i) => [key(c[0], c[1]), i]));
    const adj = cells.map(([r, c]) => {
      const out = [];
      for (const [dr, dc, dir] of [[0, 1, 'R'], [0, -1, 'L'], [1, 0, 'D'], [-1, 0, 'U']]) {
        const j = idxOf.get(key(r + dr, c + dc));
        if (j !== undefined) out.push({ j, dir });
      }
      return out;
    });
    let root = 0, best = null;
    for (let s = 0; s < n; s++) {
      const dist = new Array(n).fill(-1); dist[s] = 0;
      const q = [s];
      while (q.length) { const u = q.shift(); for (const { j } of adj[u]) if (dist[j] < 0) { dist[j] = dist[u] + 1; q.push(j); } }
      const score = [Math.max.apply(null, dist), dist.reduce((a, b) => a + b, 0), s];
      if (!best || score[0] < best[0] || (score[0] === best[0] && (score[1] < best[1] || (score[1] === best[1] && score[2] < best[2])))) { best = score; root = s; }
    }
    const parent = new Array(n).fill(-1), dir = new Array(n).fill(null), children = cells.map(() => []);
    const dist = new Array(n).fill(-1); dist[root] = 0;
    const q = [root];
    while (q.length) {
      const u = q.shift();
      for (const { j, dir: d } of adj[u]) if (dist[j] < 0) { dist[j] = dist[u] + 1; parent[j] = u; dir[j] = d; children[u].push(j); q.push(j); }
    }
    const order = cells.map((_, i) => i).sort((a, b) => dist[a] - dist[b] || a - b);
    return { root, parent, dir, children, dist, order };
  }

  /* numeric folding model (unit square size 1, root centred at origin) */
  function foldFrames(net, t, tree) {
    const cells = net.cells, n = cells.length;
    const frames = new Array(n);
    frames[tree.root] = { P: [-0.5, -0.5, 0], U: [1, 0, 0], V: [0, 1, 0], N: [0, 0, 1] };
    const theta = -(Math.PI / 2) * t; // 뒤쪽(-z)으로 접기: 인쇄면(앞면)이 정육면체 바깥으로 나온다
    for (const i of tree.order) {
      if (i === tree.root) continue;
      const p = tree.parent[i];
      const F = frames[p];
      const dr = cells[i][0] - cells[p][0], dc = cells[i][1] - cells[p][1];
      let H, axis, phi;
      if (dc === 1) { H = V.add(F.P, F.U); axis = F.V; phi = -theta; }
      else if (dc === -1) { H = F.P; axis = F.V; phi = theta; }
      else if (dr === 1) { H = V.add(F.P, F.V); axis = F.U; phi = theta; }
      else { H = F.P; axis = F.U; phi = -theta; }
      const P0 = V.add(F.P, V.add(V.mul(F.V, dr), V.mul(F.U, dc)));
      const R = (x) => V.add(H, rot(V.sub(x, H), axis, phi));
      frames[i] = { P: R(P0), U: rot(F.U, axis, phi), V: rot(F.V, axis, phi), N: rot(F.N, axis, phi) };
    }
    return frames;
  }

  function analyzeNet(net, tree) {
    const fr = foldFrames(net, 1, tree);
    const keys = fr.map((f) => Math.round(f.N[0] * 1e4) + ',' + Math.round(f.N[1] * 1e4) + ',' + Math.round(f.N[2] * 1e4));
    const groups = new Map();
    keys.forEach((k, i) => { if (!groups.has(k)) groups.set(k, []); groups.get(k).push(i); });
    const overlap = Array.from(groups.values()).filter((g) => g.length > 1);
    const ovSet = new Set(), ovTop = new Set();
    overlap.forEach((g) => g.forEach((i, k) => { ovSet.add(i); if (k > 0) ovTop.add(i); }));
    const opp = new Array(net.cells.length).fill(-1);
    const keyIdx = new Map();
    keys.forEach((k, i) => { if (!keyIdx.has(k)) keyIdx.set(k, i); });
    keys.forEach((k, i) => {
      const nk = k.split(',').map((x) => String(-Number(x))).join(',');
      if (keyIdx.has(nk)) opp[i] = keyIdx.get(nk);
    });
    const normals = fr.map((f) => [Math.round(f.N[0] * 1e4) / 1e4 || 0, Math.round(f.N[1] * 1e4) / 1e4 || 0, Math.round(f.N[2] * 1e4) / 1e4 || 0]);
    return { keys, overlap, ovSet, ovTop, opp, uniqueCount: groups.size, normals };
  }

  /* 접힌 뒤 특정 면(겹치는 면 · 별표 면)이 카메라를 향하도록 시점 계산 */
  function viewForNormal(n) {
    let yaw0 = 0, pitch0 = 0;
    if (n[0] > 0.5) yaw0 = -90;
    else if (n[0] < -0.5) yaw0 = 90;
    else if (n[1] > 0.5) pitch0 = 90;
    else if (n[1] < -0.5) pitch0 = -90;
    else if (n[2] < -0.5) yaw0 = 180;
    let yaw, pitch;
    if (yaw0 === 0) yaw = -24;
    else if (yaw0 === 180) yaw = 204;
    else yaw = yaw0 + (yaw0 < 0 ? -22 : 22);
    if (pitch0 === 0) pitch = -20;
    else pitch = pitch0 > 0 ? 70 : -70;
    return { pitch: pitch, yaw: yaw };
  }
  function aimAtFace(idx) {
    if (S.cam.own || !S.info || !S.info.normals || idx < 0) return false;
    const v = viewForNormal(S.info.normals[idx]);
    S.cam = { own: true, pitch: v.pitch, yaw: v.yaw };
    return true;
  }

  /* ================= state ================= */
  const S = {
    mode: 'quiz',
    net: null, tree: null, info: null, els: [],
    t: 0, anim: null, raf: 0,
    cam: { own: false, pitch: 0, yaw: 0 },
    cell: 72,
    locked: false,
    marks: { star: -1, opp: -1 },
    note: '',
    tipHidden: false,
    dragMovedAt: 0
  };

  /* ================= camera ================= */
  function camAngles() {
    if (S.cam.own) return { pitch: S.cam.pitch, yaw: S.cam.yaw };
    return { pitch: -25 * S.t, yaw: -27 * S.t };
  }

  /* ================= build the preserve-3d hinge tree in the DOM ================= */
  function buildStageDOM(net) {
    world.innerHTML = '';
    const tree = S.tree;
    const els = new Array(net.cells.length);
    const make = (i) => {
      const el = document.createElement('div');
      el.className = 'cell' + (i === tree.root ? ' root' : '');
      el.dataset.i = String(i);
      el.style.setProperty('--c', COLORS[i % COLORS.length]);
      el.innerHTML =
        '<div class="fc front"><i class="ovtint"></i><span class="no">' + (i + 1) + '</span><span class="mk star">★</span><span class="mk tick">✓</span></div>' +
        '<div class="fc back"><i class="ovtint"></i><span class="no">' + (i + 1) + '</span></div>';
      els[i] = el;
      for (const ch of tree.children[i]) {
        const cel = make(ch);
        const dc = net.cells[ch][1] - net.cells[i][1];
        const dr = net.cells[ch][0] - net.cells[i][0];
        cel.style.transformOrigin = dc === -1 ? '100% 0%' : (dr === -1 ? '0% 100%' : '0% 0%');
        el.appendChild(cel);
      }
      return el;
    };
    world.appendChild(make(tree.root));
    S.els = els;
  }

  function measureCell(net) {
    const W = scene.clientWidth || 340, H = scene.clientHeight || 290;
    let minR = 9, minC = 9, maxR = -1, maxC = -1;
    for (const [r, c] of net.cells) { minR = Math.min(minR, r); minC = Math.min(minC, c); maxR = Math.max(maxR, r); maxC = Math.max(maxC, c); }
    const Wc = maxC - minC + 1, Hc = maxR - minR + 1;
    const s = Math.min((W - 26) / Wc, (H - 94) / Hc, 98);
    S.cell = Math.max(36, Math.floor(s));
  }

  /* ================= apply fold t (0..1) to DOM + camera ================= */
  function applyFold() {
    if (!S.net || !S.els.length) return;
    const a = -90 * S.t, px = S.cell; // 음수 = 종이를 화면 반대쪽(-z)으로 접는다 (앞면이 바깥으로)
    for (let i = 0; i < S.els.length; i++) {
      if (i === S.tree.root) continue;
      const d = S.tree.dir[i];
      if (d === 'R') S.els[i].style.transform = 'translateX(' + px + 'px) rotateY(' + (-a) + 'deg)';
      else if (d === 'L') S.els[i].style.transform = 'translateX(' + (-px) + 'px) rotateY(' + a + 'deg)';
      else if (d === 'D') S.els[i].style.transform = 'translateY(' + px + 'px) rotateX(' + a + 'deg)';
      else S.els[i].style.transform = 'translateY(' + (-px) + 'px) rotateX(' + (-a) + 'deg)';
    }

    // 6면 중심들의 경계 상자 가운데(평면일 때는 전개도 외접 사각형 중심, 다 접으면 정육면체 중심) → 카메라 피벗
    const fr = foldFrames(S.net, S.t, S.tree);
    let mnx = Infinity, mxx = -Infinity, mny = Infinity, mxy = -Infinity, mnz = Infinity, mxz = -Infinity;
    for (const f of fr) {
      const x0 = f.P[0] + 0.5 * (f.U[0] + f.V[0]);
      const y0 = f.P[1] + 0.5 * (f.U[1] + f.V[1]);
      const z0 = f.P[2] + 0.5 * (f.U[2] + f.V[2]);
      mnx = Math.min(mnx, x0); mxx = Math.max(mxx, x0);
      mny = Math.min(mny, y0); mxy = Math.max(mxy, y0);
      mnz = Math.min(mnz, z0); mxz = Math.max(mxz, z0);
    }
    const cx = (mnx + mxx) / 2 * px, cy = (mny + mxy) / 2 * px, cz = (mnz + mxz) / 2 * px;
    const cam = camAngles();
    const zoom = 1 + 0.14 * S.t + 0.54 * smooth(0.35, 1, S.t);
    world.style.setProperty('--s', px + 'px');
    world.style.transform =
      'rotateX(' + cam.pitch.toFixed(2) + 'deg) rotateY(' + cam.yaw.toFixed(2) + 'deg) ' +
      'scale3d(' + zoom.toFixed(4) + ',' + zoom.toFixed(4) + ',' + zoom.toFixed(4) + ') ' +
      'translate3d(' + (-cx).toFixed(2) + 'px,' + (-cy).toFixed(2) + 'px,' + (-cz).toFixed(2) + 'px)';

    // overlap highlight (only once folded)
    const folded = S.t >= 0.96;
    for (let i = 0; i < S.els.length; i++) {
      const el = S.els[i];
      el.classList.toggle('is-ov', folded && S.info.ovSet.has(i));
      el.classList.toggle('is-ovtop', folded && S.info.ovTop.has(i));
    }
    const pct = Math.round(S.t * 100);
    foldPct.textContent = pct + '%';
    if (document.activeElement !== foldRange || S.anim) foldRange.value = String(pct);
    foldRange.style.setProperty('--fill', pct + '%');
    const ovShow = folded && S.info.overlap.length > 0;
    ovPill.hidden = !ovShow;
    if (ovShow) {
      ovPill.textContent = '⚠ 겹침: ' + S.info.overlap.map((g) => g.map((i) => i + 1).join('·')).join(', ') + '번';
    }
    stage.dataset.t = S.t.toFixed(3);
    stage.dataset.folded = S.t >= 0.999 ? '1' : '0';
    foldBtn.textContent = S.t > 0.5 ? '↩ 펼쳐 보기' : '▶ 접어 보기';

    // hooks when the net is fully folded
    if (S.t >= 0.999) {
      if (S.mode === 'quiz' && (Q.phase === 'picked' || Q.phase === 'folding')) finalizeQuiz();
      if (S.mode === 'opp' && O.pendingReveal) { O.pendingReveal = false; revealOpp(); }
    }
  }

  /* ================= small ui helpers ================= */
  function updateTip() {
    stageTip.hidden = S.locked || !!S.note || S.tipHidden;
  }
  function setLocked(locked, msg) {
    S.locked = !!locked;
    foldRange.disabled = S.locked;
    foldBtn.disabled = S.locked;
    tray.classList.toggle('locked', S.locked);
    stageLock.hidden = !S.locked;
    if (msg) stageLock.textContent = msg;
    updateTip();
  }
  function setNote(text) {
    S.note = text || '';
    stageNote.textContent = S.note;
    stageNote.hidden = !S.note;
    updateTip();
  }
  function setMarks(star, opp) {
    S.marks.star = (star === undefined || star === null) ? -1 : star;
    S.marks.opp = (opp === undefined || opp === null) ? -1 : opp;
    refreshMarks();
  }
  function refreshMarks() {
    S.els.forEach((el, i) => {
      el.classList.toggle('is-star', i === S.marks.star);
      el.classList.toggle('is-opp', i === S.marks.opp);
    });
  }

  /* ================= load a net into the stage ================= */
  function loadNet(net, opts) {
    opts = opts || {};
    cancelAnim();
    S.net = net;
    S.tree = buildTree(net);
    S.info = analyzeNet(net, S.tree);
    S.t = (opts.t === undefined) ? 0 : opts.t;
    S.cam = { own: false, pitch: 0, yaw: 0 };
    S.marks = { star: -1, opp: -1 };
    buildStageDOM(net);
    measureCell(net);
    stage.dataset.net = net.id;
    stage.dataset.valid = net.valid ? '1' : '0';
    setMarks(opts.star, -1);
    setNote(opts.note || '');
    setLocked(!!opts.locked, opts.lockMsg);
    scene.classList.toggle('clickable', S.mode === 'opp');
    applyFold();
  }

  /* ================= fold animation ================= */
  function cancelAnim() {
    if (S.raf) cancelAnimationFrame(S.raf);
    S.raf = 0; S.anim = null;
  }
  function animateTo(target, dur, done) {
    cancelAnim();
    target = Math.max(0, Math.min(1, target));
    const from = S.t;
    if (Math.abs(target - from) < 0.002) {
      S.t = target; applyFold();
      if (done) done();
      return;
    }
    if (dur === undefined || dur === null) dur = Math.max(280, 1150 * Math.abs(target - from));
    S.anim = { from: from, to: target, start: performance.now(), dur: dur, done: done };
    S.raf = requestAnimationFrame(tick);
  }
  function tick(ts) {
    const a = S.anim;
    if (!a) { S.raf = 0; return; }
    if (ts === undefined) ts = performance.now();
    const p = Math.min(1, Math.max(0, (ts - a.start) / a.dur));
    const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
    S.t = a.from + (a.to - a.from) * e;
    applyFold();
    if (p < 1) {
      S.raf = requestAnimationFrame(tick);
    } else {
      S.raf = 0; S.anim = null;
      S.t = a.to;
      applyFold();
      if (a.done) a.done();
    }
  }

  /* ================= stage controls ================= */
  foldRange.addEventListener('input', () => {
    if (S.locked) return;
    cancelAnim();
    S.t = Math.max(0, Math.min(1, Number(foldRange.value) / 100));
    applyFold();
  });
  foldBtn.addEventListener('click', () => {
    if (S.locked) return;
    S.tipHidden = true; updateTip();
    animateTo(S.t > 0.5 ? 0 : 1);
  });
  $id('viewFront').addEventListener('click', () => {
    S.cam = { own: true, pitch: 0, yaw: 0 };
    applyFold();
  });
  $id('viewTop').addEventListener('click', () => {
    S.cam = { own: true, pitch: -62, yaw: -16 };
    applyFold();
  });
  $id('viewReset').addEventListener('click', () => {
    S.cam = { own: false, pitch: 0, yaw: 0 };
    applyFold();
  });

  /* ================= drag to rotate ================= */
  let drag = null;
  scene.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, moved: false, id: e.pointerId };
  });
  window.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < 6) return;
      drag.moved = true;
      scene.classList.add('dragging');
      if (!S.cam.own) { const c = camAngles(); S.cam = { own: true, pitch: c.pitch, yaw: c.yaw }; }
      drag.px = e.clientX; drag.py = e.clientY;
      S.tipHidden = true; updateTip();
    }
    const mx = e.clientX - drag.px, my = e.clientY - drag.py;
    drag.px = e.clientX; drag.py = e.clientY;
    S.cam.yaw += mx * 0.5;
    S.cam.pitch = Math.max(-86, Math.min(86, S.cam.pitch - my * 0.5));
    applyFold();
  });
  const endDrag = () => {
    if (!drag) return;
    if (drag.moved) {
      S.dragMovedAt = performance.now();
      scene.classList.remove('dragging');
    }
    drag = null;
  };
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);

  world.addEventListener('click', (e) => {
    if (performance.now() - S.dragMovedAt < 250) return;
    const cell = e.target && e.target.closest ? e.target.closest('.cell') : null;
    if (!cell) return;
    if (S.mode === 'opp') onOppCellClick(Number(cell.dataset.i));
  });

  /* ================= SVG mini net ================= */
  function netSVG(net) {
    const U = 24, pad = 3;
    let minR = 9, minC = 9, maxR = -1, maxC = -1;
    for (const [r, c] of net.cells) { minR = Math.min(minR, r); minC = Math.min(minC, c); maxR = Math.max(maxR, r); maxC = Math.max(maxC, c); }
    const W = (maxC - minC + 1) * U + pad * 2, H = (maxR - minR + 1) * U + pad * 2;
    let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + net.name + ' 전개도" preserveAspectRatio="xMidYMid meet">';
    net.cells.forEach((rc, i) => {
      const x = pad + (rc[1] - minC) * U, y = pad + (rc[0] - minR) * U;
      s += '<rect x="' + (x + 0.8) + '" y="' + (y + 0.8) + '" width="' + (U - 1.6) + '" height="' + (U - 1.6) + '" rx="4" fill="' + COLORS[i % 6] + '" stroke="rgba(16,27,45,.4)" stroke-width="1"/>';
      s += '<text x="' + (x + U / 2) + '" y="' + (y + U / 2 + 0.4) + '" text-anchor="middle" dominant-baseline="central" font-size="11.5" font-weight="800" fill="#1C2C42">' + (i + 1) + '</text>';
    });
    return s + '</svg>';
  }

  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  /* ================= ① OX quiz ================= */
  const Q = { set: [], idx: 0, picked: null, phase: 'ask', score: 0, results: [], hintOpen: false, resultShown: false, best: 0 };
  try { Q.best = Number(localStorage.getItem(LS_BEST) || 0) || 0; } catch (e) { Q.best = 0; }

  const quizProgress = $id('quizProgress'), quizScore = $id('quizScore'), quizBar = $id('quizBar'), quizNo = $id('quizNo');
  const btnO = $id('btnO'), btnX = $id('btnX');
  const quizSub = $id('quizSub'), quizHintBtn = $id('quizHintBtn'), quizCheckBtn = $id('quizCheckBtn');
  const quizHint = $id('quizHint'), quizFeed = $id('quizFeed'), quizNextBtn = $id('quizNextBtn');
  const quizPlay = $id('quizPlay'), quizResult = $id('quizResult');

  function startQuizSet() {
    const vs = shuffle(VALID.map((n) => n.id)).slice(0, 5);
    const ins = shuffle(INVALID.map((n) => n.id)).slice(0, 5);
    Q.set = shuffle(vs.concat(ins));
    Q.idx = 0; Q.score = 0; Q.results = []; Q.resultShown = false;
    quizPlay.hidden = false; quizResult.hidden = true;
    loadQuizQuestion();
  }

  function loadQuizQuestion() {
    Q.picked = null; Q.phase = 'ask'; Q.hintOpen = false;
    const net = BY_ID.get(Q.set[Q.idx]);
    loadNet(net, { t: 0, locked: true, lockMsg: '👇 아래에서 O / X를 먼저 골라 보세요' });
    stageChip.textContent = 'Q' + (Q.idx + 1) + ' · 이 전개도를 접으면?';
    [btnO, btnX].forEach((b) => { b.classList.remove('sel', 'dim'); b.disabled = false; });
    quizCheckBtn.disabled = true; quizCheckBtn.classList.remove('pulse'); quizCheckBtn.textContent = '🧊 3D로 접어 확인';
    quizHintBtn.disabled = false; quizHintBtn.textContent = '💡 힌트 보기';
    quizHint.hidden = true;
    quizHint.innerHTML = '<b>💡 힌트</b>' + net.hint;
    quizFeed.hidden = true; quizFeed.innerHTML = ''; quizFeed.className = 'feed';
    quizNextBtn.hidden = true;
    quizNo.textContent = String(Q.idx + 1);
    quizSub.innerHTML = '위 실험대의 전개도를 살펴본 뒤, <b>O(된다)</b> 또는 <b>X(안 된다)</b>를 골라 보세요.';
    renderQuizMeta();
  }

  function renderQuizMeta() {
    quizProgress.textContent = '문제 ' + (Q.idx + 1) + ' / 10';
    quizScore.textContent = '맞힘 ' + Q.score;
    let bar = '';
    for (let i = 0; i < 10; i++) {
      let cls = 'qb';
      if (Q.results[i]) cls += Q.results[i].correct ? ' ok' : ' no';
      else if (i === Q.idx && !Q.resultShown) cls += ' cur';
      bar += '<i class="' + cls + '"></i>';
    }
    quizBar.innerHTML = bar;
  }

  function pickQuiz(ans) {
    if (Q.phase !== 'ask') return;
    Q.picked = ans; Q.phase = 'picked';
    [btnO, btnX].forEach((b) => {
      const me = b.dataset.ans === ans;
      b.classList.toggle('sel', me); b.classList.toggle('dim', !me); b.disabled = true;
    });
    quizCheckBtn.disabled = false; quizCheckBtn.classList.add('pulse');
    quizSub.innerHTML = '좋아요! 머릿속으로 접어 봤다면, 이제 <b>🧊 3D로 접어 확인</b>을 눌러 직접 관찰해 보세요.';
    setLocked(false);
    setNote('');
    updateTip();
  }
  btnO.addEventListener('click', () => pickQuiz('O'));
  btnX.addEventListener('click', () => pickQuiz('X'));

  quizHintBtn.addEventListener('click', () => {
    Q.hintOpen = !Q.hintOpen;
    quizHint.hidden = !Q.hintOpen;
    quizHintBtn.textContent = Q.hintOpen ? '💡 힌트 닫기' : '💡 힌트 보기';
  });

  quizCheckBtn.addEventListener('click', () => {
    if (Q.phase !== 'picked') return;
    Q.phase = 'folding';
    quizCheckBtn.disabled = true; quizCheckBtn.classList.remove('pulse'); quizCheckBtn.textContent = '접는 중…';
    S.tipHidden = true; updateTip();
    animateTo(1, 1200);
  });

  function finalizeQuiz() {
    if (Q.phase !== 'picked' && Q.phase !== 'folding') return;
    Q.phase = 'done';
    const net = S.net;
    const correctAns = net.valid ? 'O' : 'X';
    const ok = Q.picked === correctAns;
    if (ok) Q.score++;
    Q.results[Q.idx] = { id: net.id, picked: Q.picked, correct: ok };
    quizCheckBtn.disabled = true; quizCheckBtn.classList.remove('pulse'); quizCheckBtn.textContent = '🧊 접어서 확인 완료';
    stageChip.textContent = TYPE_LABEL[net.type] + ' · ' + net.name;
    if (net.valid) setNote('✅ 6개 면이 모두 서로 다른 면이 됐어요 — 겹치는 면이 없어요.');
    else if (S.info.overlap.length) {
      const first = S.info.overlap[0];
      setNote('⚠ 빨간 테두리로 깜빡이는 면이 같은 자리에 겹쳤어요 (' + first.map((i) => (i + 1) + '번').join('·') + ').');
    }
    const ovTxt = net.valid ? '' :
      '<p class="fwhy"><b>겹친 면:</b> ' + S.info.overlap.map((g) => g.map((i) => (i + 1) + '번').join(' · ')).join(' / ') + '</p>';
    let html;
    if (ok) {
      html = '<p class="ftitle">🎉 정답! 이 전개도는 ' + (net.valid ? '정육면체가 됩니다 (O)' : '정육면체가 안 됩니다 (X)') + '.</p>' +
        '<p>' + (net.valid
          ? '6개 면이 모두 서로 다른 방향을 보고 있어요. 겹치는 면이 하나도 없지요!'
          : '빨간 테두리로 깜빡이는 면이 같은 자리로 접혀 겹쳤어요. 그래서 정육면체가 될 수 없어요.') + '</p>' +
        ovTxt + '<p class="fwhy">' + net.why + '</p>';
    } else {
      html = '<p class="ftitle">😯 아쉬워요! 정답은 ' + (net.valid ? 'O (된다)' : 'X (안 된다)') + '예요.</p>' +
        '<p>' + (net.valid
          ? '접힌 모습을 손가락으로 돌려 보세요 — 어느 두 면도 겹치지 않았지요? 6개 면이 모두 다른 면이 됐어요.'
          : '접힌 모습을 손가락으로 돌려 보며 <b>빨간 테두리로 깜빡이는 면</b>을 찾아보세요. 두 면이 같은 자리에 겹쳤어요.') + '</p>' +
        ovTxt + '<p class="fwhy">' + net.why + '</p>';
    }
    quizFeed.innerHTML = html;
    quizFeed.className = 'feed ' + (ok ? 'good' : 'bad');
    quizFeed.hidden = false;
    quizNextBtn.hidden = false;
    quizNextBtn.textContent = Q.idx === 9 ? '결과 보기 →' : '다음 문제 →';
    renderQuizMeta();
    // 함정 전개도는 겹치는 면이 화면 쪽으로 오도록 시점을 자동으로 돌려 준다
    if (!net.valid && S.info.overlap.length && aimAtFace(S.info.overlap[0][0])) applyFold();
  }

  quizNextBtn.addEventListener('click', () => {
    if (Q.idx >= 9) { showQuizResult(); return; }
    Q.idx++;
    loadQuizQuestion();
  });

  function showQuizResult() {
    Q.resultShown = true;
    quizPlay.hidden = true; quizResult.hidden = false;
    $id('resultScore').textContent = String(Q.score);
    if (Q.score > Q.best) { Q.best = Q.score; try { localStorage.setItem(LS_BEST, String(Q.best)); } catch (e) { /* ignore */ } }
    $id('resultBest').textContent = '최고 기록 ' + Q.best + ' / 10';
    const sc = Q.score;
    $id('resultMsg').textContent = sc === 10 ? '완벽해요! 전개도 달인 🏆'
      : sc >= 8 ? '아주 잘했어요! 👏 거의 다 왔어요.'
      : sc >= 6 ? '좋아요! 틀린 전개도만 한 번 더 접어 보면 완벽해져요.'
      : '괜찮아요! 틀린 전개도를 도감에서 다시 접어 보면 금방 눈에 들어와요.';
    const wrongs = Q.results.filter((r) => r && !r.correct);
    const list = $id('resultList');
    if (!wrongs.length) {
      list.innerHTML = '<p class="allok">10문제를 모두 맞혔어요! 🎉</p>';
    } else {
      list.innerHTML = '<h3 class="rltitle">다시 볼 전개도</h3>' + wrongs.map((r) => {
        const n = BY_ID.get(r.id);
        return '<div class="rlitem"><div class="rlart">' + netSVG(n) + '</div>' +
          '<div class="rltxt"><b>' + TYPE_LABEL[n.type] + ' · ' + n.name + '</b>' +
          '<span>정답: ' + (n.valid ? 'O (된다)' : 'X (안 된다)') + ' — ' + n.why + '</span></div></div>';
      }).join('');
    }
    renderQuizMeta();
  }
  $id('quizRestart').addEventListener('click', () => startQuizSet());
  $id('quizToDex').addEventListener('click', () => setMode('dex'));

  function enterQuiz() {
    if (!Q.set.length) { startQuizSet(); return; }
    const net = BY_ID.get(Q.set[Q.idx]);
    if (Q.resultShown) {
      loadNet(net, { t: 1, locked: false });
      stageChip.textContent = TYPE_LABEL[net.type] + ' · ' + net.name;
      setNote(net.valid ? '✅ 6개 면이 모두 서로 다른 면이 됐어요 — 겹치는 면이 없어요.' : '⚠ 빨간 테두리로 깜빡이는 면이 같은 자리에 겹쳤어요.');
    } else if (Q.phase === 'ask' || Q.phase === 'picked') {
      loadNet(net, { t: 0, locked: Q.phase === 'ask', lockMsg: '👇 아래에서 O / X를 먼저 골라 보세요' });
      stageChip.textContent = 'Q' + (Q.idx + 1) + ' · 이 전개도를 접으면?';
      setNote('');
    } else if (Q.phase === 'done') {
      loadNet(net, { t: 1, locked: false });
      stageChip.textContent = TYPE_LABEL[net.type] + ' · ' + net.name;
      setNote(net.valid ? '✅ 6개 면이 모두 서로 다른 면이 됐어요 — 겹치는 면이 없어요.' : '⚠ 빨간 테두리로 깜빡이는 면이 같은 자리에 겹쳤어요.');
      if (!net.valid && S.info.overlap.length && aimAtFace(S.info.overlap[0][0])) applyFold();
    }
    renderQuizMeta();
  }

  /* ================= ② opposite face ================= */
  const O = { netId: null, star: -1, opp: -1, phase: 'ask', round: 0, solved: 0, tries: 0, hintOpen: false, pendingReveal: false, gotIt: false };
  const oppProgress = $id('oppProgress'), oppScore = $id('oppScore'), oppSub = $id('oppSub');
  const oppHintBtn = $id('oppHintBtn'), oppCheckBtn = $id('oppCheckBtn'), oppHint = $id('oppHint');
  const oppFeed = $id('oppFeed'), oppNextBtn = $id('oppNextBtn');

  function oppHintFor(net, star, opp) {
    const a = net.cells[star], b = net.cells[opp];
    const dr = Math.abs(a[0] - b[0]), dc = Math.abs(a[1] - b[1]);
    if ((a[0] === b[0] && dc === 2) || (a[1] === b[1] && dr === 2)) {
      return '⭐ 면과 <b>같은 줄에서 한 칸 건너뛴 면</b>이 있나요? 일렬로 놓인 세 면은 가운데 면을 축으로 접히면 양 끝이 서로 마주 보게 돼요.';
    }
    return '⭐ 면과 <b>같은 줄에서 두 칸 떨어진 면</b>이 아니라면, 옆으로 꺾어 접었을 때 반대편에 오는 면이에요. ⭐ 면에서 시작해 이웃한 면을 하나씩 따라가 보세요.';
  }

  function newOppQuestion() {
    let net;
    do { net = VALID[Math.floor(Math.random() * VALID.length)]; } while (net.id === O.netId && VALID.length > 1);
    const tree = buildTree(net);
    const info = analyzeNet(net, tree);
    const star = Math.floor(Math.random() * 6);
    O.netId = net.id; O.star = star; O.opp = info.opp[star];
    O.phase = 'ask'; O.round++; O.tries = 0; O.hintOpen = false; O.pendingReveal = false; O.gotIt = false;
    loadNet(net, { t: 0, locked: true, lockMsg: '👇 별표 면과 마주 보는 면을 먼저 골라 보세요', star: star });
    stageChip.textContent = TYPE_LABEL[net.type] + ' · ' + net.name;
    setNote('');
    oppHint.hidden = true; oppHintBtn.textContent = '💡 힌트 보기';
    oppHint.innerHTML = '<b>💡 힌트</b>' + oppHintFor(net, star, O.opp);
    oppFeed.hidden = true; oppFeed.innerHTML = ''; oppFeed.className = 'feed';
    oppNextBtn.hidden = true;
    oppCheckBtn.disabled = true; oppCheckBtn.classList.remove('pulse'); oppCheckBtn.textContent = '🧊 3D로 접어 확인하기';
    oppSub.innerHTML = '위 실험대에서 <b>⭐ ' + (star + 1) + '번 면</b>을 뺀 나머지 면 중, 마주 보는 면을 눌러 보세요.';
    renderOppMeta();
  }

  function renderOppMeta() {
    oppProgress.textContent = '도전 ' + O.round;
    oppScore.textContent = '맞힘 ' + O.solved;
  }

  function onOppCellClick(idx) {
    if (!O.netId) return;
    if (idx === O.star) {
      oppFeed.className = 'feed'; oppFeed.hidden = false;
      oppFeed.innerHTML = '<p><b>⭐ 표시된 면이에요.</b> 다른 면 중에서 마주 보는 면을 골라 보세요.</p>';
      return;
    }
    if (O.phase === 'done') return;
    O.tries++;
    setLocked(false); updateTip();
    oppCheckBtn.disabled = false; oppCheckBtn.classList.add('pulse');
    if (idx === O.opp) {
      O.phase = 'done'; O.solved++; O.gotIt = true;
      S.marks.opp = idx; refreshMarks();
      oppCheckBtn.classList.remove('pulse');
      oppFeed.className = 'feed good'; oppFeed.hidden = false;
      oppFeed.innerHTML = '<p class="ftitle">🎉 정답! ⭐ ' + (O.star + 1) + '번 면과 마주 보는 면은 ' + (idx + 1) + '번 면이에요.</p>' +
        '<p>이제 <b>🧊 3D로 접어 확인하기</b>를 눌러 두 면이 정말 반대편에 있는지 눈으로 확인해 보세요.</p>';
      oppNextBtn.hidden = false;
      renderOppMeta();
    } else {
      const el = S.els[idx];
      if (el) { el.classList.add('is-wrong'); setTimeout(() => el.classList.remove('is-wrong'), 750); }
      oppFeed.className = 'feed bad'; oppFeed.hidden = false;
      oppFeed.innerHTML = '<p class="ftitle">😯 아쉬워요! ' + (idx + 1) + '번 면은 ' + (O.star + 1) + '번 면과 마주 보는 면이 아니에요.</p>' +
        '<p>마주 보는 면은 접었을 때 <b>서로 반대쪽</b>에 있어서, 붙어 있는 면이나 이웃한 면이 될 수 없어요. 다시 찾아보세요.</p>';
      if (!O.hintOpen) { O.hintOpen = true; oppHint.hidden = false; oppHintBtn.textContent = '💡 힌트 닫기'; }
    }
  }

  oppHintBtn.addEventListener('click', () => {
    O.hintOpen = !O.hintOpen;
    oppHint.hidden = !O.hintOpen;
    oppHintBtn.textContent = O.hintOpen ? '💡 힌트 닫기' : '💡 힌트 보기';
  });

  oppCheckBtn.addEventListener('click', () => {
    if (oppCheckBtn.disabled) return;
    S.tipHidden = true; updateTip();
    if (S.t >= 0.999) { revealOpp(); return; }
    O.pendingReveal = true;
    oppCheckBtn.disabled = true; oppCheckBtn.classList.remove('pulse');
    animateTo(1, 1200);
  });

  function revealOpp() {
    S.marks.opp = O.opp; refreshMarks();
    O.phase = 'done';
    oppCheckBtn.disabled = true; oppCheckBtn.classList.remove('pulse'); oppCheckBtn.textContent = '🧊 접어서 확인 완료';
    oppNextBtn.hidden = false;
    setNote('⭐ ' + (O.star + 1) + '번 면과 마주 보는 면은 ' + (O.opp + 1) + '번 면이에요 — 서로 반대편!');
    oppFeed.className = 'feed good'; oppFeed.hidden = false;
    if (O.gotIt) {
      oppFeed.innerHTML = '<p class="ftitle">✔ 확인 완료! ⭐ ' + (O.star + 1) + '번과 ' + (O.opp + 1) + '번은 정말 서로 반대편에 있어요.</p>' +
        '<p>한쪽 면을 정면으로 보고 있으면 다른 쪽 면은 보이지 않지요? 손가락으로 <b>돌려 가며</b> 두 면을 모두 찾아보세요.</p>';
    } else {
      oppFeed.innerHTML = '<p class="ftitle">🔎 3D에서 확인해 보세요 — ⭐ ' + (O.star + 1) + '번 면과 마주 보는 면은 <b>' + (O.opp + 1) + '번 면</b>이에요.</p>' +
        '<p>두 면은 서로 반대편이라 한쪽을 보고 있으면 다른 쪽은 보이지 않아요. 손가락으로 <b>돌려 가며</b> 확인해 보세요. 다음 문제에서 꼭 직접 찾아봐요!</p>';
    }
    renderOppMeta();
    if (aimAtFace(O.star)) applyFold();
  }

  oppNextBtn.addEventListener('click', () => newOppQuestion());

  function enterOpp() {
    if (!O.netId || O.phase === 'done') { newOppQuestion(); return; }
    // resume current question
    const net = BY_ID.get(O.netId);
    loadNet(net, { t: 0, locked: O.tries === 0, lockMsg: '👇 별표 면과 마주 보는 면을 먼저 골라 보세요', star: O.star });
    stageChip.textContent = TYPE_LABEL[net.type] + ' · ' + net.name;
    setNote('');
    oppCheckBtn.disabled = O.tries === 0; oppCheckBtn.classList.remove('pulse');
    oppHint.hidden = true; oppHintBtn.textContent = '💡 힌트 보기';
    oppHint.innerHTML = '<b>💡 힌트</b>' + oppHintFor(net, O.star, O.opp);
    oppFeed.hidden = true; oppFeed.innerHTML = ''; oppFeed.className = 'feed';
    oppNextBtn.hidden = true;
    oppSub.innerHTML = '위 실험대에서 <b>⭐ ' + (O.star + 1) + '번 면</b>을 뺀 나머지 면 중, 마주 보는 면을 눌러 보세요.';
    renderOppMeta();
  }

  /* ================= ③ dex ================= */
  const D = { filter: 'all', learned: {}, sel: null };
  try {
    const raw = JSON.parse(localStorage.getItem(LS_DEX) || '{}');
    if (raw && typeof raw === 'object') D.learned = raw;
  } catch (e) { D.learned = {}; }
  const dexGrid = $id('dexGrid'), dexCount = $id('dexCount');

  function saveDex() { try { localStorage.setItem(LS_DEX, JSON.stringify(D.learned)); } catch (e) { /* ignore */ } }
  function dexList() { return D.filter === 'all' ? VALID : VALID.filter((n) => n.type === D.filter); }
  function dexCountNow() { return VALID.filter((n) => D.learned[n.id]).length; }

  function renderDex() {
    const list = dexList();
    dexGrid.innerHTML = list.map((n) => {
      const idx = VALID.indexOf(n);
      const done = !!D.learned[n.id];
      return '<article class="dcard' + (D.sel === n.id ? ' on' : '') + '" data-id="' + n.id + '">' +
        '<div class="dtop"><span class="dtype">' + TYPE_LABEL[n.type] + '</span><span class="dnum">' + String.fromCharCode(0x2460 + idx) + '</span></div>' +
        '<button class="dmain" type="button" data-open="' + n.id + '" aria-label="' + n.name + ' 전개도 불러오기">' +
        '<div class="dart">' + netSVG(n) + '</div><h3 class="dname">' + n.name + '</h3></button>' +
        '<button class="dcheck' + (done ? ' done' : '') + '" type="button" data-learn="' + n.id + '" aria-pressed="' + done + '">' + (done ? '접었어요! ✓' : '접어봤어요 ✓') + '</button>' +
        '</article>';
    }).join('');
    $$('.dcard', dexGrid).forEach((card) => {
      const id = card.dataset.id;
      card.querySelector('[data-open]').addEventListener('click', () => selectDex(id, true));
      card.querySelector('[data-learn]').addEventListener('click', (e) => { e.stopPropagation(); toggleLearned(id); });
    });
    dexCount.textContent = '접어 본 전개도 ' + dexCountNow() + ' / ' + VALID.length;
  }

  function toggleLearned(id) {
    if (D.learned[id]) delete D.learned[id]; else D.learned[id] = true;
    saveDex();
    const btn = dexGrid.querySelector('[data-learn="' + id + '"]');
    if (btn) {
      const done = !!D.learned[id];
      btn.classList.toggle('done', done);
      btn.textContent = done ? '접었어요! ✓' : '접어봤어요 ✓';
      btn.setAttribute('aria-pressed', String(done));
    }
    dexCount.textContent = '접어 본 전개도 ' + dexCountNow() + ' / ' + VALID.length;
  }

  function selectDex(id, fromClick) {
    const net = BY_ID.get(id);
    if (!net) return;
    D.sel = id;
    loadNet(net, { t: 0, locked: false });
    stageChip.textContent = TYPE_LABEL[net.type] + ' · ' + net.name;
    setNote(net.note);
    $$('.dcard', dexGrid).forEach((c) => c.classList.toggle('on', c.dataset.id === id));
    if (fromClick && window.matchMedia('(max-width: 899px)').matches) {
      const r = lab.getBoundingClientRect();
      if (r.top < 0 || r.bottom < 200) lab.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  $id('dexChips').addEventListener('click', (e) => {
    const b = e.target.closest('.chip');
    if (!b) return;
    D.filter = b.dataset.type;
    $$('.chip', $id('dexChips')).forEach((c) => c.classList.toggle('on', c === b));
    renderDex();
  });

  function enterDex() {
    renderDex();
    if (!D.sel) D.sel = VALID[0].id;
    selectDex(D.sel, false);
  }

  /* ================= mode switching ================= */
  function setMode(mode) {
    S.mode = mode;
    tabs.forEach((t) => {
      const on = t.dataset.mode === mode;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
    });
    $id('panelQuiz').hidden = mode !== 'quiz';
    $id('panelOpp').hidden = mode !== 'opp';
    $id('panelDex').hidden = mode !== 'dex';
    if (mode === 'quiz') enterQuiz();
    else if (mode === 'opp') enterOpp();
    else enterDex();
  }
  tabs.forEach((t) => t.addEventListener('click', () => { if (S.mode !== t.dataset.mode) setMode(t.dataset.mode); }));

  /* ================= resize ================= */
  function onResize() {
    if (!S.net) return;
    const old = S.cell;
    measureCell(S.net);
    if (old !== S.cell || true) applyFold();
  }
  if ('ResizeObserver' in window) {
    let first = true;
    const ro = new ResizeObserver(() => { if (first) { first = false; return; } onResize(); });
    ro.observe(scene);
  }
  window.addEventListener('resize', onResize);

  /* ================= boot ================= */
  setMode('quiz');
})();
