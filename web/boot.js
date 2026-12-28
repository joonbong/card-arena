// 화면을 열기 전에 카드 자료를 준비하고, 그 화면의 프로그램을 불러옴
import { BASE } from './store.js';
import { prepare } from './backend.js';
const el = (t, c = '', s = '') => { const e = document.createElement(t); if (c) e.className = c; e.textContent = s; return e; };
// 새 판이 받아져 있으면 화면을 그리기 전에 바꿔 끼우고 한 번 다시 엶 (옛 파일과 새 파일이 섞이지 않게)
async function renew() {
  if (!('serviceWorker' in navigator)) return; const sw = navigator.serviceWorker, reg = await sw.getRegistration(BASE).catch(() => null);
  if (reg?.waiting && sw.controller) { const done = new Promise(r => sw.addEventListener('controllerchange', () => r(true), { once: true })); reg.waiting.postMessage('go'); if (await Promise.race([done, new Promise(r => setTimeout(r, 3000))])) { location.reload(); return new Promise(() => {}); } }
  sw.register(BASE + 'sw.js', { scope: BASE, updateViaCache: 'none' }).then(r => r.active && r.update()).catch(() => {});
}
addEventListener('pointerup', () => navigator.storage?.persist?.().catch(() => {}), { once: true });   // 브라우저가 덱을 함부로 지우지 않게 부탁
let box, bar, msg, note, again;
function curtain() {
  if (box) return; box = el('div'); box.id = 'boot'; bar = el('progress'); bar.max = 1; msg = el('p', '', '카드를 펼치는 중'); msg.setAttribute('role', 'status'); note = el('p', 'note', '처음 한 번만 받습니다. 약 2MB이고 1분 안에 끝납니다.'); again = el('button', 'btn main', '다시 시도'); again.hidden = true;
  box.append(el('h1', '', '카드 아레나'), el('i', 'rule'), bar, msg, note, again); document.body.append(box);
}
async function go() {
  try { await prepare((what, k) => { curtain(); msg.textContent = what; bar.value = k; }); }
  catch (e) { curtain(); console.warn(e); msg.textContent = /fetch|network|load/i.test(e.message) ? '카드 자료를 받지 못했습니다. 인터넷 연결을 확인해 주세요.' : e.message; bar.hidden = true; note.textContent = ''; again.hidden = false; again.onclick = () => { again.hidden = true; bar.hidden = false; note.textContent = ''; go(); }; return; }
  const page = document.documentElement.dataset.page; await import(`./${page}.js`); await import('./phone.js');
  if (box) { box.classList.add('end'); setTimeout(() => box.remove(), 350); }
}
renew().catch(() => {}).then(go);
