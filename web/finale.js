// 듀얼의 끝: 마지막 일격, LP가 0이 되는 순간, 진 쪽 필드의 붕괴, 승패 장면
import * as vfx from './vfx.js';
import { reel } from './fx.js';
import { play as sound } from './sound.js';
import { power } from './power.js';
import { tall } from './field.js';
import { storm, clearStorm } from './storm.js';
// 화면을 누르면 남은 시간을 건너뜀
function hurry() { let cut = false, wake = () => {}; const skip = () => { cut = true; wake(); }; addEventListener('pointerdown', skip, true); return { wait: ms => new Promise(r => { if (cut) return r(); const t = setTimeout(r, ms); wake = () => { clearTimeout(t); r(); }; }), done: () => removeEventListener('pointerdown', skip, true), cut: () => cut }; }
const el = (tag, cls, text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
const mid = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width, r.height]; };
const still = matchMedia('(prefers-reduced-motion: reduce)');
export const KIND = { 16: 'light', 32: 'dark', 4: 'fire', 2: 'water', 8: 'wind', 1: 'earth', 64: 'divine' };
const CRY = { light: '성스러운 심판', dark: '심연의 붕괴', fire: '작열하는 유성', water: '절대영도', wind: '폭풍의 난무', earth: '대지를 가르는 일격', divine: '신의 벼락' };
// 속성마다 다른 필살기. T: 맞는 곳, S: 화면의 짧은 쪽, z: 도우미
const MOVES = {
  async light(T, S, tone, z) { z.rise(-S * .3); storm('light', { x: T[0], y: T[1], color: tone, life: 1.5 * z.k, size: 1.1 }); for (let i = 0; i < 6 && z.on(); i++) { const x = T[0] + (i % 2 ? 1 : -1) * S * (.34 - i * .055); sound('slash', { rate: 1.1 + i * .06 }); vfx.beam(x, innerHeight / 2, innerHeight * 1.3, 1.57 + (i % 2 ? .06 : -.06), tone, { wide: S * .018 }); vfx.flare(x, T[1], S * .5, tone, { life: .35 }); vfx.shake(5 + i * 2, 160); await z.wait(120); } },
  async dark(T, S, tone, z) { storm('dark', { x: T[0], y: T[1], color: tone, life: 1.75 * z.k, size: 1.2 }); z.pull(T); vfx.film('swirl', T[0], T[1], S * 1.5, tone, { life: 1.2 * z.k }); for (let i = 0; i < 5 && z.on(); i++) { vfx.shake(3 + i * 3, 220); vfx.arcs(T[0], T[1], S * .4, tone, 5); await z.wait(210); } },
  async fire(T, S, tone, z) { z.rise(-S * .2); sound('meteor'); vfx.film('burst', T[0], S * .1, S * 1.2, tone, { life: .9 * z.k }); vfx.meteor(T[0], T[1], S * .62, tone, { life: .72 * z.k, side: T[0] > innerWidth / 2 ? -1 : 1 }); for (let i = 0; i < 4 && z.on(); i++) { vfx.shake(3 + i * 3, 200); await z.wait(175); } storm('fire', { x: T[0], y: T[1], color: tone, life: 1.5 * z.k, size: 1.25 }); },
  async water(T, S, tone, z) { storm('water', { x: T[0], y: T[1], color: tone, life: 1.6 * z.k, size: 1.25 }); vfx.film('smoke', T[0], T[1], S * 1.6, '#cfeeff', { life: 1.3 * z.k, alpha: .6 }); vfx.motes(T[0], T[1], S * .6, 50, '#e8f8ff', { life: 1.3 }); await z.wait(900); sound('glass'); vfx.debris(T[0], T[1], 26, tone, { speed: 900, size: 20 }); },
  async wind(T, S, tone, z) { storm('wind', { x: T[0], y: T[1], color: tone, life: 1.5 * z.k, size: 1.2 }); z.hide(); vfx.petals(tone, 40, { shape: 'petal', life: 1.3 }); for (let i = 0; i < 9 && z.on(); i++) { const a = i * 2.4; sound('slash', { rate: 1 + i * .05, vol: .8 }); vfx.slash(T[0] + Math.cos(a) * S * .08, T[1] + Math.sin(a) * S * .08, S * (.8 + i * .06), a, i % 3 ? tone : '#ffffff', { life: .5 }); vfx.shake(4 + i, 120); await z.wait(92); } },
  async earth(T, S, tone, z) { z.rise(-S * .55); await z.wait(260); z.slam(T); await z.wait(150); sound('hitbig'); storm('earth', { x: T[0], y: T[1], color: tone, life: 1.7 * z.k, size: 1.1 }); vfx.debris(T[0], T[1], 40, tone, { speed: 1200, size: 26 }); vfx.dust(T[0], T[1], S * .5); vfx.ring(T[0], T[1], S * .9, tone, { flat: .5 }); vfx.shake(30, 620); for (let i = 0; i < 3 && z.on(); i++) { vfx.pillar(T[0] + (i - 1) * S * .22, T[1] + S * .1, S * .1, tone, { high: S * .7 }); await z.wait(130); } },
  async divine(T, S, tone, z) { z.rise(-S * .3); storm('divine', { x: T[0], y: T[1], color: tone, life: 1.5 * z.k, size: 1.1 }); storm('light', { x: T[0], y: T[1], color: tone, life: 1.5 * z.k, alpha: .6 }); for (let i = 0; i < 6 && z.on(); i++) { sound('thunder', { rate: .95 + i * .05, vol: .7 }); const x = T[0] + (Math.random() - .5) * S * (.8 - i * .13); vfx.bolt(x + S * .1, -20, i > 3 ? T[0] : x, T[1], i % 2 ? '#ffffff' : tone, { life: .4, wide: .18 }); vfx.shake(6 + i * 2, 150); await z.wait(135); } },
};
// face: 공격하는 카드의 요소, goal: 맞는 곳, c: 카드, atk: 공격력, mine: 내 공격인지, pace: 진행 속도
export async function finish({ face, goal, c, url, atk, mine, tone, pace = 1 }) {
  const k = Math.min(1.2, pace), table = document.getElementById('table'), box = el('div', mine ? 'mine' : 'foe'), kind = KIND[c.attr] ?? 'light'; box.id = 'finale'; box.dataset.kind = kind; box.style.setProperty('--tone', tone);
  let cut = false, wake = () => {}; const skip = () => { cut = true; wake(); }, wait = ms => new Promise(r => { if (cut) return r(); const t = setTimeout(r, ms * k); wake = () => { clearTimeout(t); r(); }; });
  const A = mid(face), G = mid(goal), direct = goal.classList.contains('life'), T = direct ? [G[0] * .45 + innerWidth * .275, G[1] * .5 + innerHeight * (mine ? .17 : .36), G[2]] : G, dx = T[0] - A[0], dy = T[1] - A[1], d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, ang = Math.atan2(dy, dx), S = Math.min(innerWidth, innerHeight), anims = [], run = (e, f, o) => { const a = e.animate(f, { fill: 'both', ...o, duration: Math.max(1, (o.duration ?? 300) * k) }); anims.push(a); return a; };
  const strip = el('div', 'strip'), art = el('div', 'art'), lines = el('div', 'lines'), words = el('div', 'words'), num = el('strong', '', '0'), hero = face.cloneNode(true), name = el('b', ''), slits = [el('div', 'slit up'), el('div', 'slit low')];
  let nth = 0; c.name.split(' ').forEach((w, i) => { const word = el('i', ''); if (w.length > 8) word.style.whiteSpace = 'normal'; for (const ch of w) { const s = el('span', '', ch); s.style.animationDelay = `${(180 + nth++ * 34) * k}ms`; word.append(s); } name.append(...i ? [' ', word] : [word]); }); name.setAttribute('aria-label', c.name); if (c.name.length > 12) name.classList.add('long');
  words.append(el('small', '', CRY[kind]), name); const power = el('p', '', 'ATK '); power.append(num); words.append(power); strip.append(art, lines, words); box.append(el('div', 'shade'), strip, ...slits, el('i', 'bar'), el('i', 'bar low'), el('div', 'flip'));
  if (url) for (const s of slits) s.style.backgroundImage = `url("${url}")`;
  hero.className = 'card hero'; hero.removeAttribute('style'); Object.assign(hero.style, { left: A[0] - face.offsetWidth / 2 + 'px', top: A[1] - face.offsetWidth * 86 / 59 / 2 + 'px', width: face.offsetWidth + 'px' }); hero.style.visibility = 'hidden';
  document.body.append(box, hero); addEventListener('pointerdown', skip, true); vfx.readyFor(['burst', 'nova', 'swirl', 'flare', 'shock', 'slash', 'bolt', 'lines', 'rise', 'smoke'], tone);
  const stop = reel(art, c, url);   // 그림이 늦게 와도 장면은 진행됨
  try {
    // 1. 컷인: 위아래로 가는 띠가 먼저 스치고 가운데에 크게
    sound('finalcut'); await wait(100); const t0 = performance.now(), count = now => { const q = Math.min(1, Math.max(0, (now - t0) / (620 * k) - .35)); num.textContent = Math.round(atk * (1 - (1 - q) ** 3)); if (q < 1 && num.isConnected) requestAnimationFrame(count); }; requestAnimationFrame(count);
    await wait(1350); for (const s of slits) s.remove(); run(strip, [{ clipPath: 'polygon(0 14%,100% 0,100% 86%,0 100%)', filter: 'brightness(1)' }, { clipPath: 'polygon(0 52%,100% 48%,100% 50%,0 54%)', filter: 'brightness(4)' }], { duration: 170, easing: 'cubic-bezier(.7,0,1,.5)' }); await wait(150); strip.remove();
    // 2. 기를 모음: 카드가 떠오르고 화면이 다가감
    face.style.visibility = 'hidden'; hero.style.visibility = ''; box.classList.add('charge'); sound('finalcharge'); sound('heart', { vol: .9 });
    const near = `translate(${(innerWidth / 2 - A[0]) * .22}px,${(innerHeight / 2 - A[1]) * .22}px) scale(1.16)`; run(table, [{ transform: 'none' }, { transform: near }], { duration: 850, easing: 'cubic-bezier(.3,0,.2,1)' });
    const px = A[0] - ux * S * .07, py = A[1] - uy * S * .07 - S * .02, up = `translate(${px - A[0]}px,${py - A[1]}px)`; let pose = `${up} scale(2.25)`;
    run(hero, [{ transform: 'none', filter: 'brightness(1)' }, { transform: `${up} scale(2.1)`, filter: 'brightness(1.25)', offset: .35 }, { transform: pose, filter: 'brightness(1.9)' }], { duration: 850, easing: 'ease-out' });
    if (!cut) { vfx.film('swirl', px, py, S * .95, tone, { life: .9 * k }); vfx.film('swirl', px, py, S * .6, '#ffffff', { life: .85 * k, rot: 2, alpha: .7 }); vfx.film('rise', px, py + S * .2, S * .85, tone, { life: 1 * k, ay: .88 }); vfx.arcs(px, py, S * .2, tone, 14, { over: .7 * k }); vfx.motes(px, py, S * .3, 30, tone, { life: 1 }); vfx.focus(tone, { life: .95 * k, alpha: .42 }); }
    for (let i = 1; i < 5 && !cut; i++) { vfx.shake(2 + i * 1.5, 200); await wait(195); }
    // 3. 속성의 필살기
    const go = (to, o) => run(hero, [{ transform: pose }, { transform: pose = to, ...o?.end }], { duration: 240, easing: 'cubic-bezier(.3,0,.1,1)', ...o });
    if (!cut) { sound('a-' + kind); await MOVES[kind](T, S, tone, { k, wait, on: () => !cut, rise: y => go(`translate(${px - A[0]}px,${Math.max(S * .3, py + y) - A[1]}px) scale(2.4)`), hide: () => go(`${up} scale(2.6)`, { duration: 110, end: { opacity: 0 } }), slam: ([x, y]) => go(`translate(${x - A[0]}px,${y - A[1]}px) scale(1.5)`, { duration: 140, easing: 'cubic-bezier(.8,0,1,.6)' }), pull: ([x, y]) => run(table, [{ transform: near }, { transform: `translate(${(x - innerWidth / 2) * .12}px,${(y - innerHeight / 2) * .12}px) scale(1.02) rotate(-2.5deg)` }], { duration: 1050, easing: 'ease-in' }) }); }
    // 4. 돌진
    const reach = Math.max(0, d - S * .06), to = `translate(${ux * reach}px,${uy * reach}px) scale(1.7)`; sound('slash'); if (!cut && !['wind', 'earth'].includes(kind)) vfx.trail(px, py, hero, tone, { dash: .13 * k, wide: S * .08, life: .7 });
    run(hero, [{ transform: pose }, { transform: to }], { duration: 120, easing: 'cubic-bezier(.7,0,1,.6)' }); await wait(120);
    // 5. 만화처럼 흑백이 뒤집힌 한 컷, 그리고 암전 속의 한 줄 칼자국
    box.classList.add('invert'); await wait(75); box.classList.remove('invert'); sound('finalhit'); box.classList.add('black'); hero.style.visibility = 'hidden'; const la = -.42 * (ux * uy > 0 ? -1 : 1); vfx.clear(); clearStorm(); if (!cut) { vfx.beam(innerWidth / 2, innerHeight / 2, Math.hypot(innerWidth, innerHeight) * 1.25, la, tone, { life: .5 * k, wide: 18 }); vfx.sparks(innerWidth / 2, innerHeight / 2, 40, tone, { speed: 1300, aim: la, spread: .5, grav: 0 }); } await wait(290);
    // 6. 화면이 갈라지며 폭발
    box.classList.remove('black', 'charge'); box.classList.add('after'); face.style.visibility = ''; if (!cut) { split(table, la, k); vfx.flashScreen('#fff', 340, .8); storm('glass', { x: T[0], y: T[1], color: tone, life: 1.3 * k }); storm(kind, { x: T[0], y: T[1], color: tone, life: 1.5 * k, size: 1.35 }); boom(T, tone, S, ang); } vfx.shake(cut ? 14 : 38, 900);
    run(table, [{ transform: 'scale(1.07)' }, { transform: 'none' }], { duration: 700, easing: 'cubic-bezier(.1,.7,.2,1)' }); await wait(900);
  } finally { removeEventListener('pointerdown', skip, true); (await stop)(); face.style.visibility = ''; hero.remove(); for (const a of anims) a.cancel(); box.classList.add('end'); setTimeout(() => box.remove(), 260); }
}
function boom([x, y], tone, S, ang) {
  vfx.film('smoke', x, y, S * 2, '#2a1420', { life: 1.5, solid: true, core: 0 });
  for (const [w, s, a, b, c] of [[0, 1.45, 0, 0, tone], [.12, .95, -.2, .08, '#ff8a3c'], [.24, 1.05, .19, -.1, tone], [.4, .8, .04, .17, '#ffb84a']]) vfx.film('burst', x + a * S, y + b * S, S * s, c, { wait: w, life: 1.2, rot: w * 20, alpha: .85 });
  vfx.flare(x, y, S * 2.1, tone, { life: .42 });
  vfx.ring(x, y, S * .95, tone, { wait: .1, life: .8, flat: .72 }); vfx.film('nova', x, y, S * 2.1, tone, { flat: .6, life: 1.1, core: .2, alpha: .5, wait: .06 }); vfx.film('smoke', x, y - S * .1, S * 1.5, tone, { wait: .3, life: 1.6, alpha: .6 });
  vfx.sparks(x, y, 150, tone, { speed: 1500, life: 1 }); vfx.sparks(x, y, 90, '#ffd27a', { speed: 1000, life: 1.2 }); vfx.debris(x, y, 34, tone, { speed: 1100, size: 22 }); vfx.arcs(x, y, S * .34, tone, 10, { over: .5 }); vfx.slash(x, y, S * 1.5, ang + .8, tone, { wait: .05 }); vfx.slash(x, y, S * 1.3, ang - .7, '#ffffff', { wait: .12 });
}
// 화면을 칼자국을 따라 둘로 나눠 어긋나게 했다가 되돌림
function split(table, a, k) {
  if (power.level < 2) {   // 가벼운 기기: 화면을 통째로 복제하지 않고 벌어진 틈만 보여 줌
    const L = Math.hypot(innerWidth, innerHeight) * 1.1, e = el('div', 'rift'); e.style.cssText = `width:${L}px;margin-left:${-L / 2}px;rotate:${a}rad`; document.body.append(e);
    e.animate([{ transform: 'scaleY(1)' }, { transform: 'scaleY(.8)', offset: .55 }, { transform: 'scaleY(0)' }], { duration: 520 * k, easing: 'cubic-bezier(.3,0,.2,1)', fill: 'forwards' }).finished.catch(() => {}).finally(() => e.remove()); return;
  }
  const W = innerWidth, H = innerHeight, y0 = H / 2 - Math.tan(a) * W / 2, y1 = H / 2 + Math.tan(a) * W / 2, c = Math.cos(a), s = Math.sin(a);
  for (const [poly, f] of [[`0 0,${W}px 0,${W}px ${y1}px,0 ${y0}px`, -1], [`0 ${y0}px,${W}px ${y1}px,${W}px ${H}px,0 ${H}px`, 1]]) {
    const h = table.cloneNode(true); h.getAnimations?.().forEach(x => x.cancel()); h.classList.add('half-cut'); h.setAttribute('aria-hidden', 'true'); h.inert = true; h.style.clipPath = `polygon(${poly})`; document.body.append(h);
    h.animate([{ transform: `translate(${c * 46 * f}px,${s * 46 * f + 9 * f}px)`, filter: 'brightness(1.7)' }, { transform: `translate(${c * 34 * f}px,${s * 34 * f + 6 * f}px)`, filter: 'brightness(1)', offset: .55 }, { transform: 'none', filter: 'none' }], { duration: 520 * k, easing: 'cubic-bezier(.3,0,.2,1)' }).finished.catch(() => {}).finally(() => h.remove());
  }
}
// LP가 0으로 떨어지는 숫자를 화면 가운데에 꽂고, 진 쪽의 필드가 무너짐. low: 진 쪽이 화면 아래(나)인지, from: 마지막 데미지 전의 LP
export async function fall({ low, from, tone = '#ff5a3c' }) {
  if (still.matches || document.hidden) return; const box = el('div', low ? 'low' : 'high'), n = el('b', '', String(from)); box.id = 'zero'; box.setAttribute('aria-hidden', 'true'); box.append(el('small', '', 'LP'), n); document.body.append(box); const h = hurry();
  sound('heart', { rate: .85 }); const t0 = performance.now(); await new Promise(r => { const f = now => { const q = Math.min(1, (now - t0) / 420); n.textContent = Math.round(from * (1 - q ** 2)); if (q < 1 && !h.cut()) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); setTimeout(r, 900); });
  n.textContent = '0'; box.classList.add('hit'); sound('impact'); const [x, y] = mid(n), S = Math.min(innerWidth, innerHeight); vfx.flare(x, y, S * 1.2, tone, { life: .5 }); vfx.ring(x, y, S * .8, tone, { flat: .5 }); vfx.debris(x, y, 26, tone, { speed: 900, size: 18 }); vfx.sparks(x, y, 70, '#ffd27a', { speed: 1000 }); vfx.shake(22, 560);
  await h.wait(330); sound('collapse'); crumble(low); await h.wait(820); h.done(); box.classList.add('end'); setTimeout(() => box.remove(), 300);
}
// 진 쪽의 바닥과 카드가 조각나서 아래로 꺼짐. 조각은 캔버스 한 장에 그림(조각마다 층을 만들면 휴대폰 메모리가 모자람)
const fallen = [];
function crumble(low) {
  const floor = document.getElementById('floor'), stage = document.getElementById('stage'); if (!floor || !stage) return; const NX = 8, NY = 4, box = stage.getBoundingClientRect(), cut = box.top + box.height * .5;
  if (floor.offsetParent !== null) {
    const url = /url\("?([^")]+)/.exec(getComputedStyle(floor).backgroundImage)?.[1], W = floor.offsetWidth, H = floor.offsetHeight, w = stage.offsetWidth / 10.715, q = Math.min(1.5, devicePixelRatio || 1, 2200 / Math.max(W, H)), cv = document.createElement('canvas'), g = cv.getContext('2d'), img = new Image(); cv.width = W * q; cv.height = H * q; cv.className = 'rubble'; cv.setAttribute('aria-hidden', 'true'); fallen.push(cv);
    // 판의 반쪽을 원근에 맞춘 사다리꼴로 나눔
    const way = low ? 1 : -1, [tilt, far] = tall.matches ? [.4189, 19] : [.5585, 17.5], at = (u, v) => { const X = u * 6.25 * (1 - Math.max(0, v - .72) * .42), Y = -.38 + way * v * 4.36, k = far / (far - Y * Math.sin(tilt)); return [W / 2 + X * k * w, H * .485 + Y * Math.cos(tilt) * k * w]; },   // 화면의 원근과 같은 계산
      jig = () => Math.random() * .5 - .25, p = Array.from({ length: NY + 1 }, (_, j) => Array.from({ length: NX + 1 }, (_, i) => at((i + (i && i < NX ? jig() : 0)) / NX * 2 - 1, (j + (j && j < NY ? jig() : 0)) / NY))), bits = [], rim = [[-1, 0], [1, 0], [1, .74], [.98, .8], [.94, 1], [-.94, 1], [-.98, .8], [-1, .74]].map(q => at(...q));
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const v = [p[j][i], p[j][i + 1], p[j + 1][i + 1], p[j + 1][i]], cx = (v[0][0] + v[2][0]) / 2, cy = (v[0][1] + v[2][1]) / 2; bits.push({ v, cx, cy, wait: Math.hypot((cx - W / 2) / w, (cy - H * .485) / w) * 62 + Math.random() * 120, spin: Math.random() * 2 - 1, far: .2 + Math.random() * .2, thin: Math.random() * .7 }); }
    const draw = v => { g.beginPath(); v.forEach(([x, y], n) => g[n ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); };
    img.onload = () => {
      if (!fallen.includes(cv)) return; floor.after(cv); const t0 = performance.now(), hole = g.createLinearGradient(0, rim[0][1], 0, rim[4][1]); hole.addColorStop(low ? 0 : 1, '#1a0f14'); hole.addColorStop(low ? 1 : 0, '#050304');
      const step = now => { if (!cv.isConnected) return; g.setTransform(q, 0, 0, q, 0, 0); g.clearRect(0, 0, W, H); draw(rim); g.fillStyle = hole; g.fill(); g.strokeStyle = '#ffb07a80'; g.lineWidth = 2; g.stroke(); let busy = false;
        for (const b of bits) { const k = Math.min(1, Math.max(0, (now - t0 - b.wait) / 850)); if (k < 1) busy = true; else continue; const e = Math.max(0, k - .18) / .82, f = e * e; g.save(); g.translate(b.cx, b.cy + Math.min(k * 5, 1) * 4 + f * H * b.far); g.rotate(b.spin * (.05 * Math.min(1, k * 5) + f * 1.4)); g.scale(1 - f * .4, (1 - f * .4) * (1 - f * b.thin)); g.translate(-b.cx, -b.cy); g.globalAlpha = 1 - f; draw(b.v); g.save(); g.clip(); g.drawImage(img, 0, 0, W, H); g.fillStyle = `rgba(5,3,4,${f * .75})`; g.fillRect(0, 0, W, H); g.restore(); g.strokeStyle = `rgba(255,226,170,${.55 * (1 - e)})`; g.lineWidth = 1.2; g.stroke(); g.restore(); }
        if (busy) requestAnimationFrame(step); }; requestAnimationFrame(step);
    }; if (url) img.src = url;
  }
  for (const s of stage.querySelectorAll('.slot')) { const r = s.getBoundingClientRect(); if ((r.top + r.height / 2 > cut) !== low) continue; s.animate([{ transform: 'none' }, { transform: `translateY(${180 + Math.random() * 140}px) rotate(${Math.random() * 80 - 40}deg) scale(.6)`, opacity: 0 }], { duration: 760, delay: Math.random() * 380, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'forwards' }); }
  vfx.dust(box.left + box.width / 2, low ? box.top + box.height * .75 : box.top + box.height * .25, box.width * .4); vfx.shake(12, 900);
}
// 새 듀얼을 위해 바닥을 되돌림
export function mend() { for (const s of fallen.splice(0)) s.remove(); for (const s of document.querySelectorAll('#stage .slot')) s.getAnimations().forEach(a => a.cancel()); }
// 승패 장면. show: 내세울 카드의 요소
export async function curtain({ win, card, tone = '#ffd86b', pace = 1 }) {
  if (still.matches || document.hidden) return; const k = Math.min(1.2, pace), box = el('div', win ? 'win' : 'lose'), word = el('b', ''); box.id = 'triumph'; box.setAttribute('aria-hidden', 'true'); [...(win ? '승리' : '패배')].forEach((ch, i) => { const s = el('span', '', ch); s.style.animationDelay = `${(260 + i * 170) * k}ms`; word.append(s); });
  let wake = () => {}; const skip = () => wake(); if (card) { const f = el('div', 'ace'); f.append(card); box.append(f); } box.append(word); document.body.append(box); addEventListener('pointerdown', skip, true);
  const x = innerWidth / 2, y = innerHeight * .46; if (win) { storm('light', { x, y, color: tone, life: 2.6 * k, size: 1.4, alpha: .75 }); vfx.confetti(); setTimeout(() => { vfx.flare(x, y, Math.min(innerWidth, innerHeight) * 1.6, tone, { life: .6 }); vfx.sparks(x, y, 90, tone, { speed: 1100, life: 1.1 }); }, 420 * k); } else storm('dark', { x, y, color: '#5c4a6a', life: 2.2 * k, size: 1.1, alpha: .6 });
  await new Promise(r => { wake = r; setTimeout(r, 2000 * k); }); removeEventListener('pointerdown', skip, true); box.classList.add('end'); setTimeout(() => box.remove(), 340);
}
