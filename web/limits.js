// 금제: 켜져 있는 동안 새 금제표가 오거나 시행일이 되면 바로 알리고, 바뀐 카드와 걸리는 덱을 보여 줌
import { el, api, limits, cardMap, refreshLimits } from './decks.js';
import { frame, zoom } from './card.js';
import { play } from './sound.js';
export const LEVEL = ['금지', '제한', '준제한', '무제한'];
const day = s => s ? s.split('-').map(Number).slice(1).join('월 ') + '일' : '';
const post = body => api('/api/limits', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const saw = () => { const seen = { now: limits.date, next: limits.next }; if (limits.seen?.now !== seen.now || limits.seen?.next !== seen.next) { limits.seen = seen; post({ seen }).catch(() => {}); } };
// 몇 장까지 넣을 수 있는지 나타내는 둥근 표
export function badge(n) { const b = el('span', 'lim l' + n, n && n < 3 ? String(n) : ''); b.setAttribute('role', 'img'); b.setAttribute('aria-label', LEVEL[n]); return b; }

let open = null;
export async function limitBox(tab = 'now', news = false) {
  open?.close(); const cards = await cardMap(), box = el('dialog', 'limits'), h = el('h2'), tabs = el('div', 'segs'), body = el('div', 'body'), foot = el('div', 'foot'), state = el('p'), again = el('button', 'btn', '지금 확인'), x = el('button', 'btn main', '닫기');
  open = box; tabs.setAttribute('role', 'tablist'); state.setAttribute('role', 'status'); foot.append(state, again, x);
  const row = (id, right) => { const c = cards.get(id), b = el('button', 'lrow'), cut = el('span', 'cut'); b.type = 'button'; cut.append(frame(c)); b.append(cut, el('b', '', c.name), right); b.onclick = () => zoom(c); return b; };
  const change = ([id, a, b]) => { const r = el('span', 'move'); r.append(badge(a), el('small', '', LEVEL[a]), el('i', b < a ? 'down' : 'up'), badge(b), el('small', 'to', LEVEL[b])); return row(id, r); };
  const list = n => Object.entries(limits.cards).filter(([id, v]) => v === n && cards.get(+id)?.md && !(cards.get(+id).alias && limits.cards[cards.get(+id).alias] === n && cards.get(cards.get(+id).alias)?.name === cards.get(+id).name)).map(([id]) => +id).sort((a, b) => cards.get(a).name.localeCompare(cards.get(b).name, 'ko'));
  const draw = () => {
    h.textContent = news ? `${day(limits.date)}, 금제가 바뀌었습니다` : '금제'; const all = [0, 1, 2].map(list);
    const T = [['now', '이번에 바뀐 카드', limits.changes.length], ...limits.next ? [['next', `${day(limits.next)}부터`, limits.nextChanges.length]] : [], ...[0, 1, 2].map(n => [String(n), LEVEL[n], all[n].length])]; if (!T.some(t => t[0] === tab)) tab = 'now';
    tabs.replaceChildren(...T.map(([k, name, n]) => { const b = el('button', '', name); b.type = 'button'; b.append(el('small', '', String(n))); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', k === tab); b.tabIndex = k === tab ? 0 : -1; b.onclick = () => { tab = k; draw(); tabs.querySelector('[aria-selected=true]').focus(); }; return b; }));
    const part = tab === 'now' ? [limits.changes, limits.broken] : tab === 'next' ? [limits.nextChanges, limits.nextBroken] : null; body.replaceChildren();
    if (part) {
      body.append(el('p', 'lead', tab === 'now' ? `${day(limits.date)}부터 시행 중입니다. ${day(limits.before)} 금제와 달라진 카드입니다.` : `${day(limits.next)}이 되면 자동으로 바뀝니다. 지금과 달라지는 카드입니다.`));
      if (part[1].length) { const w = el('section', 'hurt'); w.append(el('h3', '', `${tab === 'now' ? '이 금제에 걸리는' : '그때부터 쓸 수 없는'} 내 덱 ${part[1].length}개`), ...part[1].map(d => { const r = el('div'), t = el('div'), a = el('a', 'btn', '덱 고치기'); a.href = '/card-arena/edit.html?deck=' + encodeURIComponent(d.key); t.append(el('b', '', d.name), ...d.why.slice(0, 3).map(y => el('p', '', y)), ...d.why.length > 3 ? [el('p', '', `그 밖에 ${d.why.length - 3}건`)] : []); r.append(t, a); return r; })); body.append(w); }
      const g = el('div', 'lgrid'); g.append(...part[0].map(change)); body.append(part[0].length ? g : el('p', 'none', '달라진 카드가 없습니다.'));
    } else { const g = el('div', 'lgrid'); g.append(...all[+tab].map(id => row(id, badge(+tab)))); body.append(el('p', 'lead', +tab ? `한 덱에 ${tab}장까지 넣을 수 있는 카드입니다.` : '덱에 넣을 수 없는 카드입니다.'), g); }
    state.textContent = (limits.ok === false ? '인터넷에 연결되지 않아 저장된 금제를 쓰고 있습니다. 연결되면 바로 확인합니다.' : limits.ago === null ? '새 금제를 확인하는 중입니다.' : `${limits.ago < 90 ? '방금' : limits.ago < 5400 ? `${Math.round(limits.ago / 60)}분 전에` : `${Math.round(limits.ago / 3600)}시간 전에`} 확인했습니다. 켜져 있는 동안 30분마다 다시 확인합니다.`) + (limits.unknown ? ` 아직 받지 않은 새 카드 ${limits.unknown}장이 금제에 있습니다. 첫 화면의 "카드 자료"에서 받을 수 있습니다.` : '');
    body.scrollTop = 0;
  };
  tabs.onkeydown = e => { const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!k) return; e.preventDefault(); const l = [...tabs.children], i = l.findIndex(b => b.getAttribute('aria-selected') === 'true'); l[(i + k + l.length) % l.length].click(); };
  again.onclick = async () => { again.disabled = true; state.textContent = '확인하는 중입니다.'; try { await refreshLimits(await post({ check: 1 })); } catch {} again.disabled = false; draw(); };
  x.onclick = () => box.close(); box.onclick = e => { if (e.target === box) box.close(); }; box.onclose = () => { open = null; box.remove(); }; box.redraw = draw;
  box.append(h, tabs, body, foot); document.body.append(box); draw(); box.showModal(); play('open'); x.focus(); saw(); dot();
}
// 다음 금제가 새로 발표됨: 하던 일을 막지 않고 아래쪽에 알림
function notice() {
  document.querySelector('.notice')?.remove(); const n = el('aside', 'notice'), go = el('button', 'btn', '바뀌는 카드 보기'), x = el('button', 'link', '닫기'), away = () => { saw(); dot(); n.remove(); };
  n.setAttribute('role', 'status'); n.append(el('p', '', `${day(limits.next)}에 금제가 바뀝니다. 카드 ${limits.nextChanges.length}장이 달라지고${limits.nextBroken.length ? `, 내 덱 ${limits.nextBroken.length}개를 고쳐야 합니다.` : ' 내 덱은 그대로 쓸 수 있습니다.'}`), go, x); go.onclick = () => { away(); limitBox('next'); }; x.onclick = away; document.body.append(n);
}
const dot = () => { for (const b of document.querySelectorAll('[data-limits]')) b.classList.toggle('dot', !!limits.next && limits.seen?.next !== limits.next); };
function tellNews() {
  dot(); if (limits.seen?.now !== limits.date) return limitBox('now', true); if (limits.next && limits.seen?.next !== limits.next && limits.nextChanges.length) notice();
}
// onChange: 금제가 바뀌어 화면을 다시 그려야 할 때
export function watchLimits(onChange) {
  for (const b of document.querySelectorAll('[data-limits]')) b.onclick = () => limitBox(limits.next && limits.seen?.next !== limits.next ? 'next' : 'now');
  const update = async () => { const old = limits.date; await refreshLimits(); if (open) open.redraw(); await onChange?.(old !== limits.date); tellNews(); };
  window.alive?.addEventListener('limits', () => update().catch(() => {})); tellNews();
}
