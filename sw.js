// 프로그램 파일과 한 번 본 카드 그림을 기기에 보관: 인터넷이 끊겨도 열리고, 그림은 한 번만 받음
const VERSION = 'ecf926cb95', SHELL = 'arena-' + VERSION, ART = 'arena-art', IMG = 'https://images.ygoprodeck.com/', FILES = ["/card-arena/", "/card-arena/data/decks.json", "/card-arena/data/limits.json", "/card-arena/decks.html", "/card-arena/duel.html", "/card-arena/edit.html", "/card-arena/goals.html", "/card-arena/index.html", "/card-arena/manifest.webmanifest", "/card-arena/web/ai.js", "/card-arena/web/backend.js", "/card-arena/web/base.css", "/card-arena/web/boot.js", "/card-arena/web/card.css", "/card-arena/web/card.js", "/card-arena/web/chunk-6GYI7QPM.js", "/card-arena/web/chunk-L5TW24SS.js", "/card-arena/web/decks.js", "/card-arena/web/duel-core.js", "/card-arena/web/duel.css", "/card-arena/web/duel.js", "/card-arena/web/edit.css", "/card-arena/web/edit.js", "/card-arena/web/field.js", "/card-arena/web/finale.js", "/card-arena/web/fonts/PretendardVariable.woff2", "/card-arena/web/fonts/alegreya-sc-latin-700-normal.woff2", "/card-arena/web/fonts/attr-hanja.woff2", "/card-arena/web/fonts/gowun-batang-korean-400-normal.woff2", "/card-arena/web/fonts/gowun-batang-korean-700-normal.woff2", "/card-arena/web/fonts/gowun-batang-latin-400-normal.woff2", "/card-arena/web/fonts/gowun-batang-latin-700-normal.woff2", "/card-arena/web/fonts/hahmlet-korean-700-normal.woff2", "/card-arena/web/fonts/hahmlet-latin-700-normal.woff2", "/card-arena/web/fonts/link-num.woff2", "/card-arena/web/fonts/song-myung-korean-400-normal.woff2", "/card-arena/web/fonts.css", "/card-arena/web/fx.js", "/card-arena/web/goals.js", "/card-arena/web/home.css", "/card-arena/web/home.js", "/card-arena/web/index.js", "/card-arena/web/library.css", "/card-arena/web/library.js", "/card-arena/web/limits.js", "/card-arena/web/mate.js", "/card-arena/web/ocgcore.sync-QT457TNR.js", "/card-arena/web/ocgcore.sync-VACWSK37.js", "/card-arena/web/phone.css", "/card-arena/web/phone.js", "/card-arena/web/power.js", "/card-arena/web/purse.js", "/card-arena/web/quest.css", "/card-arena/web/quest.js", "/card-arena/web/sleeves.js", "/card-arena/web/sound.js", "/card-arena/web/store.js", "/card-arena/web/strings.js", "/card-arena/web/think.js", "/card-arena/web/vfx.js", "/card-arena/web/weights.js", "/card-arena/web/worker.js"];
self.addEventListener('install', e => e.waitUntil((async () => { const c = await caches.open(SHELL); await c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))); if (await caches.has('arena-e61d7c5d9b')) await self.skipWaiting(); })()));
self.addEventListener('message', e => { if (e.data === 'go') self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('arena-') && k !== SHELL && k !== ART) await caches.delete(k); await self.clients.claim(); })()));
// 그림 사이트의 안내대로 한 번만 받아 저장하고, 한꺼번에 4장까지만 요청
let busy = 0; const line = [], turn = () => new Promise(r => { line.push(r); step(); }), step = () => { while (busy < 4 && line.length) { busy++; line.shift()(); } }, free = () => setTimeout(() => { busy--; step(); }, 200);
async function picture(url) {
  const c = await caches.open(ART), have = await c.match(url); if (have) return have;
  await turn(); try { let r; try { r = await fetch(url, { mode: 'cors', credentials: 'omit' }); if (r.ok) { try { await c.put(url, r.clone()); } catch {} } } catch { r = await fetch(url, { mode: 'no-cors' }); } return r; } finally { free(); }
}
async function shell(req, page) {
  const c = await caches.open(SHELL), have = await c.match(req, { ignoreSearch: page }); if (have) return have;
  const r = await fetch(req); if (r.ok && r.status === 200) c.put(page ? req.url.split('?')[0] : req, r.clone()).catch(() => {}); return r;
}
self.addEventListener('fetch', e => {
  const { request: q } = e; if (q.method !== 'GET') return;
  if (q.url.startsWith(IMG)) return e.respondWith(picture(q.url)); const u = new URL(q.url);
  if (u.origin !== location.origin || !u.pathname.startsWith('/card-arena/') || u.pathname.endsWith('/version.json')) return;
  e.respondWith(shell(q, q.mode === 'navigate'));
});
