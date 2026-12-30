// 브라우저에서 실제로 계산되는 작은 VLA. 신경망은 아니지만 단계마다 하는 계산은 진짜다.
// 탁자는 가로세로 1이고 60cm로 친다. 화면(pipeline.html)과 성공률 계산이 같은 함수를 쓴다.
window.VLA = (() => {
  'use strict';
  const H = 16, HOME = [.5, .95], CUP = .078, BOT = .056, GRIP = .03, REACH = .05, CM = 60;
  const DEF = { grid: 16, cam: 0, say: 'red', mode: 'flow', steps: 10, k: 1, wm: 0, lag: 100, speed: 0, run: 25, retry: 0, recall: 90 };
  const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.283185 * r());
  const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => v < a ? a : v > b ? b : v, step = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

  /* ---------- 탁자 ---------- */
  function world(seed) {
    const r = rng(seed * 7919 + 13), flip = r() < .5;
    const l = [mix(.16, .34, r()), mix(.17, .34, r())], q = [mix(.66, .84, r()), mix(.17, .34, r())];
    const red = flip ? q : l, blue = flip ? l : q, t = mix(.46, .58, r()), a = r() * 6.283;
    return { seed, red, blue, bottle: [mix(HOME[0], red[0], t) + mix(-.025, .025, r()), mix(HOME[1], red[1], t)], dir: [Math.cos(a), Math.sin(a)] };
  }
  // 한 점의 색. 화면에 보이는 사진도, 모델이 읽는 값도 여기서 나온다
  function color(w, x, y) {
    const g = Math.sin(y * 74 + Math.sin(x * 5.2) * 2.4 + Math.sin(x * 23) * .35) * .5 + Math.sin(y * 233 + x * 11) * .22;
    let R = 176 + g * 9, G = 146 + g * 9, B = 112 + g * 8; const v = 1.07 - .34 * ((x - .42) ** 2 + (y - .3) ** 2); R *= v; G *= v; B *= v;
    if (x < 0 || y < 0 || x > 1 || y > 1) { R = 66; G = 68; B = 74; }
    for (const [c, cr, sh] of [[w.red, CUP, .05], [w.blue, CUP, .05], [w.bottle, BOT, .07]]) { const d = Math.hypot(x - c[0] - sh * .55, y - c[1] - sh * .7), s = 1 - .42 * (1 - step(cr * .7, cr * 1.35, d)); R *= s; G *= s; B *= s; }
    const cup = (c, a) => {
      const dx = x - c[0], dy = y - c[1], d = Math.hypot(dx, dy), h = Math.hypot(dx - CUP * 1.08, dy + CUP * .15);
      if (d < CUP || (h < CUP * .42 && h > CUP * .2)) { let l = .86 + .3 * clamp((-dx - dy) / CUP, -1, 1) * .55; if (d < CUP * .8) l = d < CUP * .7 ? .5 + .16 * clamp((dx + dy) / CUP, -1, 1) : .72; if (d > CUP * .84 && d < CUP * .95 && dx + dy < -CUP * .5) l = 1.35; R = a[0] * l; G = a[1] * l; B = a[2] * l; }
    };
    cup(w.red, [214, 62, 48]); cup(w.blue, [52, 104, 214]);
    const bx = x - w.bottle[0], by = y - w.bottle[1], b = Math.hypot(bx, by);
    if (b < BOT) { const l = .75 + .35 * clamp((-bx - by) / BOT, -1, 1); R = 42 * l; G = 122 * l; B = 78 * l; if (b < BOT * .45) { R = 226 * l; G = 216 * l; B = 186 * l; } if (Math.hypot(bx + BOT * .5, by + BOT * .5) < BOT * .14) { R = G = B = 235; } }
    return [R, G, B];
  }
  // 카메라가 밀리면 사진의 (u,v)가 탁자의 다른 곳을 가리킨다. 모델은 이 사실을 모른다
  const view = (cam, u, v) => { if (!cam) return [u, v]; const a = cam * .0014, c = Math.cos(a), s = Math.sin(a), x = u - .5, y = v - .5; return [x * c - y * s + .5 + cam * .0008, x * s + y * c + .5 - cam * .0003]; };
  const unview = (cam, x, y) => { if (!cam) return [x, y]; const a = cam * .0014, c = Math.cos(a), s = Math.sin(a), p = x - .5 - cam * .0008, q = y - .5 + cam * .0003; return [p * c + q * s + .5, -p * s + q * c + .5]; };

  /* ---------- 1. 눈: 사진을 조각으로 ---------- */
  function see(w, S, r) {
    const n = S.grid, m = 32 / n, P = new Float32Array(n * n * 3);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      let a = 0, b = 0, c = 0;
      for (let q = 0; q < m; q++) for (let p = 0; p < m; p++) { const [x, y] = view(S.cam, (i + (p + .5) / m) / n, (j + (q + .5) / m) / n), k = color(w, x, y); a += k[0]; b += k[1]; c += k[2]; }
      const o = (j * n + i) * 3, d = m * m * 255; P[o] = a / d + (r() - .5) * .03; P[o + 1] = b / d + (r() - .5) * .03; P[o + 2] = c / d + (r() - .5) * .03;
    }
    return P;
  }
  /* ---------- 2. 말: 어텐션 = softmax(질문 · 조각) ---------- */
  function attend(P, S) {
    const n = S.grid, N = n * n, A = new Float32Array(N), red = new Float32Array(N), blu = new Float32Array(N); let z = 0, top = 0;
    for (let i = 0; i < N; i++) {
      const R = P[i * 3], G = P[i * 3 + 1], B = P[i * 3 + 2]; { const l = R + G + B + .01; red[i] = clamp(((R - (G + B) / 2) / l - .15) / .3, 0, 1); blu[i] = clamp(((B - (R + G) / 2) / l - .03) / .3, 0, 1); }
      const s = S.say == 'red' ? red[i] : S.say == 'blue' ? blu[i] : Math.max(red[i], blu[i]); top = Math.max(top, s); A[i] = Math.exp(8 * s); z += A[i];
    }
    const M = [];
    for (let i = 0; i < N; i++) A[i] /= z;
    for (const [f, o] of [[red, blu], [blu, red]]) { let m = 0, x = 0, y = 0; for (let i = 0; i < N; i++) if (f[i] > .06 && f[i] >= o[i]) { const a = A[i]; m += a; x += a * ((i % n) + .5) / n; y += a * (Math.floor(i / n) + .5) / n; } if (m > .12) M.push({ at: [x / m, y / m], p: m }); }
    if (top < .3 || !M.length) return { A, M: [{ at: [.5, .4], p: 1 }], lost: true };
    const t = M.reduce((a, m) => a + m.p, 0); M.forEach(m => m.p /= t); return { A, M, lost: false };
  }

  /* ---------- 4. 동작: 플로 매칭 ---------- */
  const ease = s => s * s * s * (10 - 15 * s + 6 * s * s);
  // 시범 묶음. 병이 길을 막으면 왼쪽과 오른쪽, 두 갈래의 시범이 있다
  function demos(M, bottle) {
    const K = [];
    for (const m of M) {
      const dx = m.at[0] - HOME[0], dy = m.at[1] - HOME[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, bx = bottle[0] - HOME[0], by = bottle[1] - HOME[1];
      const along = (bx * ux + by * uy) / L, off = -bx * uy + by * ux, block = Math.abs(off) < .15 && along > 0 && along < 1;
      for (const side of block ? [-1, 1] : [0]) for (const j of [-.012, 0, .014]) {
        const x = new Float32Array(H * 2), A = side ? off + side * (.128 + j) : j;
        for (let i = 0; i < H; i++) { const s = ease((i + 1) / H), b = side ? Math.exp(-(((s - along) / .3) ** 2)) * Math.min(1, 7 * s * (1 - s)) : Math.sin(Math.PI * s), l = A * b; x[i * 2] = HOME[0] + dx * s - uy * l; x[i * 2 + 1] = HOME[1] + dy * s + ux * l; }
        K.push({ x, p: m.p / (side ? 6 : 3), side });
      }
    }
    return K;
  }
  // 시범 K가 만드는 분포의 정확한 속도장. x = τ·동작 + (1-τ)·잡음
  const S0 = .26, SD = .007, OX = .5, OY = .52;
  function velocity(K, x, t) {
    const v = (1 - t) * (1 - t) * S0 * S0 + t * t * SD * SD, c = (t * SD * SD - (1 - t) * S0 * S0) / v, W = new Float64Array(K.length), u = new Float32Array(H * 2); let best = -1e99;
    K.forEach((k, j) => { let d = 0; for (let i = 0; i < H * 2; i++) { const o = i & 1 ? OY : OX, e = x[i] - o - t * (k.x[i] - o); d += e * e; } W[j] = Math.log(k.p) - d / (2 * v); best = Math.max(best, W[j]); });
    let z = 0; for (let j = 0; j < K.length; j++) z += W[j] = Math.exp(W[j] - best);
    K.forEach((k, j) => { const w = W[j] / z; if (w > 1e-6) for (let i = 0; i < H * 2; i++) { const o = i & 1 ? OY : OX, m = k.x[i] - o; u[i] += w * (m + c * (x[i] - o - t * m)); } });
    return u;
  }
  function average(K) { const x = new Float32Array(H * 2); for (const k of K) for (let i = 0; i < H * 2; i++) x[i] += k.p * k.x[i]; return x; }
  function sample(K, S, r, keep) {
    const x = new Float32Array(H * 2); for (let i = 0; i < H * 2; i++) x[i] = (i & 1 ? OY : OX) + S0 * gauss(r);
    const T = keep ? [x.slice()] : null;
    if (S.mode == 'mean') { x.set(average(K)); if (keep) T.push(x.slice()); }
    else for (let i = 0; i < S.steps; i++) { const u = velocity(K, x, i / S.steps); for (let j = 0; j < H * 2; j++) x[j] += u[j] / S.steps; if (keep) T.push(x.slice()); }
    return keep ? { x, T } : { x };
  }

  /* ---------- 5. 상상: 후보마다 결과를 그려 보고 고르기 ---------- */
  const clear = (x, b) => { let m = 9, px = HOME[0], py = HOME[1]; for (let i = 0; i < H; i++) { const qx = x[i * 2], qy = x[i * 2 + 1]; for (let k = 1; k <= 3; k++) m = Math.min(m, Math.hypot(mix(px, qx, k / 3) - b[0], mix(py, qy, k / 3) - b[1])); px = qx; py = qy; } return m; };
  function choose(C, ghost, M) { let b = 0, bs = -9; C.forEach((c, i) => { const e = [c.x[H * 2 - 2], c.x[H * 2 - 1]]; c.gap = clear(c.x, ghost) - BOT - GRIP; c.score = Math.min(c.gap, .045) * 4 - Math.min(...M.map(m => dist(m.at, e))); if (c.score > bs) { bs = c.score; b = i; } }); return b; }

  /* ---------- 6. 실행: 늦은 만큼 낡은 정보로 움직인다 ---------- */
  function plans(S) { const L = S.lag / 1000, d = S.run / 50, P = [{ see: 0, on: 0 }]; for (let t = d; t < .999; t += d) { const see = Math.max(P[P.length - 1].on, t - L), on = see + L; if (on < .98 && see > P[P.length - 1].see) P.push({ see, on }); } return P; }
  // 시각 t(초)에 모델이 믿는 컵의 위치가 얼마나 오래된 것인가
  const seen = (P, t) => { let s = 0; for (const p of P) if (p.on <= t) s = p.see; return s; };
  function run(w, S, x, P = plans(S)) {
    const v = S.speed / 100 / CM * 100, path = [], cups = []; let hit = 0;
    for (let i = 0; i <= 48; i++) {
      const t = i / 48, q = t * H - 1, a = Math.floor(q), f = q - a, X = a < 0 ? HOME[0] : x[a * 2], Y = a < 0 ? HOME[1] : x[a * 2 + 1], n = Math.min(a + 1, H - 1), s = seen(P, t) * v, e = ease(t);
      const p = [mix(X, x[n * 2], f) + w.dir[0] * s * e, mix(Y, x[n * 2 + 1], f) + w.dir[1] * s * e]; path.push(p); cups.push([w.dir[0] * v * t, w.dir[1] * v * t]);
      if (!hit && dist(p, w.bottle) < BOT + GRIP) hit = t || .001;
    }
    const end = path[48], off = cups[48], dr = dist(end, [w.red[0] + off[0], w.red[1] + off[1]]), db = dist(end, [w.blue[0] + off[0], w.blue[1] + off[1]]);
    const miss = S.say == 'red' ? dr : S.say == 'blue' ? db : Math.min(dr, db);
    return { path, cups, hit, miss, ok: !hit && miss < REACH, why: hit ? 'hit' : miss < REACH ? '' : 'miss' };
  }

  /* ---------- 한 번 해 보기 ---------- */
  function attempt(w, S, r, keep) {
    const P = see(w, S, r), at = attend(P, S), b0 = unview(S.cam, ...w.bottle), bottle = [b0[0] + gauss(r) * .026, b0[1] + gauss(r) * .026], K = demos(at.M, bottle), C = [];
    for (let i = 0; i < S.k; i++) C.push(sample(K, S, r, keep));
    const a = r() * 6.283, g = S.wm * .0013 * (.7 + .6 * r()), ghost = [b0[0] + Math.cos(a) * g + gauss(r) * .006, b0[1] + Math.sin(a) * g + gauss(r) * .006];
    const pick = S.k > 1 ? choose(C, ghost, at.M) : (choose(C, ghost, at.M), 0), out = run(w, S, C[pick].x);
    if (at.lost && !out.ok) out.why = 'lost';
    return { P, at, bottle, K, C, ghost, pick, out };
  }
  // 에이전트까지 돌린 결과. 실패를 알아채야 다시 해 볼 수 있다
  function trial(seed, S, keep) {
    const w = world(seed), r = rng(seed * 104729 + 7), log = []; let calls = 1, a;
    for (let i = 0; ; i++) {
      a = attempt(w, S, r, keep); if (S.retry) calls++;
      const saw = a.out.ok || r() < S.recall / 100; log.push({ ok: a.out.ok, why: a.out.why, saw });
      if (keep && i == 0) a.first = true;
      if (a.out.ok || i >= S.retry || !saw) break;
      calls++;
    }
    return { w, ok: a.out.ok, why: a.out.why, log, calls, last: a };
  }
  /* ---------- 8. 채점 ---------- */
  const wilson = (k, n) => { if (!n) return [0, 1]; const z = 1.96, p = k / n, d = 1 + z * z / n, c = p + z * z / 2 / n, e = z * Math.sqrt(p * (1 - p) / n + z * z / 4 / n / n); return [(c - e) / d, (c + e) / d]; };
  const differ = (a, b, n) => { const p = (a + b) / 2 / n, s = Math.sqrt(2 * p * (1 - p) / n); return s > 0 && Math.abs(a - b) / n / s > 1.96; };
  const need = (p, q) => Math.abs(p - q) < .005 ? Infinity : Math.ceil(7.849 * (p * (1 - p) + q * (1 - q)) / (p - q) ** 2);
  return { H, HOME, CUP, BOT, GRIP, REACH, CM, DEF, rng, world, color, view, unview, see, attend, demos, velocity, average, sample, clear, plans, seen, run, attempt, trial, wilson, differ, need, ease, clamp, mix };
})();
