// 필드마다 다른 공기: 불티, 눈, 꽃잎, 반딧불, 물방울. 그림 한 장짜리 작은 캔버스에 초당 30번만 그림
import { power, onPower } from './power.js';
const R = (a, b) => a + Math.random() * (b - a), still = matchMedia('(prefers-reduced-motion: reduce)');
// 색, 개수, 크기, 가로 바람, 세로 빠르기(-는 위로), 흔들림, 모양
const KIND = {
  stars: { c: ['#ffffff', '#ffe3a8', '#a9d0ff'], n: 34, s: [1.2, 3], x: 5, y: -4, sway: 6, twinkle: 1 }, crypt: { c: ['#c79bff', '#7d8bff', '#ffffff'], n: 34, s: [1.5, 4], x: 3, y: -16, sway: 16, twinkle: 1 },
  garden: { c: ['#fff3a0', '#d8ff9a'], n: 24, s: [2, 4.5], x: 7, y: -5, sway: 34, twinkle: 1 }, tide: { c: ['#dffaff'], n: 30, s: [2.5, 8], x: 2, y: -34, sway: 14, shape: 'bubble' },
  forge: { c: ['#ffd27a', '#ff8a3a', '#ff5a1a'], n: 46, s: [1.2, 3.6], x: 14, y: -58, sway: 20, twinkle: 1 }, sky: { c: ['#ffffff', '#ffe6d0'], n: 20, s: [2, 5], x: 26, y: 5, sway: 16 },
  frost: { c: ['#ffffff'], n: 64, s: [1.4, 4.6], x: -14, y: 36, sway: 18 }, dunes: { c: ['#ffe2ac', '#ffd08a'], n: 34, s: [1, 2.6], x: 44, y: 4, sway: 9 },
  blossom: { c: ['#ffc4d8', '#ff9fc0', '#fff0f5'], n: 30, s: [5, 10], x: -30, y: 32, sway: 30, shape: 'petal' }, neon: { c: ['#5fe8ff', '#ff6ac0'], n: 28, s: [1.4, 2.6], x: 0, y: -80, sway: 0, shape: 'line' },
};
let cv, g, set = null, bits = [], raf = 0, past = 0, dots = {};
function dot(c) {   // 번지는 점은 한 번만 그려 두고 돌려 씀
  if (dots[c]) return dots[c]; const d = document.createElement('canvas'), q = d.getContext('2d'); d.width = d.height = 32; const r = q.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, '#fff'); r.addColorStop(.18, c); r.addColorStop(.4, c + '55'); r.addColorStop(1, c + '00'); q.fillStyle = r; q.fillRect(0, 0, 32, 32); return dots[c] = d;
}
const born = (any) => { const s = R(...set.s), up = set.y < 0; return { x: R(-.05, 1.05) * innerWidth, y: any ? R(0, 1) * innerHeight : up ? innerHeight + 20 : -20, s, k: .5 + s / set.s[1] * .7, a: R(0, 6.3), w: R(.5, 1.6), c: set.c[Math.random() * set.c.length | 0], q: R(0, 6.3) }; };
function fit() { if (!cv) return; const k = Math.min(1.5, devicePixelRatio || 1); cv.width = innerWidth * k; cv.height = innerHeight * k; g.setTransform(k, 0, 0, k, 0, 0); }
function step(now) {
  raf = requestAnimationFrame(step); if (now - past < 32 || document.hidden || document.querySelector('#finale,#triumph,dialog[open]')) return; const dt = Math.min(.1, (now - past) / 1000); past = now; g.clearRect(0, 0, innerWidth, innerHeight);
  for (let i = 0; i < bits.length; i++) {
    let b = bits[i]; b.a += dt * b.w; b.x += (set.x * b.k + Math.cos(b.a) * set.sway) * dt; b.y += (set.y * b.k + Math.sin(b.a * .7) * set.sway * .4) * dt;
    if (b.y < -30 || b.y > innerHeight + 30 || b.x < -40 || b.x > innerWidth + 40) { b = bits[i] = born(); if (Math.abs(set.x) > Math.abs(set.y)) { b.x = set.x > 0 ? -20 : innerWidth + 20; b.y = R(0, 1) * innerHeight; } }
    const t = set.twinkle ? .35 + .65 * Math.abs(Math.sin(b.a * 1.3 + b.q)) : .8; g.globalAlpha = t * .85;
    if (set.shape === 'petal') { g.save(); g.translate(b.x, b.y); g.rotate(b.a * 1.4); g.scale(1, .35 + .65 * Math.abs(Math.cos(b.a * 1.9))); g.fillStyle = b.c; g.beginPath(); g.moveTo(0, b.s); g.bezierCurveTo(b.s, b.s * .2, b.s * .6, -b.s * .8, 0, -b.s * .5); g.bezierCurveTo(-b.s * .6, -b.s * .8, -b.s, b.s * .2, 0, b.s); g.fill(); g.restore(); }
    else if (set.shape === 'bubble') { g.globalAlpha = .5; g.strokeStyle = b.c; g.lineWidth = 1; g.beginPath(); g.arc(b.x, b.y, b.s, 0, 7); g.stroke(); g.fillStyle = '#ffffffb0'; g.beginPath(); g.arc(b.x - b.s * .35, b.y - b.s * .35, b.s * .22, 0, 7); g.fill(); }
    else if (set.shape === 'line') { const r = g.createLinearGradient(0, b.y, 0, b.y + 46 * b.k); r.addColorStop(0, b.c); r.addColorStop(1, b.c + '00'); g.fillStyle = r; g.fillRect(b.x, b.y, b.s * .7, 46 * b.k); }
    else g.drawImage(dot(b.c), b.x - b.s * 3, b.y - b.s * 3, b.s * 6, b.s * 6);
  }
}
// name: 필드 이름. 빈 이름이면 멈춤
export function air(name) {
  set = still.matches || !power.level ? null : KIND[name] ?? null; now = name; cancelAnimationFrame(raf); raf = 0; if (!set) { g?.clearRect(0, 0, innerWidth, innerHeight); return; }
  if (!cv) { cv = document.createElement('canvas'); cv.id = 'air'; cv.setAttribute('aria-hidden', 'true'); g = cv.getContext('2d'); document.getElementById('table').append(cv); addEventListener('resize', fit); } fit();
  const small = Math.min(innerWidth, innerHeight) < 500; bits = Array.from({ length: Math.round(set.n * (small ? .55 : 1)) }, () => born(true)); past = performance.now(); raf = requestAnimationFrame(step);
}
let now = ''; onPower(() => { if (now) air(now); });
