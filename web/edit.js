import { el, api, getDeck, attrChips, ask, cardMap, limits, refreshLimits } from './decks.js';
import { watchLimits, badge } from './limits.js';
import { statLine, SYS, writeText } from './strings.js';
import { play } from './sound.js';
import { sleeves, sleeveUrl, pickSleeve, saveSleeve } from './sleeves.js';
import { frame, zoom } from './card.js';
const $ = id => document.getElementById(id);
const PARTS = { main: ['메인 덱', 40, 60], extra: ['엑스트라 덱', 0, 15], side: ['사이드 덱', 0, 15] };
let deck = { main: [], extra: [], side: [] }, dirty = false, seq = 0, shown = 0, timer;
const say = text => $('msg').textContent = text;
const limit = c => c.ban ?? 3;   // 마스터 듀얼 금제: 0, 1, 2

function show(c) {
  if ($('big').dataset.id === String(c.id)) return;
  $('big').dataset.id = c.id; $('big').replaceChildren(frame(c, true)); $('big').onclick = () => zoom(c);
  $('name').textContent = c.name; $('stat').textContent = statLine(c); writeText($('desc'), c);
}
// acts: 크게 보기에 나올 [이름, 동작]. 첫 번째는 둥근 단추와 오른쪽 클릭으로도 실행
function tile(c, acts = [], sign = '+') {
  const w = el('div', 'tile'), b = el('button', 'pic');
  b.setAttribute('aria-label', c.name + ' 크게 보기'); b.append(frame(c)); w.append(b);
  if (limit(c) < 3) { const b = badge(limit(c)); b.classList.add('ban'); w.append(b); }
  b.onmouseenter = b.onfocus = () => show(c); b.onclick = () => zoom(c, acts);
  if (acts.length) {
    const q = el('button', 'quick', sign); q.title = acts[0][0]; q.setAttribute('aria-label', `${c.name} ${acts[0][0]}`);
    q.onclick = acts[0][1]; w.append(q); b.oncontextmenu = e => { e.preventDefault(); acts[0][1](); };
  }
  return w;
}
// 저장하지 않고 나가도 다음에 이어서 편집할 수 있게 임시로 적어 둠
const draft = {
  timer: 0,
  save() { clearTimeout(this.timer); this.timer = setTimeout(() => { if (dirty && !opening) try { localStorage.setItem('draft', JSON.stringify({ key, name: $('deckname').value, sleeve, deck: Object.fromEntries(Object.entries(deck).map(([k, v]) => [k, v.map(c => c.id)])) })); } catch {} }, 300); },
  clear() { clearTimeout(this.timer); try { localStorage.removeItem('draft'); } catch {} },
  read() { try { return JSON.parse(localStorage.getItem('draft')); } catch { return null; } },
};
const key = new URLSearchParams(location.search).get('deck'); let opening = !!key;   // 덱을 다 불러오기 전에는 고치거나 저장하지 않음
function add(c, part) {
  if (opening) return say('덱을 불러오는 중입니다');
  if (part !== 'side') part = c.extra ? 'extra' : 'main';
  const same = Object.values(deck).flat().filter(x => (x.alias || x.id) === (c.alias || c.id)).length;
  if (same >= limit(c)) return say(limit(c) ? `${c.name}: ${limit(c)}장까지 넣을 수 있습니다` : `${c.name}: 금지 카드입니다`);
  if (deck[part].length >= PARTS[part][2]) return say(`${PARTS[part][0]}이 가득 찼습니다`);
  deck[part].push(c); dirty = true; say(''); play('set', { vol: .7 }); render();
}
function render() {
  if (dirty) draft.save();
  // 덱의 주 속성이 화면 색이 됨
  const n = {}; for (const c of deck.main) if (c.t & 1) n[c.attr] = (n[c.attr] ?? 0) + 1;
  document.body.dataset.attr = Object.keys(n).sort((a, b) => n[b] - n[a])[0] ?? 32;
  $('sleeveicon').style.backgroundImage = sleeveUrl(sleeve, +document.body.dataset.attr);
  for (const [part, [label, min, max]] of Object.entries(PARTS)) {
    const list = deck[part], n = list.length, h = $('h-' + part), k = [1, 2, 4].map(b => list.filter(c => c.t & b).length);
    h.replaceChildren(`${label} ${n}`, el('span', '', part === 'main' ? (n < min ? `${min - n}장 더 넣으세요` : `몬스터 ${k[0]}, 마법 ${k[1]}, 함정 ${k[2]}`) : `최대 ${max}장`));
    $(part).replaceChildren(...list.map((c, i) => tile(c, [['덱에서 빼기', () => { deck[part].splice(i, 1); dirty = true; say(''); play('back', { vol: .7 }); render(); }]], '−')));
  }
}
async function search(more = false) {
  const mine = ++seq; if (more !== true) shown = 0;
  const params = new URLSearchParams(['q', 'kind', 'attr', 'race', 'level', 'scope'].map(k => [k, $(k).value.trim()])); params.set('start', shown);
  const data = await api('/api/search?' + params); if (mine !== seq) return;
  const tiles = data.cards.map(c => tile(c, [['덱에 추가', () => add(c)], ['사이드에 추가', () => add(c, 'side')]]));
  if (shown) $('results').append(...tiles); else $('results').replaceChildren(...tiles);
  shown += tiles.length; $('more').hidden = shown >= data.total;
  $('count').textContent = data.total ? `${data.total.toLocaleString()}장 중 ${shown}장` : '맞는 카드가 없습니다. 조건을 줄여 보세요.';
}
$('sort').onclick = () => {
  const order = (a, b) => (a.t & 7) - (b.t & 7) || (b.lv & 255) - (a.lv & 255) || a.name.localeCompare(b.name, 'ko');
  for (const p of Object.values(deck)) p.sort(order); dirty = true; render();
};
$('new').onclick = async () => {
  const n = Object.values(deck).flat().length; if (n && !await ask(`"${$('deckname').value.trim() || '이름 없는 덱'}"의 카드를 모두 뺄까요?`, `편집 중인 카드 ${n}장이 빠집니다. 이미 저장한 덱 파일은 바뀌지 않습니다.`, '카드 모두 빼기')) return;
  deck = { main: [], extra: [], side: [] }; $('deckname').value = ''; dirty = false; draft.clear(); say(''); render();
};
$('save').onclick = async () => {
  if (opening) return say('덱을 불러오는 중입니다');
  try {
    const n = deck.main.length;
    await api('/api/deck', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: $('deckname').value, deck: Object.fromEntries(Object.entries(deck).map(([k, v]) => [k, v.map(c => c.id)])) }) });
    const mine = 'mine:' + $('deckname').value; if (sleeveDirty || (picks[mine] ?? '') !== sleeve) { await saveSleeve(mine, sleeve); picks[mine] = sleeve; sleeveDirty = false; }
    play('save'); dirty = false; draft.clear(); say('내 덱에 저장했습니다' + (n < 40 ? `. 듀얼하려면 메인 덱에 ${40 - n}장을 더 넣어야 합니다` : ''));
  } catch (e) { say(e.message); if (!$('deckname').value.trim()) $('deckname').focus(); }
};
$('draw').onclick = () => {
  if (deck.main.length < 5) return say('메인 덱에 카드를 5장 이상 넣으세요');
  const box = el('dialog'), row = el('div', 'row'), again = el('button', 'btn main', '다시 뽑기'), x = el('button', 'btn', '닫기'); box.id = 'hand';
  const deal = () => { const pool = [...deck.main]; row.replaceChildren(...Array.from({ length: 5 }, () => tile(pool.splice(Math.random() * pool.length | 0, 1)[0]))); };
  again.onclick = deal; x.onclick = () => box.close(); box.onclose = () => box.remove();
  box.append(el('h2', '', '첫 패'), row, again, ' ', x); deal(); document.body.append(box); box.showModal();
};
// 슬리브: 저장된 덱이면 바로, 새 덱이면 저장할 때 함께 적용
let sleeve = '', sleeveDirty = false; const picks = (await sleeves()).picks;
const drawSleeve = () => $('sleeveicon').style.backgroundImage = sleeveUrl(sleeve, +document.body.dataset.attr);
$('sleeve').onclick = async () => {
  const got = await pickSleeve('슬리브 고르기', sleeve, +document.body.dataset.attr); if (got === null) return drawSleeve();
  sleeve = got; drawSleeve();
  if (key?.startsWith('mine:') && key.slice(5) === $('deckname').value) { await saveSleeve(key, got); picks[key] = got; say('슬리브를 바꿨습니다'); } else { sleeveDirty = true; say('덱을 저장하면 슬리브도 함께 저장됩니다'); }
};
$('more').onclick = () => search(true); $('deckname').oninput = () => { dirty = true; draft.save(); };
for (const id of ['q', 'kind', 'attr', 'race', 'level', 'scope']) $(id).oninput = () => { clearTimeout(timer); timer = setTimeout(() => search(), 250); };

for (let i = 0; i < 26; i++) $('race').append(new Option(SYS[1020 + i], 2 ** i));
attrChips($('chips'), v => { $('attr').value = v || ''; search(); });
render(); search();
if (key) try {
  deck = await getDeck(key); sleeve = picks[key] ?? ''; render();
  if (key.startsWith('mine:')) $('deckname').value = key.slice(5);
  else { const d = (await api('/api/library')).decks.find(d => d.key === key); $('deckname').value = d?.name ?? ''; dirty = true; say('복사본입니다. 저장하면 내 덱에 들어갑니다.'); }
} catch (e) { say(e.message); }
opening = false; document.documentElement.dataset.ready = 1;
{ // 지난번에 저장하지 않은 덱
  const d = draft.read(), n = d && Object.values(d.deck).flat().length;
  if (n && (!key || d.key === key)) {
    const bar = el('p', 'draft', `저장하지 않은 "${d.name || '이름 없는 덱'}" ${n}장이 남아 있습니다.`), go = el('button', 'link', '이어서 편집'), no = el('button', 'link', '버리기'); bar.append(go, no); $('msg').after(bar);
    go.onclick = async () => { const map = await cardMap(), of = i => { const c = map.get(i); return c && { ...c, extra: ['fusion', 'synchro', 'xyz', 'link'].includes(c.frame) }; }; deck = Object.fromEntries(Object.entries(d.deck).map(([k, v]) => [k, v.map(of).filter(Boolean)])); $('deckname').value = d.name; sleeve = d.sleeve ?? ''; dirty = sleeveDirty = true; bar.remove(); say('이어서 편집합니다'); render(); };
    no.onclick = () => { draft.clear(); bar.remove(); };
  }
}
await refreshLimits(); watchLimits(() => { for (const c of Object.values(deck).flat()) c.ban = limits.cards[c.id] ?? null; render(); search(); });
