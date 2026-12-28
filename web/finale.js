// 마지막 일격: 상대의 LP를 0으로 만드는 공격에만 나오는 장면
import * as vfx from './vfx.js';
import { reel } from './fx.js';
import { play as sound } from './sound.js';
const el = (tag, cls, text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
const mid = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width, r.height]; };
// face: 공격하는 카드의 요소, goal: 맞는 곳, c: 카드, atk: 공격력, mine: 내 공격인지, pace: 진행 속도
export async function finish({ face, goal, c, url, atk, mine, tone, pace = 1 }) {
  const k = Math.min(1.2, pace), table = document.getElementById('table'), box = el('div', mine ? 'mine' : 'foe'); box.id = 'finale'; box.style.setProperty('--tone', tone);
  let cut = false, wake = () => {}; const skip = () => { cut = true; wake(); }, wait = ms => new Promise(r => { if (cut) return r(); const t = setTimeout(r, ms * k); wake = () => { clearTimeout(t); r(); }; });
  const A = mid(face), G = mid(goal), direct = goal.classList.contains('life'), T = direct ? [G[0] * .45 + innerWidth * .275, G[1] * .5 + innerHeight * (mine ? .17 : .36), G[2]] : G, dx = T[0] - A[0], dy = T[1] - A[1], d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, ang = Math.atan2(dy, dx), S = Math.min(innerWidth, innerHeight), anims = [], run = (e, f, o) => { const a = e.animate(f, { fill: 'both', ...o, duration: Math.max(1, (o.duration ?? 300) * k) }); anims.push(a); return a; };
  const strip = el('div', 'strip'), art = el('div', 'art'), lines = el('div', 'lines'), words = el('div', 'words'), num = el('strong', '', '0'), hero = face.cloneNode(true);
  words.append(el('small', '', '마지막 일격'), el('b', '', c.name)); const power = el('p', '', 'ATK '); power.append(num); words.append(power); strip.append(art, lines, words); box.append(el('div', 'shade'), strip, el('i', 'bar'), el('i', 'bar low'));
  hero.className = 'card hero'; hero.removeAttribute('style'); Object.assign(hero.style, { left: A[0] - face.offsetWidth / 2 + 'px', top: A[1] - face.offsetWidth * 86 / 59 / 2 + 'px', width: face.offsetWidth + 'px' }); hero.style.visibility = 'hidden';
  document.body.append(box, hero); addEventListener('pointerdown', skip, true); vfx.readyFor(['burst', 'nova', 'swirl', 'flare', 'shock', 'slash', 'bolt', 'lines', 'rise'], tone);
  const stop = reel(art, c, url);   // 그림이 늦게 와도 장면은 진행됨
  try {
    // 1. 컷인
    sound('finalcut'); await wait(1650 * .06); const t0 = performance.now(), count = now => { const q = Math.min(1, Math.max(0, (now - t0) / (620 * k) - .35)); num.textContent = Math.round(atk * (1 - (1 - q) ** 3)); if (q < 1 && num.isConnected) requestAnimationFrame(count); }; requestAnimationFrame(count);
    await wait(1650); run(strip, [{ clipPath: 'polygon(0 14%,100% 0,100% 86%,0 100%)', filter: 'brightness(1)' }, { clipPath: 'polygon(0 52%,100% 48%,100% 50%,0 54%)', filter: 'brightness(4)' }], { duration: 170, easing: 'cubic-bezier(.7,0,1,.5)' }); await wait(150); strip.remove();
    // 2. 기를 모음: 카드가 떠오르고 화면이 다가감
    face.style.visibility = 'hidden'; hero.style.visibility = ''; box.classList.add('charge'); sound('finalcharge');
    run(table, [{ transform: 'none' }, { transform: `translate(${(innerWidth / 2 - A[0]) * .22}px,${(innerHeight / 2 - A[1]) * .22}px) scale(1.16)` }], { duration: 1050, easing: 'cubic-bezier(.3,0,.2,1)' });
    const px = A[0] - ux * S * .07, py = A[1] - uy * S * .07 - S * .02, up = `translate(${px - A[0]}px,${py - A[1]}px)`;
    run(hero, [{ transform: 'none', filter: 'brightness(1)' }, { transform: `${up} scale(2.1)`, filter: 'brightness(1.25)', offset: .35 }, { transform: `${up} scale(2.25)`, filter: 'brightness(1.9)' }], { duration: 1050, easing: 'ease-out' });
    if (!cut) { vfx.film('swirl', px, py, S * .95, tone, { life: 1.05 * k }); vfx.film('swirl', px, py, S * .6, '#ffffff', { life: 1 * k, rot: 2, alpha: .7 }); vfx.film('rise', px, py + S * .2, S * .85, tone, { life: 1.2 * k, ay: .88 }); vfx.arcs(px, py, S * .2, tone, 14, { over: .85 * k }); vfx.motes(px, py, S * .3, 30, tone, { life: 1 }); vfx.focus(tone, { life: 1.1 * k, alpha: .42 }); }
    for (let i = 1; i < 6 && !cut; i++) { vfx.shake(2 + i * 1.5, 200); await wait(200); }
    // 3. 돌진
    const reach = Math.max(0, d - S * .06), to = `translate(${ux * reach}px,${uy * reach}px) scale(1.7)`; sound('slash'); if (!cut) vfx.trail(px, py, hero, tone, { dash: .13 * k, wide: S * .08, life: .7 });
    run(hero, [{ transform: `${up} scale(2.25)` }, { transform: to }], { duration: 130, easing: 'cubic-bezier(.7,0,1,.6)' }); await wait(130);
    // 4. 암전 속의 한 줄 칼자국
    sound('finalhit'); box.classList.add('black'); hero.style.visibility = 'hidden'; const la = -.42 * (ux * uy > 0 ? -1 : 1); vfx.clear(); if (!cut) { vfx.beam(innerWidth / 2, innerHeight / 2, Math.hypot(innerWidth, innerHeight) * 1.25, la, tone, { life: .46 * k }); vfx.sparks(innerWidth / 2, innerHeight / 2, 40, tone, { speed: 1300, aim: la, spread: .5, grav: 0 }); } await wait(230);
    // 5. 화면이 갈라지며 폭발
    box.classList.remove('black', 'charge'); box.classList.add('after'); face.style.visibility = ''; if (!cut) { split(table, la, k); vfx.flashScreen('#fff', 340, .85); boom(T, tone, S, ang); } vfx.shake(cut ? 14 : 38, 900);
    run(table, [{ transform: 'scale(1.07)' }, { transform: 'none' }], { duration: 700, easing: 'cubic-bezier(.1,.7,.2,1)' }); await wait(950);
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
  const W = innerWidth, H = innerHeight, y0 = H / 2 - Math.tan(a) * W / 2, y1 = H / 2 + Math.tan(a) * W / 2, c = Math.cos(a), s = Math.sin(a);
  for (const [poly, f] of [[`0 0,${W}px 0,${W}px ${y1}px,0 ${y0}px`, -1], [`0 ${y0}px,${W}px ${y1}px,${W}px ${H}px,0 ${H}px`, 1]]) {
    const h = table.cloneNode(true); h.getAnimations?.().forEach(x => x.cancel()); h.classList.add('half-cut'); h.setAttribute('aria-hidden', 'true'); h.inert = true; h.style.clipPath = `polygon(${poly})`; document.body.append(h);
    h.animate([{ transform: `translate(${c * 46 * f}px,${s * 46 * f + 9 * f}px)`, filter: 'brightness(1.7)' }, { transform: `translate(${c * 34 * f}px,${s * 34 * f + 6 * f}px)`, filter: 'brightness(1)', offset: .55 }, { transform: 'none', filter: 'none' }], { duration: 520 * k, easing: 'cubic-bezier(.3,0,.2,1)' }).finished.catch(() => {}).finally(() => h.remove());
  }
}
