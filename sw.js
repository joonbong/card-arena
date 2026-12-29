// 프로그램 파일과 한 번 본 카드 그림을 기기에 보관: 인터넷이 끊겨도 열리고, 그림은 한 번만 받음
const VERSION = 'dbc10e8bdf', SHELL = 'arena-' + VERSION, ART = 'arena-pics', IMG = 'https://images.ygoprodeck.com/', FILES = ["/card-arena/", "/card-arena/data/decks.json", "/card-arena/data/limits.json", "/card-arena/decks.html", "/card-arena/duel.html", "/card-arena/edit.html", "/card-arena/goals.html", "/card-arena/index.html", "/card-arena/manifest.webmanifest", "/card-arena/web/ai.js", "/card-arena/web/air.js", "/card-arena/web/art.js", "/card-arena/web/backend.js", "/card-arena/web/base.css", "/card-arena/web/boot.js", "/card-arena/web/card.css", "/card-arena/web/card.js", "/card-arena/web/chain.js", "/card-arena/web/chunk-6GYI7QPM.js", "/card-arena/web/chunk-L5TW24SS.js", "/card-arena/web/crisp.js", "/card-arena/web/decks.js", "/card-arena/web/duel-core.js", "/card-arena/web/duel.css", "/card-arena/web/duel.js", "/card-arena/web/edit.css", "/card-arena/web/edit.js", "/card-arena/web/field.js", "/card-arena/web/finale.js", "/card-arena/web/fonts/PretendardVariable.woff2", "/card-arena/web/fonts/alegreya-sc-latin-700-normal.woff2", "/card-arena/web/fonts/attr-hanja.woff2", "/card-arena/web/fonts/gowun-batang-korean-400-normal.woff2", "/card-arena/web/fonts/gowun-batang-korean-700-normal.woff2", "/card-arena/web/fonts/gowun-batang-latin-400-normal.woff2", "/card-arena/web/fonts/gowun-batang-latin-700-normal.woff2", "/card-arena/web/fonts/hahmlet-korean-700-normal.woff2", "/card-arena/web/fonts/hahmlet-latin-700-normal.woff2", "/card-arena/web/fonts/link-num.woff2", "/card-arena/web/fonts/song-myung-korean-400-normal.woff2", "/card-arena/web/fonts.css", "/card-arena/web/fx.js", "/card-arena/web/goals.js", "/card-arena/web/home.css", "/card-arena/web/home.js", "/card-arena/web/index.js", "/card-arena/web/library.css", "/card-arena/web/library.js", "/card-arena/web/limits.js", "/card-arena/web/mate.js", "/card-arena/web/ocgcore.sync-QT457TNR.js", "/card-arena/web/ocgcore.sync-VACWSK37.js", "/card-arena/web/phone.css", "/card-arena/web/phone.js", "/card-arena/web/power.js", "/card-arena/web/purse.js", "/card-arena/web/quest.css", "/card-arena/web/quest.js", "/card-arena/web/signature.js", "/card-arena/web/sleeves.js", "/card-arena/web/sound.js", "/card-arena/web/store.js", "/card-arena/web/storm.js", "/card-arena/web/strings.js", "/card-arena/web/think.js", "/card-arena/web/vfx.js", "/card-arena/web/weights.js", "/card-arena/web/worker.js"], STATE = '/card-arena/pic-state', OLD = ['arena-e61d7c5d9b', 'arena-ecf926cb95'];
self.addEventListener('install', e => e.waitUntil((async () => { const c = await caches.open(SHELL); await c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))); for (const k of OLD) if (await caches.has(k)) return self.skipWaiting(); })()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  let old = false; for (const k of await caches.keys()) if (k.startsWith('arena-') && k !== SHELL && k !== ART) { old ||= OLD.includes(k); await caches.delete(k); }
  await self.clients.claim(); if (old) for (const c of await self.clients.matchAll({ type: 'window' })) if (!c.url.includes('duel')) c.navigate(c.url).catch(() => {});   // 처음 올린 판은 스스로 새로 고칠 줄 몰라서 여기서 바꿔 줌
})()));

// ---------- 카드 그림 ----------
// 사이트 안내: 한 번만 받아 저장하고, 초당 20번을 넘기지 말 것. 여기서는 초당 5번까지만, 같은 그림은 한 번만 요청
// 사이트가 내용을 알려 주지 않으므로(다른 사이트에서는 보기만 가능) 제대로 된 그림인지는 화면이 확인해서 알려 줌
let state, last = 0, chain = Promise.resolve(); const coming = new Map(), asked = new Set();
const load = async () => state ??= await caches.open(ART).then(c => c.match(STATE)).then(r => r?.json()).catch(() => null) ?? { rest: 0, row: 0, bad: {} };
let timer; const keep = () => { clearTimeout(timer); timer = setTimeout(async () => { const c = await caches.open(ART); await c.put(STATE, new Response(JSON.stringify(state))); }, 400); };
const slot = () => chain = chain.then(() => new Promise(r => setTimeout(r, Math.max(0, last + 200 - Date.now())))).then(() => { last = Date.now(); });
async function store(url, r) {
  const c = await caches.open(ART); try { await c.put(url, r); } catch { for (const k of (await c.keys()).slice(0, 80)) await c.delete(k); try { await c.put(url, r); } catch {} }
}
async function picture(url) {
  const c = await caches.open(ART), have = await c.match(url); if (have) return have;
  const s = await load(), b = s.bad[url]; if (Date.now() < s.rest || b && Date.now() < b[1]) return Response.error();
  if (!coming.has(url)) coming.set(url, (async () => { await slot(); if (Date.now() < s.rest) return null; asked.add(url); const r = await fetch(url, { mode: 'no-cors', credentials: 'omit' }); store(url, r.clone()); return r; })().catch(() => null).finally(() => setTimeout(() => coming.delete(url), 3000)));
  return (await coming.get(url))?.clone() ?? Response.error();
}
self.addEventListener('message', e => {
  const m = e.data; if (m === 'go') return self.skipWaiting(); if (!m?.pic) return;
  e.waitUntil((async () => {
    const s = await load();
    if (m.pic === 'state') { const c = await caches.open(ART); return e.ports[0].postMessage({ rest: s.rest, have: (await c.keys()).length - 1 }); }
    const fresh = asked.delete(m.url); if (m.pic === 'bad') { coming.delete(m.url); await (await caches.open(ART)).delete(m.url); } if (!fresh) return;   // 방금 받은 그림에 대한 소식만 셈
    if (m.pic === 'ok') { s.row = 0; delete s.bad[m.url]; return keep(); }
    const n = (s.bad[m.url]?.[0] ?? 0) + 1; s.bad[m.url] = [n, Date.now() + (n > 2 ? 7 * 864e5 : 3e5 * n)];
    if (++s.row >= 8) { s.rest = Date.now() + 36e5; s.row = 0; s.bad = {}; for (const c of await self.clients.matchAll({ type: 'window' })) c.postMessage({ rest: s.rest }); } keep();   // 잇달아 실패하면 사이트가 막은 것으로 보고 1시간 쉼
  })());
});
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
