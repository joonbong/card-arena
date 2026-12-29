// 덱 목록, 검색, 덱 이름판과 포스터 (여러 화면이 함께 사용)
import { frame } from './card.js';
import { play } from './sound.js';
export const el = (tag, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text; return e; };
export async function api(url, options) {
  const res = await fetch(url, options), data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}
let all;
export let limits = { date: '', next: '', cards: {} };   // 오늘 시행 중인 금제
export async function cardMap() {
  if (all) return all;
  const [list, now] = await Promise.all([api('/api/cards'), api('/api/limits')]); limits = now;
  for (const c of list) c.ban = now.cards[c.id] ?? null;
  return all = new Map(list.map(c => [c.id, c]));
}
// 금제가 바뀌었을 때 가진 카드에 다시 적용
export async function refreshLimits(data) {
  limits = data ?? await api('/api/limits'); if (all) for (const c of (await all).values()) c.ban = limits.cards[c.id] ?? null; return limits;
}
export const library = () => api('/api/library');
export const getDeck = key => api('/api/deck?key=' + encodeURIComponent(key));

const flat = s => s.toLowerCase().replace(/[\s\-－☆★·'"“”.]/g, '');
// 덱 이름이 맞으면 먼저, 그다음 덱에 든 카드 이름이 맞는 덱
export function searchDecks(list, text) {
  const words = text.trim().split(/\s+/).map(flat).filter(Boolean);
  if (!words.length) return list;
  const out = [];
  for (const d of list) {
    d.flatName ??= flat([d.name, d.en, d.read, d.author].filter(Boolean).join(' ')); d.flatCards ??= flat(d.find);
    const byName = words.every(w => d.flatName.includes(w));
    if (byName || words.every(w => d.flatName.includes(w) || d.flatCards.includes(w))) out.push([byName ? 0 : 1, d]);
  }
  return out.sort((a, b) => a[0] - b[0]).map(x => x[1]);
}
export const SORTS = {
  power: (a, b) => (b.power ?? 0) - (a.power ?? 0) || (b.date ?? '').localeCompare(a.date ?? ''),
  name: (a, b) => a.name.localeCompare(b.name, 'ko'),
  date: (a, b) => (b.date ?? '').localeCompare(a.date ?? ''),
};
export const ATTRS = [[32, '어둠'], [16, '빛'], [1, '땅'], [2, '물'], [4, '화염'], [8, '바람']];
// 속성 단추 한 줄. 같은 단추를 다시 누르면 해제
export function attrChips(box, onPick) {
  let now = 0;
  box.className = 'attrs'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', '속성');
  box.replaceChildren(...ATTRS.map(([v, name]) => {
    const b = el('button', '', name); b.type = 'button'; b.dataset.attr = v; b.setAttribute('aria-pressed', false);
    b.onclick = () => { now = now === v ? 0 : v; for (const x of box.children) x.setAttribute('aria-pressed', +x.dataset.attr === now); onPick(now); };
    return b;
  }));
}
export function plate(d, cards, onClick) {
  const b = el('button', 'plate'), cut = el('span', 'cut'), c = cards.get(d.cover[0]);
  b.type = 'button'; b.dataset.attr = d.attr; b.dataset.key = d.key;
  if (c) cut.append(frame(c));
  b.append(cut, el('b', '', d.name), el('small', '', d.problems.length ? '듀얼에 쓸 수 없음' : d.power ? `파워 ${d.power}` : `${d.main}장${d.extra ? ` + ${d.extra}` : ''}`)); b.onclick = () => onClick(d, b);
  return b;
}
// 포스터: 덱의 대표 카드 3장을 부채꼴로
export function fan(d, cards, big = true) {
  const f = el('div', 'fan');
  d.cover.map(id => cards.get(id)).filter(Boolean).reverse().forEach(c => { const w = el('span'); w.append(frame(c, big)); f.append(w); });
  return f;
}
// 포스터 글씨가 상자에 꽉 차도록 크기를 맞춤
export function fitText(e, max, min = 22) {
  const lo = () => e.scrollWidth <= e.clientWidth + 1 && e.scrollHeight <= e.clientHeight + 1;
  let a = min, b = max; while (b - a > 1) { const m = (a + b) / 2; e.style.fontSize = m + 'px'; lo() ? a = m : b = m; } e.style.fontSize = a + 'px';
}

// 덱이 많아도 가볍게: 화면에 가까워지면 다음 묶음을 그림
export function fillShelf(shelf, list, cards, onClick, step = 40) {
  shelf.watch?.disconnect(); shelf.replaceChildren(); let n = 0;
  const more = el('span'), add = () => {
    more.before(...list.slice(n, n += step).map(d => plate(d, cards, onClick)));
    if (n >= list.length) { shelf.watch.disconnect(); more.remove(); }
  };
  more.style.cssText = 'grid-column:1/-1;height:1px'; shelf.append(more);
  shelf.watch = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) add(); }, { rootMargin: '600px' });
  add(); if (more.isConnected) shelf.watch.observe(more);
}
// 덱 고르기 창
export async function pickDeck(title, list, cards, attr) {
  const box = el('dialog', 'picker'), head = el('header'), q = el('input', 'field'), x = el('button', 'btn', '닫기'), body = el('div', 'body');
  if (attr) box.dataset.attr = attr;
  q.type = 'search'; q.placeholder = '덱, 테마, 카드 이름'; q.setAttribute('aria-label', '덱 검색');
  head.append(el('h2', '', title), q, x); box.append(head, body); document.body.append(box);
  return new Promise(done => {
    let chosen = null;
    const draw = () => {
      body.replaceChildren();
      const hits = searchDecks(list, q.value);
      for (const [name, src] of [['내 덱', ['mine']], ['대표 덱', ['theme']], ['기본 제공 덱', ['preset']]]) {
        const part = hits.filter(d => src.includes(d.src)); if (!part.length) continue;
        if (!q.value.trim()) part.sort(src[0] === 'theme' ? SORTS.power : SORTS.name);
        const shelf = el('div', 'roster'); body.append(el('h3', '', `${name} ${part.length}`), shelf);
        fillShelf(shelf, part, cards, d => { chosen = d; box.close(); });
      }
      if (!hits.length) body.append(el('p', 'none', '맞는 덱이 없습니다. 다른 이름이나 덱에 든 카드 이름으로 찾아보세요.'));
      body.scrollTop = 0;
    };
    q.oninput = draw; x.onclick = () => box.close(); box.onclick = e => { if (e.target === box) box.close(); };
    box.onclose = () => { box.remove(); done(chosen); };
    draw(); box.showModal(); if (matchMedia('(pointer:coarse)').matches) x.focus({ preventScroll: true }); else q.focus();
  });
}

// 되돌리기 어려운 일을 하기 전에 무엇을 하는지 이름을 들어 확인. 처음 초점은 취소에 둠
export function ask(title, text, verb, danger = true) {
  const box = el('dialog', 'tell'), row = el('div', 'line'), no = el('button', 'btn', '취소'), yes = el('button', 'btn ' + (danger ? 'danger' : 'main'), verb), h = el('h2', '', title), p = el('p', '', text); let sure = false;
  h.id = 'asktitle'; box.setAttribute('role', 'alertdialog'); box.setAttribute('aria-labelledby', 'asktitle'); no.onclick = () => box.close(); yes.onclick = () => { sure = true; box.close(); }; box.onclick = e => { if (e.target === box) box.close(); };
  row.append(no, yes); box.append(h, p, row); document.body.append(box); box.showModal(); no.focus(); play('open');
  return new Promise(done => box.onclose = () => { box.remove(); done(sure); });
}
// 지금 고른 대진 [내 덱, 상대 덱]
export function match(next) {
  if (next) { try { localStorage.setItem('decks', JSON.stringify(next)); } catch {} return next; }
  try { return JSON.parse(localStorage.getItem('decks') ?? '[]'); } catch { return []; }
}
// ---------- 카드 글꼴 창 ----------
const ROLES = [['name', '카드 이름과 제목', 'a예서체', '붉은 눈의 용'], ['kind', '종족과 종류', '산돌북 B', '[드래곤족 / 싱크로 / 효과]'], ['text', '효과 글', '산돌북 L', '패에서 1장을 골라 덱으로 되돌린다.'], ['stat', '공격력, 수비력, LP', 'MatrixBoldSmallCaps', 'ATK/2400 DEF/2000']];
export async function fontDialog() {
  const box = el('dialog', 'fonts'), list = el('div'), msg = el('p'), shut = el('button', 'btn', '닫기'); msg.setAttribute('role', 'status');
  // 글꼴이 실제로 불러와지는지로 설치 여부를 확인
  const has = async names => { for (const n of names) try { await new FontFace('probe', `local("${n}")`).load(); return n; } catch {} return ''; };
  const draw = async () => {
    const info = await api('/api/fonts');
    list.replaceChildren(...await Promise.all(ROLES.map(async ([role, label, want, sample]) => {
      const row = el('div', 'fontrow'), pick = el('label', 'btn', '파일 넣기'), input = el('input'), found = info[role].file ? '' : await has(info[role].names), show = el('p', 'sample', sample);
      show.style.fontFamily = `var(--f-${role})`; input.type = 'file'; input.accept = '.ttf,.otf,.woff,.woff2'; pick.append(input);
      input.onchange = async () => {
        const file = input.files[0]; if (!file) return; msg.textContent = '';
        try { const r = await fetch('/api/fonts?role=' + role, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: file }); if (!r.ok) throw new Error((await r.json()).error); await refresh(); } catch (e) { msg.textContent = e.message; }
      };
      row.append(el('b', '', label), el('span', '', info[role].file ? '내가 넣은 글꼴' : found ? `설치된 ${found}` : `대체 글꼴 (권장: ${want})`), show, pick);
      if (info[role].file) { const x = el('button', 'link', '빼기'); x.onclick = async () => { await fetch('/api/fonts?role=' + role, { method: 'DELETE' }); refresh(); }; row.append(x); }
      return row;
    })));
  };
  const refresh = async () => { // 새 글꼴을 바로 적용
    const css = await (await fetch('/user-fonts.css')).text(); let s = document.getElementById('userfonts'); if (!s) { s = el('style'); s.id = 'userfonts'; document.head.append(s); } s.textContent = css; await draw();
  };
  shut.onclick = () => box.close(); box.onclose = () => { box.remove(); dispatchEvent(new Event('resize')); };
  box.append(el('h2', '', '카드 글꼴'), el('p', '', '가지고 있는 글꼴 파일을 넣거나 윈도우에 설치하면 카드에 바로 쓰입니다.'), list, msg, shut); document.body.append(box); await draw(); box.showModal();
}
