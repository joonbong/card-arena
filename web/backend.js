// 노트북판의 프로그램(app.py, library.py, update.py)이 하던 일을 휴대폰 안에서 함: 카드 자료 만들기, 덱, 금제, 검색, 다이아 기록
import { BASE, RAW, get, put, del, clear, keys, pull, each, cardList } from './store.js';

const HANGUL = /[가-힣]/, EXTRA = ['fusion', 'synchro', 'xyz', 'link'], PARTS = ['main', 'extra', 'side'];
let list, cards, info, presets, limits, day = '', rev = 0, checked = { ok: null, time: 0 };
export const own = { sleeve: {}, field: {} };   // 내 이미지의 주소
const json = async path => { const r = await fetch(BASE + 'data/' + path); if (!r.ok) throw new Error('프로그램 파일을 받지 못했습니다'); return r.json(); };

// ---------- 카드 자료 만들기 ----------
// SQLite 파일에서 표 하나를 읽음: [번호, 이름, 설명, 문구 16개]
export function* readTable(buf, want) {
  const v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength), size = v.getUint16(16) === 1 ? 65536 : v.getUint16(16), use = size - buf[20], dec = new TextDecoder(); let at = 0;
  if (dec.decode(buf.subarray(0, 15)) !== 'SQLite format 3') throw new Error('카드 자료의 모양이 다릅니다');
  const int = () => { let n = 0; for (let i = 0; i < 9; i++) { const b = buf[at++]; if (i === 8) return n * 256 + b; n = n * 128 + (b & 127); if (b < 128) return n; } };
  const LEN = [0, 1, 2, 3, 4, 6, 8, 8, 0, 0];
  function* walk(page) {
    const top = (page - 1) * size, h = top + (page === 1 ? 100 : 0), kind = buf[h], n = v.getUint16(h + 3);
    if (kind === 5) { for (let i = 0; i < n; i++) yield* walk(v.getUint32(top + v.getUint16(h + 12 + i * 2))); yield* walk(v.getUint32(h + 8)); return; }
    if (kind !== 13) throw new Error('카드 자료의 모양이 다릅니다');
    for (let i = 0; i < n; i++) {
      at = top + v.getUint16(h + 8 + i * 2); const P = int(), id = int(), X = use - 35, M = ((use - 12) * 32 / 255 | 0) - 23, K = M + (P - M) % (use - 4), local = P <= X ? P : K <= X ? K : M;
      let body = buf.subarray(at, at + local);
      if (local < P) { const all = new Uint8Array(P); all.set(body); let got = local, next = v.getUint32(at + local); while (next && got < P) { const o = (next - 1) * size, take = Math.min(use - 4, P - got); all.set(buf.subarray(o + 4, o + 4 + take), got); got += take; next = v.getUint32(o); } body = all; }
      yield [id, record(body)];
    }
  }
  function record(b) {
    let p = 0; const num = () => { let n = 0; for (;;) { const x = b[p++]; n = n * 128 + (x & 127); if (x < 128) return n; } }, end = num(), out = []; let q = end;
    while (p < end) { const t = num(), len = t < 12 ? LEN[t] : (t - (t % 2 ? 13 : 12)) / 2, s = b.subarray(q, q + len); q += len; out.push(t === 0 ? null : t === 8 ? 0 : t === 9 ? 1 : t >= 13 && t % 2 ? dec.decode(s) : [...s].reduce((n, x) => n * 256 + x, 0)); } return out;
  }
  let root = 0; for (const [, r] of walk(1)) if (r[0] === 'table' && r[1] === want) root = r[3];
  if (!root) throw new Error('카드 자료의 모양이 다릅니다'); yield* walk(root);
}
const clean = s => (s ?? '').replace(/<rt>.*?<\/rt>|<rp>.*?<\/rp>/g, '').replace(/<\/?(ruby|rb)>/g, '').replace(/<br\s*\/?>/g, '\n');
const tidy = s => s.replace(/[ \t]*\r?\n/g, '\n').trim().replace(/【펜듈럼 효과】\s*/g, '[펜듈럼 효과]\n').replace(/\s*【(?:몬스터 효과|몬스터 설명|카드 설명|설명)】\s*/g, '\n\n[몬스터 효과]\n');
export function makeCards(facts, texts, fixes = new Map()) {
  const name = id => fixes.get(id)?.name ?? texts.get(id)?.[1] ?? '', out = [];
  for (const [id, alias, t, atk, def, lv, race, attr, sets, frame, flag, kid, sc, s, fx, pl, guess] of facts.cards) {
    const mine = texts.get(id), k = mine ?? texts.get(alias), f = fixes.get(id); if (!k) continue;
    const str = (s || []).map((n, i) => !n ? '' : n < 0 ? mine[3 + i] : facts.str[n - 1].replace(/\{(\d+)\}/g, (_, i) => name(+i)));
    out.push({ id, alias, name: f?.name || k[1], en: '', desc: f?.desc || tidy(k[2] ?? ''), t, atk, def, lv, race, attr, sets: sets || [], str, frame: facts.frames[frame], listed: !!(flag & 1), md: !!(flag & 2), kid: kid || null, sc, ...(fx ? { fx } : {}), ...(pl >= 0 ? { pl } : {}), ...(guess ? { guess: 1 } : {}) });
  }
  return out;
}
export async function readTexts(bytes) { const m = new Map(); let n = 0; for (const [id, r] of readTable(bytes, 'texts')) { m.set(id, [id, ...r.slice(1)].map((x, i) => i ? x ?? '' : x)); if (!(++n % 2000)) await new Promise(r => setTimeout(r)); } return m; }
async function build(facts, tell) {
  tell('한글 카드 정보 받는 중', 0);
  const raw = await pull(RAW + facts.from.ko, { tick: n => tell('한글 카드 정보 받는 중', Math.min(.8, n / 11e6 * .8)) }); if (!raw) throw new Error('한글 카드 정보를 찾지 못했습니다');
  tell('카드를 정리하는 중', .82); const texts = await readTexts(raw); if (texts.size < 10000) throw new Error('카드 자료를 끝까지 받지 못했습니다');
  const fixes = new Map(); let n = 0;   // 자료마다 글이 다른 몇 장은 다른 자료에서 확인
  await each(facts.fix, async id => {
    const b = await pull(RAW + facts.from.yaml + id + '.json', { tries: 2 }).catch(() => null); tell('카드를 정리하는 중', .85 + .12 * ++n / facts.fix.length); if (!b) return;
    try { const k = JSON.parse(new TextDecoder().decode(b)), name = clean(k.name?.ko), text = clean(k.text?.ko), pend = clean(k.pendulum_effect?.ko); if (HANGUL.test(text)) fixes.set(id, { name, desc: pend ? `[펜듈럼 효과]\n${pend}\n\n[몬스터 효과]\n${text}` : text }); } catch {}
  });
  const made = makeCards(facts, texts, fixes), { cards: _, str: __, ...rest } = facts;
  await put('kv', 'cards', JSON.stringify(made)); const old = await get('kv', 'info'); if (old && old.from.scripts !== rest.from.scripts) await clear('scripts');
  await put('kv', 'info', rest); tell('다 됐습니다', 1);
}
// 화면을 열기 전에 부름. tell(하는 일, 0~1)은 카드 자료를 새로 만들 때만 불림
export async function prepare(tell) {
  info = await get('kv', 'info'); let have = '';
  try { have = (await json('version.json')).version; } catch (e) { if (!info) throw new Error('인터넷에 연결되어 있지 않습니다. 처음 한 번은 연결이 필요합니다.'); }
  if (!info || have && info.version !== have) try { await build(await json('facts.json?v=' + have), tell); } catch (e) { if (!info) throw e; console.warn(e.message); }   // 새 자료를 못 받으면 가진 것으로 엶
  info = await get('kv', 'info'); list = await cardList(); presets = await json('decks.json');
  if (!list) { await del('kv', 'info'); throw new Error('저장된 카드 자료가 없습니다. 다시 시도해 주세요.'); }
  cards = new Map(list.map(c => [c.id, c])); for (const c of list) c.extra = EXTRA.includes(c.frame);
  const shipped = await json('limits.json'); limits = { ...shipped, ...await get('kv', 'limits') ?? {} }; apply();
  for (const k of await keys('files')) { const [kind, name] = split(k); own[kind][name] = URL.createObjectURL(await get('files', k)); }
  setTimeout(watch, 1500);
}
const split = k => [k.slice(0, k.indexOf('/')), k.slice(k.indexOf('/') + 1)];

// ---------- 금제 ----------
const today = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
function banMap(rule) {
  const out = new Map(); for (const c of list) if (rule[c.kid] !== undefined) out.set(c.id, rule[c.kid]);
  for (const c of list) if (!out.has(c.id) && out.has(c.alias) && c.name === cards.get(c.alias)?.name) out.set(c.id, out.get(c.alias)); return out;
}
function apply() {
  const days = Object.keys(limits).sort(), now = days.filter(d => d <= today()).pop() ?? days[0]; const bans = banMap(limits[now]); for (const c of list) c.ban = bans.get(c.id) ?? null;
  day = now; memo.clear(); rev++;
}
async function check() {
  try {
    const at = RAW + info.from.limits, read = async n => new TextDecoder().decode(await pull(at + n, { tries: 2 })), fresh = {};
    for (const which of ['current', 'upcoming']) {
      const file = (await read(which + '.vector.json')).trim(); if (!/^\d{4}-\d\d-\d\d\.vector\.json$/.test(file)) continue;
      const rule = JSON.parse(await read(file)).regulation; if (Object.keys(rule).length < 50 || !Object.entries(rule).every(([k, v]) => /^\d+$/.test(k) && [0, 1, 2].includes(v))) throw new Error('금제표의 내용이 올바르지 않습니다');
      if (JSON.stringify(limits[file.slice(0, 10)]) !== JSON.stringify(rule)) fresh[file.slice(0, 10)] = rule;
    }
    checked = { ok: true, time: Date.now() }; await put('kv', 'checked', checked.time);
    if (Object.keys(fresh).length) { limits = Object.fromEntries(Object.entries({ ...limits, ...fresh }).sort().slice(-6)); await put('kv', 'limits', limits); apply(); window.alive.dispatchEvent(new Event('limits')); }
  } catch (e) { checked.ok = false; }
}
async function watch() {
  checked.time ||= await get('kv', 'checked') ?? 0; if (checked.time && checked.ok === null) checked.ok = true;
  const step = async () => { if (!document.hidden) { if (day !== (Object.keys(limits).sort().filter(d => d <= today()).pop() ?? day)) { apply(); window.alive.dispatchEvent(new Event('limits')); } if (Date.now() - checked.time > (checked.ok === false ? 6e4 : 18e5)) await check(); } setTimeout(step, 3e4); };
  step();
}
function changes(old, now) {
  const by = new Map(); for (const c of [...list].sort((a, b) => cards.has(a.alias) - cards.has(b.alias))) if (c.kid && !by.has(String(c.kid))) by.set(String(c.kid), c);
  return [...new Set([...Object.keys(old), ...Object.keys(now)])].filter(k => (old[k] ?? 3) !== (now[k] ?? 3) && by.has(k)).map(k => [by.get(k).id, old[k] ?? 3, now[k] ?? 3])
    .sort((a, b) => (a[2] > a[1]) - (b[2] > b[1]) || a[2] - b[2] || (cards.get(a[0]).name < cards.get(b[0]).name ? -1 : 1));
}
async function limitInfo() {
  const days = Object.keys(limits).sort(), before = days.filter(d => d < day).pop() ?? '', after = days.find(d => d > day) ?? '', now = new Map(list.filter(c => c.ban !== null).map(c => [c.id, c.ban])), known = new Set(list.map(c => String(c.kid)));
  let seen = await get('kv', 'seen'); if (!seen) await put('kv', 'seen', seen = { now: day, next: '' });
  const next = after ? banMap(limits[after]) : null;
  return { date: day, next: after, before, cards: Object.fromEntries(now), rev, seen, changes: before ? changes(limits[before], limits[day]) : [], nextChanges: after ? changes(limits[day], limits[after]) : [],
    broken: await broken(now), nextBroken: after ? await broken(next, now) : [], unknown: Object.keys({ ...limits[day], ...limits[after] }).filter(k => !known.has(k)).length, ok: checked.ok, ago: checked.time ? (Date.now() - checked.time) / 1000 | 0 : null };
}

// ---------- 덱 ----------
const memo = new Map(), base = i => { const a = cards.get(i).alias; return cards.has(a) ? a : i; };
function problems(deck, bans) {
  const out = [], count = new Map();
  if (deck.main.length < 40 || deck.main.length > 60) out.push(`메인 덱이 ${deck.main.length}장입니다. 40~60장이어야 합니다.`);
  if (deck.extra.length > 15) out.push(`엑스트라 덱이 ${deck.extra.length}장입니다. 15장까지 넣을 수 있습니다.`);
  for (const i of [...deck.main, ...deck.extra]) count.set(base(i), (count.get(base(i)) ?? 0) + 1);
  for (const [i, n] of count) {
    const c = cards.get(i), most = (bans ? bans.get(i) : c.ban) ?? 3;
    if (!c.md) out.push(`"${c.name}"은(는) 마스터 듀얼에 없는 카드입니다.`); else if (n > most) out.push(most ? `"${c.name}"은(는) ${most}장까지 넣을 수 있습니다. 지금 ${n}장입니다.` : `"${c.name}"은(는) 금지 카드입니다.`);
  }
  return out;
}
// 기본 덱은 항상 오늘의 금제에 맞춤
function legal(deck) {
  const count = new Map(), out = { main: [], extra: [], side: [] }; let cut = 0; const n = i => count.get(base(i)) ?? 0, room = i => cards.get(base(i)).md && n(i) < (cards.get(base(i)).ban ?? 3), take = i => { count.set(base(i), n(i) + 1); };
  for (const i of [...deck.main, ...deck.extra]) { const part = cards.get(i).extra ? 'extra' : 'main'; if (!room(i) || out[part].length >= (part === 'extra' ? 15 : 60)) { cut++; continue; } out[part].push(i); take(i); }
  while (out.main.length < 40) { const more = [...new Set(out.main)].filter(room).slice(0, 40 - out.main.length); if (!more.length) break; for (const i of more) if (room(i)) { out.main.push(i); take(i); } }
  return [out, cut];
}
function cover(ids, name) {
  const words = name.split(/\s+/).filter(w => w.length > 1), key = i => { const c = cards.get(i); return [words.filter(w => c.name.includes(w)).length, c.t & 1, +c.extra, c.atk]; }, best = [];
  for (const [i] of [...new Set(ids)].map(i => [i, key(i)]).sort(([, a], [, b]) => { for (let k = 0; k < 4; k++) if (a[k] !== b[k]) return b[k] - a[k]; return 0; })) { if (!best.some(k => cards.get(k).name === cards.get(i).name)) best.push(i); if (best.length === 3) break; } return best;
}
function item(key, src, name, deck, more = {}) {
  if (src !== 'mine') [deck, more.cut] = legal(deck); const ids = [...deck.main, ...deck.extra], attrs = {};
  for (const i of deck.main) { const c = cards.get(i); if (c.t & 1) attrs[c.attr] = (attrs[c.attr] ?? 0) + 1; }
  return { key, src, name, cover: cover(ids, name), attr: +(Object.keys(attrs).sort((a, b) => attrs[b] - attrs[a])[0] ?? 0), main: deck.main.length, extra: deck.extra.length, side: deck.side.length, problems: problems(deck), find: [...new Set(ids.map(i => cards.get(i).name))].join(' ').toLowerCase(), ...more };
}
const known = deck => Object.fromEntries(PARTS.map(p => [p, (deck[p] ?? []).filter(i => cards.has(i))])), mine = async () => await get('kv', 'decks') ?? {};
async function library() {
  const out = [], hold = (key, stamp, make) => { const m = memo.get(key); if (m?.stamp === stamp) return m.d; const d = make(); memo.set(key, { stamp, d }); return d; };
  for (const [name, d] of Object.entries(await mine()).sort(([a], [b]) => a < b ? -1 : 1)) out.push({ ...hold('mine:' + name, d.time, () => item('mine:' + name, 'mine', name, known(d))), time: d.time });
  for (const [name, d] of Object.entries(presets)) out.push({ ...hold('preset:' + name, 0, () => item('preset:' + name, 'preset', name, known(d))) });
  return out;
}
async function broken(bans, before) {
  const out = []; for (const [name, d] of Object.entries(await mine()).sort()) { const deck = known(d), old = before ? problems(deck, before) : [], why = problems(deck, bans).filter(w => !old.includes(w) && !/^(메인|엑스트라) 덱이/.test(w)); if (why.length) out.push({ key: 'mine:' + name, name, why }); } return out;
}
async function deck(key) {
  const [src, name] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)], d = src === 'mine' ? (await mine())[name] : src === 'preset' ? presets[name] : null; if (!d) throw new Error('찾을 수 없습니다');
  const got = src === 'mine' ? known(d) : legal(known(d))[0]; return Object.fromEntries(PARTS.map(p => [p, got[p].map(i => ({ ...cards.get(i) }))]));
}
export const plain = s => s.replace(/[\\/:*?"<>|.]/g, '').trim();
export async function saveDeck(name, d, time = Date.now()) { name = plain(name); if (!name) throw new Error('덱 이름을 입력하세요'); const all = await mine(); all[name] = { ...Object.fromEntries(PARTS.map(p => [p, d[p].map(Number)])), time }; await put('kv', 'decks', all); return name; }
export function readYdk(text) { const d = { main: [], extra: [], side: [] }; let part = 'main', lost = 0; for (let l of text.split(/\r?\n/)) { l = l.trim(); if (['#main', '#extra', '!side'].includes(l)) part = l.slice(1); else if (/^\d+$/.test(l)) cards.has(+l) ? d[part].push(+l) : lost++; } return { d, lost }; }

function search(q) {
  const g = k => q.get(k) ?? '', text = g('q').toLowerCase(), kind = g('kind'), out = [];
  for (const c of list) {
    if (!c.listed || !(c.md || g('scope') === 'all')) continue; const mon = c.frame !== 'spell' && c.frame !== 'trap';
    if (kind && kind !== c.frame && !(kind === 'monster' && mon) && !(kind === 'pendulum' && c.t & 0x1000000) && !(kind === 'tuner' && c.t & 0x1000)) continue;
    if (g('attr') && c.attr !== +g('attr') || g('race') && c.race !== +g('race') || g('level') && !(mon && (c.lv & 255) === +g('level'))) continue;
    if (text && !(c.find ??= `${c.name}\n${c.desc}`.toLowerCase()).includes(text)) continue; out.push(c);
  }
  const rank = c => { const n = c.name.toLowerCase(); return n === text ? 0 : n.includes(text) ? 1 : 2; }; const r = new Map(out.map(c => [c, rank(c)])); out.sort((a, b) => r.get(a) - r.get(b) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const from = Math.max(0, +g('start') || 0); return { total: out.length, cards: out.slice(from, from + 60).map(({ find, ...c }) => c) };
}

// ---------- 백업 ----------
export const LOCAL = ['decks', 'first', 'level', 'volume', 'fields', 'speed', 'mode', 'cine', 'cardart', 'autozone', 'showmate', 'zonename'];
export async function backup() { const local = {}; for (const k of LOCAL) { const v = localStorage.getItem(k); if (v !== null) local[k] = v; } return { app: 'card-arena', made: new Date().toISOString(), decks: await mine(), goals: await get('kv', 'goals') ?? null, sleeves: await get('kv', 'sleeves') ?? {}, local }; }
export async function restore(b) {
  if (b?.app !== 'card-arena' || typeof b.decks !== 'object') throw new Error('카드 아레나의 백업 파일이 아닙니다');
  await put('kv', 'decks', { ...await mine(), ...b.decks }); if (b.goals?.stats) await put('kv', 'goals', b.goals); await put('kv', 'sleeves', { ...await get('kv', 'sleeves') ?? {}, ...b.sleeves }); for (const k of LOCAL) if (typeof b.local?.[k] === 'string') localStorage.setItem(k, b.local[k]); return Object.keys(b.decks).length;
}
// ---------- 화면이 부르는 주소 ----------
async function saveImage(kind, name, blob, fallback) {
  const h = new Uint8Array(await blob.slice(0, 12).arrayBuffer()), s = String.fromCharCode(...h), type = s.startsWith('\x89PNG') ? '.png' : h[0] === 255 && h[1] === 216 ? '.jpg' : s.startsWith('RIFF') && s.slice(8) === 'WEBP' ? '.webp' : ''; if (!type) throw new Error('JPG, PNG, WebP 이미지만 쓸 수 있습니다');
  name = (plain(name).slice(0, 60) || fallback) + type; const keep = new Blob([await blob.arrayBuffer()], { type: { '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' }[type] }); await put('files', `${kind}/${name}`, keep); own[kind][name] = URL.createObjectURL(keep); return name;
}
async function answer(url, { method = 'GET', body } = {}) {
  const u = new URL(url, location.origin), q = u.searchParams, at = method + ' ' + u.pathname, data = typeof body === 'string' ? JSON.parse(body) : null;
  switch (at) {
    case 'GET /api/cards': return list;
    case 'GET /api/limits': return limitInfo();
    case 'POST /api/limits': if (data.check) await check(); if (data.seen) await put('kv', 'seen', { now: String(data.seen.now), next: String(data.seen.next) }); return limitInfo();
    case 'GET /api/library': return { decks: await library(), sync: { running: false }, limits: day };
    case 'GET /api/deck': return deck(q.get('key'));
    case 'POST /api/deck': await saveDeck(data.name, data.deck); return { ok: true };
    case 'DELETE /api/deck': { const all = await mine(), n = q.get('name'); if (!all[n]) throw new Error('덱을 지우지 못했습니다'); await put('kv', 'trash', { ...await get('kv', 'trash') ?? {}, [n]: all[n] }); delete all[n]; await put('kv', 'decks', all); return { ok: true }; }
    case 'GET /api/search': return search(q);
    case 'GET /api/arts': return {};
    case 'GET /api/goals': return structuredClone(await get('kv', 'goals') ?? {});
    case 'POST /api/goals': if (!data?.stats || typeof data.stats !== 'object') throw new Error('기록을 저장하지 못했습니다'); await put('kv', 'goals', data); return { ok: true };
    case 'GET /api/sleeves': return { own: Object.keys(own.sleeve), picks: { ...await get('kv', 'sleeves') } };
    case 'GET /api/fields': return Object.keys(own.field);
    case 'POST /api/sleeves': if (!data) return { name: await saveImage('sleeve', q.get('name') ?? '', body, '내 슬리브') }; { const p = { ...await get('kv', 'sleeves') }; delete p[data.key]; if (data.id) p[data.key] = String(data.id); await put('kv', 'sleeves', p); return { ok: true }; }
    case 'POST /api/fields': return { name: await saveImage('field', q.get('name') ?? '', body, '내 필드') };
    case 'DELETE /api/sleeves': case 'DELETE /api/fields': { const kind = at.endsWith('fields') ? 'field' : 'sleeve', n = q.get('name'); await del('files', `${kind}/${n}`); URL.revokeObjectURL(own[kind][n]); delete own[kind][n]; return { ok: true }; }
    case 'GET /api/info': return { cards: list.filter(c => c.md).length, built: info.day };
    case 'POST /api/update': await del('kv', 'info'); return { ok: true };
  }
  throw Object.assign(new Error('찾을 수 없습니다'), { status: 404 });
}
const net = window.fetch.bind(window); window.alive = new EventTarget();
window.fetch = async (url, options) => {
  if (typeof url !== 'string' || !url.startsWith('/api/')) return net(url, options);
  try { const d = await answer(url, options); return { ok: true, status: 200, json: async () => d }; } catch (e) { return { ok: false, status: e.status ?? 400, json: async () => ({ error: e.message }) }; }
};
