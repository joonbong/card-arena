// 이 기기 안의 보관함. 카드 자료, 덱, 다이아, 효과 파일을 브라우저에 저장 (화면과 듀얼 작업자가 함께 씀)
export const BASE = '/card-arena/', RAW = 'https://raw.githubusercontent.com/';
let db;
const open = () => db ??= new Promise((ok, no) => {
  const r = indexedDB.open('card-arena', 1);
  r.onupgradeneeded = () => { for (const s of ['kv', 'scripts', 'files']) r.result.createObjectStore(s); };
  r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); db = null; }; r.result.onclose = () => { db = null; }; ok(r.result); };
  r.onerror = () => { db = null; no(new Error('이 브라우저는 저장 공간을 쓸 수 없습니다. 비공개 창이 아닌 Safari나 Chrome에서 열어 주세요.')); };
});
async function run(store, mode, work) {
  for (let again = 0; ; again++) try {
    const t = (await open()).transaction(store, mode), out = work(t.objectStore(store));
    return await new Promise((ok, no) => { t.oncomplete = () => ok(out?.result); t.onabort = t.onerror = () => no(t.error ?? new Error('저장하지 못했습니다')); });
  } catch (e) { if (again || e.name !== 'InvalidStateError') throw e.name === 'QuotaExceededError' ? new Error('기기의 저장 공간이 부족합니다') : e; db = null; }   // 휴대폰이 화면을 재웠다 깨우면 연결이 끊겨 있을 수 있음
}
export const get = (store, key) => run(store, 'readonly', s => s.get(key));
export const put = (store, key, value) => run(store, 'readwrite', s => s.put(value, key));
export const del = (store, key) => run(store, 'readwrite', s => s.delete(key));
export const clear = store => run(store, 'readwrite', s => s.clear());
export const keys = store => run(store, 'readonly', s => s.getAllKeys());

const sleep = ms => new Promise(r => setTimeout(r, ms));
// 끊기거나 붐비면 다시 시도하며 받음
export async function pull(url, { tries = 4, tick, signal } = {}) {
  for (let n = 1; ; n++) try {
    const r = await fetch(url, { signal }); if (r.status === 404) return null;
    if (!r.ok) throw Object.assign(new Error(`받지 못했습니다 (${r.status})`), { wait: r.status === 429 ? 6000 : 0 });
    if (!tick || !r.body) return new Uint8Array(await r.arrayBuffer());
    const reader = r.body.getReader(), parts = []; let size = 0;
    for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); tick(size += value.length); }
    const out = new Uint8Array(size); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out;
  } catch (e) { if (n >= tries || signal?.aborted) throw e; await sleep(e.wait || 700 * 2 ** n); }
}
// 여러 개를 한꺼번에 조금씩
export async function each(list, work, wide = 8) { let i = 0; await Promise.all(Array.from({ length: Math.min(wide, list.length) }, async () => { while (i < list.length) await work(list[i++]); })); }

export const cardList = async () => { const s = await get('kv', 'cards'); return s ? JSON.parse(s) : null; };

// ---------- 효과 파일 ----------
const DIR = [, 'official/', 'pre-release/', 'pre-errata/'], text = b => new TextDecoder().decode(b);
export class Scripts {
  constructor(cards, info) { this.cards = cards; this.info = info; this.have = new Map(); this.root = `${RAW}${info.from.scripts}/`; }
  path(name) { const m = /^c(\d+)\.lua$/.exec(name); if (!m) return this.info.root.includes(name) ? name : null; const c = this.cards.get(+m[1]); return this.info.special[m[1]] ?? (c?.sc ? DIR[c.sc] + name : null); }
  // 듀얼을 시작하기 전에 두 덱의 효과 파일을 준비. tell(받은 수, 전체)
  async ready(ids, tell) {
    const want = [...new Set([...this.info.root, ...ids.flatMap(i => [i, this.cards.get(i)?.alias]).filter(Boolean).map(i => `c${i}.lua`)])].filter(n => !this.have.has(n) && this.path(n)), miss = [];
    await Promise.all(want.map(async n => { const s = await get('scripts', n); if (s == null) miss.push(n); else this.have.set(n, s); }));
    let done = 0; if (miss.length) tell?.(0, miss.length);
    try { await each(miss, async n => { const b = await pull(this.root + this.path(n)); const s = b && text(b); this.have.set(n, s); if (s) await put('scripts', n, s); tell?.(++done, miss.length); }); } catch (e) { throw new Error('카드 효과를 받지 못했습니다. 인터넷에 연결한 뒤 다시 듀얼해 주세요. 한 번 듀얼한 덱은 다음부터 인터넷 없이도 됩니다.', { cause: e }); }
  }
  // 엔진이 듀얼 도중에 찾는 파일. 준비해 두지 않은 것은 그 자리에서 받음
  read(path) {
    const name = path.split('/').pop(); if (this.have.has(name)) return this.have.get(name);
    const p = this.path(name); let out = null;
    if (p) for (let n = 0; n < 3 && out == null; n++) try { const x = new XMLHttpRequest(); x.open('GET', this.root + p, false); x.send(); if (x.status === 200) { out = x.responseText; put('scripts', name, out).catch(() => {}); } else if (x.status === 404) break; } catch {}
    this.have.set(name, out); return out;
  }
}
