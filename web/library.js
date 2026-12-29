import { el, api, cardMap, library, getDeck, searchDecks, SORTS, fillShelf, attrChips, fan, fitText, match, fontDialog, ask } from './decks.js';
import { watchLimits } from './limits.js';
import { frame, zoom } from './card.js';
import { sleeves, sleeveUrl, pickSleeve, saveSleeve } from './sleeves.js';
const $ = id => document.getElementById(id);
const TABS = [['mine', '내 덱'], ['preset', '기본 덱']], ORDER = [['power', '강한 순'], ['date', '최근 순'], ['name', '이름 순']];
let list = [], cards, open, timer, attr = 0, order = 0, tab = new URLSearchParams(location.search).get('tab');

function draw() {
  const text = $('q').value, hits = searchDecks(list, text).filter(d => !attr || d.attr === attr), in_ = src => hits.filter(d => d.src === src);
  // 검색 결과가 다른 칸에만 있으면 그 칸을 보여 줌
  if (text.trim() && !in_(tab).length) tab = TABS.find(([s]) => in_(s).length)?.[0] ?? tab;
  $('tabs').replaceChildren(...TABS.map(([src, name]) => { const b = el('button', '', name); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', src === tab); b.tabIndex = src === tab ? 0 : -1; b.append(el('small', '', in_(src).length)); b.onclick = () => { tab = src; draw(); }; return b; }));
  const shown = in_(tab); if (!text.trim()) shown.sort(tab === 'mine' ? (a, b) => b.time - a.time : tab === 'preset' ? SORTS.name : SORTS[ORDER[order][0]]);
  $('sort').hidden = tab !== 'theme'; $('sort').textContent = ORDER[order][1]; $('sync').hidden = tab === 'preset';
  for (const id of ['syncmsg', 'resync']) $(id).style.display = tab === 'theme' ? '' : 'none'; if (tab !== 'theme') $('bar').hidden = true;
  fillShelf($('list'), shown, cards, show, 60);
  if (tab === 'mine' && !text.trim() && !attr) { const a = el('a', 'add', '새 덱 만들기'); a.href = '/card-arena/edit.html'; $('list').prepend(a); }
  if (!shown.length && !(tab === 'mine' && !text.trim() && !attr)) $('list').append(el('p', 'none', text.trim() || attr ? '맞는 덱이 없습니다. 테마 이름이나 덱에 든 카드 이름으로 바꿔 보세요.' : '대표 덱을 아직 받지 못했습니다. 그동안 기본 덱을 쓸 수 있습니다.'));
  mark();
}
const mark = () => document.querySelectorAll('.plate').forEach(b => b.classList.toggle('on', b.dataset.key === open));

async function show(d) {
  open = d.key; mark(); const box = $('detail'), deck = await getDeck(d.key); if (open !== d.key) return;
  document.body.dataset.attr = d.attr;
  const h1 = el('h1', '', d.name), acts = el('div', 'acts'), links = el('div', 'links'), info = el('p', 'meta', d.src === 'theme' ? [d.en, d.event, d.author && `${d.author}의 덱`, d.date].filter(Boolean).join(', ') : d.src === 'preset' ? '기본 덱' : '내가 만든 덱');
  const use = (label, i, cls) => { const b = el('button', 'btn ' + cls, label); b.onclick = () => { const m = match(); m[i] = d.key; match([m[0] ?? null, m[1] ?? null]); location.href = '/card-arena/'; }; acts.append(b); };
  use('내 덱으로 쓰기', 0, 'main'); use('상대 덱으로 세우기', 1, '');
  const edit = el('a', 'link', d.src === 'mine' ? '편집' : '복사해서 편집'); edit.href = '/card-arena/edit.html?deck=' + encodeURIComponent(d.key); links.append(edit);
  if (d.url) { const a = el('a', 'link', '원본 보기'); a.href = d.url; a.target = '_blank'; a.rel = 'noopener'; links.append(a); }
  if (d.src === 'mine') { const x = el('button', 'link', '지우기'); links.append(x); x.onclick = async () => { if (!await ask(`"${d.name}" 덱을 지울까요?`, `메인 ${d.main}장, 엑스트라 ${d.extra}장이 든 덱입니다. 지우면 되돌릴 수 없습니다.`, '덱 지우기')) return; await api('/api/deck?name=' + encodeURIComponent(d.name), { method: 'DELETE' }); open = null; await load(); }; }
  acts.append(links); box.replaceChildren(h1, info); if (d.cut) box.append(el('p', 'meta', `현재 금제에 맞춰 원본에서 ${d.cut}장을 뺐습니다.`)); for (const p of d.problems.slice(0, 4)) box.append(el('p', 'meta', p)); 
  const { picks } = await sleeves(), stand = el('div', 'stand'), stack = el('div', 'stack'), dress = el('button', 'btn'), icon = el('i', 'mini'), wear = () => stack.style.backgroundImage = icon.style.backgroundImage = sleeveUrl(picks[d.key], d.attr);
  dress.append(icon, '슬리브 바꾸기'); wear(); stand.append(stack, fan(d, cards)); links.before(dress);
  dress.onclick = async () => { const got = await pickSleeve(`"${d.name}" 슬리브`, picks[d.key], d.attr); if (got !== null) { await saveSleeve(d.key, got); picks[d.key] = got; } wear(); };
  box.append(stand, acts);
  for (const [part, label] of [['main', '메인 덱'], ['extra', '엑스트라 덱'], ['side', '사이드 덱']]) {
    if (!deck[part].length) continue; const grid = el('div', 'mini'), n = new Map(); for (const c of deck[part]) n.set(c.id, (n.get(c.id) ?? 0) + 1);
    for (const c of [...n.keys()].map(id => cards.get(id)).sort((a, b) => (a.t & 7) - (b.t & 7) || b.atk - a.atk)) { const b = el('button'); b.title = c.name; b.setAttribute('aria-label', `${c.name} ${n.get(c.id)}장, 크게 보기`); b.append(frame(c)); if (n.get(c.id) > 1) b.append(el('i', '', n.get(c.id))); b.onclick = () => zoom(c); grid.append(b); }
    box.append(el('h2', 'part', `${label} ${deck[part].length}장`), grid);
  }
  box.scrollTop = 0; h1.style.height = '150px'; fitText(h1, 60, 24); h1.style.height = 'auto';
}
async function load() {
  const data = await library(), had = list.length; list = data.decks;
  tab ??= list.some(d => d.src === 'mine') ? 'mine' : list.some(d => d.src === 'theme') ? 'theme' : 'preset';
  if (list.length !== had || !had) draw(); sync(data.sync);
  if (!open || !list.some(d => d.key === open)) { const first = list.find(d => d.key === match()[0]) ?? list.find(d => d.src === tab) ?? list[0]; if (first) await show(first); }
}
function sync(s) {
  clearTimeout(timer); $('bar').hidden = !s.running || tab !== 'theme'; $('resync').hidden = s.running; if (s.total) { $('bar').max = s.total; $('bar').value = s.done; }
  $('syncmsg').textContent = s.running ? (s.total ? `테마 ${s.total}개 중 ${s.done}개 확인` : '대표 덱을 받는 중') : s.error || '테마마다 현재 금제에 맞는 최근 랭크 덱 하나';
  if (s.running) timer = setTimeout(load, 5000);
}
$('tabs').onkeydown = e => { const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!k) return; e.preventDefault(); tab = TABS[(TABS.findIndex(t => t[0] === tab) + k + TABS.length) % TABS.length][0]; draw(); document.querySelector('#tabs [aria-selected=true]').focus(); };
$('q').oninput = draw; $('sort').onclick = () => { order = (order + 1) % 3; draw(); }; attrChips($('attr'), v => { attr = v; draw(); });
$('resync').onclick = async () => { await api('/api/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }); $('syncmsg').textContent = '대표 덱을 받는 중'; $('resync').hidden = true; timer = setTimeout(load, 1500); };
document.addEventListener('keydown', e => { if (e.key === '/' && !e.target.closest('input,select')) { e.preventDefault(); $('q').focus(); } });

const clean = s => s.replace(/[\\/:*?"<>|.]/g, '').trim();
const store = (name, d) => api('/api/deck', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, deck: Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v.map(c => c.id)])) }) });
$('import').onclick = async () => {
  const box = el('dialog'); box.id = 'meta';
  box.innerHTML = `<h2>랭크 덱 가져오기</h2><form id="metaform"><select id="metatype" class="field" aria-label="덱 종류"><option value="">최근 올라온 덱</option></select><input id="metalink" class="field" placeholder="또는 masterduelmeta.com 덱 링크" aria-label="덱 링크"><button class="btn main">찾기</button><button type="button" class="btn" id="metaclose">닫기</button></form><p id="metamsg" role="status"></p><div id="metalist"></div>`;
  document.body.append(box); box.showModal(); box.onclose = () => box.remove(); $('metaclose').onclick = () => box.close();
  const find = async () => {
    $('metamsg').textContent = '찾는 중'; $('metalist').replaceChildren();
    try {
      const found = await api('/api/meta?' + new URLSearchParams({ type: $('metatype').value, link: $('metalink').value.trim() }));
      $('metamsg').textContent = found.length ? `${found.length}개를 찾았습니다.` : '이 종류로 올라온 덱이 없습니다.';
      $('metalist').replaceChildren(...found.map(d => {
        const row = el('div', 'md'), info = el('div'), b = el('button', 'btn', '내 덱에 저장');
        info.append(el('b', '', d.name), el('span', '', [d.event, d.author, d.date, `메인 ${d.deck.main.length}장`, d.missing.length ? `찾지 못한 카드: ${d.missing.join(', ')}` : ''].filter(Boolean).join(', ')));
        b.onclick = async () => { try { await store(clean(`${d.name} ${d.author}`), d.deck); b.textContent = '저장했습니다'; b.disabled = true; load(); } catch (e) { $('metamsg').textContent = e.message; } };
        row.append(info, b); return row;
      }));
    } catch (e) { $('metamsg').textContent = e.message; }
  };
  $('metaform').onsubmit = e => { e.preventDefault(); find(); }; $('metatype').onchange = () => { $('metalink').value = ''; find(); };
  find(); try { for (const t of await api('/api/meta/types')) $('metatype')?.append(new Option(t.name, t.id)); } catch {}
};

cards = await cardMap(); await document.fonts.load('40px "Song Myung"', '덱'); await load();
watchLimits(async changed => { if (!changed) return; list = (await library()).decks; draw(); const d = list.find(x => x.key === open); if (d) await show(d); }); document.documentElement.dataset.ready = 1;
