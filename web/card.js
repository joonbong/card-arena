// 카드 모양(자체 디자인 프레임)과 크게 보기. 그림이 있으면 프레임 위에 덮고, 없으면 프레임을 그대로 사용
import { statLine, typeLine, levelOf, atkLine, writeText } from './strings.js';
import { liveArt } from './fx.js';
const el = (tag, cls = '', text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
// 일러스트 칸의 위치 (왼쪽, 위, 너비, 높이 %)
const WINDOW = [12.2, 18.3, 75.6, 51.87], WIDE = [6.2, 18.1, 87.6, 44.9];
const FRAMES = ['normal', 'effect', 'ritual', 'fusion', 'synchro', 'xyz', 'link', 'token', 'spell', 'trap'];
const HANJA = { 32: '闇', 16: '光', 1: '地', 2: '水', 4: '炎', 8: '風', 64: '神' };
const HANGUL = { 32: '어둠', 16: '빛', 1: '땅', 2: '물', 4: '화염', 8: '바람', 64: '신' };
// 마법·함정의 종류 표시
const ICON = [[0x20000, '<path d="M7.5 8.2a4 4 0 1 0 0 7.6C10 15.8 14 8.2 16.5 8.2a4 4 0 1 1 0 7.6C14 15.8 10 8.2 7.5 8.2z" fill="none" stroke="#fff" stroke-width="2.6"/>'], [0x40000, '<path d="M12 4v16M4 12h16" stroke="#fff" stroke-width="4.6"/>'], [0x10000, '<path d="M14.5 3L6 13.5h5L9.5 21 18 10.5h-5z" fill="#fff"/>'],
  [0x80000, '<path d="M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#fff"/>'], [0x100000, '<path d="M6 20V9.5l-3 2.8M6 9.5l3 2.8M6 15.5c9 0 10-3 10-11" fill="none" stroke="#fff" stroke-width="3"/>'], [0x80, '<path d="M12 2.5c1 4 6 6 6 11.5a6 6 0 0 1-12 0c0-3 2-4 2.5-6.5 1.5 1 2 2 2 3.5C12 9 12.5 6 12 2.5z" fill="#fff"/>']];
const ARROWS = [[1, 0, 100, -135], [2, 50, 100, 180], [4, 100, 100, 135], [8, 0, 50, -90], [32, 100, 50, 90], [64, 0, 0, -45], [128, 50, 0, 0], [256, 100, 0, 45]];
// art 폴더에 넣은 그림 목록: 파일 이름이 카드 번호나 카드 이름과 같으면 사용
let arts = {};
// 그림 사이트가 다른 사이트의 가공을 막으면 보기만 함 (입체 연출은 속성 문양으로)
export const open3d = { ok: (() => { try { return sessionStorage.getItem('art') !== 'plain'; } catch { return true; } })(), no() { this.ok = false; try { sessionStorage.setItem('art', 'plain'); } catch {} } };
try { arts = await (await fetch('/api/arts')).json(); } catch {}
let style = 'art';   // art: 프레임 안에 일러스트, frame: 그림 없이, image: 카드 전체 이미지
try { style = localStorage.getItem('cardart') || 'art'; } catch {}
const seen = new Set(), none = new Set();   // 이미 받은 그림과 없는 그림
// 카드의 일러스트 주소. 내가 넣은 그림이 먼저
export const artOf = c => { const file = arts[c.id] ?? arts[plain(c.name)]; return file ? '/art/' + encodeURIComponent(file) : style !== 'frame' && c.id && !none.has(c.id) ? 'https://images.ygoprodeck.com/images/cards_cropped/' + c.id + '.jpg' : ''; };
// 그림은 화면에 보이는 것부터 한 번에 3장씩만 받음 (저장이나 듀얼 진행이 밀리지 않게)
const wait = []; let busy = 0;
function next() {
  while (busy < 3 && wait.length) {
    const [i, src] = wait.pop(); if (!i.isConnected) continue;   // 가장 최근에 보인 그림 먼저
    busy++; const done = () => { busy--; next(); }; i.addEventListener('load', done, { once: true }); i.addEventListener('error', done, { once: true }); i.src = src;
  }
}
const eye = new IntersectionObserver(list => { for (const e of list) if (e.isIntersecting) { eye.unobserve(e.target); wait.push([e.target, e.target.dataset.src]); } next(); }, { rootMargin: '150px' });
const plain = s => s.replace(/[\\/:*?"<>|]/g, '').trim();

function cover(f) {  // 카드 전체 이미지 방식일 때만 이미지를 덮음
  const big = f.dataset.big === '1', img = new Image(); img.className = 'cf-img'; img.alt = ''; img.loading = big ? 'eager' : 'lazy';
  img.onload = () => f.classList.add('has-img'); img.onerror = () => img.remove();
  f.append(img); img.dataset.src = `https://images.ygoprodeck.com/images/${big ? 'cards' : 'cards_small'}/${f.dataset.id}.jpg`; eye.observe(img);
}
// 칸보다 긴 글은 실제 카드처럼 가로로 좁혀서 한 줄에 넣음
const wide = s => [...s].reduce((n, c) => n + (/[\u3000-\u9fff\uac00-\ud7a3\uff00-\uffef∀∞]/.test(c) ? .96 : c === ' ' ? .3 : /[MW]/.test(c) ? 1.02 : /[A-Z<>]/.test(c) ? .82 : .62), 0);
function squeeze(e, text, size, room) { const k = room / (wide(text) * size); if (k < 1) { e.style.transform = `scaleX(${Math.max(.42, k).toFixed(3)})`; e.style.width = 100 / Math.max(.42, k) + '%'; } }
export function frame(c, big = false) {
  const mon = c.t & 1, pend = !!(c.t & 0x1000000), link = c.t & 0x4000000, kind = FRAMES.includes(c.frame) ? c.frame : 'effect';
  const f = el('span', `cf ${c.frame}${pend ? ' pend' : ''}${big ? ' big' : ''}`); f.dataset.id = c.id; f.dataset.big = big ? '1' : '';
  f.style.backgroundImage = `url(/card-arena/web/frames/${kind}${pend ? '-p' : ''}${big ? '' : '-s'}.webp)`;
  const art = el("span", "cf-art"), [x, y, w, h] = pend ? WIDE : WINDOW; Object.assign(art.style, { left: x + '%', top: y + '%', width: w + '%', height: h + '%' });
  const src = style === 'image' && !arts[c.id] ? '' : artOf(c), sign = mon ? HANGUL[c.attr] ?? '' : c.t & 2 ? '마법' : '함정', gem = el('span', 'cf-gem', sign);
  if (!src || !seen.has(src)) art.append(gem);
  if (src) {
    const i = new Image(); if (open3d.ok) i.crossOrigin = 'anonymous'; i.alt = ''; i.decoding = seen.has(src) ? 'sync' : 'async';
    i.onload = () => { if (i.dataset.plain) open3d.no(); seen.add(src); gem.remove(); }; i.onerror = () => { if (i.crossOrigin && navigator.onLine) { i.removeAttribute('crossorigin'); i.dataset.plain = 1; i.src = src; return; } i.remove(); if (src.startsWith('http')) none.add(c.id); if (!gem.isConnected) art.append(gem); };
    art.append(i); if (seen.has(src)) i.src = src; else { i.dataset.src = src; eye.observe(i); }
  }
  // 이름과 속성
  const name = el('span', 'cf-name'), n = el('bdi', '', c.name); name.append(n); squeeze(n, c.name, big ? 6.1 : 7.4, 75);
  const orb = el('span', `cf-attr ${mon ? 'a' + c.attr : c.t & 2 ? 'as' : 'at'}`, mon ? HANJA[c.attr] ?? '' : c.t & 2 ? '魔' : '罠');
  f.append(name, orb, art);
  // 레벨은 오른쪽부터, 랭크는 왼쪽부터 별로 표시. 마법·함정은 카드 종류
  if (mon && !link) {
    const lv = levelOf(c), s = el('span', 'cf-stars' + (c.t & 0x800000 ? ' rank' : '')), one = Math.min(6.35, 76 / Math.max(1, lv)); s.style.setProperty('--one', one); s.style.width = one * lv + '%'; f.append(s);
  } else if (!mon) {
    const s = el('span', 'cf-sort'), icon = ICON.find(([b]) => c.t & b)?.[1]; s.append('【' + typeLine(c)); if (icon) { const g = el('bdo'); g.innerHTML = `<svg viewBox="0 0 24 24">${icon}</svg>`; s.append(g); } s.append('】'); f.append(s);
  }
  if (link) for (const [bit, px, py, r] of ARROWS) { const a = el('span', 'cf-arrow' + (c.def & bit ? ' lit' : '') + (r % 90 ? ' corner' : '')); a.style.left = x - 1.6 + (w + 3.2) * px / 100 + '%'; a.style.top = y - 1.1 + (h + 2.2) * py / 100 + '%'; a.style.setProperty('--r', r + 'deg'); f.append(a); }
  // 글 상자
  const [low, up] = pend ? parts(c.desc) : [c.desc, ''];
  if (pend) { f.append(el('span', 'cf-scale l', String(c.lv >>> 24)), el('span', 'cf-scale r', String((c.lv >>> 16) & 0xff))); if (big) f.append(el('span', 'cf-up', up)); }
  const text = el('span', 'cf-box'), line = typeLine(c);
  if (mon) { const k = el('span', 'cf-kind'), t = el('bdi', '', line); k.append(t); squeeze(t, line, big ? 3.9 : 7, 81); text.append(k); }
  if (!mon && !big) text.append(el('span', 'cf-sub', statLine(c).replace(' 카드', '')));
  if (big) text.append(el('span', 'cf-desc' + (c.t & 0x10 ? ' lore' : ''), low));
  if (mon) {
    const s = el('span', 'cf-foot'), num = v => String(v < 0 ? '?' : v).padStart(4, '\u2007'); s.append(`ATK/${num(c.atk)}`);
    if (link) { const l = el('bdo', '', 'LINK-' + (c.lv & 0xff)); s.append(l); } else s.append(` DEF/${num(c.def)}`); text.append(s);
  }
  f.append(text); if (big) f.append(el('span', 'cf-code', String(c.id).padStart(8, '0')));
  if (style === 'image') cover(f);
  if (big) fit(f);
  return f;
}
// 펜듈럼 카드의 글을 [아래 칸, 위 칸]으로 나눔
function parts(desc) {
  const m = /^\[펜듈럼 효과\]\n([\s\S]*?)\n\n\[몬스터 효과\]\n([\s\S]*)$/.exec(desc); return m ? [m[2], m[1]] : [desc, ''];
}
// 설명이 칸에 들어가도록 글자를 줄임 (자세한 글은 크게 보기의 오른쪽에서 읽음)
function fit(f) {
  requestAnimationFrame(() => {
    if (!f.isConnected) return; const w = f.clientWidth;
    for (const d of f.querySelectorAll('.cf-desc,.cf-up')) for (let s = w * .037; s >= 3; s -= .25) { d.style.fontSize = s + 'px'; if (d.scrollHeight <= d.clientHeight + 1) break; }
  });
}
export function styleSelect() {
  const s = document.createElement('select'); s.setAttribute('aria-label', '카드 표시'); s.className = 'field'; s.append(new Option('일러스트', 'art'), new Option('그림 없이', 'frame'), new Option('실제 카드 모양', 'image')); s.value = style;
  s.onchange = () => {
    style = s.value; try { localStorage.setItem('cardart', style); } catch {}
    dispatchEvent(new Event('cardstyle'));
  };
  return s;
}

let box;
// buttons: [이름, 동작] 목록
export function zoom(c, buttons = []) {
  if (!c?.id) return;
  if (!box) {
    box = el('dialog', 'zoom'); document.body.append(box);
    box.onclick = e => { if (e.target === box) box.close(); };
  }
  const sheet = el('div', `zoom-in ${c.frame}${c.t & 0x1000000 ? ' pend' : ''}`), pic = el('div', 'zoom-pic'), body = el('div', 'zoom-body'), row = el('div', 'zoom-row');
  pic.append(frame(c, true));
  const text = el('div', 'zoom-text'); writeText(text, c); text.tabIndex = 0;
  for (const [label, fn] of buttons) { const b = el('button', 'btn', label); b.onclick = () => { box.close(); fn(); }; row.append(b); }
  const x = el('button', 'btn', '닫기'); x.onclick = () => box.close(); row.append(x);
  body.append(el('h2', '', c.name), el('p', 'zoom-stat', statLine(c)), text);
  if (c.guess) body.append(el('p', 'zoom-note', '공식 한글 텍스트가 아직 공개 자료에 없어 번역으로 표시합니다.'));
  body.append(row);
  sheet.append(pic, body); box.replaceChildren(sheet); box.setAttribute('aria-label', c.name + ' 크게 보기');
  if (!box.open) box.showModal();
  text.scrollTop = 0; x.focus(); if (style !== 'image') liveArt(pic, c, artOf(c));
}
