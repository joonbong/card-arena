// 필드 위의 이펙트. 유체 시뮬레이션으로 만든 흑백 그림에 속성의 색을 입혀 씀. 움직이는 것이 있을 때만 그림
import { power, onPower, drop } from './power.js';
const still = matchMedia('(prefers-reduced-motion: reduce)');
let cv, g, list = [], running = false, last = 0, dpr = 1;
function canvas() {
  if (!cv) { cv = document.createElement('canvas'); cv.id = 'vfx'; document.body.append(cv); g = cv.getContext('2d'); const fit = () => { dpr = Math.min(1.5, devicePixelRatio || 1) * scale; cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; }; addEventListener('resize', fit); cv.fit = fit; fit(); }
}
let scale = 1, slow = 0;   // 버벅이면 해상도를 낮추고, 그래도 느리면 품질을 한 단계 내림
const MOST = [220, 650, 1100], SOME = [.3, .65, 1], few = n => Math.max(1, Math.round(n * SOME[power.level]));
onPower(level => { scale = [.4, .75, 1][level]; cv?.fit(); });
function add(...a) { if (still.matches || document.hidden) return; canvas(); list.push(...a); { const most = MOST[power.level]; if (list.length > most) list.splice(0, list.length - most); } if (!running) { running = true; last = performance.now(); slow = 0; requestAnimationFrame(tick); } }
function tick(now) {
  const gap = now - last, dt = Math.min(.04, gap / 1000); last = now; slow = Math.max(0, slow + (gap > 28 ? 1 : -.5)); if (slow > 10) { slow = 0; if (scale > .5 && power.level) { scale *= .75; cv.fit(); } else if (!drop() && !power.level) MOST[0] = Math.max(40, MOST[0] * .6 | 0); }
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight); const alive = [];
  for (const p of list) { p.t += dt; if (p.t < 0) { alive.push(p); continue; } const k = p.t / p.life; if (k >= 1) continue; alive.push(p); g.globalAlpha = 1; g.globalCompositeOperation = p.solid ? 'source-over' : 'lighter'; p.draw(k, dt); }
  list = alive; if (list.length) requestAnimationFrame(tick); else { running = false; g.clearRect(0, 0, innerWidth, innerHeight); }
}
export const clear = () => { list = []; };
const R = (a, b) => a + Math.random() * (b - a), out = k => 1 - (1 - k) ** 3, mix = (a, b, t) => a + (b - a) * t;
// ---------- 이펙트 그림 ----------
const SHEET = { burst: 30, nova: 24, swirl: 30, rise: 30, smoke: 30, slash: 1, flare: 1, shock: 1, bolt: 8, lines: 1 };
const films = new Map(), greys = new Map(), tinted = new Map(), rgb = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
async function pixels(name) {
  const im = new Image(); im.src = `/card-arena/web/vfx/${name}.webp`; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height).data, v = new Uint8Array(c.width * c.height); for (let i = 0; i < v.length; i++) v[i] = d[i * 4]; return { v, w: c.width, h: c.height };
}
const stamp = (s, lut) => { const c = document.createElement('canvas'), img = new ImageData(s.w, s.h), px = new Uint32Array(img.data.buffer); for (let i = 0; i < px.length; i++) px[i] = lut[s.v[i]]; c.width = s.w; c.height = s.h; c.getContext('2d').putImageData(img, 0, 0); return c; };
const half = c => { const h = document.createElement('canvas'); h.width = c.width / 2; h.height = c.height / 2; h.getContext('2d').drawImage(c, 0, 0, h.width, h.height); return h; };
// 여러 장짜리: 밝기를 투명도로 바꾼 본체와, 밝은 심지만 남긴 절반 크기 그림을 색과 상관없이 한 벌만 가짐
function reel(name) {
  if (!films.has(name)) { films.set(name, null); pixels(name).then(s => { const body = stamp(s, Uint32Array.from({ length: 256 }, (_, i) => (i * 1 << 24 | 0xffffff) >>> 0)), full = stamp(s, Uint32Array.from({ length: 256 }, (_, i) => (Math.round(Math.max(0, (i / 255 - .42) / .58) ** 1.3 * 255) << 24 | 0xffffff) >>> 0)), core = document.createElement('canvas'); core.width = s.w / 2; core.height = s.h / 2; const x = core.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(full, 0, 0, core.width, core.height); films.set(name, power.level ? { body, core, u: 256 } : { body: half(body), core: half(core), u: 128 }); }).catch(() => {}); }
  return films.get(name);
}
// 한 장짜리: 색마다 한 벌. 작아서 최근 것만 기억
async function paint(name, color) {
  const key = name + color; if (tinted.get(key)) return; if (!tinted.has(key)) tinted.set(key, null); if (!greys.has(name)) greys.set(name, pixels(name).catch(() => null)); const s = await greys.get(name); if (!s) return;
  const [r, G, b] = rgb(color); tinted.set(key, stamp(s, Uint32Array.from({ length: 256 }, (_, i) => { const e = i / 255, w = Math.max(0, (e - .42) / .58) ** 1.3, q = x => Math.round(mix(x * (.72 + .28 * Math.min(1, e * 2.2)), 255, w)); return (i << 24 | q(b) << 16 | q(G) << 8 | q(r)) >>> 0; })));
  if (tinted.size > 40) tinted.delete(tinted.keys().next().value);
}
const sheet = (name, color) => { const c = tinted.get(name + color); if (!c) paint(name, color); return c; };
export const readyFor = (names, color) => { for (const n of names) SHEET[n] > 8 ? reel(n) : paint(n, color); };
// 곧 쓸 그림을 한가할 때 미리 준비
export function prepare(colors) {
  if (still.matches) return; const jobs = [...Object.keys(SHEET).filter(n => SHEET[n] > 8).map(n => [n]), ...colors.flatMap(c => ['flare', 'shock', 'slash', 'bolt'].map(n => [n, c]))];
  const next = () => { const j = jobs.shift(); if (!j) return; readyFor([j[0]], j[1]); (window.requestIdleCallback ?? setTimeout)(next, { timeout: 700 }); }; next();
}
let pad, pg;   // 색을 입히는 작은 판
export const film = (name, x, y, size, color, { life = .9, flat = 1, rot = 0, wait = 0, back = false, ay = .5, alpha = 1, tall = 1, spin = 0, core = name === 'burst' ? .5 : .8, solid = name === 'burst' } = {}) => power.level || !wait ? add({ t: -wait, life, solid, draw(k) {
  const s = reel(name); if (!s) return; const u = s.u, v = u / 2; if (pad?.width !== u) { pad = document.createElement('canvas'); pad.width = pad.height = u; pg = pad.getContext('2d'); }
  const n = SHEET[name], q = (back ? 1 - k : k) * (n - 1), i = q | 0, f = q - i, two = (power.level ? [[i, 1 - f], [i + 1, f]] : [[i, 1]]).filter(([j, a]) => a > .03 && j < n), h = size * tall;
  pg.globalCompositeOperation = 'copy'; two.forEach(([j, a], m) => { if (m) pg.globalCompositeOperation = 'lighter'; pg.globalAlpha = a; pg.drawImage(s.body, j % 6 * u, (j / 6 | 0) * u, u, u, 0, 0, u, u); });
  pg.globalAlpha = 1; pg.globalCompositeOperation = 'source-in'; if (solid) { const c = rgb(color), q = pg.createRadialGradient(v, v, 0, v, v, v); q.addColorStop(0, `rgb(${c.map(v => Math.round(v + (255 - v) * .55 * (1 - k)))})`); q.addColorStop(.45, color); q.addColorStop(1, `rgb(${c.map(v => Math.round(v * .42))})`); pg.fillStyle = q; } else pg.fillStyle = color; pg.fillRect(0, 0, u, u); pg.globalCompositeOperation = 'source-over'; for (const [j, a] of two) { pg.globalAlpha = a * core; pg.drawImage(s.core, j % 6 * v, (j / 6 | 0) * v, v, v, 0, 0, u, u); }
  g.save(); g.translate(x, y); g.scale(1, flat); if (rot || spin) g.rotate(rot + spin * k); g.globalAlpha = alpha; g.drawImage(pad, -size / 2, -h * ay, size, h); g.restore();
} }) : undefined;
const still1 = (name, x, y, w, h, color, a, rot = 0) => { const im = sheet(name, color); if (!im) return; g.save(); g.translate(x, y); if (rot) g.rotate(rot); g.globalAlpha = Math.min(1, a); g.drawImage(im, -w / 2, -h / 2, w, h); g.restore(); };
export const flare = (x, y, size, color, { life = .5, wait = 0 } = {}) => { const r = R(0, 6); add({ t: -wait, life, draw(k) { const s = size * (.45 + .75 * out(k)); still1('flare', x, y, s, s, color, (1 - k) ** 1.5 * 1.1, r + k * .22); } }); };
export const ring = (x, y, size, color, { life = .55, flat = .5, wait = 0 } = {}) => { const r = R(0, 6); add({ t: -wait, life, draw(k) { const s = size * 2.3 * out(k); g.save(); g.translate(x, y); g.scale(1, flat); still1('shock', 0, 0, s, s, color, (1 - k) ** 1.25 * 1.1, r); g.restore(); } }); };
export const glow = (x, y, size, color, { life = .45, wait = 0, flat = 1 } = {}) => add({ t: -wait, life, draw(k) { const r = size * (.5 + .5 * out(k)); g.save(); g.translate(x, y); g.scale(1, flat); const c = g.createRadialGradient(0, 0, 0, 0, 0, r); c.addColorStop(0, '#fff'); c.addColorStop(.18, color); c.addColorStop(.5, color + '55'); c.addColorStop(1, color + '00'); g.globalAlpha = (1 - k) ** 1.6; g.fillStyle = c; g.fillRect(-r, -r, r * 2, r * 2); g.restore(); } });
// 두 점을 잇는 번개. 짧은 간격으로 모양이 바뀜
export const bolt = (x1, y1, x2, y2, color, { life = .3, wait = 0, wide = .28 } = {}) => { const seed = Math.random() * 8 | 0, d = Math.hypot(x2 - x1, y2 - y1), a = Math.atan2(y2 - y1, x2 - x1); add({ t: -wait, life, draw(k) { const im = sheet('bolt', color); if (!im) return; const i = (seed + (this.t / .045 | 0)) % 8, h = Math.max(46, d * wide); g.save(); g.translate(x1, y1); g.rotate(a); g.globalAlpha = (1 - k) ** .6; g.drawImage(im, 0, i * 128, 512, 128, 0, -h / 2, d, h); g.restore(); } }); };
export function arcs(x, y, r, color, n = 5, { life = .3, over = .5, wait = 0 } = {}) { for (let i = 0; i < n; i++) { const a = R(0, 6.28), b = a + R(1.2, 2.6), q = r * R(.55, 1.1); bolt(x + Math.cos(a) * q, y + Math.sin(a) * q * .8, x + Math.cos(b) * q, y + Math.sin(b) * q * .8, color, { life: life * R(.6, 1), wait: wait + R(0, over), wide: .4 }); } }
export function sparks(x, y, n, color, { speed = 420, life = .55, grav = 700, aim = null, spread = 6.28, size = 2.4, wait = 0 } = {}) {
  add(...Array.from({ length: few(n) }, () => { const a = (aim ?? 0) + R(-spread / 2, spread / 2), v = speed * R(.2, 1); let px = x, py = y, vx = Math.cos(a) * v, vy = Math.sin(a) * v; const w = size * R(.5, 1.5);
    return { t: -wait, life: life * R(.5, 1.25), draw(k, dt) { vx *= 1 - 2.2 * dt; vy = vy * (1 - 2.2 * dt) + grav * dt; px += vx * dt; py += vy * dt; const tx = px - vx * .034, ty = py - vy * .034; g.lineCap = 'round'; g.beginPath(); g.moveTo(tx, ty); g.lineTo(px, py); g.globalAlpha = (1 - k) * .4; g.strokeStyle = color; g.lineWidth = w * 3.2; g.stroke(); g.globalAlpha = 1 - k; g.strokeStyle = k < .4 ? '#fff' : color; g.lineWidth = w * (1 - k * .6); g.stroke(); } }; }));
}
// 천천히 떠오르며 반짝이는 가루
export const motes = (x, y, w, n, color, { life = 1.2, wait = 0 } = {}) => add(...Array.from({ length: few(n) }, () => { let px = x + R(-w, w), py = y + R(-w * .3, w * .3); const v = R(30, 130), s = R(1.2, 3.4), f = R(6, 14), p = R(0, 6); return { t: -wait - R(0, .4), life: life * R(.6, 1.2), draw(k, dt) { py -= v * dt; px += Math.sin(p + k * 5) * 14 * dt; const a = Math.sin(k * Math.PI) * (.6 + .4 * Math.sin(p + this.t * f)), r = s * 4; const c = g.createRadialGradient(px, py, 0, px, py, r); c.addColorStop(0, '#fff'); c.addColorStop(.25, color); c.addColorStop(1, color + '00'); g.globalAlpha = a; g.fillStyle = c; g.fillRect(px - r, py - r, r * 2, r * 2); } }; }));
// 부서진 조각이 튀어 오름
export const debris = (x, y, n, color, { speed = 620, size = 15 } = {}) => add(...Array.from({ length: few(n) }, () => { const a = R(-Math.PI, 0) + R(-.4, .4), v = speed * R(.3, 1); let px = x + R(-20, 20), py = y, vx = Math.cos(a) * v, vy = Math.sin(a) * v, q = R(0, 6); const w = R(-14, 14), s = size * R(.3, 1), pts = Array.from({ length: 5 }, (_, i) => [Math.cos(i * 1.256) * s * R(.5, 1), Math.sin(i * 1.256) * s * R(.4, 1)]);
  return { t: 0, life: R(.6, 1.25), solid: true, draw(k, dt) { vy += 1500 * dt; px += vx * dt; py += vy * dt; q += w * dt; g.save(); g.translate(px, py); g.rotate(q); g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); g.closePath(); g.globalAlpha = Math.min(1, (1 - k) * 3); g.fillStyle = '#1b1216'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = color; g.stroke(); g.restore(); } }; }));
export function dust(x, y, w, color = '#cbb89a') { film('nova', x, y, w * 3.4, color, { flat: .42, life: .75, alpha: .55 }); }
// 칼자국: 끝에서 끝으로 그어졌다가 가늘게 사라짐
export const slash = (x, y, len, angle, color, { life = .42, wait = 0, wide = 1 } = {}) => add({ t: -wait, life, draw(k) { const im = sheet('slash', color); if (!im) return; const s = out(Math.min(1, k * 4.2)), e = Math.max(0, k * 1.7 - .7) ** 2, h = len * .33 * wide * (1 - k * .55), W = im.width; g.save(); g.translate(x, y); g.rotate(angle); g.globalAlpha = (1 - k) ** .5; const a = e * W, b = Math.max(a + 1, s * W); g.drawImage(im, a, 0, b - a, im.height, -len / 2 + e * len, -h / 2, (b - a) / W * len, h); g.restore(); } });
// 달려가는 카드를 뒤따르는 빛줄기와 연기
export const trail = (x1, y1, e, color, { dash = .12, life = .55, wide = 34 } = {}) => {
  let hx = x1, hy = y1, last = 0; const past = [[x1, y1, 0]];
  add({ t: 0, life, draw(k) {
    if (this.t < dash * 1.25 && e.isConnected) { const r = e.getBoundingClientRect(); if (r.width) { hx = r.left + r.width / 2; hy = r.top + r.height / 2; } if (Math.hypot(hx - past.at(-1)[0], hy - past.at(-1)[1]) > wide * .9) { past.push([hx, hy, this.t]); film('smoke', hx, hy, wide * 4.6, color, { life: .65, rot: past.length * 1.7, alpha: .6 }); } }
    const q = Math.max(0, (this.t - dash * .6) / (life - dash * .6)) ** 1.4, tx = mix(x1, hx, q), ty = mix(y1, hy, q), X = hx - tx, Y = hy - ty; if (Math.hypot(X, Y) < 4) return; const a = Math.atan2(Y, X) + Math.PI / 2;
    for (const [w, c, al] of [[wide * 1.5, color, .26], [wide * .9, color, .6], [wide * .34, '#ffffff', .95]]) { const m = w * (1 - k * .6), g2 = g.createLinearGradient(tx, ty, hx, hy); g2.addColorStop(0, color + '00'); g2.addColorStop(1, c); g.globalAlpha = al * (1 - k); g.fillStyle = g2; g.beginPath(); g.moveTo(tx, ty); g.lineTo(hx + Math.cos(a) * m, hy + Math.sin(a) * m); g.arc(hx, hy, m, a, a + Math.PI, true); g.closePath(); g.fill(); }
  } });
};
// 화면을 가르는 한 줄
export const beam = (x, y, len, angle, color, { life = .5, wide = 14 } = {}) => add({ t: 0, life, draw(k) { const s = out(Math.min(1, k * 4)), e = Math.max(0, k * 1.5 - .5) ** 2; g.save(); g.translate(x, y); g.rotate(angle); const a = -len / 2 + len * e, b = -len / 2 + len * s; for (const [w, c, al] of [[7, color, .10], [3, color, .3], [1, '#ffffff', 1]]) { const h = wide * w * (1 - k * .7); g.globalAlpha = al * (1 - k * k); g.fillStyle = c; g.beginPath(); g.moveTo(a, 0); g.quadraticCurveTo((a + b) / 2, -h, b, 0); g.quadraticCurveTo((a + b) / 2, h, a, 0); g.fill(); } g.restore(); } });
export const pillar = (x, y, w, color, { life = 1.1, high = 460 } = {}) => {
  film('rise', x, y + w * .5, high * .95, color, { life, ay: .88 }); film('rise', x, y + w * .5, high * .7, color, { life: life * .9, ay: .88, wait: .08, alpha: .6 });
  add({ t: 0, life: life * .8, draw(k) { const h = high * out(Math.min(1, k * 2)), a = k < .2 ? k / .2 : 1 - (k - .2) / .8, ww = w * (.55 + .45 * (1 - k)), c = g.createLinearGradient(0, y - h, 0, y); c.addColorStop(0, color + '00'); c.addColorStop(1, color); g.globalAlpha = a * .5; g.fillStyle = c; g.beginPath(); g.moveTo(x - ww * .7, y - h); g.lineTo(x + ww * .7, y - h); g.lineTo(x + ww / 2, y); g.lineTo(x - ww / 2, y); g.fill(); } });
};
const halo = (w, color, a) => { g.strokeStyle = color; for (const [k, o] of [[9, .08], [4, .2], [1, 1]]) { g.lineWidth = w * k; g.globalAlpha = a * o; g.stroke(); } };
// 고리에 새기는 글자 모양: 글꼴에 기대지 않고 획으로 그림
const RUNE = Array.from({ length: 24 }, (_, i) => { const h = n => (Math.sin(i * 12.9 + n * 78.2) * 43758.5 % 1 + 1) % 1, p = n => [(h(n) * 3 | 0) - 1, (h(n + 9) * 3 | 0) - 1]; return [[[0, -1], [0, 1]], [p(1), p(2)], [p(3), [0, 0]]].slice(i % 3 === 0 ? 0 : 1).concat([[p(4), p(5)]]); });
// 마법진: 서로 반대로 도는 별과 글자 고리
export const circle = (x, y, size, color, { life = 1.2, flat = .55, turn = 1 } = {}) => {
  film('nova', x, y, size * 2.9, color, { flat, life: .8, alpha: .5 });
  add({ t: 0, life, draw(k) {
    const a = k < .15 ? k / .15 : k > .65 ? (1 - k) / .35 : 1, s = size * out(Math.min(1, k * 3.2)); g.save(); g.translate(x, y); g.scale(1, flat);
    const c = g.createRadialGradient(0, 0, 0, 0, 0, s); c.addColorStop(0, color + '66'); c.addColorStop(.8, color + '18'); c.addColorStop(1, color + '00'); g.globalAlpha = a; g.fillStyle = c; g.beginPath(); g.arc(0, 0, s, 0, 7); g.fill();
    for (const [r, w] of [[1, 3], [.955, 1], [.80, 1.6], [.42, 1.4]]) { g.beginPath(); g.arc(0, 0, s * r, 0, 7); halo(w, color, a); }
    for (const [n, d, r] of [[3, 1.3, .8], [3, 1.3, -.8], [4, -1, .42]]) { g.beginPath(); for (let i = 0; i <= n; i++) { const q = i * 2 * Math.PI / n + k * d * turn + (r < 0 ? Math.PI / n : 0); g[i ? 'lineTo' : 'moveTo'](Math.cos(q) * s * Math.abs(r), Math.sin(q) * s * Math.abs(r)); } halo(1.6, color, a); }
g.beginPath(); for (let i = 0; i < 24; i++) { const q = i * Math.PI / 12 - k * .9 * turn, C = Math.cos(q), S = Math.sin(q), at = ([a1, b1]) => { const X = a1 * s * .026, Y = b1 * s * .042 - s * .878; return [X * C - Y * S, X * S + Y * C]; }; for (const [m, n] of RUNE[i]) { g.moveTo(...at(m)); g.lineTo(...at(n)); } } halo(1.7, '#fff', a);
    g.restore();
  } });
};
export const chains = (x, y, size, color, { life = 1 } = {}) => { film('smoke', x, y, size * 4, color, { life: 1.1, alpha: .7 }); arcs(x, y, size * 1.2, color, 5, { wait: .3 }); add(...[.5, 2.2, 3.7, 5.3].map((a, i) => ({ t: -i * .04, life, draw(k) { const s = out(Math.min(1, k * 2.6)), al = k > .6 ? (1 - k) / .4 : 1, far = size * 3.4, n = 18; for (let j = 0; j < n; j++) { const d = far - (far - size * .2) * s + j * size * .19; if (d > far) break; g.save(); g.translate(x + Math.cos(a) * d, y + Math.sin(a) * d * .75); g.rotate(a + (j % 2 ? .25 : 0)); g.beginPath(); g.ellipse(0, 0, size * .14, j % 2 ? size * .028 : size * .07, 0, 0, 7); halo(3, j % 2 ? '#ffffff' : color, al); g.restore(); } } }))); };
// ---------- 엑스트라 덱의 소환 관문 ----------
export function gate(kind, x, y, size, color, life = 1) {
  film('swirl', x, y, size * 2.7, color, { life: life * .95, alpha: 1 }); motes(x, y, size, 26, color, { life });
  if (kind === 'fusion') { for (const s of [0, Math.PI]) add({ t: 0, life, draw(k) { const q = s + k * 9, r = size * 1.1 * (1 - k) ** .8; still1('flare', x + Math.cos(q) * r, y + Math.sin(q) * r * .6, size * .9, size * .9, s ? '#ff8a3c' : color, Math.min(1, k * 5), q); } }); film('burst', x, y, size * 2.9, color, { wait: life * .7, life: .8, solid: false }); }
  else if (kind === 'synchro') for (let i = 0; i < 4; i++) add({ t: -i * .07, life, draw(k) { const r = size * (.62 + .1 * i), Y = y + mix(size * .9, -size * .9, (i / 3 + k * .7) % 1), a = Math.sin(Math.PI * Math.min(1, k)); g.save(); g.translate(x, Y); g.scale(1, .32); g.rotate(k * 3); g.beginPath(); g.arc(0, 0, r, 0, 7); halo(3.4, color, a); for (let j = 0; j < 12; j++) { const q = j * Math.PI / 6; g.beginPath(); g.moveTo(Math.cos(q) * r * .88, Math.sin(q) * r * .88); g.lineTo(Math.cos(q) * r * 1.08, Math.sin(q) * r * 1.08); halo(2, color, a); } g.restore(); } });
  else if (kind === 'xyz') { add({ t: 0, life, solid: true, draw(k) { const r = size * 1.25 * Math.sin(Math.PI * k) ** .5, c = g.createRadialGradient(x, y, 0, x, y, r); c.addColorStop(0, '#000'); c.addColorStop(.55, '#05030af0'); c.addColorStop(1, '#0000'); g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, r * .62, 0, 0, 7); g.fill(); } }); film('swirl', x, y, size * 3, '#fff0c0', { life, flat: .62, spin: 2 }); arcs(x, y, size, color, 8, { over: life * .7 }); }
  else if (kind === 'link') { add({ t: 0, life, draw(k) { const a = Math.sin(Math.PI * k) ** .5, s = size * (1.25 - .35 * out(k)); g.save(); g.translate(x, y); g.scale(1, .62); for (const [m, w] of [[1, 3], [.8, 1.4]]) { g.beginPath(); for (let i = 0; i <= 8; i++) { const q = i * Math.PI / 4 + Math.PI / 8 + (m === 1 ? k * .6 : -k * .6); g[i ? 'lineTo' : 'moveTo'](Math.cos(q) * s * m, Math.sin(q) * s * m); } halo(w, color, a); } for (let i = 0; i < 8; i++) { const q = i * Math.PI / 4, on = k > .15 + i * .06; g.save(); g.rotate(q); g.translate(s * 1.02, 0); g.beginPath(); g.moveTo(s * .2, 0); g.lineTo(0, s * .13); g.lineTo(0, -s * .13); g.closePath(); if (on) { g.globalAlpha = a; g.fillStyle = '#ff5a3c'; g.fill(); } halo(1.8, on ? '#ff8a5c' : color, a); g.restore(); } g.restore(); } }); ring(x, y, size * 1.4, color, { flat: .62, wait: life * .6 }); }
  else if (kind === 'ritual') { circle(x, y, size * 1.15, color, { life }); for (let i = 0; i < 6; i++) { const q = i * Math.PI / 3; film('rise', x + Math.cos(q) * size, y + Math.sin(q) * size * .55, size * 1.1, color, { life: life * .9, ay: .88, wait: i * .05 }); } }
}
// ---------- 카드와 화면 ----------
// 카드가 조각나 흩어짐
export function shatter(card, color, push = 0) {
  if (still.matches || !card) return; const r = card.getBoundingClientRect(), N = 5, M = 6, box = document.createElement('div'); box.className = 'shards'; document.body.append(box);
  const pt = (i, j) => [(i && i < N ? i / N + R(-.06, .06) : i / N) * 100, (j && j < M ? j / M + R(-.05, .05) : j / M) * 100], grid = Array.from({ length: M + 1 }, (_, j) => Array.from({ length: N + 1 }, (_, i) => pt(i, j)));
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) for (const q of [[grid[j][i], grid[j][i + 1], grid[j + 1][i]], [grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]]]) {
    if (Math.random() < .25) continue; const c = card.cloneNode(true); c.removeAttribute('style'); c.className = 'shard'; Object.assign(c.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', clipPath: `polygon(${q.map(p => p.map(v => v + '%').join(' ')).join(',')})` });
    const cx = (q[0][0] + q[1][0] + q[2][0]) / 300 - .5, cy = (q[0][1] + q[1][1] + q[2][1]) / 300 - .5, d = R(80, 260); c.style.transformOrigin = `${(cx + .5) * 100}% ${(cy + .5) * 100}%`; box.append(c);
    c.animate([{ transform: 'none', opacity: 1, filter: 'brightness(3)' }, { filter: 'brightness(1.2)', offset: .2 }, { transform: `translate(${cx * d * 2 + R(-20, 20)}px,${cy * d * 1.4 + push + R(20, 140)}px) rotate3d(${R(-1, 1)},${R(-1, 1)},${R(-1, 1)},${R(200, 620)}deg) scale(.5)`, opacity: 0 }], { duration: R(520, 900), easing: 'cubic-bezier(.15,.6,.5,1)', fill: 'forwards' });
  }
  setTimeout(() => box.remove(), 940); const x = r.left + r.width / 2, y = r.top + r.height / 2, w = r.width; flare(x, y, w * 4.6, color, { life: .4 }); film('burst', x, y, w * 4.4, color, { life: .85, rot: R(0, 6) }); film('smoke', x, y - w * .2, w * 4, color, { life: 1.2, wait: .1, alpha: .6 }); sparks(x, y, 44, color, { speed: 640 }); ring(x, y, w * 2, color, { flat: .6 });
}
export function shake(power = 8, ms = 320, e = document.getElementById('table')) {
  if (still.matches) return; const n = Math.max(8, ms / 38 | 0), k = [{ transform: 'none' }]; for (let i = 1; i < n; i++) { const f = (1 - i / n) ** 1.4; k.push({ transform: `translate(${R(-1, 1) * power * f}px,${R(-1, 1) * power * f}px) rotate(${R(-1, 1) * power * f * .03}deg)` }); } k.push({ transform: 'none' }); return e.animate(k, { duration: ms, composite: 'add' });
}
export function flashScreen(color = '#fff', ms = 180, strength = .55) { if (still.matches) return; const e = document.createElement('div'); e.className = 'flashall'; e.style.background = color; document.body.append(e); e.animate([{ opacity: strength }, { opacity: 0 }], { duration: ms, easing: 'ease-out' }).finished.finally(() => e.remove()); }
// 화면 가장자리로 뻗는 집중선
export const focus = (color, { life = .8, alpha = .5 } = {}) => add({ t: 0, life, draw(k) { const im = sheet('lines', color); if (!im) return; const s = 1.15 + .12 * Math.random(), W = innerWidth * s, H = innerHeight * s; g.globalAlpha = alpha * Math.min(1, k * 6, (1 - k) * 5); g.save(); g.translate(innerWidth / 2, innerHeight / 2); if (Math.random() < .5) g.scale(-1, 1); g.drawImage(im, -W / 2, -H / 2, W, H); g.restore(); } });

// 꽃잎이나 깃털이 바람을 타고 화면을 가로지름. shape: petal, feather, coin, leaf
export const petals = (color, n = 46, { shape = 'petal', life = 2, from = -1, wait = 0, size = 13 } = {}) => add(...Array.from({ length: few(n) }, () => { const W = innerWidth, H = innerHeight, y0 = R(-.15, .95) * H, v = R(.7, 1.5) * W / life * 1.25, q0 = R(0, 6), w = R(-5, 5), s = size * R(.55, 1.35) * (shape === 'feather' ? 1.7 : 1), sway = R(12, 46), f = R(2, 5), white = Math.random() < .3; let x = from < 0 ? R(-.5, .1) * W : R(.9, 1.5) * W, y = y0;
  return { t: -wait - R(0, life * .3), life: life * R(.8, 1.1), solid: true, draw(k, dt) { x -= from * v * dt; y += (shape === 'coin' ? 260 : 46) * dt; const a = Math.min(1, k * 7, (1 - k) * 4), q = q0 + w * this.t, fl = Math.cos(q * 1.7); g.save(); g.translate(x, y + Math.sin(this.t * f + q0) * sway); g.rotate(q * .6); g.scale(1, shape === 'coin' ? Math.max(.12, Math.abs(fl)) : .35 + .65 * Math.abs(fl)); g.globalAlpha = a * .95; g.fillStyle = white ? '#fff' : color; g.beginPath();
    if (shape === 'feather') { g.moveTo(0, -s); g.quadraticCurveTo(s * .42, -s * .2, 0, s * .8); g.quadraticCurveTo(-s * .34, 0, 0, -s); g.fill(); g.strokeStyle = '#0003'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -s * .9); g.lineTo(0, s * 1.15); g.stroke(); }
    else if (shape === 'coin') { g.arc(0, 0, s * .6, 0, 7); g.fill(); g.fillStyle = '#0002'; g.beginPath(); g.arc(0, 0, s * .36, 0, 7); g.fill(); }
    else { g.moveTo(0, s); g.bezierCurveTo(s * .95, s * .2, s * .6, -s * .85, s * .12, -s * .62); g.lineTo(0, -s * .42); g.lineTo(-s * .12, -s * .62); g.bezierCurveTo(-s * .6, -s * .85, -s * .95, s * .2, 0, s); g.fill(); }
    g.restore(); } }; }));
// 불타며 떨어지는 바위. 닿는 순간 done
export const meteor = (x, y, size, color, { life = .7, side = 1 } = {}) => { const X = x + side * innerWidth * .55, Y = -size * 1.5; let puff = 0; add({ t: 0, life, solid: true, draw(k) { const q = k ** 1.35, px = mix(X, x, q), py = mix(Y, y, q), s = size * (.45 + .55 * q), a = Math.atan2(y - Y, x - X); if (this.t - puff > .03) { puff = this.t; film('burst', px, py, s * 2.1, color, { life: .55, rot: R(0, 6), alpha: .9 }); }
  g.save(); g.translate(px, py); g.rotate(a + this.t * 4); const c = g.createRadialGradient(-s * .15, -s * .15, s * .05, 0, 0, s * .62); c.addColorStop(0, '#5a3a2c'); c.addColorStop(.6, '#2a1612'); c.addColorStop(1, color); g.fillStyle = c; g.beginPath(); for (let i = 0; i < 11; i++) { const b = i * .5712, r = s * (.5 + .09 * Math.sin(i * 4.7)); g[i ? 'lineTo' : 'moveTo'](Math.cos(b) * r, Math.sin(b) * r); } g.closePath(); g.fill(); g.restore(); } }); };
// 새까만 벌레 떼처럼 몰려다니는 점들
export const swarm = (x, y, color, { n = 90, life = 1.7 } = {}) => add(...Array.from({ length: few(n) }, () => { const a0 = R(0, 6.28), far = R(.25, 1.1) * Math.max(innerWidth, innerHeight) * .6, w = R(-3, 3), s = R(3, 7.5), d = R(0, .35); return { t: -d, life: life * R(.7, 1), solid: true, draw(k) { const r = far * (1 - out(Math.min(1, k * 1.5))) + 30 * Math.sin(k * 9 + a0), a = a0 + w * k, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * .7, q = a + Math.PI + Math.sin(this.t * 30) * .4; g.save(); g.translate(px, py); g.rotate(q); g.globalAlpha = Math.min(1, k * 6, (1 - k) * 4); g.fillStyle = '#2a160c'; g.beginPath(); g.ellipse(0, 0, s * 1.7, s, 0, 0, 7); g.fill(); g.strokeStyle = color; g.lineWidth = 1; g.stroke(); g.fillStyle = color; g.beginPath(); g.ellipse(-s * .3, -s * .2, s * .7, s * .35, 0, 0, 7); g.fill(); g.restore(); } }; }));
// 승리의 색종이
export const confetti = (n = 120, colors = ['#ffd86b', '#fff3d0', '#ff7a5c', '#8fd8ff', '#c9a2ff']) => add(...Array.from({ length: few(n) }, () => { let x = R(-.05, 1.05) * innerWidth, y = R(-.5, -.02) * innerHeight, vx = R(-50, 50), vy = R(130, 330); const c = colors[Math.random() * colors.length | 0], w = R(5, 11), h = R(8, 17), q0 = R(0, 6), f = R(3, 9); return { t: -R(0, .7), life: R(2.6, 4), solid: true, draw(k, dt) { x += (vx + Math.sin(this.t * f + q0) * 60) * dt; y += vy * dt; g.save(); g.translate(x, y); g.rotate(q0 + this.t * 2); g.scale(1, Math.cos(this.t * f + q0)); g.globalAlpha = Math.min(1, (1 - k) * 4); g.fillStyle = c; g.fillRect(-w / 2, -h / 2, w, h); g.restore(); } }; }));
