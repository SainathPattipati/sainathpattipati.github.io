{
const root = document.documentElement, $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const GOLD = '#f3cb7c', SKY = '#8db4ff', INK = '#f7f3ea', LINE = '#2f4589', DEEP = '#0a1233', PANEL = '#17275c', MID = '#2c4490';
const TAU = Math.PI * 2, { sin, cos, PI, min, max, abs, floor, hypot } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const ease = t => 1 - (1 - clamp(t)) ** 3, inout = t => (t = clamp(t), t * t * (3 - 2 * t));
const rnd = i => { const s = sin(i * 127.1 + 11.7) * 43758.5453; return s - floor(s); };
const alpha = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${clamp(a)})`; };
const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
let stackAt = 0;

/* drawing helpers */
const dot = (c, x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, max(0, r), 0, TAU); c.fill(); };
const glow = (c, x, y, r, col, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, alpha(col, a)); g.addColorStop(1, alpha(col, 0)); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
const line = (c, pts, col, w = 1.5) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke(); };
const box = (c, x, y, w, h, r, f, s) => { c.beginPath(); c.roundRect(x, y, w, h, r); if (f) { c.fillStyle = f; c.fill(); } if (s) { c.strokeStyle = s; c.stroke(); } };
const label = (c, t, x, y, col, size = 14, al = 'left') => { c.font = `600 ${size}px "Red Hat Text",sans-serif`; c.textAlign = al; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(t, x, y); };
const FONT = '"Red Hat Text",sans-serif', wide = (c, t, size) => { c.font = `600 ${size}px ${FONT}`; return c.measureText(t).width; };
/* a name in a pill, kept inside the picture */
const tag = (c, t, x, y, o = {}) => { const { f = '#22409a', col = INK, size = 14, edge } = o, tw = wide(c, t, size), W = tw + size * 1.5, H = size * 2.05, X = clamp(x - W / 2, 6, max(6, c.W - W - 6)); c.lineWidth = 1.5; box(c, X, y - H / 2, W, H, H / 2, f, edge); label(c, t, X + W / 2, y + 1, col, size, 'center'); return [X, W]; };
const says = (c, t, x, y, w, col = INK, k = .074) => t.split('|').forEach((l, i, a) => { const z = max(12.5, w * k); label(c, l, x, y + (i - (a.length - 1) / 2) * z * 1.22, col, z, 'center'); });
const bez = (a, b, d, e, t) => { const u = 1 - t; return [u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * d[0] + t * t * t * e[0], u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * d[1] + t * t * t * e[1]]; };
const tick = (c, x, y, s, p, col, w = 3) => { const a = [x - s, y], b = [x - s * .25, y + s * .7], d = [x + s, y - s * .75], k = clamp(p * 3), m = clamp(p * 1.5 - .5); if (p <= 0) return; line(c, [a, [mix(a[0], b[0], k), mix(a[1], b[1], k)]].concat(m > 0 ? [[mix(b[0], d[0], m), mix(b[1], d[1], m)]] : []), col, w); };

/* a flat tile in isometric view */
const iso = (c, cx, cy, s, h, top, left, right, edge) => {
  const a = s * .92, b = s * .5, P = (pts, f) => { c.fillStyle = f; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.closePath(); c.fill(); c.strokeStyle = f; c.lineWidth = 1.5; c.stroke(); };
  P([[cx - a, cy], [cx, cy + b], [cx, cy + b + h], [cx - a, cy + h]], left);
  P([[cx + a, cy], [cx, cy + b], [cx, cy + b + h], [cx + a, cy + h]], right);
  P([[cx - a, cy], [cx, cy - b], [cx + a, cy], [cx, cy + b]], top);
  if (edge) { c.strokeStyle = edge; c.lineWidth = 2; c.beginPath(); c.moveTo(cx - a, cy); c.lineTo(cx, cy + b); c.lineTo(cx + a, cy); c.stroke(); }
};
const onTop = (cx, cy, s, u, v) => [cx + (u - v) * s * .92 / 2, cy + (u + v) * s * .5 / 2];

/* which project the screen shows */
let useOn = 'scan', useAt = 5.2, usePicked = false;

const scenes = {
  /* four groups around one conversation */
  people(c, w, h, t) {
    const F = [w / 2, h * .2], small = w < 760, gy = small ? .7 : .8; glow(c, F[0], h * .5, h * .5, '#3560d8', .42);
    for (let g = 0; g < 4; g++) {
      const X = w * (.125 + g * .25), Y = h * gy, on = floor(t / 2.4) % 4 === g, f = t / 2.4 % 1, col = on ? GOLD : SKY;
      for (let i = 0; i < 9; i++) { const o = (i - 4), A = [F[0] + o * 1.5, F[1]], B = [F[0] + (X - F[0]) * .1 + o * 4, h * .5], D = [X + o * (small ? 2 : 6), h * .36], E = [X + o * (small ? 4 : 11), Y - (small ? 15 : 24)], G = c.createLinearGradient(...F, X, Y); G.addColorStop(0, alpha(GOLD, .75)); G.addColorStop(1, alpha(col, .4)); c.strokeStyle = G; c.lineWidth = 1.2; c.beginPath(); c.moveTo(...A); c.bezierCurveTo(...B, ...D, ...E); c.stroke(); const u = (t * .22 + rnd(i + g * 9)) % 1, q = i % 2 ? u : 1 - u, p = bez(A, B, D, E, q); dot(c, ...p, 2, i % 2 ? GOLD : INK); }
      const n = [3, 5, 3, 5][g], r = small ? 8 : 15, gap = r * 2.5; for (let i = 0; i < n; i++) { const x = X + (i - (n - 1) / 2) * gap, y = Y + sin(t * 1.6 + i + g) * 2.5, z = on ? r * (1 + .14 * sin(f * PI)) : r; dot(c, x, y - z * .5, z * .52, col); c.fillStyle = col; c.beginPath(); c.arc(x, y + z * 1.15, z * .92, PI, 0); c.fill(); }
    }
    for (let g = 0; g < 4; g++) { const X = w * (.125 + g * .25), on = floor(t / 2.4) % 4 === g; tag(c, (small ? ['Executives', 'Business', 'Security', 'My team'] : ['Where to invest', 'What to solve first', 'What keeps data safe', 'How we build it'])[g], X, small ? h * .95 - 4 : h * .555, { size: small ? 12.5 : 15, f: on ? GOLD : '#22409a', col: on ? DEEP : INK }); }
    for (let j = 0; j < 2; j++) { const R = 30 + j * 16, a = t * (j ? -.5 : .7); c.strokeStyle = alpha(GOLD, .5 - j * .2); c.lineWidth = 1.4; c.beginPath(); c.arc(...F, R, a, a + PI * 1.4); c.stroke(); }
    glow(c, ...F, min(80, h * .2), GOLD, .5); dot(c, ...F, 21, GOLD); dot(c, F[0], F[1] - 6, 6.5, DEEP); c.fillStyle = DEEP; c.beginPath(); c.arc(F[0], F[1] + 13, 11, PI, 0); c.fill();
  },

  choice(c, w, h, t) {
    const J = [w * .34, h * .5], px = min(w * .72, w - 134), ends = [[w + 20, h * .2], [w + 20, h * .5], [w + 20, h * .8]], names = ['Build', 'Buy', 'Leave alone'], cols = [GOLD, SKY, '#5d79c9'], P = (k, u) => bez(J, [w * .5, h * .5], [w * .46, ends[k][1]], [px - w * .02, ends[k][1]], u);
    line(c, [[-10, J[1]], J], alpha(INK, .6), 3); ends.forEach((e, k) => { c.strokeStyle = cols[k]; c.lineWidth = 3; c.globalAlpha = .75; c.beginPath(); c.moveTo(...J); c.bezierCurveTo(w * .5, h * .5, w * .46, e[1], px - w * .02, e[1]); c.lineTo(px + 4, e[1]); c.stroke(); c.globalAlpha = 1; });
    for (let i = 0; i < 6; i++) { const q = (t * .13 + i / 6) % 1, k = [0, 2, 1, 0, 2, 0][(i + floor(t * .13 + i / 6)) % 6]; const p = q < .45 ? [mix(-12, J[0], q / .45), J[1]] : P(k, clamp((q - .45) / .45)), s = 8; if (q > .93) continue; box(c, p[0] - s, p[1] - s, s * 2, s * 2, 5, q < .45 ? INK : cols[k]); }
    dot(c, ...J, 15 + sin(t * 2) * 1.5, GOLD); dot(c, ...J, 6, DEEP); tag(c, 'New idea', w * .17, h * .5 - 32, { f: INK, col: DEEP });
    names.forEach((n, k) => { c.font = '600 15px "Red Hat Text",sans-serif'; const tw = c.measureText(n).width, x = px; box(c, x, ends[k][1] - 17, tw + 28, 34, 17, k === 0 ? GOLD : k === 1 ? SKY : MID); label(c, n, x + 14, ends[k][1] + 1, k < 2 ? DEEP : INK, 15); });
  },

  dock(c, w, h, t) {
    const sm = w < 420, by = h * .68, bh = h * .23, n = sm ? 4 : 6, g = w * .88 / n, x0 = w * .06, cyc = 9, q = t % cyc, N = ['Quotes', 'Search', 'Service', 'Hiring', 'Buying', 'IT help']; box(c, x0 - 8, by, w * .88 + 16, bh, 16, MID); c.save(); c.beginPath(); c.roundRect(x0 - 8, by, w * .88 + 16, bh, 16); c.clip(); for (let i = 0; i < 20; i++) { const x = (i * w / 17 + t * 34) % (w * 1.15); dot(c, x, by + bh * (i % 2 ? .1 : .9), 2.2, alpha(i % 3 ? SKY : GOLD, .8)); } c.restore();
    label(c, 'Shared AI platform', w / 2, by + bh * (sm ? .33 : .35), INK, sm ? 15 : 19, 'center'); label(c, sm ? 'Data access, search, approvals' : 'Sign-in, data access, document search, approvals', w / 2, by + bh * .7, '#c0cae8', sm ? 12.5 : 15, 'center');
    for (let i = 0; i < n; i++) { const st = i < 2 ? -1 : .3 + i * .4, e = ease((q - st) / .8), out = clamp((q - cyc + .5) / .5), sz = min(g - 10, h * .46), y = by - sz - 9 - (1 - e) * h * .8, cx = x0 + i * g + (g - sz) / 2, m = cx + sz / 2, v = y + sz * .38, k = sz * .17, d = DEEP; [-9, 9].forEach(o => line(c, [[m + o, by - 9], [m + o, by + 5]], alpha(INK, .35), 5)); if (q < st) continue; c.globalAlpha = 1 - out; box(c, cx, y, sz, sz, 12, i % 2 ? SKY : GOLD); if (i % 3 === 0) for (let j = 0; j < 3; j++) box(c, m - k, v - k + j * k * .78, k * (j === 2 ? 1.2 : 2), k * .34, 2, d); else if (i % 3 === 1) { c.strokeStyle = d; c.lineWidth = k * .34; c.beginPath(); c.arc(m - k * .15, v - k * .15, k * .72, 0, TAU); c.moveTo(m + k * .4, v + k * .4); c.lineTo(m + k, v + k); c.stroke(); } else tick(c, m, v, k, 1, d, k * .36); label(c, N[i], m, y + sz * .77, d, sm ? 13 : 15, 'center'); if (e >= 1 && q - st < 1.5) glow(c, m, by, 40, GOLD, .5 * (1.5 - q + st)); c.globalAlpha = 1; }
  },

  /* eight parts of the business on one platform */
  company(c, w, h, t) {
    const sm = w < 760, cols = sm ? 2 : 4, rows = 8 / cols, D = [['Sales', 'Custom quotes', 'New customers'], ['Customer service', 'Suggested replies'], ['Supply chain', 'Supplier documents', 'Buying and planning'], ['Compliance', 'Traced answers'], ['Research', 'Technical knowledge'], ['Leadership', 'Market intelligence'], ['HR', 'Hiring support'], ['IT', 'Request sorting']];
    const pad = sm ? 10 : 24, gx = sm ? 10 : 22, bw = (w - pad * 2 - gx * (cols - 1)) / cols, bh = sm ? 78 : min(104, h * .27), hub = sm ? 46 : 58, gy = sm ? 10 : 0, on = floor(t / 1.5) % 8, C = [w / 2, h / 2], up = rows / 2;
    glow(c, ...C, sm ? 190 : 330, '#3f6df0', .5);
    const at = i => { const r = floor(i / cols), top = r < up, x = pad + (i % cols) * (bw + gx), y = top ? pad + r * (bh + gy) : h - pad - bh - (rows - 1 - r) * (bh + gy); return [x, y, top]; };
    for (let i = 0; i < 8; i++) { const [x, y, top] = at(i), E = [sm ? (i % 2 ? x + 14 : x + bw - 14) : x + bw / 2, top ? y + bh : y], my = mix(E[1], C[1], .5), B = [E[0], my], G = [mix(E[0], C[0], .7), C[1] + (top ? -30 : 30)], a = i === on; c.strokeStyle = alpha(a ? GOLD : SKY, a ? .95 : .4); c.lineWidth = a ? 3 : 1.8; c.beginPath(); c.moveTo(...C); c.bezierCurveTo(...G, ...B, ...E); c.stroke(); const u = (t * .33 + rnd(i)) % 1; dot(c, ...bez(C, G, B, E, i % 2 ? u : 1 - u), 4, a ? GOLD : INK); }
    for (let i = 0; i < 8; i++) { const [x, y] = at(i), a = i === on, L = D[i], z = sm ? 15 : 19, l = sm ? 12.5 : 15, H = z + (L.length - 1) * l * 1.42, y0 = y + bh / 2 - H / 2 + z * .45; c.lineWidth = 2; box(c, x, y, bw, bh, 16, a ? GOLD : '#22409a', a ? GOLD : '#3a5cb8'); L.forEach((s, k) => label(c, s, x + (sm ? 13 : 20), y0 + (k ? z * .95 + (k - .5) * l * 1.42 : 0), a ? DEEP : k ? '#cfd9f5' : INK, k ? l : z)); }
    const s = sm ? 15 : 20, W = wide(c, 'One shared AI platform', s) + 46; glow(c, ...C, 120, GOLD, .35); box(c, C[0] - W / 2, C[1] - hub / 2, W, hub, hub / 2, GOLD); label(c, 'One shared AI platform', C[0], C[1] + 1, DEEP, s, 'center');
  },

  /* what an agent does with one document */
  agents(c, w, h, t) {
    const sm = w < 480, T = 2.1, q = t / T % 4, n = floor(q), f = q - n, y = h * .6, X = i => w * (.125 + i * .25), r = min(w * .078, h * .125), S = ['Read', 'Check', 'Approve', 'Update'], M = ['A new document arrives', 'Two points need a look', 'A person says yes', 'The company system is updated'];
    glow(c, w / 2, y, w * .4, '#3f6df0', .4); line(c, [[X(0), y], [X(3), y]], '#3a5cb8', 4); line(c, [[X(0), y], [mix(X(n), X(min(3, n + 1)), n < 3 ? inout((f - .55) / .45) : 0), y]], GOLD, 4);
    for (let i = 0; i < 4; i++) { const on = i <= n, d = on ? DEEP : INK, x = X(i), k = r * .42; dot(c, x, y, r * (i === n ? 1.12 : 1), on ? GOLD : MID); c.strokeStyle = d; c.lineWidth = r * .13; if (i === 0) { box(c, x - k * .8, y - k * 1.1, k * 1.6, k * 2.2, 3, d); for (let j = 0; j < 3; j++) box(c, x - k * .5, y - k * .65 + j * k * .55, k * (j === 2 ? .6 : 1), k * .2, 1, on ? GOLD : MID); } else if (i === 1) { c.beginPath(); c.arc(x - k * .2, y - k * .2, k * .8, 0, TAU); c.moveTo(x + k * .4, y + k * .4); c.lineTo(x + k * 1.1, y + k * 1.1); c.stroke(); } else if (i === 2) { dot(c, x, y - k * .5, k * .55, d); c.fillStyle = d; c.beginPath(); c.arc(x, y + k * 1.05, k * .95, PI, 0); c.fill(); } else tick(c, x, y, k, 1, d, r * .17); label(c, S[i], x, y + r + (sm ? 20 : 28), on ? GOLD : INK, sm ? 14 : 18, 'center'); }
    const e = ease(f * 5); c.globalAlpha = e; tag(c, M[n], X(n), y - r - (sm ? 34 : 48) + (1 - e) * 10, { f: INK, col: DEEP, size: sm ? 14 : 17 }); c.globalAlpha = 1;
  },

  /* the three things worth measuring */
  value(c, w, h, t) {
    const q = t % 7, L = ['Hours given back', 'Still used three months later', 'Accepted without major edits'], V = [.82, .7, .9], x = w * .07, W = w * .86, g = h * .29, z = clamp(w * .034, 14, 17);
    L.forEach((s, i) => { const y = h * .12 + i * g, e = ease((q - i * .5) / 1.6) * (1 - ease((q - 6.4) / .6)), B = clamp(h * .07, 16, 24); label(c, s, x, y, INK, z); box(c, x, y + z * .95, W, B, B / 2, MID); if (e > .02) box(c, x, y + z * .95, max(B, W * V[i] * e), B, B / 2, i === 1 ? SKY : GOLD); if (e > .9) tick(c, x + W * V[i] * e - B * .75, y + z * .95 + B / 2, B * .24, (e - .9) * 10, DEEP, 2.6); });
  },

  streams(c, w, h, t) {
    const n = 11, mx = w * .5; for (let i = 0; i < n; i++) { const y1 = h * (.3 + .4 * i / (n - 1)), S = []; for (let k = 0; k <= 34; k++) { const u = k / 34, x = u * mx, a = (1 - inout(u)) * h * .3; S.push([x, mix(h * (.08 + .84 * rnd(i + 5)), y1, inout(u)) + sin(u * 9 + t * 1.3 + i * 2) * a * .5]); } line(c, S, alpha(SKY, .55), 1.8); line(c, [[mx, y1], [w, y1]], alpha(GOLD, .8), 1.8); const q = (t * .14 + rnd(i + 20)) % 1; if (q < .5) { const k = q * 2 * 34, a = floor(k), f = k - a, A = S[a], B = S[min(34, a + 1)]; dot(c, mix(A[0], B[0], f), mix(A[1], B[1], f), 4.5, INK); } else box(c, mix(mx, w, (q - .5) * 2) - 5, y1 - 5, 10, 10, 2, GOLD); }
    box(c, mx - 21, h * .19, 42, h * .62, 21, '#22409a'); c.strokeStyle = GOLD; c.lineWidth = 2.5; c.beginPath(); c.roundRect(mx - 21, h * .19, 42, h * .62, 21); c.stroke(); const y = h * .5; tick(c, mx, y, 9, 1, INK, 3.4); c.strokeStyle = alpha(INK, .5); c.lineWidth = 2; c.beginPath(); c.arc(mx, y, 15 + sin(t * 2.2) * 1.5, 0, TAU); c.stroke();
    const z = w < 480 ? 13 : 16; tag(c, 'One governed layer', mx, h * .09, { f: GOLD, col: DEEP, size: z }); ['Orders', 'Suppliers', 'Quality', 'Service'].forEach((s, i) => tag(c, s, w * .12, h * (.2 + i * .21), { size: z })); ['Reports', 'People', 'AI'].forEach((s, i) => tag(c, s, w * .9, h * (.32 + i * .18), { size: z, f: INK, col: DEEP }));
  },

  spokes(c, w, h, t) {
    const F = [w / 2, h * .5], N = ['Sales', 'Research', 'HR', 'Compliance', 'Supply chain', 'Service'], q = t % 9, z = w < 420 ? 13 : 15; glow(c, ...F, h * .6, '#3f6df0', .4);
    N.forEach((s, i) => { const a = i / 6 * TAU - PI / 2, x = F[0] + cos(a) * w * .36, y = F[1] + sin(a) * h * .37 - 4, e = ease((q - .3 - i * .45) / .7), o = 1 - clamp((q - 8.4) / .6), on = e > .95 && o > .5; line(c, [F, [x, y]], alpha(SKY, .35), 1.8); if (e > 0) line(c, [F, [mix(F[0], x, e), mix(F[1], y, e)]], alpha(GOLD, .9 * o), 3); tag(c, s, x, y, { size: z, f: on ? GOLD : '#22409a', col: on ? DEEP : INK }); for (let k = 0; k < 5; k++) { const p = ease((q - 1.1 - i * .45 - k * .2) / .5); dot(c, x + (k - 2) * 13, y + z * 1.03 + 11, 4.2, p > 0 && o > .5 ? GOLD : '#4867bd'); } });
    tag(c, 'My team', ...F, { f: INK, col: DEEP, size: z + 1 });
  },

  /* soft light behind the project screens */
  use(c, w, h, t) {
    glow(c, w * (.5 + .16 * sin(t * .3)), h * (.45 + .12 * cos(t * .24)), max(w, h) * .62, '#4a72e0', .6); for (let i = 0; i < 12; i++) { const S = []; for (let k = 0; k <= 30; k++) { const u = k / 30; S.push([u * w, h * (.06 + i * .08) + sin(u * 5 + t * .5 + i * .5) * h * .05]); } line(c, S, alpha(SKY, .13), 1.3); const u = (t * .06 + rnd(i)) % 1; dot(c, u * w, h * (.06 + i * .08) + sin(u * 5 + t * .5 + i * .5) * h * .05, 2.4, alpha(GOLD, .8)); }
  },

  early(c, w, h, t) {
    const q = t * .2 % 1 * 4.4, x = w * .27, Y = i => h * (.23 + i * .18); line(c, [[x, Y(0)], [x, Y(3)]], MID, w * .03); line(c, [[x, Y(0)], [x, Y(min(3, q))]], GOLD, w * .03); ['Idea', 'Safety check', 'Code', 'Launch'].forEach((s, i) => { const on = q >= i - .02; dot(c, x, Y(i), w * (i === 1 ? .066 : .045), on ? GOLD : '#5d79c9'); if (i === 1) tick(c, x, Y(i), w * .026, 1, DEEP, w * .018); label(c, s, x + w * .1, Y(i) + 1, i === 1 ? GOLD : INK, max(12.5, w * .076)); });
  },

  champ(c, w, h, t) {
    const a = sin(t * .5) * .25; for (let i = 0; i < 9; i++) { const r = floor(i / 3), x = w * (.5 - .13 * (r + 1) + .02 * sin(t * 1.4 + i)), y = h * (.5 + ((i % 3) - 1) * .17) + sin(t * .9 - r * .7) * h * .04, R = w * .042; dot(c, x, y - R * .7, R * .62, SKY); c.fillStyle = SKY; c.beginPath(); c.arc(x, y + R * 1.25, R, PI, 0); c.fill(); } says(c, 'Their team', w * .33, h * .8, w); says(c, 'Champion', w * .62, h * .25, w, GOLD); const x = w * .68, y = h * .52 + sin(t * .9 + .7) * h * .03, R = w * .075; for (let j = 0; j < 3; j++) { const z = (t * .5 + j / 3) % 1; c.strokeStyle = alpha(GOLD, 1 - z); c.lineWidth = 2; c.beginPath(); c.arc(x, y, R * (1.5 + z * 1.7), PI - .7, PI + .7); c.stroke(); } dot(c, x, y - R * .7, R * .62, GOLD); c.fillStyle = GOLD; c.beginPath(); c.arc(x, y + R * 1.25, R, PI, 0); c.fill();
  },

  promise(c, w, h, t) {
    const x = w / 2, y = h * .46, s = w * .16; for (let j = 0; j < 3; j++) { c.strokeStyle = alpha(SKY, .55 - j * .14); c.lineWidth = 2.4; c.setLineDash([w * .06, w * .04]); c.lineDashOffset = t * (j % 2 ? -14 : 14); c.beginPath(); c.arc(x, h * .5, w * (.29 + j * .065), 0, TAU); c.stroke(); } c.setLineDash([]); c.strokeStyle = INK; c.lineWidth = w * .035; c.beginPath(); c.arc(x, y - s * .5 - abs(sin(t * .8)) * 2, s * .52, PI, 0); c.lineTo(x + s * .52, y - s * .25); c.moveTo(x - s * .52, y - s * .5); c.lineTo(x - s * .52, y - s * .25); c.stroke(); box(c, x - s * .85, y - s * .3, s * 1.7, s * 1.3, w * .035, GOLD); const b = .5 + .5 * sin(t * 2.6), k = s * (.27 + b * .05), H = new Path2D(); H.moveTo(x, y + s * .35 + k * .75); H.bezierCurveTo(x - k * 1.7, y + s * .35 - k * .25, x - k * .75, y + s * .35 - k * 1.25, x, y + s * .35 - k * .4); H.bezierCurveTo(x + k * .75, y + s * .35 - k * 1.25, x + k * 1.7, y + s * .35 - k * .25, x, y + s * .35 + k * .75); c.fillStyle = DEEP; c.fill(H);
    box(c, w * .14, h * .725, w * .72, h * .15, h * .075, INK); says(c, 'Stays inside', x, h * .803, w, DEEP);
  },

  share(c, w, h, t) {
    const x = w * .39, y = h * .5, s = w * .2; for (let j = 0; j < 4; j++) { const z = (t * .32 + j / 4) % 1; c.strokeStyle = alpha(GOLD, (1 - z) * .9); c.lineWidth = 3; c.beginPath(); c.arc(x + s * .7, y, s * (.7 + z * 1.9), -.62, .62); c.stroke(); } box(c, x - s * 1.1, y - s * 1.3, s * 2.2, s * 2.6, w * .03, INK); says(c, "What|I'd|change", x, y - s * .15, w, DEEP, .078); box(c, x - s * .7, y + s * .82, s * 1.4, s * .16, 2, '#b9c5e6'); box(c, x - s * .7, y + s * .82, s * 1.4 * clamp((t * .5) % 1.6), s * .16, 2, '#d6a950');
  },

  path(c, w, h, t) {
    const X = i => w * (i / 6) + 22, y = i => h * (.5 + (i % 2 ? .16 : -.16)), T = 2.4, a = t / T % 7, S = u => { const i = min(4, floor(u)), f = u - i; return [mix(X(i), X(i + 1), f), mix(y(i), y(i + 1), inout(f))]; }, pts = []; for (let k = 0; k <= 100; k++) pts.push(S(k / 20)); line(c, pts, '#3a5cb8', 3); const u = min(5, max(0, floor(a) + inout((a % 1 - .6) / .4) * (floor(a) < 5 ? 1 : 0))), gone = []; for (let k = 0; k <= 100; k++) if (k / 20 <= u) gone.push(S(k / 20)); if (a < 6.5) { gone.push(S(u)); line(c, gone, GOLD, 4); }
    for (let i = 0; i < 6; i++) { const on = a < 6.5 && u >= i - .02; dot(c, X(i), y(i), 17, on ? GOLD : MID); const p = [X(i), y(i)], d = on ? DEEP : INK; c.strokeStyle = d; c.fillStyle = d; c.lineWidth = 2.4; c.beginPath(); if (i === 0) { c.arc(p[0], p[1], 6, -.9, .9); c.moveTo(p[0] - 1, p[1]); c.arc(p[0] - 3, p[1], 2.5, 0, TAU); c.stroke(); } else if (i === 1) { c.moveTo(p[0] - 6, p[1]); c.lineTo(p[0], p[1]); c.lineTo(p[0] + 6, p[1] - 6); c.moveTo(p[0], p[1]); c.lineTo(p[0] + 6, p[1] + 6); c.stroke(); } else if (i === 2) { c.arc(p[0], p[1] - 2, 3.6, PI, 0); c.stroke(); box(c, p[0] - 6, p[1] - 2, 12, 9, 2, d); } else if (i === 3) { [4, 8, 12].forEach((v, k) => box(c, p[0] - 7 + k * 5, p[1] + 6 - v, 3.6, v, 1, d)); } else if (i === 4) tick(c, ...p, 6, 1, d, 2.8); else { c.arc(p[0], p[1], 6.5, -PI * .2, PI * 1.45); c.stroke(); line(c, [[p[0], p[1] - 3.5], [p[0], p[1]], [p[0] + 3, p[1] + 1.5]], d, 2.2); } }
    if (a < 6.5) { const p = S(u); glow(c, ...p, 42, GOLD, .5); }
  },

  waves(c, w, h, t) { for (let i = 0; i < 16; i++) { const S = []; for (let k = 0; k <= 40; k++) { const u = k / 40; S.push([u * w, h * (.1 + i * .06) + sin(u * 5 + t * .35 + i * .28) * h * .12]); } line(c, S, alpha('#2c57b8', .1 + .012 * i), 1.5); } },

  /* many ideas from across the business become one direction */
  hero(c, w, h, t) {
    const small = w < 760, F = small ? [w * .5, h * .5] : [w * .735 + pointer.x * 16, h * .47 + pointer.y * 12], n = small ? 40 : 76;
    glow(c, F[0], F[1], small ? 190 : 380, '#2c4fb8', .5);
    c.globalCompositeOperation = 'lighter';
    const words = ['Sales', 'Supply chain', 'Customer service', 'HR', 'Research'];
    for (let i = 0; i < n; i++) {
      const r = rnd(i), k = i / (n - 1), sx = small ? mix(-20, w + 20, k) : k < .62 ? mix(w * .44, w * 1.02, k / .62) : w + 30, sy = small ? -20 : k < .62 ? -30 : mix(0, h * .8, (k - .62) / .38);
      const wob = 26 + 50 * r, A = [sx, sy], B = [mix(sx, F[0], .16) + sin(t * .5 + i) * wob, mix(sy, F[1], .42) + cos(t * .4 + i * 1.7) * wob], D = [F[0] + (sx - F[0]) * .1 + sin(t * .3 + i * 2) * 14, F[1] - (small ? 46 : 95) * (.4 + r * .6) * (sy > F[1] ? -.6 : 1)];
      const g = c.createLinearGradient(A[0], A[1], F[0], F[1]); g.addColorStop(0, alpha(SKY, .05)); g.addColorStop(.6, alpha(SKY, .34)); g.addColorStop(1, alpha(GOLD, .75));
      c.strokeStyle = g; c.lineWidth = .8 + r * 1.1; c.beginPath(); c.moveTo(...A); c.bezierCurveTo(...B, ...D, ...F); c.stroke();
      const q = (t * (.07 + r * .06) + r * 7) % 1, p = bez(A, B, D, F, q); dot(c, p[0], p[1], 1.2 + r * 1.7, alpha(q > .7 ? GOLD : INK, .9 * min(1, q * 5)));
    }
    const m = small ? 9 : 15;
    for (let i = 0; i < m; i++) {
      const o = i - (m - 1) / 2, E = small ? [w * .5 + o * 24, h + 20] : [-30, h - 62 + o * 5.6 + sin(t * .6 + i * .4) * 3], B = small ? [F[0] + o * 2, F[1] + 60] : [F[0] + 40 + o * 2, h * .47 + h * .52], D = small ? [E[0], h * .72] : [w * .5, h - 70 + o * 8 + sin(t * .5 + i * .35) * 16];
      const g = c.createLinearGradient(F[0], F[1], E[0], E[1]); g.addColorStop(0, alpha(GOLD, .9)); g.addColorStop(1, alpha(GOLD, small ? .1 : .22));
      c.strokeStyle = g; c.lineWidth = i === (m - 1) / 2 ? 2.4 : 1.1; c.beginPath(); c.moveTo(...F); c.bezierCurveTo(...B, ...D, ...E); c.stroke();
      const p = bez(F, B, D, E, (t * .11 + rnd(i + 40)) % 1); dot(c, p[0], p[1], 1.9, GOLD);
    }
    c.globalCompositeOperation = 'source-over';
    for (let j = 0; j < 3; j++) { const R = (small ? 34 : 56) + j * (small ? 17 : 30), a = t * (.35 - j * .16) + j * 2; c.strokeStyle = alpha(GOLD, .4 - j * .1); c.lineWidth = 1.2; c.beginPath(); c.ellipse(F[0], F[1], R, R * .42, a * .35 + j, 0, TAU); c.stroke(); const e = a * 2.2, x = cos(e) * R, y = sin(e) * R * .42, z = a * .35 + j; dot(c, F[0] + x * cos(z) - y * sin(z), F[1] + x * sin(z) + y * cos(z), 3.6 - j * .6, j % 2 ? SKY : GOLD); }
    glow(c, F[0], F[1], small ? 62 : 110, GOLD, .55); dot(c, F[0], F[1], (small ? 9 : 14) + sin(t * 1.6) * 1.5, '#fff3d6');
    tag(c, 'One shared direction', F[0], F[1] + (small ? 62 : 104), { f: GOLD, col: DEEP, size: small ? 14 : 16 });
    if (small) [['Sales', .14, 24], ['Supply chain', .47, 24], ['HR', .84, 24], ['Customer service', .3, 62], ['Research', .75, 62]].forEach(([s, x, y], i) => tag(c, s, w * x + sin(t * .4 + i) * 4, y + cos(t * .5 + i * 2) * 3, { size: 13.5, f: PANEL }));
    if (!small && w > 1020) words.forEach((s, i) => { const x = mix(w * .53, w * .9, i / 4) + sin(t * .4 + i) * 7, y = 52 + (i % 2) * 44 + cos(t * .5 + i * 2) * 6; c.font = '600 15px "Red Hat Text",sans-serif'; const tw = c.measureText(s).width; box(c, x - tw / 2 - 15, y - 17, tw + 30, 34, 17, alpha(PANEL, .95)); label(c, s, x, y + 1, INK, 15, 'center'); });
  },

  roadmap(c, w, h, t) {
    const now = w * .36, rows = 4, gap = h / (rows + .9);
    for (let i = 0; i < 14; i++) { const x = ((i * w / 12 - t * 14) % (w * 14 / 12) + w * 14 / 12) % (w * 14 / 12) - 20; line(c, [[x, 0], [x, h]], alpha(LINE, .5), 1); }
    const N = ['Document search', 'Custom quotes', 'Data platform', 'AI training', 'Service assistant', 'Governance', 'Buying support', 'IT requests', 'Customer themes', 'Reporting'], z = clamp(gap * .27, 12.5, 16), sp = max(w * .42, 200);
    for (let r = 0; r < rows; r++) for (let k = 0; k < 5; k++) {
      const s = N[(r * 3 + k * 7) % 10], len = wide(c, s, z) + 50 + rnd(r * 9 + k) * w * .07, span = sp * 5, x = (((k * sp + r * 83 - t * 14) % span) + span) % span - sp, y = gap * (r + .95), p = clamp((now - x) / len), H = gap * .62;
      if (x > w || x + len < 0) continue;
      box(c, x, y, len, H, H / 2, MID); label(c, s, x + 16, y + H / 2 + 1, INK, z); c.save(); c.beginPath(); c.roundRect(x, y, len, H, H / 2); c.clip(); c.beginPath(); c.rect(x, y, len * p, H); c.clip(); c.fillStyle = GOLD; c.fillRect(x, y, len, H); label(c, s, x + 16, y + H / 2 + 1, DEEP, z); c.restore();
      if (p >= 1) tick(c, x + len - 17, y + H / 2, 5, clamp((now - x - len) / 30), DEEP, 2.6);
    }
    line(c, [[now, 12], [now, h]], INK, 2); tag(c, 'Today', now, 18, { f: INK, col: DEEP, size: 13 });
  },

  team(c, w, h, t) {
    const cx = w / 2, cy = h * .52, R = min(w * .3, h * .33), P = [];
    for (let i = 0; i < 14; i++) { const inner = i < 5, a = inner ? i / 5 * TAU + t * .16 : (i - 5) / 9 * TAU - t * .09, r = inner ? R * .46 : R; P.push([cx + cos(a) * r * 1.16, cy + sin(a) * r * .9]); }
    for (let i = 0; i < 14; i++) for (let j = i + 1; j < 14; j++) { const d = hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]); if (d < R * .95) line(c, [P[i], P[j]], alpha(SKY, .55 * (1 - d / R / .95) + .08), 1.4); }
    const s = floor(t / 1.3), f = inout(t / 1.3 % 1), a = P[s * 5 % 14], b = P[(s + 1) * 5 % 14]; line(c, [a, b], alpha(GOLD, .5), 2); dot(c, mix(a[0], b[0], f), mix(a[1], b[1], f), 5, GOLD);
    P.forEach((p, i) => { const on = i === (s + 1) * 5 % 14 ? f : i === s * 5 % 14 ? 1 - f : 0, r = min(17, w * .042) + on * 4, y = p[1]; dot(c, p[0], y, r, on > .5 ? GOLD : i < 5 ? '#6f97ec' : '#4867bd'); c.save(); c.beginPath(); c.arc(p[0], y, r, 0, TAU); c.clip(); const f2 = on > .5 ? DEEP : INK; dot(c, p[0], y - r * .22, r * .33, f2); dot(c, p[0], y + r * .82, r * .6, f2); c.restore(); });
    const z = w < 420 ? 13 : 15; [['AI engineering', 0, .075], ['Data engineering', w, .075], ['Business intelligence', 0, .925], ['Governance', w, .925]].forEach(([s, x, y], i) => { const on = floor(t / 1.6) % 4 === i; tag(c, s, x, h * y, { size: z, f: on ? GOLD : '#22409a', col: on ? DEEP : INK }); });
  },

  shield(c, w, h, t) {
    const cx = w / 2, cy = h / 2, R = min(w, h) * .31;
    glow(c, cx, cy, R * 2, '#3c62d0', .45);
    for (let i = 0; i < 22; i++) {
      const a = rnd(i) * TAU + .2, ok = i % 4 === 0, q = (t * .13 + rnd(i + 30)) % 1, far = max(w, h) * .62, hit = .52; let r, x, y;
      if (ok) r = mix(far, R * .3, q); else r = q < hit ? mix(far, R * 1.17, q / hit) : mix(R * 1.17, far, (q - hit) / (1 - hit));
      const aa = a + (!ok && q > hit ? (q - hit) * 1.3 : 0); x = cx + cos(aa) * r; y = cy + sin(aa) * r;
      if (!ok && abs(q - hit) < .05) { c.strokeStyle = alpha(SKY, 1 - abs(q - hit) * 20); c.lineWidth = 4; c.beginPath(); c.arc(cx, cy, R * 1.12, a - .2, a + .2); c.stroke(); }
      dot(c, x, y, ok ? 4.5 : 3.6, alpha(ok ? GOLD : SKY, min(1, q * 6, (1 - q) * 6)));
    }
    for (let j = 0; j < 3; j++) { c.strokeStyle = j ? alpha(SKY, .6) : INK; c.lineWidth = j ? 2 : 3; c.setLineDash(j === 1 ? [R * .28, R * .15] : j === 2 ? [3, 9] : []); c.beginPath(); c.arc(cx, cy, R * (1.08 - j * .16), t * (j % 2 ? .3 : -.2), t * (j % 2 ? .3 : -.2) + TAU); c.stroke(); } c.setLineDash([]);
    const s = R * .34; box(c, cx - s * .8, cy - s, s * 1.6, s * 2, 6, INK); for (let i = 0; i < 4; i++) box(c, cx - s * .52, cy - s * .6 + i * s * .38, s * (i === 3 ? .6 : 1.04), s * .14, 3, i ? '#9fb0dc' : GOLD);
    const z = w < 420 ? 13 : 15; tag(c, 'Who can see it', cx, h * .075, { size: z, f: GOLD, col: DEEP }); tag(c, 'How sensitive it is', w * .1, h * .92, { size: z }); tag(c, 'What people decide', w * .9, h * .92, { size: z });
  },

  globe(c, w, h, t) {
    const R = h * .8, cx = w * .5, cy = h * 1.02, rot = sin(t * .13) * .55, at = (la, lo) => { const r = cos(la); return [cx + cos(lo + rot) * r * R, cy - sin(la) * R, sin(lo + rot) * r]; };
    glow(c, cx, cy, R * 1.4, '#3f6df0', .55); dot(c, cx, cy, R, '#1a3079'); c.strokeStyle = alpha(SKY, .8); c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, R, PI, 0); c.stroke();
    for (let k = 0; k < 18; k++) { const S = [], lo = k / 18 * TAU; for (let j = 0; j <= 16; j++) { const q = at(j / 16 * PI / 2, lo); if (q[2] > 0) S.push(q); } if (S.length > 1) line(c, S, alpha(SKY, .26), 1.2); }
    for (let k = 1; k < 6; k++) { const r = cos(k * .26) * R; line(c, [[cx - r, cy - sin(k * .26) * R], [cx + r, cy - sin(k * .26) * R]], alpha(SKY, .26), 1.2); }
    const city = Array.from({ length: 16 }, (_, i) => at(.16 + rnd(i + 3) * .95, PI * (.14 + .72 * ((i * .618) % 1))));
    [[0, 5], [1, 9], [2, 7], [3, 12], [4, 10], [6, 14], [8, 15], [11, 13], [5, 9], [7, 12]].forEach(([i, j], n) => { const a = city[i], b = city[j]; if (a[2] < 0 || b[2] < 0) return; const d = hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - d * .55], P = u => [mix(mix(a[0], m[0], u), mix(m[0], b[0], u), u), mix(mix(a[1], m[1], u), mix(m[1], b[1], u), u)], S = []; for (let k = 0; k <= 20; k++) S.push(P(k / 20)); line(c, S, alpha(GOLD, .6), 1.8); dot(c, ...P((t * .25 + n * .17) % 1), 4, INK); });
    city.forEach((q, i) => { if (q[2] < 0) return; const r = (t * .5 + rnd(i)) % 1; c.strokeStyle = alpha(GOLD, .7 * (1 - r)); c.lineWidth = 1.5; c.beginPath(); c.arc(q[0], q[1], 4 + r * 13, 0, TAU); c.stroke(); dot(c, q[0], q[1], 4.5, GOLD); });
    const z = w < 480 ? 13 : 16; [['Clinical teams', .17, .36], ['Commercial teams', .5, .1], ['Operations teams', .83, .36]].forEach(([s, x, y], i) => tag(c, s, w * x, h * y + sin(t + i * 2) * 3, { size: z })); tag(c, 'More than 140 countries', cx, h * .86, { f: GOLD, col: DEEP, size: z + 2 });
  },

  /* the four layers, placed one by one as the page scrolls */
  stack(c, w, h, t) {
    const p = stackAt, S = min(w * .43, h * .405), gap = S * .36, th = S * .1, cx = w / 2, base = h * .5 + gap * 1.5 + S * .02, cols = [['#2c4fb0', '#1c3580', '#152a69'], ['#3a63cc', '#264893', '#1d3a7d'], ['#5b85e6', '#365cb4', '#2b4c9a'], ['#a9c4ff', '#6289da', '#4d72c3']];
    glow(c, cx, h * .5, min(w, h) * .5, '#2c4fb8', .45);
    for (let i = 0; i < 4; i++) {
      const k = clamp((p - .97 - i) / .34), e = ease(k), y = base - i * gap - (1 - e) * h * .75, active = p > i + .98 && p < i + 1.98, l = active ? 1 : 0;
      if (k <= 0) { const y0 = base - i * gap, a = S * .92, b = S * .5; c.setLineDash([5, 8]); c.lineDashOffset = -t * 12; c.strokeStyle = alpha(SKY, .32); c.lineWidth = 1.4; c.beginPath(); c.moveTo(cx - a, y0); c.lineTo(cx, y0 - b); c.lineTo(cx + a, y0); c.lineTo(cx, y0 + b); c.closePath(); c.stroke(); c.setLineDash([]); continue; }
      iso(c, cx, y, S, th, cols[i][0], cols[i][1], cols[i][2], l ? GOLD : alpha(INK, .28));
      const T = (u, v) => onTop(cx, y, S, u, v), ink = i === 3 ? DEEP : INK, on = l ? GOLD : alpha(ink, .8);
      if (i === 0) for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) { const q = T(a * .2, b * .2), z = sin(t * 1.6 + a * .8 + b * .5) * .5 + .5; dot(c, q[0], q[1], 1.6 + z * 2.6, alpha(l ? GOLD : ink, .35 + z * .6)); }
      if (i === 1) { const N = [[-.7, -.5], [-.1, -.5], [-.1, .3], [.6, .3], [.6, -.6]].map(q => T(...q)); line(c, N, on, 3); N.forEach(q => dot(c, q[0], q[1], S * .032, on)); const s = t * .55 % 1 * 4, g = min(3, floor(s)), f = s - g; dot(c, mix(N[g][0], N[g + 1][0], f), mix(N[g][1], N[g + 1][1], f), S * .042, INK); }
      if (i === 2) for (let r = 1; r < 4; r++) { c.strokeStyle = r === 1 + floor(t * 1.4 % 3) ? (l ? GOLD : INK) : alpha(ink, .5); c.lineWidth = 3; c.beginPath(); c.ellipse(cx, y, S * .19 * r, S * .103 * r, 0, 0, TAU); c.stroke(); }
      if (i === 3) { const dw = S * .15, dh = S * .36, y1 = y + S * .1; c.fillStyle = '#6f93dd'; c.beginPath(); c.ellipse(cx, y1, dw * 1.7, dw * .7, 0, 0, TAU); c.fill(); box(c, cx - dw * 1.22, y1 - dh * 1.1, dw * 2.44, dh * 1.1, [dw * 1.22, dw * 1.22, 0, 0], l ? GOLD : INK); box(c, cx - dw, y1 - dh, dw * 2, dh, [dw, dw, 0, 0], DEEP); const o = .5 + .5 * sin(t * 1.1); c.fillStyle = '#ffe1a3'; c.beginPath(); c.moveTo(cx - dw, y1); c.lineTo(cx - dw, y1 - dh * .62); c.lineTo(mix(cx - dw, cx + dw, .3 + o * .5), y1 - dh * .62 + o * 6); c.lineTo(mix(cx - dw, cx + dw, .3 + o * .5), y1 + o * 7); c.closePath(); c.fill(); }
    }
    ['Governed data', 'Shared workflow', 'Security review', 'One front door'].forEach((s, i) => { const e = ease((p - .97 - i) / .34), on = p > i + .98 && p < i + 1.98; if (e < .6) return; c.globalAlpha = (e - .6) * 2.5; tag(c, s, cx + (i % 2 ? 1 : -1) * S * .95, base - i * gap + th * 1.6, { size: w < 480 ? 13 : 16, f: on ? GOLD : INK, col: DEEP }); c.globalAlpha = 1; });
    const k = p > 5.02;
    if (k) { const top = base - 3 * gap, q = t % 7, spots = [[-.72, .1], [.1, -.72], [-.72, .72], [.72, -.72], [.72, .1], [.1, .72]], when = [0, 1.7, 2.7, 3.3, 3.7, 4]; spots.forEach((s, i) => { const e = ease((q - when[i]) / .55); if (q < when[i]) return; const z = onTop(cx, top, S, ...s), s2 = S * .115, out = clamp((q - 6.4) / .5); c.globalAlpha = 1 - out; iso(c, z[0], z[1] - s2 * .9 - (1 - e) * h * .3, s2, s2 * .9, '#ffe1a3', '#d6a950', '#b98b35'); c.globalAlpha = 1; }); }
  },

  day(c, w, h, t) {
    const x = w / 2, y = h / 2, R = w * .36, q = t * .16 % 1; c.lineCap = 'round';
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU - PI / 2; c.strokeStyle = i / 12 < q && i > 2 && i < 8 ? GOLD : MID; c.lineWidth = w * .055; c.beginPath(); c.arc(x, y, R, a + .1, a + TAU / 12 - .1); c.stroke(); }
    const a = q * TAU - PI / 2; dot(c, x + cos(a) * R, y + sin(a) * R, w * .05, INK); dot(c, x, y - w * .19, w * .055, GOLD); c.fillStyle = GOLD; c.beginPath(); c.arc(x, y - w * .035, w * .1, PI, 0); c.fill(); says(c, 'Whose day|changes?', x, y + w * .1, w);
  },

  approve(c, w, h, t) {
    const T = 3.2, n = floor(t / T);
    for (let k = -1; k < 3; k++) { const q = t / T % 1, m = inout(clamp((q - .62) / .38)), x = w * (.5 + (k - m) * .85), here = k === 0 ? 1 - m : k === 1 ? m : 0, s = w * (.14 + here * .06), y = h * .4; box(c, x - s, y - s * 1.25, s * 2, s * 2.5, w * .035, k < 0 || k === 0 ? INK : '#a9bbea'); for (let i = 0; i < 3; i++) box(c, x - s * .62, y - s * .85 + i * s * .38, s * (i === 2 ? .7 : 1.24), s * .15, 2, '#7f93c9'); const p = k === 0 ? clamp((q - .22) / .22) : k < 0 ? 1 : 0; if (p > 0) { dot(c, x + s * .5, y + s * .72, s * .42 * ease(p * 1.6), GOLD); tick(c, x + s * .5, y + s * .7, s * .19, p, DEEP, w * .018); } }
    box(c, w * .1, h * .705, w * .8, h * .15, h * .075, GOLD); says(c, 'Person approves', w / 2, h * .783, w, DEEP, .07);
  },

  cost(c, w, h, t) {
    const x0 = w * .22, x1 = w * .8, y0 = h * .74, q = (sin(t * .7 - PI / 2) + 1) / 2, X = u => mix(x0, x1, u), paid = u => y0 - u * h * .46, own = y0 - h * .22;
    line(c, [[x0, h * .24], [x0, y0], [x1, y0]], '#5d79c9', 2.5); line(c, [[x0, y0], [x1, paid(1)]], SKY, w * .022); line(c, [[x0, own], [x1, own]], GOLD, w * .022);
    const cr = .22 / .46; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.arc(X(cr), own, w * .045 + sin(t * 3) * 2, 0, TAU); c.stroke();
    line(c, [[X(q), y0], [X(q), min(paid(q), own)]], alpha(INK, .35), 1.5); dot(c, X(q), paid(q), w * .036, q > cr ? alpha(SKY, .5) : SKY); dot(c, X(q), own, w * .036, q > cr ? GOLD : alpha(GOLD, .5));
    says(c, 'Pay per use', w * .5, h * .19, w, SKY); says(c, 'Own server', w * .5, h * .83, w, GOLD);
  },

  last(c, w, h, t) {
    const q = clamp(t % 6 / 4), x0 = w * .17, x1 = w * .83; for (let m = 0; m < 3; m++) { const x = mix(x0 + w * .1, x1 - w * .02, m / 2), H = h * [.2, .3, .4][m], e = ease((q * 3 - m) * 1.4), y = h * .72; box(c, x - w * .075, y - H, w * .15, H, w * .03, MID); if (e > 0) box(c, x - w * .075, y - H * e, w * .15, H * e, w * .03, GOLD); if (e > .9) tick(c, x, y - H - w * .07, w * .04, (e - .9) * 10, INK, w * .02); } line(c, [[x0, h * .75], [x1, h * .75]], '#5d79c9', 2.5);
    says(c, 'Still in use?', w / 2, h * .84, w); [1, 2, 3].forEach((n, i) => says(c, 'M' + n, mix(x0 + w * .1, x1 - w * .02, i / 2), h * .67, w, q * 3 - i > .3 ? DEEP : INK, .06));
  },

  open(c, w, h, t) {
    const cx = w * .5, cy = h * .5, a = min(w * .29, h * .36), b = h * .35;
    c.fillStyle = '#1b2f70'; c.fillRect(0, 0, w, h); glow(c, cx, cy, h * .8, '#4a72e0', .5);
    for (let i = 0; i < 34; i++) { const side = i % 2 ? 1 : -1, q = (t * .12 + rnd(i)) % 1, y = h * rnd(i + 9), edge = cx + side * (a + 12), start = side > 0 ? w + 10 : -10, x = q < .5 ? mix(start, edge, q * 2) : mix(edge, start, (q - .5) * 2), inY = abs(y - cy) < b; dot(c, inY ? x : side > 0 ? w - q * w : q * w, y, 2.8, alpha(SKY, .75)); }
    box(c, cx - a, cy - b, a * 2, b * 2, 28, '#0f1d50'); c.strokeStyle = GOLD; c.lineWidth = 4; c.stroke();
    c.lineWidth = 2; for (let j = 0; j < 3; j++) { c.strokeStyle = alpha(SKY, .35); c.beginPath(); c.ellipse(cx, cy, a * (.44 + j * .19), b * (.42 + j * .2), 0, 0, TAU); c.stroke(); for (let i = 0; i < 3 + j; i++) { const g = i / (3 + j) * TAU + t * (.5 - j * .12) * (j % 2 ? -1 : 1), x = cx + cos(g) * a * (.44 + j * .19), y = cy + sin(g) * b * (.42 + j * .2), s = h * .026; box(c, x - s * .75, y - s, s * 1.5, s * 2, 3, i % 2 ? INK : GOLD); } }
    glow(c, cx, cy, b * .7, GOLD, .6); dot(c, cx, cy, h * .062 + sin(t * 2) * 2, GOLD); const s = h * .024; box(c, cx - s, cy - s * .2, s * 2, s * 1.5, 3, DEEP); c.strokeStyle = DEEP; c.lineWidth = s * .42; c.beginPath(); c.arc(cx, cy - s * .2, s * .62, PI, 0); c.stroke();
    const z = w < 480 ? 14 : 18; tag(c, 'Your company', cx, cy - b, { f: GOLD, col: DEEP, size: z }); tag(c, 'Sensitive data stays in', cx, cy + b, { f: INK, col: DEEP, size: z });
  },

  build(c, w, h, t) {
    c.fillStyle = '#20408f'; c.fillRect(0, 0, w, h); const S = min(w * .3, h * .42), cx = w / 2, y0 = h * .7, C = [['#16296a', '#0f1d50', '#0c1743'], ['#4169cd', '#294c9f', '#203f89'], ['#7da3fa', '#4a71cb', '#3c61b8'], ['#f7f3ea', '#c3cbe2', '#a6b2d4']], q = t % 8;
    for (let i = 0; i < 4; i++) { const e = q > 7.4 ? 1 - (q - 7.4) / .6 : ease((q - i * .75) / .8); if (e <= 0) continue; c.globalAlpha = clamp(e * 1.4); iso(c, cx, y0 - i * h * .092 - (1 - e) * h * .5, S, h * .045, ...C[i]); }
    [[-.55, -.4], [.5, -.5], [-.1, .1], [-.5, .55], [.55, .4]].forEach((s, i) => { const e = ease((q - 3.5 - i * (.7 - i * .1)) / .4); if (q < 3.5 + i * (.7 - i * .1)) return; const z = onTop(cx, y0 - 3 * h * .092, S, ...s), k = S * .13; c.globalAlpha = clamp(1 - (q - 7.4) / .5); iso(c, z[0], z[1] - k - (1 - e) * h * .3, k, k, '#ffe1a3', '#d6a950', '#b98b35'); }); c.globalAlpha = 1;
    const z = w < 480 ? 14 : 17; tag(c, 'First: months', w * .03, h * .1, { f: DEEP, size: z }); tag(c, 'Latest: weeks', w * .97, h * .1, { f: GOLD, col: DEEP, size: z });
  },

  /* twenty ideas go in and one comes out: five percent */
  filter(c, w, h, t) {
    c.fillStyle = '#e9b85f'; c.fillRect(0, 0, w, h); const gates = [.3, .52, .74], cy = h * .5;
    for (let i = 0; i < 20; i++) { const cyc = 9, q = ((t + i * cyc / 20) % cyc) / cyc, stop = i === 7 ? 3 : i % 5 < 3 ? 0 : i % 5 < 4 ? 1 : 2, yy = cy + (rnd(i) - .5) * h * .62, tx = -.05 + q * 1.15, gx = gates[stop]; let x = tx * w, y = mix(yy, cy, clamp((tx - .1) / .62) * .55), a = 1; if (gx !== undefined && tx > gx - .025) { const f = (tx - gx + .025) / .22; x = (gx - .03 - f * .04) * w; y += f * f * h * .9; a = 1 - f; } if (stop === 3) y = mix(yy, cy, inout(tx / .7)); if (a <= 0) continue; const s = stop === 3 ? 11 : 7.5; dot(c, x, y, s, alpha(stop === 3 ? DEEP : '#7a5312', a)); if (stop === 3 && tx > .76) tick(c, x, y, 4.5, (tx - .76) * 9, GOLD, 2.4); }
    gates.forEach((g, i) => { const x = g * w, o = h * (.17 - i * .035); box(c, x - 6, h * .13, 12, cy - o - h * .13, 6, DEEP); box(c, x - 6, cy + o, 12, h * .87 - cy - o, 6, DEEP); });
    const z = w < 480 ? 14 : 17; tag(c, '20 pilots', w * .02, h * .5, { f: DEEP, size: z }); tag(c, '1 lasts', w * .98, h * .5 - 34, { f: DEEP, col: GOLD, size: z });
  },

  bars(c, w, h, t) { const n = 14, g = min(w, 420) / n, P = []; for (let i = 0; i < n; i++) { const v = h * (.22 + .1 * sin(t * .9 + i * .8) + i / n * .42), x = i * g; box(c, x, h - v, g * .62, v, 5, i > n - 4 ? GOLD : MID); P.push([x + g * .31, h - v - 14]); } line(c, P, SKY, 2.5); dot(c, ...P[n - 1], 5, INK); },

  meet(c, w, h, t) {
    const few = w < 760, n = few ? 20 : 54, F = [w / 2, h * .5]; for (const side of [0, 1]) for (let i = 0; i < n; i++) { const r = rnd(i + side * 99), y = h * (-.1 + 1.2 * i / (n - 1)), A = [side ? w + 20 : -20, y], E = [w / 2, i % 2 ? h + 30 : -30], B = [side ? w * .8 : w * .2, y + sin(t * .4 + i) * 30], D = [w / 2 + (side ? 1 : -1) * w * (.27 + r * .05), h * (i % 2 ? .95 : .05) + cos(t * .35 + i) * 16], g = c.createLinearGradient(A[0], 0, F[0], 0), col = side ? GOLD : SKY; g.addColorStop(0, alpha(col, few ? .42 : .5)); g.addColorStop(few ? .5 : 1, alpha(col, few ? .04 : .03)); c.strokeStyle = g; c.lineWidth = 1 + r; c.beginPath(); c.moveTo(...A); c.bezierCurveTo(...B, ...D, ...E); c.stroke(); const q = (t * .08 + r) % 1, p = bez(A, B, D, E, q); dot(c, p[0], p[1], 2, alpha(col, (1 - q) * (few ? .7 : 1.4))); }
  }
};

/* one loop draws only the pictures on screen */
const still = matchMedia('(prefers-reduced-motion: reduce)'), pics = $$('canvas[data-scene]').map(el => ({ el, c: el.getContext('2d'), draw: scenes[el.dataset.scene], w: 0, h: 0, on: false }));
let paused = still.matches, clock = 5.2, prev = 0;
try { const s = localStorage.getItem('motion'); if (s) paused = s === 'off'; } catch {}
const paint = p => { if (!p.w) return; p.c.clearRect(0, 0, p.w, p.h); p.c.save(); p.c.W = p.w; p.c.lineJoin = 'round'; p.draw(p.c, p.w, p.h, clock); p.c.restore(); };
const size = p => { const r = [p.el.clientWidth, p.el.clientHeight], d = min(devicePixelRatio || 1, r[0] > 900 ? 1.5 : 2); if (!r[0]) return; p.w = r[0]; p.h = r[1]; p.el.width = r[0] * d; p.el.height = r[1] * d; p.c.setTransform(d, 0, 0, d, 0, 0); paint(p); };
const sizes = new ResizeObserver(es => es.forEach(e => size(pics.find(p => p.el === e.target)))), seen = new IntersectionObserver(es => es.forEach(e => { const p = pics.find(p => p.el === e.target); p.on = e.isIntersecting; if (p.on) paint(p); }), { rootMargin: '80px' });
pics.forEach(p => { sizes.observe(p.el); seen.observe(p.el); });
const frame = n => { requestAnimationFrame(frame); if (paused) return; clock += min(.05, (n - prev) / 1000); prev = n; pointer.x += (pointer.tx - pointer.x) * .05; pointer.y += (pointer.ty - pointer.y) * .05; pics.forEach(p => p.on && paint(p)); };
requestAnimationFrame(frame);
addEventListener('pointermove', e => { pointer.tx = e.clientX / innerWidth * 2 - 1; pointer.ty = e.clientY / innerHeight * 2 - 1; }, { passive: true });

/* the screen steps through the projects until someone picks one */
const uses = $$('[data-use]'), apps = $$('[data-app]'), steps6 = $$('.path li'), pick = b => { useOn = b.dataset.use; useAt = clock; apps.forEach(x => x.classList.toggle('on', x.dataset.app === useOn)); uses.forEach(x => { x.parentNode.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); };
uses.forEach(b => b.onclick = () => { usePicked = true; pick(b); }); pick(uses[0]);
setInterval(() => { if (paused) return; const a = floor(clock / 2.4 % 7); steps6.forEach((el, i) => el.classList.toggle('on', i === a)); if (!usePicked && clock - useAt > 6.5) pick(uses[(uses.findIndex(b => b.dataset.use === useOn) + 1) % uses.length]); }, 200);

/* the moving rows need a second copy to loop without a gap */
$$('.mq').forEach(m => { const u = $('ul', m); for (let i = 0; i < 3; i++) { const k = u.cloneNode(true); k.setAttribute('aria-hidden', 'true'); m.append(k); } m.style.setProperty('--n', 4); });

const btn = $('#motion'), setMotion = () => { root.classList.toggle('still', paused); btn.setAttribute('aria-pressed', paused); $('span', btn).textContent = paused ? 'Play motion' : 'Pause motion'; if (paused) { stackAt = 5.9; pics.forEach(paint); } else { root.classList.remove('calm'); scrolled(); } };
btn.onclick = () => { paused = !paused; try { localStorage.setItem('motion', paused ? 'off' : 'on'); } catch {} setMotion(); };

const words = $('#words'); words.setAttribute('aria-label', words.textContent); words.setAttribute('role', 'text'); words.innerHTML = words.textContent.split(' ').map(w => `<span class="w" aria-hidden="true">${w}</span>`).join(' ');
const ws = $$('.w', words), steps = $$('.step'), scrolly = $('.scrolly'), links = $$('nav a'), parts = links.map(a => $(a.hash));
let lastOn = -2;
const scrolled = () => {
  const H = innerHeight; $('#progress').style.transform = `scaleX(${clamp(scrollY / (root.scrollHeight - H))})`;
  const b = words.getBoundingClientRect(), k = clamp((H * .88 - b.top) / (H * .52)) * ws.length; ws.forEach((w, i) => w.classList.toggle('lit', i < k));
  const line = innerWidth < 761 ? H * .88 : H * .55; let s = 0; steps.forEach((el, i) => { const r = el.getBoundingClientRect(), f = (line - r.top) / r.height; if (f > 0) s = i + clamp(f) - .001; });
  if (!paused) { stackAt = clamp(s, 0, 5.9); }
  const now = floor(s); steps.forEach((el, i) => el.classList.toggle('now', i === now));
  let on = -1; parts.forEach((p, i) => { if (p.getBoundingClientRect().top < H * .4) on = i; }); if (on !== lastOn) { lastOn = on; links.forEach((a, i) => a.classList.toggle('on', i === on)); const nav = links[0].parentNode, k = links[max(0, on)]; if (nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: k.offsetLeft - nav.offsetLeft - (nav.clientWidth - k.offsetWidth) / 2, behavior: still.matches ? 'auto' : 'smooth' }); }
};
addEventListener('scroll', scrolled, { passive: true }); addEventListener('resize', scrolled);
const show = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); show.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' }); $$('.rv').forEach(e => show.observe(e));
if (paused) root.classList.add('calm'); scrolled(); setMotion(); document.fonts?.ready.then(() => pics.forEach(paint));
}
