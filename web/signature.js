// 이름난 카드가 처리될 때 나오는 전용 연출. 카드 번호로 찾고, 없으면 아무것도 하지 않음
import * as vfx from './vfx.js';
import { storm } from './storm.js';
import { play as sound } from './sound.js';
const wait = ms => new Promise(r => setTimeout(r, ms)), W = () => innerWidth, H = () => innerHeight, S = () => Math.min(innerWidth, innerHeight);
// 하늘에서 표적마다 벼락
async function thunder(t, color = '#ffe08a') { sound('thunder'); storm('divine', { color, life: 1.15, size: 1.05 }); const list = t.length ? t : [[W() / 2, H() * .4, 60]]; for (const [i, [x, y, w]] of list.entries()) { vfx.bolt(x + (Math.random() - .5) * 120, -20, x, y, color, { wait: i * .09, life: .45, wide: .16 }); vfx.bolt(x, -20, x, y, '#ffffff', { wait: i * .09 + .05, life: .3, wide: .1 }); vfx.film('burst', x, y, w * 4, color, { wait: i * .09, life: .7 }); vfx.sparks(x, y, 24, color, { speed: 700, wait: i * .09 }); } vfx.flashScreen('#fff', 220, .4); await wait(160); vfx.shake(16, 520); await wait(420); }
async function gale(color, shape = 'feather') { sound('gale'); storm('wind', { color, life: 1.5, size: 1.25 }); vfx.petals(color, 60, { shape, life: 1.5, size: 15 }); await wait(620); }
async function flower(color, shape = 'petal') { sound('petal'); vfx.petals(color, 110, { shape, life: 1.9, size: 17 }); vfx.film('swirl', W() / 2, H() / 2, S() * 1.5, color, { life: 1.3, alpha: .45 }); await wait(520); }
async function judge(color = '#ffe08a') { sound('judge'); storm('divine', { color, life: 1.3, y: H() * .42 }); storm('light', { color, life: 1.2, size: .9, alpha: .32 }); vfx.flashScreen(color, 260, .3); vfx.shake(12, 480); await wait(640); }
async function twist(t, at, color) { const [x, y, w] = t[0] ?? at; sound('gale', { rate: 1.12 }); storm('wind', { x, y, color, life: 1.15, size: .55 }); vfx.film('swirl', x, y, w * 7, color, { life: .9 }); vfx.debris(x, y, 10, color); await wait(520); }
const SIGN = {
  12580477: ({ foes }) => thunder(foes),
  14532163: ({ foes }) => thunder(foes, '#8fd0ff'),
  53129443: async ({ mid }) => { sound('hole'); storm('dark', { x: mid[0], y: mid[1], color: '#a86bff', life: 1.9, size: 1.25 }); const t = document.getElementById('stage'); t?.animate([{ transform: getComputedStyle(t).transform }, { transform: `${getComputedStyle(t).transform} scale(.9) rotateZ(-3deg)`, offset: .62 }, { transform: getComputedStyle(t).transform }], { duration: 1500, easing: 'ease-in' }); await wait(1250); vfx.shake(22, 600); },
  18144506: () => gale('#ffffff'), 19613556: () => gale('#8fe8c4', 'petal'),
  5318639: ({ foes, at }) => twist(foes, at, '#7fe8b8'), 43898403: ({ foes, at }) => twist(foes, at, '#7fe8b8'), 8267140: ({ foes, at }) => twist(foes, at, '#a48bff'),
  14558127: () => flower('#ff9ec4'), 59438930: () => flower('#9fd8ff'), 73642296: () => flower('#c9a2ff'),
  23434538: async ({ at }) => { sound('swarm'); vfx.swarm(at[0], at[1], '#d99a4a', { n: 170, life: 1.9 }); vfx.film('smoke', at[0], at[1], S() * 1.1, '#c98a3a', { life: 1.5, alpha: .55 }); await wait(620); },
  10045474: async ({ at }) => { sound('ripple'); for (let i = 0; i < 5; i++) vfx.ring(at[0], at[1], S() * (.35 + i * .16), i % 2 ? '#ffffff' : '#5cc8ff', { wait: i * .09, life: .9, flat: .7 }); storm('water', { x: at[0], y: at[1], color: '#5cc8ff', life: 1.1, size: .6 }); await wait(480); },
  97268402: async ({ at }) => { sound('petal', { rate: 1.12 }); storm('light', { x: at[0], y: at[1], color: '#9fd8ff', life: 1.1, size: .7, alpha: .8 }); vfx.petals('#cfeaff', 40, { shape: 'feather', life: 1.7 }); await wait(420); },
  27204311: async ({ mid }) => { sound('meteor'); vfx.meteor(mid[0], mid[1], S() * .5, '#ff6a2a', { life: .95 }); await wait(930); sound('hitbig'); vfx.flashScreen('#ffd9a0', 300, .7); storm('fire', { x: mid[0], y: mid[1], color: '#ff6a2a', life: 1.4, size: 1.15 }); storm('earth', { x: mid[0], y: mid[1], color: '#ff9a4a', life: 1.7 }); vfx.debris(mid[0], mid[1], 34, '#ff8a3c', { speed: 1100, size: 22 }); vfx.shake(34, 900); await wait(520); },
  24224830: ({ at }) => seal(at, '#8d6bff'), 65681983: ({ at }) => seal(at, '#ff6a50'),
  44095762: async ({ mid, foes }) => { sound('barrier'); storm('glass', { x: mid[0], y: mid[1], color: '#bfe8ff', life: 1.2 }); storm('light', { x: mid[0], y: mid[1], color: '#9fd4ff', life: 1.2, alpha: .4 }); for (const [x, y, w] of foes) vfx.beam((mid[0] + x) / 2, (mid[1] + y) / 2, Math.hypot(x - mid[0], y - mid[1]) + w * 3, Math.atan2(y - mid[1], x - mid[0]), '#bfe8ff'); await wait(560); },
  83764718: async ({ at }) => { sound('revive'); storm('ritual', { x: at[0], y: at[1], color: '#ffd86b', life: 1.6, size: .9 }); vfx.motes(at[0], at[1], S() * .2, 40, '#ffe9a8', { life: 1.6 }); await wait(620); },
  41420027: () => judge(), 40605147: () => judge('#ffd0a0'), 84749824: () => judge('#a8d8ff'), 23002292: async ({ mid }) => { sound('judge', { rate: .9 }); storm('link', { x: mid[0], y: mid[1], color: '#ff4a4a', life: 1.4 }); await wait(520); },
  48130397: async ({ mid }) => { sound('s-fusion', { rate: .9 }); storm('fusion', { x: mid[0], y: mid[1], color: '#7a5cff', second: '#ff5fb8', life: 1.7, size: 1.3 }); await wait(760); }, 24094653: async ({ mid }) => { sound('s-fusion'); storm('fusion', { x: mid[0], y: mid[1], color: '#5c9cff', second: '#ff8a3c', life: 1.35 }); await wait(520); },
  55144522: coins, 67169062: coins, 49238328: coins, 84211599: coins,
  24299458: async ({ mid }) => { sound('ripple', { rate: .88 }); for (let i = 0; i < 7; i++) vfx.ring(W() * (.15 + Math.random() * .7), H() * (.25 + Math.random() * .45), S() * .35, '#8fd8ff', { wait: i * .1, life: 1 }); await wait(520); },
  42141493: ({ at }) => bubbles(at, '#7fd0ff'), 84192580: ({ at }) => bubbles(at, '#ffb07f'), 87126721: ({ at }) => bubbles(at, '#ff9ec4'),
  72302403: async () => { sound('barrier', { rate: 1.1 }); for (let i = 0; i < 9; i++) vfx.slash(W() * (.1 + .1 * i), H() * .3, S() * .55, 1.57, '#ffe9a8', { wait: i * .05, life: .9 }); storm('light', { y: H() * .3, color: '#ffe08a', life: 1.2 }); await wait(600); },
  53582587: async ({ mid }) => { sound('ripple', { rate: .7 }); storm('sweep', { color: '#4fb4ff', life: 1.1 }); storm('water', { x: mid[0], y: mid[1], color: '#4fb4ff', life: 1.3, size: 1.2 }); vfx.shake(18, 700); await wait(640); },
  17655904: async ({ foes, mine }) => { sound('a-light'); const x = foes[0]?.[0] ?? W() / 2, y = H() * (mine ? .3 : .6); vfx.beam(W() / 2, y, W() * 1.3, 0, '#8fd8ff', { life: .9, wide: S() * .05 }); storm('light', { x, y, color: '#8fd8ff', life: 1.3 }); vfx.shake(20, 700); await wait(560); },
  94145021: async ({ at }) => { sound('petal', { rate: 1.2 }); vfx.petals('#8fe8c4', 44, { shape: 'feather', life: 1.7 }); await wait(400); },
};
async function seal([x, y], color) { sound('seal'); vfx.slash(x, y, S() * .8, .78, color); vfx.slash(x, y, S() * .8, -.78, '#ffffff', { wait: .08 }); storm('dark', { x, y, color, life: 1.2, size: .55 }); await wait(520); }
async function coins() { sound('coins'); vfx.petals('#ffd86b', 70, { shape: 'coin', life: 1.6, size: 19 }); vfx.motes(W() / 2, H() * .55, W() * .4, 30, '#ffe9a8'); await wait(380); }
async function bubbles([x, y], color) { sound('ripple', { rate: 1.15 }); for (let i = 0; i < 6; i++) vfx.ring(x + (Math.random() - .5) * S() * .6, y + (Math.random() - .5) * S() * .4, S() * .16, color, { wait: i * .07, life: .7, flat: 1 }); vfx.motes(x, y, S() * .3, 40, color, { life: 1.5 }); await wait(420); }
export const signed = id => !!SIGN[id];
// at: 카드가 있는 곳, foes: 상대 카드들의 자리, mid: 필드 가운데. 저마다 [x, y, 너비]
export const sign = (id, spots) => SIGN[id]?.(spots);
export const STORMS = ['divine', 'dark', 'wind', 'water', 'light'];
