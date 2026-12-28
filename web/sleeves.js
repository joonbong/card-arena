// 슬리브: 덱마다 고르는 카드 뒷면
import { play } from './sound.js';
import { own } from './backend.js';
import { BASE } from './store.js';
import { ask } from './decks.js';
import { mine } from './purse.js';
export const SLEEVES = { lacquer: '흑칠 자개', cinnabar: '주칠 금선', indigo: '쪽빛 물결', jade: '비취 연꽃', amethyst: '자수정 별', aurum: '황금 벌집', porcelain: '청화 백자', ink: '먹빛 격자' };
// 상점에서 사는 슬리브
export const EXTRA = { snow: '은빛 눈꽃', maple: '단풍 홍엽', scale: '비취 비늘', gate: '천상의 문', eclipse: '일식' };
const BY_ATTR = { 32: 'amethyst', 16: 'aurum', 1: 'ink', 2: 'indigo', 4: 'cinnabar', 8: 'jade', 64: 'lacquer' };
export const sleeveUrl = (id, attr = 32, swap = false) => id?.startsWith('own:') ? `url("${own.sleeve[id.slice(4)] ?? BASE + "web/sleeves/lacquer.webp"}")` : `url("/card-arena/web/sleeves/${SLEEVES[id] || EXTRA[id] ? id : swap ? 'lacquer' : BY_ATTR[attr] ?? 'lacquer'}.webp")`;
let data; export const sleeves = async fresh => data = fresh || !data ? await (await fetch('/api/sleeves')).json() : data;
const el = (t, c = '', s = '') => { const e = document.createElement(t); if (c) e.className = c; e.textContent = s; return e; };
export async function saveSleeve(key, id) { await fetch('/api/sleeves', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key, id }) }); await sleeves(true); }
// 고르기 창. 고른 슬리브(''는 자동)를 돌려주고, 닫으면 null
export async function pickSleeve(title, now, attr) {
  await sleeves(true); const { owned } = await mine(); const box = el('dialog', 'sleevebox'), grid = el('div', 'sleevegrid'), msg = el('p'), row = el('div', 'line'), up = el('label', 'btn', '내 이미지 올리기'), input = el('input'), x = el('button', 'btn', '닫기'); let chosen = null; msg.setAttribute('role', 'status');
  const draw = () => grid.replaceChildren(...[['', '덱에 맞춰 자동'], ...Object.entries(SLEEVES), ...Object.entries(EXTRA).filter(([k]) => owned.includes('sleeve:' + k)), ...data.own.map(n => ['own:' + n, n.replace(/\.\w+$/, '')])].map(([id, name]) => {
    const w = el('div', 'one'), b = el('button'), s = el('span'); b.type = 'button'; b.setAttribute('aria-pressed', (now ?? '') === id); s.style.backgroundImage = sleeveUrl(id, attr); b.append(s, el('small', '', name)); b.dataset.quiet = 1; b.onclick = () => { play('sleeve'); chosen = id; box.close(); }; w.append(b);
    if (id.startsWith('own:')) { const d = el('button', 'link', '지우기'); d.onclick = async () => { if (!await ask(`"${name}" 슬리브를 지울까요?`, '이 슬리브를 끼운 덱은 자동 슬리브로 돌아갑니다. 이미지 파일도 지워집니다.', '슬리브 지우기')) return; await fetch('/api/sleeves?name=' + encodeURIComponent(id.slice(4)), { method: 'DELETE' }); await sleeves(true); draw(); }; w.append(d); } return w;
  }));
  input.type = 'file'; input.accept = 'image/jpeg,image/png,image/webp'; input.multiple = true; up.append(input); up.classList.add('filebtn');
  input.onchange = async () => { msg.textContent = ''; for (const f of input.files) try { const r = await fetch('/api/sleeves?name=' + encodeURIComponent(f.name.replace(/\.\w+$/, '')), { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: await fitImage(f) }), d = await r.json(); if (!r.ok) throw new Error(d.error); await sleeves(true); draw(); } catch (e) { msg.textContent = e.message; } input.value = ''; };
  x.onclick = () => box.close(); box.onclick = e => { if (e.target === box) box.close(); }; { const shop = el('a', 'link', '상점에서 더 보기'); shop.href = '/card-arena/goals.html#shop'; row.append(up, x, shop); } box.append(el('h2', '', title), grid, msg, row); document.body.append(box); draw(); box.showModal(); play('open');
  return new Promise(done => box.onclose = () => { box.remove(); done(chosen); });
}
// 사진을 카드 비율로 가운데에서 잘라 알맞은 크기로 줄임
async function fitImage(file) {
  const img = await createImageBitmap(file).catch(() => { throw new Error(`${file.name}: 읽을 수 없는 이미지입니다. JPG, PNG, WebP를 골라 주세요.`); }), W = 590, H = 860, c = document.createElement('canvas'); c.width = W; c.height = H;
  const k = Math.max(W / img.width, H / img.height); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, (W - img.width * k) / 2, (H - img.height * k) / 2, img.width * k, img.height * k);
  return new Promise(r => c.toBlob(r, 'image/jpeg', .9));
}
