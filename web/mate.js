// 메이트: 필드 옆에서 듀얼을 지켜보는 친구. 그림 52장을 이어 붙여 움직임
import { power } from './power.js';
import { play as sound } from './sound.js';
export const MATES = { rabbit: '달토끼', toad: '금두꺼비', wisp: '도깨비불', drake: '아기 용' };
const PLAY = { idle: [0, 24, 14], joy: [24, 16, 16], hurt: [40, 12, 14] }, COLS = 8, ROWS = 7;   // 시작, 장수, 초당 장수
const still = matchMedia('(prefers-reduced-motion: reduce)');
export function mate(id, { small = false } = {}) {
  const box = document.createElement('button'), pic = document.createElement('i'); box.type = 'button'; box.className = 'mate'; box.dataset.quiet = 1; box.setAttribute('aria-label', `메이트 ${MATES[id]}`); pic.style.backgroundImage = `url("/card-arena/web/mates/${id}.webp")`; box.append(pic);
  let act = 'idle', from = performance.now() + Math.random() * 900, timer, shown = -1;
  const show = n => { if (n !== shown) { shown = n; pic.style.backgroundPosition = `${n % COLS / (COLS - 1) * 100}% ${(n / COLS | 0) / (ROWS - 1) * 100}%`; } };
  const step = () => {
    if (!box.isConnected) return clearInterval(timer); if (document.hidden) return;
    const [start, len, fps] = PLAY[act], n = Math.floor((performance.now() - from) / 1000 * fps); if (act !== 'idle' && n >= len * (act === 'joy' ? 2 : 1)) { act = 'idle'; from = performance.now(); return; } show(start + ((n % len) + len) % len);
  };
  const run = () => { clearInterval(timer); show(0); if (!still.matches && !(small && !power.level)) timer = setInterval(step, power.level ? 66 : 140); };
  box.play = a => { if (still.matches || act === 'hurt' && a === 'joy') return; act = a; from = performance.now(); sound(`m-${id}`, { rate: a === 'hurt' ? .8 : 1, vol: .7, delay: .15 }); };
  box.onclick = () => box.play('joy'); box.run = run; requestAnimationFrame(run); return box;
}
