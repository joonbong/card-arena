import { el, api, cardMap, library, pickDeck, fan, fitText, match, fontDialog } from './decks.js';
import { artOf } from './card.js';
import { watch as follow, ready as artReady, state as artState } from './art.js';
import { sleeves, sleeveUrl, pickSleeve, saveSleeve } from './sleeves.js';
import { play } from './sound.js';
import { watchLimits } from './limits.js';
import { mine, gem } from './purse.js';
const $ = id => document.getElementById(id);
const cards = await cardMap(); let decks = (await library()).decks;
const find = k => decks.find(d => d.key === k);
// 처음이면 기본 제공 덱으로 대진을 채움
let picks = (await sleeves()).picks;
const saved = match(), now = [find(saved[0]) ?? find('preset:푸른 눈') ?? decks[0], find(saved[1]) ?? find('preset:블랙 매지션') ?? decks[1] ?? decks[0]];

function side(i) {
  const d = now[i], h = $('half' + i), title = el('div', 'title'), h1 = el('h1', '', d.name), under = el('div', 'under'), swap = el('button', 'btn', i ? '상대 덱 바꾸기' : '내 덱 바꾸기');
  h.dataset.attr = d.attr;
  swap.onclick = async () => {
    decks = (await library()).decks;
    const got = await pickDeck(i ? '상대 덱 고르기' : '내 덱 고르기', decks, cards, d.attr); if (!got) return;
    now[i] = got; match(now.map(x => x.key)); play('draw1'); draw();
  };
  // 슬리브를 끼운 덱과 대표 카드 3장
  const mine = picks[d.key], back = sleeveUrl(mine, d.attr, i === 1 && !mine && now[0].attr === d.attr), stack = el('div', 'stack'), stand = el('div', 'stand'), icon = el('i', 'mini'), dress = el('button', 'btn'); stack.style.backgroundImage = icon.style.backgroundImage = back; stand.append(stack, fan(d, cards)); dress.append(icon, '슬리브');
  dress.onclick = async () => { const got = await pickSleeve(`"${d.name}" 슬리브`, mine, d.attr); if (got !== null) await saveSleeve(d.key, got); picks = (await sleeves()).picks; draw(); };
  const edit = el('a', 'link', d.src === 'mine' ? '덱 편집' : '복사해서 편집'); edit.href = '/card-arena/edit.html?deck=' + encodeURIComponent(d.key);
  under.append(swap, dress); if (!i) under.append(edit); if (d.problems.length) under.append(el('p', 'warn', d.problems[0]));
  title.append(h1); const url = artOf(cards.get(d.cover[0]) ?? {}), art = el('img', 'art'); art.alt = ''; art.onerror = () => art.remove(); if (url) { follow(art); artReady.then(() => { art.src = url; }); } h.replaceChildren(art, stand, title, under); if (!url) art.remove();
  h1.style.height = 'calc(14*var(--vh))'; const z = +getComputedStyle(document.documentElement).zoom || 1; fitText(h1, Math.min(innerWidth * .042, innerHeight * .08) / z); h1.style.height = '';
}
function draw() { side(0); side(1); }
await document.fonts.load('40px "Song Myung"', now.map(d => d.name).join('')); draw(); addEventListener('resize', draw);
for (const [name, start] of [['first', ''], ['level', '2']]) try { const v = localStorage.getItem(name) ?? start; for (const r of document.querySelectorAll(`[name=${name}]`)) { r.checked = r.value === v; r.onchange = () => localStorage.setItem(name, r.value); } } catch {}
$('start').onclick = () => {
  const bad = now.find(d => d.problems.length); if (bad) return tell('이 덱으로는 듀얼할 수 없습니다', [`${bad.name}`, ...bad.problems.slice(0, 6), bad.problems.length > 6 ? `그 밖에 ${bad.problems.length - 6}건` : ''], bad.src === 'mine' ? ['덱 고치기', () => location.href = '/card-arena/edit.html?deck=' + encodeURIComponent(bad.key)] : null);
  match(now.map(d => d.key)); try { sessionStorage.setItem('go', 1); } catch {} location.href = '/card-arena/duel.html'; };
// 끝나지 않은 듀얼이 있으면 이어서 할 수 있게
try { const r = JSON.parse(localStorage.getItem('unfinished')); if (r?.v === 1 && Date.now() - r.at < 3 * 864e5 && r.tape.length) { const b = $('resume'); b.hidden = false; b.replaceChildren(el('b', '', '하던 듀얼 이어서 하기'), el('small', '', `${r.names[0]} 대 ${r.names[1]}, ${r.turn}턴`)); b.onclick = () => { try { sessionStorage.removeItem('go'); } catch {} location.href = '/card-arena/duel.html'; }; } } catch {}
mine(true).then(s => $('purse').replaceChildren(gem(s.gems))).catch(() => {});
document.documentElement.dataset.ready = 1;
watchLimits(async () => { decks = (await library()).decks; for (const i of [0, 1]) now[i] = find(now[i].key) ?? now[i]; draw(); });

// 알림 창
function tell(title, lines, action) {
  const box = el('dialog', 'tell'), row = el('div', 'line'), x = el('button', 'btn', '닫기'); x.onclick = () => box.close(); box.onclose = () => box.remove();
  if (action) { const b = el('button', 'btn main', action[0]); b.onclick = () => { box.close(); action[1](); }; row.append(b); }
  row.append(x); box.append(el('h2', '', title), ...lines.filter(Boolean).map(t => el('p', '', t)), row); document.body.append(box); box.showModal();
}
const day = s => s ? s.split('-').map(Number).slice(1).join('월 ') + '일' : '';
$('update').onclick = async () => {
  const info = await api('/api/info');
  tell('카드 자료', [`마스터 듀얼 카드 ${info.cards.toLocaleString()}장이 들어 있습니다. ${day(info.built)}에 받은 자료입니다.`, '새 카드가 나왔다면 자료를 다시 받으세요. 약 2MB이고, 만든 덱은 그대로 남습니다.'],
    ['새 카드 받기', async () => { await api('/api/update', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }); location.reload(); }]);
};

// 오프라인 준비: 카드 그림 미리 받기
$('offline').onclick = async () => {
  const send = body => api('/api/pictures', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const box = el('dialog', 'tell'), text = el('p'), bar = el('progress'), note = el('p'), row = el('div', 'line'), go = el('button', 'btn main'), x = el('button', 'btn', '닫기'); let timer;
  note.setAttribute('role', 'status'); x.onclick = () => box.close(); box.onclose = () => { clearTimeout(timer); box.remove(); };
  const draw = async () => {
    const s = await api('/api/pictures'); clearTimeout(timer); const all = s.running && s.all;
    text.textContent = `그림 ${s.have.toLocaleString()}장이 컴퓨터에 있습니다 (${s.mb.toLocaleString()}MB).`;
    bar.hidden = !s.running; bar.max = s.total || 1; bar.value = s.done;
    note.textContent = all ? `${s.total.toLocaleString()}장 중 ${s.done.toLocaleString()}장 확인. 이 창을 닫고 듀얼해도 계속 받습니다. 프로그램을 끄면 다음에 이어서 받습니다.` : s.running ? '내 덱과 기본 덱에 든 카드의 그림을 받는 중입니다.' : s.error || (s.have > s.cards * .97 ? '거의 모든 카드의 그림이 준비되었습니다.' : '');
    go.textContent = all ? '그만 받기' : '모든 카드 그림 받기'; go.disabled = s.running && !all;
    go.onclick = async () => { go.disabled = true; await send(all ? { stop: 1 } : {}); setTimeout(draw, 700); };
    timer = setTimeout(draw, 1500);
  };
  row.append(go, x); box.append(el('h2', '', '오프라인으로 쓰기'), el('p', '', '덱 편집과 듀얼은 인터넷 없이도 됩니다. 카드 그림은 한 번 본 카드와 내 덱, 기본 덱의 카드가 저장됩니다. 나머지도 미리 받아 두면 모든 카드가 그림과 함께 나옵니다. 1~2시간 걸립니다.'), text, bar, note, row);
  document.body.append(box); await draw(); box.showModal();
};
