// 다이아와 산 물건: 어느 화면에서나 같은 기록을 읽고 저장
import { open } from './goals.js';
let save;
export const mine = async fresh => save = fresh || !save ? open(await (await fetch('/api/goals')).json().catch(() => ({}))) : save;
export async function keep(s = save) {
  const r = await fetch('/api/goals', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(s) });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? '기록을 저장하지 못했습니다');
}
export const gem = (n, cls = '') => { const e = document.createElement('span'); e.className = 'gem ' + cls; e.setAttribute('role', 'img'); e.textContent = n.toLocaleString(); e.setAttribute('aria-label', `다이아 ${n.toLocaleString()}개`); return e; };
