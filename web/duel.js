import { own } from './backend.js';
import { lift } from './art.js';
import { phaseName } from './chain.js';
import { LOC, MSG, freeZones, sumOK, down, defense, isLink } from './duel-core.js';
import { FIELDS as FREE, EXTRA, AMBIENT, BY_ATTR, tall, fieldImage } from './field.js';
import { frame, zoom, styleSelect, artOf } from './card.js';
import { show as cinema } from './fx.js';
import { describe, statLine, SYS, WIN_REASON, attrName, raceName, segments, effectOf, writeText } from './strings.js';
import { play as sound, ambience, music, volume, setVolume } from './sound.js';
import * as vfx from './vfx.js';
import { finish, fall, curtain, mend, KIND } from './finale.js';
import { storm, clearStorm, warm } from './storm.js';
import { sign, signed, STORMS } from './signature.js';
import { mate, MATES } from './mate.js';
import { hasMate } from './goals.js';
import { power, setPower, onPower } from './power.js';
import { air } from './air.js';
import { sleeveUrl, sleeves } from './sleeves.js';
import { watch as tally, settle } from './goals.js';
import { mine as purse, keep, gem } from './purse.js';

import { library, getDeck, cardMap, match, fontDialog, ask as confirmBox } from './decks.js';
// 처음부터 있는 필드와 상점에서 산 필드
const bag = await purse(true).catch(() => null), FIELDS = { ...FREE, ...Object.fromEntries(Object.entries(EXTRA).filter(([k]) => bag?.owned.includes('field:' + k))) };

const $ = id => document.getElementById(id);
const el = (tag, cls = '', text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
const sleep = ms => new Promise(r => setTimeout(r, ms * +$('speed').value));
const ZONES = { hand: LOC.HAND, m: LOC.M, s: LOC.S, gy: LOC.GY, ban: LOC.BAN, ex: LOC.EX };
const ZKEY = Object.fromEntries(Object.entries(ZONES).map(([k, v]) => [v, k]));
const LNAME = { 1: '덱', 2: '패', 4: '몬스터 존', 8: '마법 & 함정 존', 16: '묘지', 32: '제외', 64: '엑스트라 덱', 128: '엑시즈 소재' };
const COUNTERS = { 1: '마력 카운터', 3: '무사도 카운터', 4: '사이코 카운터', 13: '욕망 카운터', 0x100e: 'A 카운터', 0x1009: '베놈 카운터', 0x1015: '아이스 카운터', 0x1041: '포식 카운터' };
const PHASES = [['드로우', 1], ['스탠바이', 2], ['메인 1', 4], ['배틀', 0xf8], ['메인 2', 256], ['엔드', 512]];

let backs = ['none', 'none'];   // 슬리브
let hue = [32, 32];   // 내 덱과 상대 덱의 주 속성
let cards = new Map(), worker, me = 0, state = null, ask = null, picked = [], live = false, viewing = null, foeDeck = null, off = 0;
const card = code => cards.get(code) ?? { id: 0, name: '알 수 없는 카드', desc: '', t: 0, atk: 0, def: 0, lv: 0, frame: 'normal' };
const key = (c, l, s) => `${c}-${l}-${s}`, keyOf = c => key(c.controller, c.location, c.sequence);
const isMe = p => p === me;

const said = []; let saying = 0;
function log(text, p, more = '') {
  const d = el('div', p === undefined ? 't' : isMe(p) ? 'me' : 'foe', text); if (more) d.append(el('small', '', more));
  $('log').append(d); $('log').scrollTop = 1e6; said.push(text); clearTimeout(saying); saying = setTimeout(() => { $('say').textContent = said.splice(0).slice(-6).join('. '); }, 500);   // 화면 읽기 프로그램에는 모아서 알림
}
function show(code, active = -1) {
  const c = card(code); if (!c.id) return;
  $('left').hidden = false;
  if ($('art').dataset.id !== String(c.id)) { $('art').dataset.id = c.id; $('art').replaceChildren(frame(c, true)); $('art').onclick = () => zoom(c); }
  $('name').textContent = c.name; $('stat').textContent = statLine(c); $('left').scrollTop = 0; writeText($('desc'), c, active);
}
// ---------- 카드 그리기 ----------
function face(code, { back = false, peek = false, owner = me } = {}) {
  const b = el('button', 'card'); b.type = 'button';
  if (back) { const k = el('span', 'back'); k.style.backgroundImage = backs[isMe(owner) ? 0 : 1]; b.append(k); }
  if (!back || peek) {
    const c = card(code), f = frame(c); if (peek) f.classList.add('peek');
    b.append(f); b.setAttribute('aria-label', c.name);
    b.onclick = () => zoom(c); b.oncontextmenu = e => { e.preventDefault(); zoom(c); };
    b.onmouseenter = b.onfocus = () => show(code);
  } else b.setAttribute('aria-label', '뒷면 카드');
  return b;
}
const visible = (p, z, q) => isMe(p) || !(z === 'hand' || z === 'ex' && down(q) || down(q)) || q.isPublic;

// 같은 카드에 이름이 같은 선택지가 여럿이면 번호를 붙임
const numbered = (list, label) => { const n = (list ?? []).filter(a => a.label.replace(/ \(\d+\)$/, '') === label).length; return n ? `${label} (${n + 1})` : label; };
// 지금 할 수 있는 행동을 카드별로 정리
// 고를 수 있는 효과가 카드 글의 몇 번째인지
function which(c) { const q = c.location & 12 ? state.p[c.controller][ZKEY[c.location]][c.sequence] : null; return effectOf(card(c.code), c.description, c.location, c.location === LOC.HAND || !!q && down(q)); }
function actions() {
  const map = new Map(); if (!ask) return map;
  const put = (c, label, answer) => { const k = keyOf(c); map.set(k, [...map.get(k) ?? [], { label: numbered(map.get(k), label), answer, code: c.code, fx: c.description !== undefined ? which(c) : -1 }]); };
  const m = ask.msg, eff = c => { const w = card(c.code), k = which(c), p = segments(w).parts; if (k >= 0 && p.length > 1) return `${p[k].mark} 효과 발동`; const d = describe(c.description, cards, w.name); return d && d !== '발동' ? '발동: ' + d : '발동'; };
  if (m.type === MSG.IDLE) {
    const idle = (action, index) => ({ type: 1, action, index });
    m.activates.forEach((c, i) => put(c, c.description === 1160n ? '펜듈럼 존에 발동' : eff(c), idle(5, i)));
    m.summons.forEach((c, i) => put(c, '일반 소환', idle(0, i)));
    m.special_summons.forEach((c, i) => put(c, c.location === LOC.S ? '펜듈럼 소환' : c.location === LOC.EX ? exLabel(c.code) : '특수 소환', idle(1, i)));
    m.monster_sets.forEach((c, i) => put(c, '뒷면 수비로 세트', idle(3, i)));
    m.spell_sets.forEach((c, i) => put(c, '세트', idle(4, i)));
    m.pos_changes.forEach((c, i) => {
      const q = state.p[c.controller].m[c.sequence];
      put(c, down(q) ? '반전 소환' : defense(q) ? '공격 표시로' : '수비 표시로', idle(2, i));
    });
  } else if (m.type === MSG.BATTLE) {
    m.attacks.forEach((c, i) => put(c, c.can_direct ? '공격 (직접 공격 가능)' : '공격', { type: 0, action: 1, index: i }));
    m.chains.forEach((c, i) => put(c, eff(c), { type: 0, action: 0, index: i }));
  }
  return map;
}
const summonName = m => m.type === 60 ? '일반 소환' : m.type === 64 ? '반전 소환' : card(m.code).t & 0x80 ? '의식 몬스터' : card(m.code).t & 0x40 ? '융합 몬스터' : exLabel(m.code).replace('소환', '몬스터').replace('특수 몬스터', '특수 소환');
const exLabel = code => { const t = card(code).t; return t & 0x4000000 ? '링크 소환' : t & 0x800000 ? '엑시즈 소환' : t & 0x2000 ? '싱크로 소환' : '특수 소환'; };

// 고를 수 있는 카드 (필드의 카드를 직접 눌러도 됨)
function candidates() {
  const map = new Map(); if (!ask) return map;
  const m = ask.msg, list = m.type === MSG.UNSELECT ? [...m.select_cards, ...m.unselect_cards]
    : [MSG.CARD, MSG.TRIBUTE, MSG.SUM, MSG.CHAIN].includes(m.type) ? m.selects : [];
  list.forEach((c, i) => { if (c.location !== LOC.OVER && !(c.location & 128) && !map.has(keyOf(c))) map.set(keyOf(c), i); });
  return map;
}
function wire(b, k, acts, cand) {
  if (acts.has(k)) { b.classList.add('can'); b.onclick = e => openMenu(e.currentTarget, acts.get(k)); }
  if (cand.has(k)) {
    const i = cand.get(k); b.classList.add('cand');
    if (picked.includes(i) || ask.msg.type === MSG.UNSELECT && i >= ask.msg.select_cards.length) b.classList.add('on');
    b.onclick = () => choose(i);
  }
}
const brief = t => { const s = t.replace(/\s+/g, ' '); return s.length > 62 ? s.slice(0, 60) + '…' : s; };
function openMenu(anchor, list) {
  const box = $('menu'), t = $('table').getBoundingClientRect(), r = anchor.getBoundingClientRect();
  const c = card(list[0].code), items = [...list, ...c.id ? [{ label: '크게 보기', view: c.id }] : []], about = el('div', 'about'), text = el('div', 'text'); document.querySelector('.held')?.classList.remove('held'); anchor.classList.add('held');
  if (c.id) { const pic = el('div', 'pic'), head = el('div'); pic.append(frame(c)); head.append(el('h3', '', c.name), el('p', '', statLine(c).replace(/\n/g, ' '))); writeText(text, c, list.length === 1 ? list[0].fx : -1); about.append(pic, head, text); }
  box.replaceChildren(...c.id ? [about] : [], ...items.map(a => { const b = el('button', '', a.label); b.setAttribute('role', 'menuitem'); b.onmouseenter = b.onfocus = () => { if (a.code && a.fx >= 0) show(a.code, a.fx); }; if (a.fx >= 0) { const p = segments(card(a.code)).parts; if (p.length > 1 || p[0].text.length < 90) b.append(el('small', '', brief(p[a.fx].text))); } b.onclick = e => { e.stopPropagation(); if (!a.view) return reply(a.answer); box.hidden = true; zoom(card(a.view)); }; return b; }));
  box.hidden = false;
  box.style.left = Math.max(4, Math.min(r.left - t.left, t.width - box.offsetWidth - 6)) + 'px';
  const above = r.top - t.top - box.offsetHeight - 6;
  box.style.top = (above > 0 ? above : Math.min(r.bottom - t.top + 6, t.height - box.offsetHeight - 6)) + 'px';
  box.querySelector('button').focus({ preventScroll: true });
}
document.addEventListener('click', e => {
  if (!$('menu').hidden && !e.target.closest('#menu, .can')) $('menu').hidden = true;
});

// ---------- 키보드와 마우스 ----------
// 열려 있는 것 하나를 닫음. 닫을 것이 없으면 false
function shut() {
  if (!$('menu').hidden) $('menu').hidden = true; else if (viewing) { viewing = null; drawViewer(); } else if (!$('log').hidden) $('logopen').click(); else return false;
  return true;
}
const press = how => { const b = [...document.querySelectorAll('#sheet:not([hidden]) [data-key], #flow [data-key]')].find(x => x.dataset.key === how && !x.disabled); b?.click(); return !!b; };
document.addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]') || !$('setup').hidden || e.ctrlKey || e.altKey || e.metaKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
  if (e.key === 'Escape') return void shut();
  if (e.repeat) return;
  if (e.code === 'Space') { if (document.activeElement?.closest?.('button')) return; e.preventDefault(); press('yes'); return; }
  const k = { KeyN: 'no', KeyB: 'battle', KeyM: 'main2', KeyE: 'end', KeyV: 'view' }[e.code];
  if (k) { e.preventDefault(); press(k); } else if (e.code === 'KeyL') $('logopen').click(); else if (e.code === 'KeyC') $('chainmode').click();
});
// 빈 곳에 오른쪽 클릭: 열린 창을 닫거나, 거절할 수 있는 물음을 거절
document.addEventListener('contextmenu', e => { if (e.defaultPrevented || e.target.closest('input, dialog')) return; e.preventDefault(); if (!shut()) press('no'); });
function render() {
  if (!state) return;
  const acts = actions(), cand = candidates(), foe = 1 - me;
  const zones = ask && [MSG.PLACE, MSG.DISFIELD].includes(ask.msg.type) ? freeZones(ask.msg) : [];
  for (const [id, p] of [['hand0', me], ['hand1', foe]])
    $(id).replaceChildren(...state.p[p].hand.map((q, i) => {
      const b = face(q.code, { back: !visible(p, 'hand', q), owner: p }); wire(b, key(p, LOC.HAND, i), acts, cand); return b;
    }));

  const slot = (p, z, i, label) => {
    const L = ZONES[z], q = state.p[p][z][i], zi = zones.findIndex(f => f.player === p && f.location === L && f.sequence === i);
    const s = el(zi >= 0 ? 'button' : 'div', `slot ${isMe(p) ? 'mine' : 'theirs'}`); if (!q) s.append(el('span', 'zn', label)); s.dataset.k = key(p, L, i);
    const bit = (p === 0 ? 0 : 16) + (z === 's' ? 8 : 0) + i;
    if ((off >>> bit) & 1) s.classList.add('off');
    if (zi >= 0) { s.classList.add('pick'); s.setAttribute('aria-label', label + ' 선택'); s.onclick = () => pickZone(zones[zi]); }
    if (!q) return s;
    const hidden = down(q), b = face(q.code, { back: hidden, peek: hidden && isMe(p), owner: p });
    if (z === 'm' && defense(q)) b.classList.add('def');
    wire(b, s.dataset.k, acts, cand); s.append(b);
    if (z === 'm' && !hidden) { const t = stats(q); s.append(t); b.setAttribute('aria-label', `${isMe(p) ? '내' : '상대'} ${card(q.code).name}, ${defense(q) ? '수비 표시' : '공격 표시'}, ${t.textContent}`); }
    const tags = [];
    if (q.overlayCards?.length) tags.push('소재 ' + q.overlayCards.length);
    for (const [k, n] of Object.entries(q.counters ?? {})) if (n) tags.push(`${COUNTERS[k] ?? '카운터'} ${n}`);
    const c = card(q.code); if (z === 's' && c.t & 1 && c.t & 0x1000000 && (i === 0 || i === 4) && !hidden) tags.push('스케일 ' + (q.leftScale ?? c.lv >>> 24));
    if (tags.length) s.append(el('span', 'tag', tags.join(' ')));
    return s;
  };
  const pile = (p, z, label) => {
    const list = z === 'deck' ? [] : state.p[p][z], n = z === 'deck' ? state.p[p].deck : list.length;
    const s = el('button', `slot pile ${isMe(p) ? 'mine' : 'theirs'}`); s.setAttribute('aria-label', `${isMe(p) ? '내' : '상대'} ${label} ${n}장`);
    if (n) s.append(face(list.at(-1)?.code, { back: z === 'deck' || z === 'ex' || z === 'ban' && down(list.at(-1)), owner: p })); if (n) { const f = s.querySelector('.card'), d = el('span', 'card'); d.append(...f.childNodes); d.onmouseenter = f.onmouseenter; f.replaceWith(d); }
    s.append(el('i', '', label), el('b', '', String(n)));
    const L = ZONES[z] ?? LOC.DECK; s.dataset.pile = `${p}-${L}`;
    if ([...acts.keys(), ...cand.keys()].some(k => k.startsWith(`${p}-${L}-`))) s.classList.add('can');
    s.onclick = e => { e.stopPropagation(); viewing = { p, z, label }; $('menu').hidden = true; drawViewer(); };
    return s;
  };
  const gap = () => el('div', 'slot gap');
  const emz = i => { const a = state.p[me].m[i], b = state.p[foe].m[11 - i]; return b && !a || zones.some(f => f.player === foe && f.location === 4 && f.sequence === 11 - i) ? slot(foe, 'm', 11 - i, '엑스트라 몬스터 존') : slot(me, 'm', i, '엑스트라 몬스터 존'); };
  const five = [0, 1, 2, 3, 4], label = i => i === 0 || i === 4 ? '펜듈럼 존' : '마법 & 함정 존';
  $('board').replaceChildren(
    pile(foe, 'deck', '덱'), ...five.map(i => slot(foe, 's', 4 - i, label(4 - i))), pile(foe, 'ex', '엑스트라'),
    pile(foe, 'gy', '묘지'), ...five.map(i => slot(foe, 'm', 4 - i, '몬스터 존')), slot(foe, 's', 5, '필드 존'),
    pile(foe, 'ban', '제외'), gap(), emz(5), gap(), emz(6), gap(), pile(me, 'ban', '제외'),
    slot(me, 's', 5, '필드 존'), ...five.map(i => slot(me, 'm', i, '몬스터 존')), pile(me, 'gy', '묘지'),
    pile(me, 'ex', '엑스트라'), ...five.map(i => slot(me, 's', i, label(i))), pile(me, 'deck', '덱'));

  for (const [i, p] of [[0, me], [1, foe]]) { if (!rolling[i]) $('lp' + i).textContent = state.lp[p]; $('life' + i).classList.toggle('turn', state.active === p && !!state.turn); $('lpb' + i).style.setProperty('--p', Math.min(100, state.lp[p] / 80) + '%'); }
  $('turn').replaceChildren(state.turn ? `${state.turn}턴, ${isMe(state.active) ? '나의 턴' : '상대 턴'}` : ''); if (state.turn && state.phase) $('turn').append(el('small', '', phaseName(state.phase)));
  $('phases').replaceChildren(...PHASES.map(([n, bit]) => el('li', state.phase & bit ? 'now' : '', n)));
  flow(); drawViewer();
}
const rolling = [0, 0];
// LP가 빠르게 줄거나 늘어나는 표시
async function rollLp(p, delta) {
  const i = isMe(p) ? 0 : 1, e = $('lp' + i), to = state.lp[p], from = Math.max(0, to - delta), ms = Math.max(120, 760 * +$('speed').value), id = ++rolling[i], t0 = performance.now(), pop = el('em', delta < 0 ? 'lose' : 'gain', (delta < 0 ? '−' : '+') + Math.abs(delta));
  $('life' + i).append(pop); setTimeout(() => pop.remove(), 1300);
  await new Promise(done => { const step = now => { if (rolling[i] !== id) return done(); const k = Math.min(1, (now - t0) / ms); e.textContent = Math.round(from + (to - from) * k); if (k < 1) requestAnimationFrame(step); else done(); }; if (document.hidden) { e.textContent = to; done(); } else requestAnimationFrame(step); });
  if (rolling[i] === id) rolling[i] = 0;
}
function stats(q) {
  const c = card(q.code), v = el('span', 'val'), num = (now, base, use) => el('span', !use ? 'rest' : now > base ? 'up' : now < base ? 'dn' : '', String(now | 0));
  const atk = num(q.attack ?? 0, Math.max(c.atk, 0), !defense(q));
  if (isLink(c.t)) v.append(atk, ` L${c.lv & 0xff}`); else v.append(atk, '/', num(q.defense ?? 0, Math.max(c.def, 0), defense(q)));
  return v;
}
function flow() {
  const box = $('flow'); box.replaceChildren();
  const add = (label, answer, cls = '') => { const b = el('button', 'btn ' + (cls && 'main ') + cls, label); b.onclick = () => reply(answer); const k = { '배틀 페이즈': ['battle', 'B'], '메인 페이즈 2': ['main2', 'M'], '턴 종료': ['end', 'E'] }[label]; b.dataset.key = k[0]; b.title = '단축키 ' + k[1]; box.append(b); };
  const m = ask?.msg;
  if (m?.type === MSG.IDLE) {
    if (m.to_bp) add('배틀 페이즈', { type: 1, action: 6, index: null }, 'primary');
    if (m.to_ep) add('턴 종료', { type: 1, action: 7, index: null }, m.to_bp ? '' : 'primary');
  } else if (m?.type === MSG.BATTLE) {
    if (m.to_m2) add('메인 페이즈 2', { type: 0, action: 2, index: null });
    if (m.to_ep) add('턴 종료', { type: 0, action: 3, index: null }, m.to_m2 ? '' : 'primary');
  } else if (live && !ask) box.append(el('span', '', '진행 중...'));
  if (foeDeck) { const b = el('button', 'minor', '상대 덱 보기'); b.onclick = () => { viewing = { list: foeDeck, label: '상대 덱 목록' }; drawViewer(); }; box.append(b); }
  if (ask) { const b = el('button', 'minor', '항복'); b.onclick = async () => { if (await confirmBox('이 듀얼을 항복할까요?', `${state.turn}턴에서 패배로 끝납니다.`, '항복하기')) { giveUp(); reply('surrender'); } }; box.append(b); }
}
function drawViewer() {
  const box = $('viewer'); box.hidden = !viewing; if (!viewing) return;
  const { p, z, label, list } = viewing, acts = actions(), cand = candidates(), tiles = el('div', 'tiles');
  const items = list ? list.map(code => [code, null]) : z === 'deck' ? [] : state.p[p][z].map((q, i) => [q.code, q, i]).reverse();
  for (const [code, q, i] of items) {
    const t = el('div', 'tile'), b = face(code, { back: !!q && !visible(p, z, q), owner: p });
    if (q) wire(b, key(p, ZONES[z], i), acts, cand);
    t.append(b); tiles.append(t);
  }
  const row = el('div', 'row'), x = el('button', 'btn', '닫기'); x.onclick = () => { viewing = null; drawViewer(); }; row.append(x);
  box.replaceChildren(el('h3', '', list ? label : `${isMe(p) ? '내' : '상대'} ${label}`),
    items.length ? tiles : el('p', '', z === 'deck' ? '덱은 볼 수 없습니다. 남은 장수만 표시합니다.' : '카드가 없습니다.'), row);
}
// ---------- 선택 창 ----------
const asking = (t, verb) => /[?？]$/.test(t.trim()) ? t : `${t}: ${verb}`;   // 예/아니요로 답할 수 있는 문장으로
function reply(answer) {
  if (!ask) return;
  ask = null; picked = []; viewing = null; $('sheet').hidden = $('menu').hidden = true;
  render(); worker.postMessage({ kind: 'answer', answer });
}
let zonesPicked = [];
function pickZone(z) {
  zonesPicked.push(z);
  if (zonesPicked.length < Math.max(1, ask.msg.count)) { ask.msg.field_mask |= 1 << zoneBit(z); return render(); }
  const places = zonesPicked; zonesPicked = [];
  reply({ type: ask.msg.type === MSG.PLACE ? 10 : 9, places });
}
const zoneBit = z => (z.player === ask.msg.player ? 0 : 16) + (z.location === LOC.S ? 8 : 0) + z.sequence;

function choose(i) {
  const m = ask.msg;
  if (m.type === MSG.UNSELECT) return reply({ type: 7, index: i });
  if (m.type === MSG.CHAIN) {
    const same = m.selects.map((c, j) => [c, j]).filter(([c]) => keyOf(c) === keyOf(m.selects[i]));
    if (same.length === 1) return reply({ type: 8, index: i });
    picked = [i]; return sheet();
  }
  if (picked.includes(i)) picked = picked.filter(x => x !== i);
  else if (m.max === 1 && m.type !== MSG.SUM) picked = [i];
  else if (m.type === MSG.SUM || picked.length < m.max) picked.push(i);
  if (m.type === MSG.CARD && m.max === 1 && picked.length) return reply({ type: 5, indicies: picked });
  render(); sheet();
}
function sheet() {
  const box = $('sheet'), m = ask.msg, title = el('h3'), body = el('div'), row = el('div', 'row');
  const button = (label, fn, cls = '', disabled = false) => { const b = el('button', 'btn' + (cls ? ' main primary' : ''), label), k = /^(예|결정)/.test(label) ? 'yes' : /^(아니요|취소|발동하지)/.test(label) ? 'no' : /^(필드 보기|선택 창)/.test(label) ? 'view' : ''; if (k) { b.dataset.key = k; b.title = { yes: '스페이스', no: 'N 또는 오른쪽 클릭', view: 'V' }[k]; } b.onclick = fn; b.disabled = disabled; row.append(b); return b; };
  const source = ask.chain.at(-1), srcName = source ? card(source.code).name : '';
  const hint = ask.hint ? (ask.hint > 4096 ? describe(BigInt(ask.hint), cards) || SYS[560] : SYS[ask.hint] ?? '') : '';
  let zoom = true;
  const tiles = (list, fn, extra = () => '', look = null) => {
    const t = el('div', 'tiles');
    list.forEach((c, i) => {
      const q = !(c.location & 128) && state.p[c.controller]?.[ZKEY[c.location]]?.[c.sequence];
      const secret = !c.code || !isMe(c.controller) && q && down(q) && !q.isPublic && c.location !== LOC.HAND;
      const w = el('div', 'tile' + (isMe(c.controller) ? '' : ' foe')), b = face(c.code, { back: secret, owner: c.controller });
      if (picked.includes(i)) b.classList.add('on');
      b.onclick = () => fn(i); if (look && !secret) b.onmouseenter = b.onfocus = () => look(i);
      w.append(b, el('div', '', extra(c, i) || `${isMe(c.controller) ? '' : '상대 '}${LNAME[c.location & 127 || 128] ?? ''}`));
      if (!secret) { const s = el('button', 'see', '확대'); s.onclick = () => zoom(card(c.code)); w.append(s); }
      t.append(w);
    });
    return t;
  };
  const options = list => { const d = el('div', 'options'); if (source) show(source.code, links.at(-1)?.fx ?? -1); list.forEach(([label, answer]) => { const b = el('button', 'btn', label); b.onclick = () => reply(answer); d.append(b); }); return d; };
  switch (m.type) {
    case MSG.IDLE: case MSG.BATTLE: box.hidden = true; return;
    case MSG.CHAIN: {
      title.textContent = source ? `${isMe(source.player) ? '' : '상대의 '}"${srcName}" 발동에 체인할까요?` : ({ summon: '몬스터가 소환되었습니다. 발동할까요?', attack: '공격이 선언되었습니다. 발동할까요?', open: `${isMe(state.active) ? '나의' : '상대의'} ${phaseName(state.phase)}입니다. 발동할까요?` })[ask.why] ?? '발동할 수 있는 효과가 있습니다. 발동할까요?';
      body.append(tiles(m.selects, i => reply({ type: 8, index: i }), c => { const w = card(c.code), k = which(c), p = segments(w).parts; return k >= 0 && p.length > 1 ? `${p[k].mark} 효과` : describe(c.description, cards, w.name) || '발동'; }, i => { const c = m.selects[i]; show(c.code, which(c)); }));
      if (!m.forced) button('발동하지 않음', () => reply({ type: 8, index: null }), 'primary');
      break;
    }
    case MSG.EFFECTYN:
      { const w = card(m.code), k = which(m); show(m.code, k); if (k >= 0) body.append(el('p', 'which', `${segments(w).parts[k].mark} ${segments(w).parts[k].text}`)); }
      title.textContent = describe(m.description, cards, card(m.code).name) || '효과를 발동할까요?';
      title.textContent = asking(title.textContent, '발동할까요?'); if (!title.textContent.includes(card(m.code).name)) title.textContent = `"${card(m.code).name}" - ${title.textContent}`;
      button('예', () => reply({ type: 2, yes: true }), 'primary'); button('아니요', () => reply({ type: 2, yes: false })); break;
    case MSG.YESNO:
      title.textContent = (srcName && m.description > 4096n ? `"${srcName}" - ` : '') + (describe(m.description, cards, srcName) || '이 효과를 적용할까요?');
      title.textContent = asking(title.textContent, '적용할까요?');
      button('예', () => reply({ type: 3, yes: true }), 'primary'); button('아니요', () => reply({ type: 3, yes: false })); break;
    case MSG.OPTION:
      title.textContent = srcName ? `"${srcName}" - 효과를 고르세요` : '효과를 고르세요';
      { const names = []; for (const [i, o] of m.options.entries()) { const t = describe(o, cards, srcName) || `선택지 ${i + 1}`; names.push({ label: numbered(names, t) }); }
      body.append(options(names.map((x, i) => [x.label, { type: 4, index: i }]))); } break;
    case MSG.NUMBER:
      title.textContent = hint || SYS[565]; body.append(options(m.options.map((o, i) => [String(o), { type: 19, value: i }]))); break;
    case MSG.CARD: case MSG.TRIBUTE: {
      const type = m.type === MSG.CARD ? 5 : 12, total = picked.reduce((n, i) => n + (m.selects[i].release_param ?? 1), 0);
      title.textContent = `${hint || (type === 12 ? SYS[500] : SYS[560])} (${m.min === m.max ? m.min : `${m.min}~${m.max}`}장)`;
      body.append(tiles(m.selects, choose));
      if (type === 12 || m.max > 1 || m.min === 0) button(`결정 (${picked.length}장)`, () => reply({ type, indicies: picked }), 'primary', total < m.min || picked.length > m.max);
      if (m.can_cancel) button('취소', () => reply({ type, indicies: null })); break;
    }
    case MSG.UNSELECT: {
      title.textContent = hint || SYS[560]; const n = m.select_cards.length;
      body.append(tiles([...m.select_cards, ...m.unselect_cards], choose, (c, i) => i >= n ? '선택됨' : ''));
      [...body.querySelectorAll('.card')].forEach((b, i) => b.classList.toggle('on', i >= n));
      if (m.can_finish) button('결정', () => reply({ type: 7, index: null }), 'primary');
      else if (m.can_cancel) button('취소', () => reply({ type: 7, index: null })); break;
    }
    case MSG.SUM: {
      const amount = c => { const a = c.amount & 0xffff, b = c.amount >>> 16; return b ? `${a} 또는 ${b}` : String(a); };
      title.textContent = `${hint || SYS[560]} (합계 ${m.amount}${m.select_max ? ' 이상' : ''})`;
      if (m.selects_must.length) body.append(el('p', '', '반드시 사용: ' + m.selects_must.map(c => `${card(c.code).name}(${amount(c)})`).join(', ')));
      body.append(tiles(m.selects, choose, amount));
      button('결정', () => reply({ type: 14, indicies: picked }), 'primary', !sumOK(m, picked)); break;
    }
    case MSG.PLACE: case MSG.DISFIELD: {
      const free = freeZones(m), type = m.type === MSG.PLACE ? 10 : 9; zoom = false;
      if (m.type === MSG.PLACE && m.count <= 1 && (free.length === 1 || $('autozone').checked)) {
        free.sort((a, b) => (isMe(b.player) - isMe(a.player)) || Math.abs(a.sequence - 2) - Math.abs(b.sequence - 2));
        return reply({ type, places: [free[0]] });
      }
      title.textContent = m.type === MSG.PLACE ? '카드를 놓을 존을 누르세요' : `존을 ${m.count}곳 누르세요`; break;
    }
    case MSG.POSITION: {
      title.textContent = SYS[561]; const t = el('div', 'tiles');
      for (const [bit, name] of [[1, '공격 표시'], [4, '수비 표시'], [2, '뒷면 공격'], [8, '뒷면 수비']]) if (m.positions & bit) {
        const w = el('div', 'tile'), b = face(m.code, { back: !!(bit & 10), peek: !!(bit & 10) }); b.setAttribute('aria-label', name);
        if (bit & 12) { b.classList.add('def'); w.style.width = 'calc(var(--w)*1.5)'; b.style.margin = 'auto'; b.style.width = 'var(--w)'; }
        b.onclick = () => reply({ type: 11, position: bit }); w.append(b, el('div', '', name)); t.append(w);
      }
      body.append(t); break;
    }
    case MSG.COUNTER: {
      title.textContent = `제거할 카운터를 정하세요 (${m.count}개)`; const inputs = m.cards.map(c => {
        const l = el('label', '', card(c.code).name + ' '), n = el('input'); n.type = 'number'; n.min = 0; n.max = c.count; n.value = 0; l.append(n); body.append(l, el('br')); return n;
      });
      const ok = button('결정', () => reply({ type: 13, counters: inputs.map(n => +n.value) }), 'primary', true);
      inputs.forEach((n, i) => n.oninput = () => ok.disabled = inputs.reduce((s, x) => s + +x.value, 0) !== m.count || inputs.some((x, j) => +x.value > m.cards[j].count)); break;
    }
    case MSG.SORT_CARD: case MSG.SORT_CHAIN: {
      title.textContent = m.type === MSG.SORT_CARD ? '순서대로 누르세요 (먼저 누른 카드가 위)' : '체인을 쌓을 순서대로 누르세요';
      body.append(tiles(m.cards, i => { if (!picked.includes(i)) picked.push(i); if (picked.length === m.cards.length) return reply({ type: 15, order: m.cards.map((_, j) => picked.indexOf(j)) }); sheet(); }, (_, i) => picked.includes(i) ? `${picked.indexOf(i) + 1}번째` : ''));
      button('이 순서 그대로', () => reply({ type: 15, order: null })); break;
    }
    case MSG.RACE: case MSG.ATTRIB: {
      const race = m.type === MSG.RACE, all = BigInt(m.available), d = el('div', 'tiles'), on = new Set();
      title.textContent = `${race ? SYS[563] : SYS[562]} (${m.count}개)`;
      const ok = button('결정', () => reply(race ? { type: 16, races: [...on] } : { type: 17, attributes: [...on].map(Number) }), 'primary', true);
      for (let b = 1n; b <= all; b <<= 1n) if (all & b) {
        const x = el('button', 'btn', race ? raceName(b) || '기타' : attrName(b));
        x.onclick = () => { on.has(b) ? on.delete(b) : on.add(b); x.classList.toggle('main', on.has(b)); ok.disabled = on.size !== m.count; }; d.append(x);
      }
      body.append(d); break;
    }
    case MSG.ANNOUNCE: {
      title.textContent = SYS[564]; const q = el('input'), d = el('div', 'tiles'); q.placeholder = '카드 이름'; d.style.marginTop = '8px';
      const list = ask.options.map(card).filter(c => c.name && !(c.alias && c.alias !== c.id && card(c.alias).name === c.name));
      const draw = () => d.replaceChildren(...list.filter(c => c.name.includes(q.value.trim()) || c.en.toLowerCase().includes(q.value.trim().toLowerCase())).slice(0, 24).map(c => {
        const w = el('div', 'tile'), b = face(c.id); b.onclick = () => reply({ type: 18, card: c.id }); w.append(b, el('div', '', c.name)); return w;
      }));
      q.oninput = draw; draw(); body.append(q, d); break;
    }
    case MSG.RPS:
      title.textContent = '가위바위보'; body.append(options([['가위', { type: 20, value: 1 }], ['바위', { type: 20, value: 2 }], ['보', { type: 20, value: 3 }]])); break;
  }
  if (ask.retry) title.textContent = '그 선택은 할 수 없습니다. ' + title.textContent;
  if (zoom && body.childElementCount) { const b = button('필드 보기', () => { body.hidden = !body.hidden; b.textContent = body.hidden ? '선택 창 펴기' : '필드 보기'; }); row.prepend(b); }
  box.className = zoom ? '' : 'zone'; box.replaceChildren(title, body, row); box.hidden = false;
}
// ---------- 연출 ----------
async function banner(text, p, code, ms = 750) {
  if (still.matches) ms = Math.min(ms, 500);
  const b = $('banner'), foe = !(p === undefined || isMe(p)); b.className = foe ? 'foe' : ''; paint(b, foe ? 1 : 0); const same = b.classList.contains('same') ? ' same' : '';
  b.replaceChildren(); if (code) b.append(face(code)); b.append(el('span', '', text)); void b.offsetWidth;
  b.className = 'show' + (foe ? ' foe' : '') + same; await sleep(ms); b.className = (foe ? 'foe' : '') + same;
}
// 두 덱의 속성이 같으면 상대 쪽은 어두운 색으로 구분
function paint(e, side) { e.dataset.attr = hue[side]; e.classList.toggle('same', side === 1 && hue[0] === hue[1]); }
const zoneEl = c => c && document.querySelector(`[data-k="${keyOf(c)}"]`);
function flash(c) { const z = zoneEl(c); z?.classList.remove('flash'); void z?.offsetWidth; z?.classList.add('flash'); }
async function arrow(from, to, p) {
  const t = $('table').getBoundingClientRect(), mid = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2 - t.left, r.top + r.height / 2 - t.top]; };
  const a = zoneEl(from); if (!a) return;
  const [x1, y1] = mid(a), [x2, y2] = mid(zoneEl(to) ?? $(isMe(p) ? 'hand1' : 'hand0')), s = $('shot');
  for (const [k, v] of Object.entries({ x1, y1, x2, y2 })) s.setAttribute(k, v);
  s.style.opacity = 1; await sleep(550); s.style.opacity = 0;
}
// ---------- 3D 연출 ----------
try { $('level').value = localStorage.getItem('level') ?? '2'; } catch {}
$('power').value = power.mode; $('power').onchange = () => setPower($('power').value);
$('level').onchange = () => { try { localStorage.setItem('level', $('level').value); } catch {} };
try { $('cine').value = localStorage.getItem('cine') || 'first'; } catch {}
$('cine').onchange = () => { try { localStorage.setItem('cine', $('cine').value); } catch {} };
addEventListener('cardstyle', () => { $('art').dataset.id = ''; render(); });
let played = new Set();
async function aceScene(m) { const long = $('cine').value === 'on' || !played.has(m.code + summonName(m)); if ($('cine').value === 'off') return false; if (!quick()) sound(long ? 'ace' : 'special'); return scene(m.code, summonName(m), m.controller, m, '', 1.2 / 2.5); }
async function scene(code, label, p, spotOf, text = '', hit = .3) {
  const c = card(code), mode = $('cine').value; if (!c.id || mode === 'off') return false;
  const id = code + label + text, long = mode === 'on' || !played.has(id); played.add(id);
  const r = zoneEl(spotOf)?.getBoundingClientRect(), from = r && r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
  return cinema(c, artOf(c), { label, foe: !isMe(p), ms: (long ? text ? 2300 + Math.min(1500, text.length * 11) : 2500 : 1250) * Math.min(1.4, pace()), hit: long ? hit : .42, text, from, onHit: () => { if (!quick()) vfx.shake(long ? 12 : 6); } });
}
// 크게 보여 줄 만한 소환: 엑스트라 덱의 몬스터와 레벨 7 이상
const ace = c => !!(c.t & (0x40 | 0x80 | 0x2000 | 0x800000 | 0x4000000)) || (c.lv & 0xff) >= 7;
const GLOW = { 32: '#a86bff', 16: '#ffd86b', 1: '#d99a5c', 2: '#5cc8ff', 4: '#ff6a2a', 8: '#6be0a0', 64: '#ffe08a' }, tone = c => c.t & 2 ? '#3fe0c0' : c.t & 4 ? '#ff5fb8' : GLOW[c.attr] ?? '#fff';
const middle = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width]; };
const pace = () => +$('speed').value, side = p => isMe(p) ? -.12 : .12, quick = () => pace() < .2;
// 효과가 발동한 자리에 마법진, 사슬, 빛기둥
function aura(m) {
  const z = zoneEl(m) ?? spot(m); if (!z || quick()) return; const c = card(m.code), [x, y, w] = middle(z), t = tone(c);
  if (c.t & 2) vfx.circle(x, y, w * 2, t, { life: 1.4 }), vfx.pillar(x, y, w * 1.6, t, { high: w * 5 }); else if (c.t & 4) vfx.chains(x, y, w * 1.5, t); else { vfx.pillar(x, y, w * 1.1, t); vfx.film('nova', x, y, w * 4.4, t, { flat: .5 }); vfx.arcs(x, y, w * .9, t, 4); }
  vfx.flare(x, y, w * 3.4, t); vfx.motes(x, y, w * 1.3, 24, t); vfx.sparks(x, y, 26, t, { grav: -260, speed: 340, life: 1 });
}
// 카드가 바닥에 내려앉음
function land(z, c, heavy) {
  if (!z || quick()) return; const [x, y, w] = middle(z), t = tone(c); vfx.dust(x, y + w * .3, w * (heavy ? 1.7 : 1)); vfx.ring(x, y + w * .2, w * (heavy ? 2.8 : 1.5), heavy ? t : '#f3e6cf'); vfx.glow(x, y, w * (heavy ? 1.9 : 1), t, { flat: .6 });
  if (heavy) { vfx.film('nova', x, y + w * .2, w * 7.5, t, { flat: .5, life: 1 }); vfx.pillar(x, y, w * 1.2, t, { high: w * 6 }); vfx.flare(x, y, w * 5, t, { life: .6 }); vfx.arcs(x, y, w * 1.4, t, 6); vfx.debris(x, y + w * .3, 14, t, { speed: 560, size: 11 }); vfx.sparks(x, y, 70, t, { speed: 820, life: .8 }); vfx.shake(13, 420); }
}
// 공격: 힘을 모았다가 뛰어들어 베고, 맞는 순간 잠깐 멈춘 뒤 튕겨 나옴
async function strike(m, before, last = false) {
  const a = zoneEl(m.card)?.querySelector('.card'), p = m.card.controller, foe = m.target?.location ? zoneEl(m.target) : null, goal = foe ?? $(isMe(p) ? 'life1' : 'life0'), ms = 900 * pace(); if (!a || !goal) return;
  if (last && !still.matches && ms >= 120 && $('cine').value !== 'off') { const c = card(before?.p[p].m[m.card.sequence]?.code); return finish({ face: a, goal: foe?.querySelector('.card') ?? goal, c, url: artOf(c), atk: m.card.attack ?? c.atk, mine: isMe(p), tone: tone(c), pace: pace() }); }
  const big = !foe || (m.card.attack ?? 0) >= 2500; if (still.matches || ms < 120) { sound('hit'); return; }
  const A = middle(a), T = middle(goal), dx = T[0] - A[0], dy = T[1] - A[1], d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, rot = a.classList.contains('def') ? 'rotate(-90deg)' : '', t = tone(card(before?.p[p].m[m.card.sequence]?.code)), slot = a.closest('.slot'), S = A[2] * (big ? 1.25 : 1), rush = Math.max(80, ms * .15); slot.style.zIndex = 9;
  sound('charge', { vol: .8 }); vfx.glow(A[0], A[1], A[2] * 1.5, t, { life: ms / 1000 * .4 }); vfx.film('swirl', A[0], A[1], A[2] * (big ? 5 : 3.6), t, { life: ms / 1000 * .46 }); if (big) vfx.arcs(A[0], A[1], A[2] * 1.1, t, 5, { over: ms / 1000 * .25 });
  const wind = a.animate([{ transform: rot || 'none', filter: 'brightness(1)' }, { transform: `translate(${-ux * 34}px,${-uy * 34 - 18}px) scale(1.22) ${rot}`, filter: 'brightness(1.5)' }], { duration: ms * .36, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards' }); await wind.finished.catch(() => {});
  sound('slash'); 
  const reach = Math.max(0, d - A[2] * .8), dash = (vfx.trail(A[0], A[1], a, t, { dash: rush / 1000, wide: A[2] * .42 }), a.animate([{ transform: `translate(${-ux * 34}px,${-uy * 34 - 18}px) scale(1.22) ${rot}` }, { transform: `translate(${ux * reach}px,${uy * reach}px) scale(1.3) ${rot}` }], { duration: rush, easing: 'cubic-bezier(.6,0,1,.7)', fill: 'forwards' })); await dash.finished.catch(() => {});
  const kind = KIND[card(before?.p[p].m[m.card.sequence]?.code).attr]; sound(big ? 'hitbig' : 'hit', { pan: side(1 - p) }); if (big && kind) { sound('a-' + kind, { pan: side(1 - p), vol: .55 }); storm(kind, { x: T[0], y: T[1], color: t, life: 1.05, size: foe ? .6 : .85 }); } vfx.flashScreen('#fff', big ? 240 : 140, big ? .34 : .18); const ang = Math.atan2(uy, ux);
  vfx.film('burst', T[0], T[1], S * (big ? 9 : 6), t, { rot: ang, life: .95 }); if (big) { vfx.film('burst', T[0] + S * .5, T[1] - S * .3, S * 6, '#ffd27a', { wait: .08, rot: 2 }); vfx.film('nova', T[0], T[1], S * 9, t, { flat: .6 }); vfx.debris(T[0], T[1], 16, t); vfx.arcs(T[0], T[1], S * 1.8, t, 6); } vfx.flare(T[0], T[1], S * (big ? 9 : 6.4), t); vfx.slash(T[0], T[1], S * (big ? 8 : 6), ang + .7, t); vfx.slash(T[0], T[1], S * (big ? 6.6 : 5), ang - .8, '#ffffff', { wait: .07 }); vfx.glow(T[0], T[1], S * 2.8, t); vfx.ring(T[0], T[1], S * (big ? 4.4 : 3), t, { flat: .7 }); vfx.sparks(T[0], T[1], big ? 90 : 50, t, { speed: big ? 1100 : 760, aim: ang, spread: 2.6 }); vfx.sparks(T[0], T[1], 20, '#fff', { speed: 500 });
  await new Promise(r => setTimeout(r, big ? 90 : 55)); vfx.shake(big ? 20 : 10, big ? 480 : 300);
  const hit = foe?.querySelector('.card') ?? goal, hr = hit.classList.contains('def') ? 'rotate(-90deg)' : ''; hit.animate([{ transform: `translate(${ux * 26}px,${uy * 20}px) ${hr}`, filter: 'brightness(3) saturate(.2)' }, { transform: `translate(${-ux * 8}px,${-uy * 6}px) ${hr}`, filter: 'brightness(1.4)', offset: .4 }, { transform: hr || 'none', filter: 'none' }], { duration: 380, easing: 'ease-out' });
  const back = a.animate([{ transform: `translate(${ux * reach}px,${uy * reach}px) scale(1.3) ${rot}` }, { transform: `translate(${ux * reach * .35}px,${uy * reach * .35 - 40}px) scale(1.18) ${rot}`, offset: .45 }, { transform: rot || 'none' }], { duration: ms * .42, easing: 'cubic-bezier(.3,0,.2,1)' }); wind.cancel(); dash.cancel(); await back.finished.catch(() => {}); slot.style.zIndex = '';
}
// 이어지는 체인을 오른쪽에 쌓아 보여 줌
let links = [], placed = '';   // placed: 방금 앞면으로 놓은 마법과 함정
const spotOfLink = l => zoneEl(l.at) ?? spot(l.at);
function drawLinks(now = 0) {
  const box = $('chain'); box.hidden = !links.length; box.replaceChildren(...links.map((l, i) => {
    const c = card(l.code), b = el('button', `${isMe(l.player) ? 'me' : 'foe'}${now === i + 1 ? ' now' : now && i + 1 > now ? ' done' : ''}${l.off ? ' off' : ''}`), pic = el('span', 'pic'), t = el('span', 'txt'); b.type = 'button'; pic.append(frame(c));
    t.append(el('b', '', c.name), el('small', '', l.off ? '무효가 됨' : l.fx === -2 ? '카드 발동' : l.fx >= 0 ? `${segments(c).parts[l.fx].mark} ${segments(c).parts[l.fx].text}`.trim() : '효과 발동')); b.append(el('i', '', String(i + 1)), pic, t); b.onclick = () => { show(l.code, l.fx); zoom(c); }; return b;
  }));
}
// ---------- 카드 이동 ----------
const still = matchMedia('(prefers-reduced-motion: reduce)');
// 카드가 있는 (또는 있던) 자리의 화면 요소
function spot(c) {
  if (c.location & 128) return document.querySelector(`[data-k="${key(c.controller, LOC.M, c.sequence)}"]`);
  if (c.location === LOC.HAND) { const h = $(isMe(c.controller) ? 'hand0' : 'hand1'); return h.children[c.sequence] ?? h; }
  if (c.location === LOC.M || c.location === LOC.S) return document.querySelector(`[data-k="${keyOf(c)}"]`);
  return document.querySelector(`[data-pile="${c.controller}-${c.location}"]`);
}
function center(e) {
  const t = $('table').getBoundingClientRect(), r = e.getBoundingClientRect();
  return { x: r.left + r.width / 2 - t.left, y: r.top + r.height / 2 - t.top, w: e.classList.contains('slot') ? r.width / 1.48 : Math.min(r.width, r.height) };
}
const turned = c => !!(c.location === LOC.M && c.position & 12);
// 이 프레임에서 움직인 카드 목록과 출발 위치 (화면을 바꾸기 전에 잼)
function flights(msgs) {
  const list = [], add = (code, from, to, reason = 0) => { const e = spot(from); if (e) list.push({ code, from, to, reason, special: !!(reason & 0x800), start: center(e) }); };
  for (const m of msgs) {
    if (m.type === 50 && m.from.location && m.to.location && !(m.to.location & 128) && (m.from.location !== m.to.location || m.from.controller !== m.to.controller || m.from.sequence !== m.to.sequence && m.to.location & 12)) add(m.card, m.from, m.to, m.reason);
    else if (m.type === 90) m.drawn.forEach((d, i) => add(d.code, { controller: m.player, location: LOC.DECK, sequence: 0 }, { controller: m.player, location: LOC.HAND, fromEnd: m.drawn.length - i, position: 10 }));
  }
  return list;
}
// 카드가 가는 곳에 맞는 소리. 소환은 내려앉는 순간에 맞춤
function moveSound(f, c, rise, end) {
  const pan = side(f.to.controller), L = f.to.location;
  if (rise) { const special = f.special || ace(c); sound(special ? 'special' : 'summon', { pan, delay: Math.max(0, end - (special ? .55 : .24)) }); }
  else if (L === LOC.HAND) sound(f.from.location === LOC.DECK ? `draw${1 + Math.random() * 3 | 0}` : f.from.location & 12 ? 'bounce' : 'back', { pan, delay: end * .3 }); else if (L === LOC.GY) sound(f.reason & 2 ? 'tribute' : f.from.location === LOC.HAND ? 'discard' : f.from.location === LOC.DECK ? 'mill' : 'grave', { pan }); else if (L === LOC.BAN) sound('banish', { pan }); else if (L === LOC.DECK || L === LOC.EX) sound('back', { pan }); else if (L === LOC.S || L === LOC.M) sound('set', { pan, delay: Math.max(0, end - .12) });
}
const GATE = { fusion: '#c07bff', synchro: '#8dffb0', xyz: '#ffcf5a', link: '#4fb4ff', ritual: '#6f9dff' };
async function fly(list, oldHands) {
  if (still.matches || document.hidden) return;
  const speed = +$('speed').value, ms = 430 * speed, ease = 'cubic-bezier(.3,.1,.2,1)', jobs = [];
  if (ms < 20) return;
  const arriving = new Set();
  list.forEach((f, n) => {
    if (f.to.fromEnd) f.to.sequence = state.p[f.to.controller].hand.length - f.to.fromEnd;
    const e = spot(f.to); if (!e) return;
    const target = e.classList.contains('card') ? e : e.querySelector('.card'), end = center(e);
    const mine = isMe(f.to.controller), hidden = f.to.location === LOC.DECK || f.to.location === LOC.EX && !(f.to.position & 5) || f.to.location === LOC.HAND ? !mine || f.to.location !== LOC.HAND : !!(f.to.position & 10);
    const g = face(f.code, { back: hidden || !f.code, peek: hidden && mine && !!f.code && !!(f.to.location & 12), owner: f.to.controller });
    g.classList.add('fly'); g.tabIndex = -1; $('table').append(g);
    const w = g.offsetWidth / 2, h = g.offsetHeight / 2, at = (p, r, s) => `translate(${p.x - w}px,${p.y - h}px) rotate(${r}deg) scale(${s})`;
    const size = p => Math.max(.7, Math.min(1.2, p.w / (w * 2))), rise = f.to.location === LOC.M && f.from.location !== LOC.M && !(f.to.position & 10) && !still.matches, table = $('table').getBoundingClientRect();
    const r0 = turned(f.from) ? -90 : 0, r1 = turned(f.to) ? -90 : 0, mid = { x: (f.start.x + end.x) / 2, y: (f.start.y + end.y) / 2 };
    if (target) { target.style.visibility = 'hidden'; arriving.add(target); }
    const stage = { x: table.width / 2 + (end.x - table.width / 2) * .45, y: table.height * .5 + (end.y - table.height / 2) * .35 }, delay = Math.min(n, 8) * (rise ? 160 : 90) * speed, c = card(f.code); let long = rise ? ms * 1.75 : ms;
    if (rise) g.classList.add('rise');
    // 융합, 싱크로, 엑시즈, 링크, 의식 소환은 저마다의 관문에서 나옴
    const kind = rise && !quick() && (f.from.location === LOC.EX || c.t & 0x80) ? c.t & 0x40 ? 'fusion' : c.t & 0x2000 ? 'synchro' : c.t & 0x800000 ? 'xyz' : c.t & 0x4000000 ? 'link' : c.t & 0x80 ? 'ritual' : '' : ''; if (kind) { long = ms * 3.4; sound('s-' + kind, { delay: delay / 1000 }); setTimeout(() => { const x = table.left + stage.x, y = table.top + stage.y; if (power.level) storm(kind, { x, y, color: GATE[kind], second: tone(c), life: long / 1000 * .95, size: 1.05 }); else vfx.gate(kind, x, y, w * 2.6, GATE[kind], long / 1000 * .62); vfx.motes(x, y, w * 2.6, 26, GATE[kind], { life: long / 1000 * .6 }); }, delay); }
    const a = g.animate(kind ? [{ transform: at(stage, 180, .1), opacity: 0, filter: 'brightness(6)' }, { transform: at(stage, 90, .2), opacity: 0, filter: 'brightness(6)', offset: .36, easing: 'cubic-bezier(.1,.8,.2,1)' }, { transform: at(stage, r1 * .4, 2.9), opacity: 1, filter: 'brightness(1.5)', offset: .56 }, { transform: at({ x: stage.x, y: stage.y - 8 }, r1 * .4, 3), filter: 'brightness(1.05)', offset: .8, easing: 'cubic-bezier(.7,0,1,.6)' }, { transform: at(end, r1, size(end)), opacity: 1, filter: 'brightness(1)' }] : rise ? [{ transform: at(f.start, r0, size(f.start)), filter: 'brightness(1)', easing: 'cubic-bezier(.15,.8,.3,1)' }, { transform: at(stage, r1 * .4, 2.75), filter: 'brightness(1.25)', offset: .46 }, { transform: at({ x: stage.x, y: stage.y - 6 }, r1 * .4, 2.84), filter: 'brightness(1.1)', offset: .66, easing: 'cubic-bezier(.7,0,1,.6)' }, { transform: at(end, r1, size(end)), filter: 'brightness(1)' }]
      : [{ transform: at(f.start, r0, size(f.start)) }, { transform: at(mid, (r0 + r1) / 2, 1.14), offset: .5 }, { transform: at(end, r1, size(end)) }], { duration: long, delay, easing: rise ? 'linear' : ease, fill: 'both' });
    if (!quick()) moveSound(f, c, rise, (delay + long) / 1000);
    if (f.to.location === LOC.BAN && !quick()) { const x = table.left + f.start.x, y = table.top + f.start.y; vfx.film('swirl', x, y, w * 7, '#a48bff', { life: .7 }); vfx.film('smoke', x, y, w * 6, '#7a5cff', { life: 1, alpha: .7 }); vfx.motes(x, y, w * 1.4, 14, '#c9b8ff'); }
    if (!quick() && f.from.location & 12) { const x = table.left + f.start.x, y = table.top + f.start.y; if (f.reason & 2 && f.to.location === LOC.GY) { vfx.film('rise', x, y + w, w * 6, tone(c), { life: .9, ay: .88 }); vfx.motes(x, y, w * 1.4, 18, tone(c)); } else if (f.to.location === LOC.HAND || f.to.location === LOC.DECK) { vfx.film('swirl', x, y, w * 6, '#8fe8c4', { life: .6, back: true }); vfx.ring(x, y, w * 2.4, '#d8fff0', { flat: .6 }); } }
    // 제한 카드를 뽑으면 금빛으로 빛남
    if (f.to.location === LOC.HAND && f.from.location === LOC.DECK && mine && state.turn && [1, 2].includes(c.ban) && !quick()) { sound('limited', { delay: (delay + long * .7) / 1000 }); setTimeout(() => { const [x, y, q] = middle(e); vfx.flare(x, y, q * 4, '#ffd86b', { life: .7 }); vfx.glow(x, y, q * 1.5, '#ffd86b', { life: .8 }); vfx.motes(x, y, q * .7, 22, '#ffe9a8'); vfx.ring(x, y, q * 1.6, '#ffd86b', { flat: .9 }); }, delay + long * .85); }
    jobs.push(a.finished.catch(() => {}).then(() => { g.remove(); if (target) target.style.visibility = ''; if (rise) land(e, c, ace(c)); }));
  });
  // 남은 패는 새 자리로 미끄러지듯 정렬
  for (const id of ['hand0', 'hand1']) {
    const old = [...oldHands[id]];
    for (const b of $(id).children) {
      if (arriving.has(b)) continue;
      const i = old.findIndex(o => o.name === b.getAttribute('aria-label')); if (i < 0) continue;
      const dx = old[i].x - center(b).x; old.splice(i, 1);
      if (Math.abs(dx) > 1) b.animate([{ transform: `translateX(${dx}px)` }, { transform: 'none' }], { duration: ms, easing: ease });
    }
  }
  await Promise.all(jobs);
}
// 공격·수비 표시 변경은 제자리에서 회전
function rotate(m) {
  const b = zoneEl(m)?.querySelector('.card'), a = m.prev_position & 12 ? -90 : 0, z = m.position & 12 ? -90 : 0, ms = 320 * +$('speed').value;
  if (b && a !== z && !still.matches && ms > 20) return b.animate([{ transform: `rotate(${a}deg)` }, { transform: `rotate(${z}deg)` }], { duration: ms, easing: 'ease-in-out' }).finished.catch(() => {});
}
let held = null;
// 전용 연출에 넘길 자리들: 카드가 있는 곳, 상대 카드들, 필드 가운데
function scenery(l) {
  const e = spotOfLink(l), at = e ? middle(e) : [innerWidth / 2, innerHeight / 2, 60], foes = [...document.querySelectorAll('#stage .slot[data-k] > .card')].filter(x => x.parentElement.dataset.k.startsWith(1 - l.player + '-')).map(middle), b = $('stage').getBoundingClientRect();
  return { at, foes, mid: [b.left + b.width / 2, b.top + b.height / 2, 60], mine: isMe(l.player) };
}
// 체인 번호를 카드 위에 크게 찍고, 앞의 카드와 번개로 이음
function mark(n, m) {
  const z = zoneEl(m) ?? spot(m); if (!z || quick()) return; const [x, y] = middle(z), t = tone(card(m.code)), b = el('div', 'mark'), X = Math.max(56, Math.min(innerWidth - 56, x)), Y = Math.max(70, Math.min(innerHeight - 70, y)); b.setAttribute('aria-hidden', 'true'); b.style.cssText = `left:${X}px;top:${Y}px;--tone:${t}`; b.append(el('small', '', '체인'), el('b', '', String(n))); document.body.append(b); setTimeout(() => b.remove(), 980);
  const old = links[n - 2] && spotOfLink(links[n - 2]); if (old) { const [a, c] = middle(old); vfx.bolt(a, c, X, Y, t, { life: .5 }); vfx.bolt(a, c, X, Y, '#ffffff', { life: .3, wait: .06, wide: .16 }); }
}
async function release(msgs = [], next = null) {
  if (!held) return; const h = held, hit = msgs.find(x => x.type === MSG.DAMAGE), last = !!hit && hit.player !== h.m.card.controller && next?.lp[hit.player] === 0; held = null; await strike(h.m, h.before, last);
}
async function play({ msgs, state: next }) {
  await release(msgs, next); const before = state;
  // 파괴되는 카드는 화면이 바뀌기 전에 조각냄
  const solving = before && !quick() && !still.matches && $('cine').value !== 'off' && msgs.find(m => m.type === 72), lead = solving && links[solving.chain_size - 1];
  if (lead && !lead.off && signed(lead.code)) await sign(lead.code, scenery(lead)); 
  const doomed = before ? msgs.filter(m => m.type === 50 && m.reason & 1 && m.from.location & 12 && m.from.location !== m.to.location) : [], broken = new Set(doomed), wide = doomed.length > 1 && !quick(); if (wide && !(lead && signed(lead.code))) storm('sweep', { color: lead ? tone(card(lead.code)) : '#ff8a5c', life: .95 });
  for (const m of doomed.map(m => [m, spot(m.from)?.getBoundingClientRect().left ?? 0]).sort((a, b) => a[1] - b[1]).map(([m]) => m)) { const e = zoneEl(m.from)?.querySelector('.card'); if (e && !quick()) { vfx.shatter(e, tone(card(m.card)), isMe(m.from.controller) ? 30 : -10); sound('destroy', { pan: side(m.from.controller), rate: wide ? .94 + Math.random() * .16 : 1 }); e.style.visibility = 'hidden'; if (wide) { vfx.shake(6, 160); await sleep(85); } } }
  if (broken.size) await sleep(420);
  let moving = before ? flights(msgs.filter(m => !broken.has(m))) : null;
  const oldHands = Object.fromEntries(['hand0', 'hand1'].map(id => [id, [...$(id).children].map(b => ({ name: b.getAttribute('aria-label'), x: center(b).x }))]));
  state = next;
  for (const m of msgs) if (m.type === 56) off = m.field_mask;
  render();
  moving ??= flights(msgs);  // 첫 화면은 그린 뒤에 덱 위치를 잼
  if (moving.length) await fly(moving, oldHands);
  for (const m of msgs) if (m.type === 53) await rotate(m);
  for (const m of msgs) {
    const n = c => card(c).name;
    switch (m.type) {
      case 41: if (m.phase === 8 || m.phase === 128) { if (m.phase === 8) { sound('battle'); await banner('배틀 페이즈', state.active, 0, 620); } } else if (m.phase === 256) sound('phase'); break;
      case 32: sound('shuffle', { vol: .6 }); break;
      case 53: if (m.position & 5) { placed = keyOf(m); if (m.location === LOC.M) sound('pos', { pan: side(m.controller) }); } break;
      case 54: if (!moving.length) sound('set'); break;
      case MSG.NEW_TURN: sound('turn', { rate: isMe(m.player) ? 1 : .92 }); log(`${next.turn}턴: ${isMe(m.player) ? '나' : '상대'}`); await banner(isMe(m.player) ? '나의 턴' : '상대 턴', m.player, 0, 700); break;
      case 60: case 62: case 64: {
        const kind = m.type === 60 ? '소환' : m.type === 62 ? '특수 소환' : '반전 소환';
        log(`${n(m.code)} ${kind}`, m.controller); { const i = isMe(m.controller) ? 0 : 1, old = card(lastStar[i]); if (ace(card(m.code)) && (card(m.code).atk >= old.atk || !lastStar[i])) lastStar[i] = m.code; } flash(m); show(m.code); if (ace(card(m.code))) cheer(m.controller, 'joy'); if (m.type === 64) sound('summon'); if (!ace(card(m.code)) || !await aceScene(m)) await sleep(380); break;
      }
      case MSG.CHAINING: {
        const c = card(m.code), k = effectOf(c, m.description, m.triggering_location ?? m.location, placed === keyOf(m)), p = segments(c).parts, text = k >= 0 ? `${p[k].mark} ${p[k].text}`.trim() : '', what = k === -2 ? '카드 발동' : p.length > 1 && k >= 0 ? `${p[k].mark} 효과 발동` : '효과 발동';
        links.push({ code: m.code, player: m.triggering_controller, fx: k, desc: m.description, at: { controller: m.controller, location: m.location, sequence: m.sequence } }); drawLinks(); placed = '';
        log(`${m.chain_size > 1 ? `체인 ${m.chain_size}: ` : ''}${c.name} ${what}`, m.triggering_controller, text); show(m.code, k); aura(m);
        sound(c.t & 2 ? c.t & 0x80000 ? 'fieldspell' : c.t & 0x10000 ? 'quickspell' : 'spell' : c.t & 4 ? c.t & 0x100000 ? 'counter' : 'trap' : m.location === LOC.HAND ? 'handtrap' : m.location === LOC.GY ? 'fromgrave' : 'effect', { pan: side(m.triggering_controller) }); if (m.chain_size > 1) { sound('chain', { rate: 1 + .07 * Math.min(9, m.chain_size), delay: .12 }); mark(m.chain_size, m); }
        if (!quick()) await sleep(360);
        if (!await scene(m.code, m.chain_size > 1 ? `체인 ${m.chain_size}, ${what}` : what, m.triggering_controller, m, text)) await banner(`${c.name} ${what}`, m.triggering_controller, m.code, 1100); break;
      }
      case 72: if (links[m.chain_size - 1]) { const l = links[m.chain_size - 1]; drawLinks(m.chain_size); show(l.code, l.fx); if (links.length > 1) { sound('resolve'); await sleep(420); } } break;
      case MSG.CHAIN_END: links = []; drawLinks(); break;
      case 75: case 76: { const l = links[m.chain_size - 1]; if (l) l.off = true; drawLinks(m.chain_size); log(`${l ? card(l.code).name + '의 ' : ''}효과가 무효가 됨`); sound('negate'); vfx.shake(9); { const z = l && spotOfLink(l); if (z && !quick()) { const [x, y, w] = middle(z); vfx.ring(x, y, w * 2.4, '#cfd6e6', { flat: .8 }); vfx.film('smoke', x, y, w * 4.4, '#8d98b0'); vfx.arcs(x, y, w * 1.2, '#cfd6e6', 7); vfx.slash(x, y, w * 4, .78, '#ffffff'); vfx.slash(x, y, w * 4, -.78, '#ffffff', { wait: .05 }); } } await banner('무효', l ? 1 - l.player : me, 0, 700); break; }
      case 110: {
        const a = before?.p[m.card.controller].m[m.card.sequence], q = m.target?.location && next.p[m.target.controller].m[m.target.sequence];
        log(`${n(a?.code)} 공격: ${m.target?.location ? (q && down(q) && !isMe(m.target.controller) ? '뒷면 몬스터' : n(q?.code)) : '직접 공격'}`, m.card.controller); sound('charge');
        await arrow(m.card, m.target, m.card.controller); break;
      }
      case 111: held = { m, before }; if (msgs.some(x => x.type === MSG.DAMAGE)) await release(msgs, next); break;
      case MSG.DAMAGE: log(`${isMe(m.player) ? '나' : '상대'}: ${m.amount} 데미지`, m.player); sound('damage', { pan: side(m.player), vol: Math.min(1, .55 + m.amount / 4000) }); sound('lp', { delay: .1 }); hurt(m.player, m.amount); cheer(m.player, 'hurt'); if (m.amount >= 1500) cheer(1 - m.player, 'joy'); await rollLp(m.player, -m.amount); if (!state.lp[m.player]) { await knockout(m.player); if (!quick() && $('cine').value !== 'off') await fall({ low: isMe(m.player), from: before?.lp[m.player] ?? m.amount }); } else await sleep(180); break;
      case MSG.RECOVER: log(`${isMe(m.player) ? '나' : '상대'}: LP ${m.amount} 회복`, m.player); sound('heal'); { const [x, y, w] = middle($(isMe(m.player) ? 'life0' : 'life1').querySelector('.face')); if (!quick()) { vfx.film('rise', x, y + w * .5, w * 3.4, '#6be0a0', { ay: .88 }); vfx.motes(x, y, w, 20, '#9ff5bd'); } } await rollLp(m.player, m.amount); break;
      case MSG.PAY: sound('lp'); await rollLp(m.player, -m.amount); log(`${isMe(m.player) ? '나' : '상대'}: LP ${m.amount} 지불`, m.player); break;
      case 30: case 31: case 42: if (m.cards.length && (m.type !== 31 || m.cards.some(c => !isMe(c.controller)) || !isMe(m.player))) {
        const p = m.cards[0].controller; log(`공개: ${m.cards.map(c => n(c.code)).join(', ')}`, p); if (!isMe(p)) await banner('공개: ' + m.cards.map(c => n(c.code)).join(', '), p, m.cards[0].code, 1100); } break;
      case 50: if (m.to.location === LOC.S && m.to.position & 5) placed = keyOf(m.to); if (m.to.location === LOC.GY && m.from.location !== LOC.GY && m.card) log(`${n(m.card)} → 묘지`, m.from.controller);
        else if (m.to.location === LOC.BAN && m.card && !(m.to.position & 10)) log(`${n(m.card)} → 제외`, m.from.controller); break;
      case 83: m.cards.forEach(flash); await sleep(350); break;
      case 130: sound('coin'); await banner(`코인: ${m.results.map(r => r ? '앞면' : '뒷면').join(', ')}`, m.player, 0, 1000); log(`코인: ${m.results.map(r => r ? '앞' : '뒤').join(', ')}`, m.player); break;
      case 131: sound('dice'); await banner(`주사위: ${m.results.join(', ')}`, m.player, 0, 1000); log(`주사위: ${m.results.join(', ')}`, m.player); break;
      case MSG.WIN: endReason = m.reason; break;
    }
  }
}
let endReason = 0;
// LP가 0이 되면 초상이 깨지고 빛을 잃음
async function knockout(p) {
  if (quick()) return; const e = $(isMe(p) ? 'life0' : 'life1'), h = e.querySelector('.face'), [x, y, w] = middle(h); sound('destroy', { rate: .8 }); vfx.shake(12, 500); vfx.film('burst', x, y, w * 6, '#ff5a3c', { life: 1 }); vfx.film('smoke', x, y, w * 5, '#ff5a3c', { life: 1.4, wait: .1 }); vfx.flare(x, y, w * 6, '#ffd27a'); vfx.ring(x, y, w * 3, '#ff8a5c', { flat: 1 }); vfx.debris(x, y, 18, '#ff8a5c'); vfx.sparks(x, y, 60, '#ff8a5c', { speed: 800 }); e.classList.add('ko'); await sleep(900);
}
function hurt(p, amount) { if (quick()) return; const e = $(isMe(p) ? 'life0' : 'life1'); e.animate([{ transform: 'translateX(12px)', filter: 'brightness(2.4)' }, { transform: 'translateX(-9px)' }, { transform: 'translateX(5px)' }, { transform: 'none', filter: 'none' }], { duration: 340 }); const [x, y] = middle(e); const w = Math.min(260, 110 + amount * .05); vfx.film('burst', x, y, w * 1.7, '#ff5a3c', { life: .7, rot: amount }); vfx.flare(x, y, w * 1.4, '#ff8a5c', { life: .35 }); vfx.sparks(x, y, 40, '#ff5a3c', { speed: 620 }); if (isMe(p)) vfx.flashScreen('#c01808', 420, Math.min(.5, .15 + amount / 6000)); }
// ---------- 시작과 끝 ----------
function setup(text, title, again = '다시 듀얼') {
  $('setup').hidden = false; $('setup').classList.remove('wait', 'won'); $('setupmsg').textContent = text; if (title) $('result').textContent = title; $('go').textContent = again; hush(900);
}
// 장면을 넘기려고 두드리던 손가락이 새로 뜬 단추를 누르지 않게 잠깐 잠금. 잠긴 동안 또 두드리면 그만큼 더 잠금
let locked = 0, unlock = 0; function hush(ms) { locked = performance.now() + ms; $('setup').classList.add('locked'); clearTimeout(unlock); unlock = setTimeout(() => $('setup').classList.remove('locked'), ms); }
$('setup').addEventListener('pointerdown', () => { if (performance.now() < locked) hush(650); }, true);
$('setup').addEventListener('click', e => { if (performance.now() < locked) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
// ---------- 하던 듀얼 이어 하기 ----------
// 고른 답을 차례로 적어 두었다가, 화면이 다시 열리면 같은 답을 넣어 그 자리까지 되돌림
const TAPE = 'unfinished', big = (k, v) => typeof v === 'bigint' ? { $n: String(v) } : v, unbig = (k, v) => v?.$n ? BigInt(v.$n) : v; let record = null;
const jot = () => { try { record ? localStorage.setItem(TAPE, JSON.stringify(record, big)) : localStorage.removeItem(TAPE); } catch {} };
function unfinished() { try { const r = JSON.parse(localStorage.getItem(TAPE), unbig); return r?.v === 1 && r.seed && Date.now() - r.at < 3 * 864e5 ? r : null; } catch { return null; } }
function shuffle(a) { const r = new Uint32Array(1); for (let i = a.length - 1; i > 0; i--) { crypto.getRandomValues(r); const j = r[0] % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
// ---------- 메이트 ----------
const pals = [null, null];
function callMates() {
  const mineId = bag?.mate && MATES[bag.mate] && hasMate(bag, bag.mate) ? bag.mate : '', rest = Object.keys(MATES).filter(k => k !== mineId); $('mates').replaceChildren(); pals[0] = pals[1] = null;
  if (mineId) { pals[0] = mate(mineId); pals[0].classList.add('my'); $('mates').append(pals[0]); }
  pals[1] = mate(rest[[...chosen[1].key].reduce((n, c) => n + c.charCodeAt(0), 0) % rest.length]); pals[1].classList.add('your'); $('mates').append(pals[1]);   // 상대의 메이트는 덱에 따라 정해짐
}
const cheer = (p, what) => pals[isMe(p) ? 0 : 1]?.play(what);
try { $('showmate').checked = localStorage.getItem('mates') !== '0'; } catch {}
const seeMates = () => $('mates').classList.toggle('off', !$('showmate').checked); seeMates(); $('showmate').onchange = () => { seeMates(); try { localStorage.setItem('mates', $('showmate').checked ? '1' : '0'); } catch {} };
const chosen = [null, null]; let giveUp = () => {};
// 끝난 듀얼을 미션과 전적에 더하고, 새로 이룬 것을 결과 화면에 보여 줌
// 내 LP가 바닥나면 화면 가장자리가 붉게 뛰고 심장 소리가 남
let beat = 0, lastStar = [0, 0];
function perilous(end) { const on = !end && live && state && state.lp[me] > 0 && state.lp[me] <= 1000; document.body.classList.toggle('peril', !!on); if (on && !beat && !quick()) beat = setInterval(() => sound('heart', { vol: .42 }), 1700); else if (!on && beat) { clearInterval(beat); beat = 0; } }
async function gains(result) {
  const box = $('gains'); box.replaceChildren();
  try {
    const save = await purse(true), news = settle(save, result); await keep(save); if (!news.length) return;
    for (const n of news.slice(0, 6)) { const r = el('li'); r.append(el('small', '', n.kind), el('b', '', n.name + (n.title ? ` (칭호 "${n.title}")` : '')), gem(n.gems)); box.append(r); }
    if (news.length > 6) box.append(el('li', 'more', `그 밖에 ${news.length - 6}개`));
    const sum = el('li', 'sum'); sum.append(el('b', '', '가진 다이아'), gem(save.gems)); box.append(sum); return true;
  } catch (e) { box.append(el('li', 'more', '미션 기록을 저장하지 못했습니다: ' + e.message)); }
}
// 코인 토스: 이긴 쪽이 선공과 후공을 고름. 0이면 내가 선공
async function toss(decks) {
  const win = crypto.getRandomValues(new Uint8Array(1))[0] < 128; $('setup').hidden = true;
  const empty = d => ({ hand: [], m: [], s: [], gy: [], ban: [], ex: d.extra.map(code => ({ code, position: 10 })), deck: d.main.length });
  sound('coin'); me = 0; state = { lp: [8000, 8000], turn: 0, active: 0, phase: 0, chain: [], p: [empty(decks[0]), empty(decks[1])] }; render(); state = null;   // 카드를 나누기 전의 빈 필드
  await banner(win ? '코인 토스: 앞면' : '코인 토스: 뒷면', win ? 0 : 1, 0, 900);
  if (!win) { await banner('상대가 선공을 골랐습니다', 1, 0, 900); return 1; }
  return new Promise(done => {
    const box = $('sheet'), row = el('div', 'row'); box.className = '';
    for (const [name, v] of [['선공', 0], ['후공', 1]]) { const b = el('button', 'btn main primary', name); b.onclick = () => { box.hidden = true; done(v); }; row.append(b); }
    box.replaceChildren(el('h3', '', '코인 토스에서 이겼습니다. 순서를 고르세요'), row); box.hidden = false; row.firstChild.focus();
  });
}
async function deck(i) {
  const d = chosen[i]; if (!d) throw new Error(i ? '상대 덱을 고르세요' : '내 덱을 고르세요');
  if (d.problems.length) throw new Error(`"${d.name}" 덱: ${d.problems[0]}`);   // 마스터 듀얼과 같은 덱 규칙과 금제
  const cardsIn = await getDeck(d.key);
  return { main: shuffle(cardsIn.main.map(c => c.id)), extra: cardsIn.extra.map(c => c.id) };
}
$('form').onsubmit = e => { e.preventDefault(); begin(); };
async function begin(past = null) {
  try {
    const [mine, foe] = past?.decks ?? [await deck(0), await deck(1)]; record = null; if (!past) jot(); try { sessionStorage.removeItem('ended'); } catch {}
    $('setup').hidden = false; $('setup').classList.add('wait'); $('result').textContent = past ? '이어서' : '듀얼'; $('setupmsg').textContent = `${chosen[0].name} 대 ${chosen[1].name}`;
    $('who0').textContent = chosen[0].name; if (bag?.title) $('who0').prepend(el('small', '', bag.title));  $('who1').textContent = chosen[1].name;
    foeDeck = [...foe.main, ...foe.extra].sort((a, b) => (card(a).t & 7) - (card(b).t & 7) || card(a).name.localeCompare(card(b).name));
    let turnPick = ''; try { turnPick = localStorage.getItem('first') ?? ''; } catch {}
    turnPick = want.get('first') ?? turnPick;
    worker?.terminate(); worker = null; state = ask = viewing = null; off = 0; $('sheet').hidden = $('left').hidden = true;
    me = past ? past.me : turnPick === '' ? await toss([mine, foe]) : +turnPick;   // 엔진에서는 0번이 선공
    worker = new Worker('/card-arena/web/worker.js', { type: 'module' });
    state = ask = viewing = null; picked = []; zonesPicked = []; off = 0; links = []; drawLinks(); held = null; for (const i of [0, 1]) $('life' + i).classList.remove('ko'); live = true; lastStar = [0, 0]; mend(); clearStorm(); const theme = Math.random() < .5 ? 'duel' : 'duel2'; played = new Set(); endReason = 0; $('log').replaceChildren(); $('sheet').hidden = $('left').hidden = true;
    const levelNow = past ? past.level : $('level').value, w = worker, counter = tally(me, card); let quit = false, caught = !past; giveUp = () => { quit = true; }; $('gains').replaceChildren(); if (!past) sound('start', { vol: .8 }); music(theme); ambience(FIELDS[field] ? AMBIENT[field] ?? field : '');
    w.onerror = () => setup('엔진을 시작하지 못했습니다. 브라우저를 최신으로 올린 뒤 다시 열어 주세요.');
    w.onmessage = async ({ data }) => {
      if (w !== worker) return;
      if (data.kind === 'seed') { record = { v: 1, seed: data.seed, decks: [mine, foe], me, level: levelNow, keys: chosen.map(d => d.key), names: chosen.map(d => d.name), tape: past?.tape ?? [], at: Date.now(), turn: 0, lp: [8000, 8000], tries: (past?.tries ?? 0) + (past ? 1 : 0) }; jot(); }
      else if (data.kind === 'taped') { if (record) { record.tape.push(data.answer); record.at = Date.now(); record.turn = state?.turn ?? 0; if (state) record.lp = [state.lp[me], state.lp[1 - me]]; record.tries = 0; jot(); } }
      else if (data.kind === 'live') { caught = true; state = data.state; $('setup').hidden = true; render(); log('하던 듀얼을 이어서 합니다'); perilous(); }
      else if (data.kind === 'frame' && data.past) { counter.see(data); state = data.state; for (const m of data.msgs) { if (m.type === 56) off = m.field_mask; if (m.type === 5) endReason = m.reason ?? endReason; } }
      else if (data.kind === 'frame') { $('setup').hidden = true; counter.see(data); { const [a, b] = [data.state.lp[me], data.state.lp[1 - me]]; if (a <= 2000) music('danger'); else if (b <= 2000) music('chance'); else if (Math.min(a, b) > 2600) music(theme); } await play(data); perilous(); if (w === worker) w.postMessage({ kind: 'ack' }); }
      else if (data.kind === 'ask') { await release(); ask = data; picked = []; zonesPicked = []; render(); sheet(); }
      else if (data.kind === 'think') { clearTimeout(w.wait); w.wait = setTimeout(() => { if (w === worker && live && !ask) { const s = $('flow').querySelector('span'); if (s) s.textContent = '상대가 생각하는 중...'; } }, 350); }
      else if (data.kind === 'thought') clearTimeout(w.wait);
      else if (data.kind === 'rewind') { if (record) { record.tape.length = Math.min(record.tape.length, data.n); jot(); } } if (data.kind === 'rewind') log('듀얼 엔진에 문제가 생겨 조금 전 메인 페이즈로 되돌렸습니다');
      else if (data.kind === 'log') console.warn(data.text);
      else if (data.kind === 'load') $('setupmsg').textContent = data.all ? `이 덱의 카드 효과 받는 중 ${data.done}/${data.all}` : `${chosen[0].name} 대 ${chosen[1].name}`;
      else if (data.kind === 'end') {
        record = null; jot(); await release(); live = false; for (const d of document.querySelectorAll('dialog.zoom[open]')) d.close(); const win = data.winner === me, text = data.winner > 1 ? '무승부입니다' : win ? '승리했습니다!' : '패배했습니다';
        log(text); const title = text.replace('했습니다', '').replace('!', '').replace('입니다', ''), why = `${data.turn}턴, ${WIN_REASON[endReason] ?? '카드의 효과'}`; try { sessionStorage.setItem('ended', JSON.stringify({ title, why, win })); } catch {}
        const news = await gains(counter.end({ winner: data.winner, level: +levelNow, deck: { key: chosen[0].key, name: chosen[0].name, own: chosen[0].src === 'mine' }, reason: endReason, quit })); links = []; drawLinks(); render(); perilous(true); ambience(''); music('', .8); sound(win ? 'win' : 'lose'); if (data.winner < 2) { cheer(data.winner, 'joy'); cheer(1 - data.winner, 'hurt'); } if (!caught) {} else if (data.winner > 1 || $('cine').value === 'off' || quick() || still.matches) await banner(text, win ? me : 1 - me, 0, 1600); else { const star = card(lastStar[0] || chosen[0].cover?.[0]); await curtain({ win, card: star.id ? frame(star) : null, tone: tone(star), pace: pace() }); } music(win ? 'victory' : 'defeat', 2); if (news) setTimeout(() => sound('reward'), 400); setup(why, title); $('setup').classList.toggle('won', win);
      } else if (data.kind === 'error') { live = false; record = null; jot(); setup(data.text, '중단됨'); }
    };
    w.postMessage({ kind: 'mode', mode: $('mode').value });
    w.postMessage({ kind: 'start', seed: past?.seed, tape: past?.tape, level: +levelNow, me, decks: me === 0 ? [mine, foe] : [foe, mine] });
  } catch (err) { setup(err.message, '시작할 수 없습니다'); }
}
$('style').append(styleSelect());
// ---------- 필드 배경 ----------
function dim() { $('bg').style.setProperty('--dim-bg', $('bgdim').value / 100); }
// 덱마다 고른 필드를 기억. 고르지 않으면 덱의 주 속성에 맞는 필드
let mineFields = [], picks = {}, field;
try { picks = JSON.parse(localStorage.getItem('fields') ?? '{}'); } catch {}
const deckKey = () => chosen[0]?.key ?? '';
const autoField = () => BY_ATTR[chosen[0]?.attr] ?? 'stars';
function setField(name) {
  if (name) picks[deckKey()] = name; else delete picks[deckKey()];
  try { localStorage.setItem('fields', JSON.stringify(picks)); } catch {} drawFields();
}
tall.addEventListener('change', () => { $('floor').dataset.name = ''; drawFields(); });
const thumbs = Object.fromEntries(Object.keys(FIELDS).map(k => [k, fieldImage(k, true)]));
const ownUrl = name => `url("${own.field[name]}")`;
function drawFields() {
  const pick = picks[deckKey()], valid = pick && (FIELDS[pick] || pick.startsWith('own:') && mineFields.includes(pick.slice(4)));
  field = valid ? pick : autoField();
  const own = field.startsWith('own:') ? field.slice(4) : '';
  $('bg').classList.toggle('on', !!own); $('table').classList.toggle('has-bg', !!own); $('bgdim').disabled = $('bgreset').disabled = !own;
  if (own) { $('bg').style.backgroundImage = ownUrl(own); air(''); $('floor').dataset.name = ''; }
  else if ($('floor').dataset.name !== field) { $('floor').dataset.name = field; $('floor').style.backgroundImage = fieldImage(field); air(field); if (live) ambience(AMBIENT[field] ?? field); }
  const list = [['', `자동: ${FIELDS[autoField()]}`, thumbs[autoField()]], ...Object.entries(FIELDS).map(([k, n]) => [k, n, thumbs[k]]), ...mineFields.map(n => ['own:' + n, n.replace(/\.\w+$/, ''), ownUrl(n)])];
  $('fields').replaceChildren(...list.map(([k, name, image]) => {
    const b = el('button'); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', valid ? k === pick : k === '');
    b.style.backgroundImage = image; b.append(el('span', '', name)); b.onclick = () => setField(k); return b;
  }));
  $('fieldfor').textContent = chosen[0] ? `"${chosen[0].name}" 덱으로 듀얼할 때 쓸 필드입니다.` : '';
}
try { $('zonename').checked = localStorage.getItem('zonename') !== '0'; } catch {}
const names = () => $('table').classList.toggle('no-names', !$('zonename').checked);
names(); $('zonename').onchange = () => { names(); try { localStorage.setItem('zonename', $('zonename').checked ? '1' : '0'); } catch {} };
async function loadFields() { mineFields = await (await fetch('/api/fields')).json(); drawFields(); }
try { $('bgdim').value = localStorage.getItem('bgdim') ?? 40; } catch {}
dim();
$('bgdim').oninput = () => { dim(); try { localStorage.setItem('bgdim', $('bgdim').value); } catch {} };
$('bgfile').onchange = async e => {
  const files = [...e.target.files]; e.target.value = ''; $('bgmsg').textContent = '';
  for (const file of files) try {
    if (file.size > 30e6) throw new Error(`${file.name}: 30MB 이하의 이미지를 골라 주세요`);
    const r = await fetch('/api/fields?name=' + encodeURIComponent(file.name.replace(/\.\w+$/, '')), { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: file }), d = await r.json();
    if (!r.ok) throw new Error(d.error);
    await loadFields(); setField('own:' + d.name);
  } catch (err) { $('bgmsg').textContent = err.message; }
};
$('bgreset').onclick = async () => { if (!await confirmBox(`"${field.slice(4).replace(/\.\w+$/, '')}" 필드 이미지를 지울까요?`, '이 이미지를 쓰는 덱은 자동 필드로 돌아갑니다. 이미지 파일도 지워집니다.', '이미지 지우기')) return; await fetch('/api/fields?name=' + encodeURIComponent(field.slice(4)), { method: 'DELETE' }); setField(''); loadFields(); };
// ---------- 준비 ----------
$('logopen').onclick = () => { $('log').hidden = !$('log').hidden; $('logopen').setAttribute('aria-expanded', !$('log').hidden); $('log').scrollTop = 1e6; };
for (const [id, k] of [['volfx', 'fx'], ['volamb', 'amb'], ['volmus', 'mus']]) { $(id).value = volume[k] * 100; $(id).oninput = () => { setVolume(k, $(id).value / 100); if (k === 'fx') sound('summon'); }; }
// 체인 확인: 설정 창과 필드 위의 단추가 같은 값을 가리킴
const MODES = { auto: '자동', on: '항상', off: '끄기' }; try { const m = localStorage.getItem('chain'); if (MODES[m]) $('mode').value = m; } catch {}
function setMode(m, say) { $('mode').value = m; $('chainmode').replaceChildren('체인 ', el('b', '', MODES[m])); $('chainmode').dataset.mode = m; $('chainmode').setAttribute('aria-label', `체인 확인: ${MODES[m]}. 누르면 바뀜`); worker?.postMessage({ kind: 'mode', mode: m }); try { localStorage.setItem('chain', m); } catch {} if (say) toast({ auto: '체인 자동: 상대가 움직일 때와 각 페이즈에 한 번씩 물어봅니다', on: '체인 항상: 발동할 기회가 있을 때마다 물어봅니다', off: '체인 끄기: 내 카드의 유발 효과만 물어봅니다' }[m]); }
let toasting; function toast(text) { const t = $('toast'); t.textContent = text; t.classList.add('on'); clearTimeout(toasting); toasting = setTimeout(() => t.classList.remove('on'), 2600); }
$('mode').onchange = () => setMode($('mode').value); $('chainmode').onclick = () => setMode({ auto: 'on', on: 'off', off: 'auto' }[$('mode').value], true); setMode($('mode').value);
$('setopen').onclick = () => $('settings').showModal(); $('setclose').onclick = () => $('settings').close();

$('settings').onclick = e => { if (e.target === $('settings')) $('settings').close(); };
// 홈에서 '듀얼'을 눌렀을 때만 새 판. 화면이 저절로 다시 열렸으면 하던 듀얼이나 방금 끝난 결과를 보여 줌
const want = new URLSearchParams(location.search), stored = k => { try { const v = sessionStorage.getItem(k); return v; } catch { return null; } }, pressed = !!stored('go') || want.has('me'), rest = pressed ? null : unfinished(), last = rest?.keys ?? match(); try { sessionStorage.removeItem('go'); } catch {}
$('setup').classList.add('wait'); cards = await cardMap();
const decks = (await library()).decks;
[want.get('me') ?? last[0] ?? 'preset:푸른 눈', want.get('foe') ?? last[1] ?? 'preset:블랙 매지션'].forEach((k, i) => chosen[i] = decks.find(d => d.key === k) ?? (rest ? { key: k, name: rest.names[i], attr: 32, cover: [], problems: [], src: '' } : decks.find(d => d.key === ['preset:푸른 눈', 'preset:블랙 매지션'][i]) ?? decks[0]));   // 지운 덱이 남아 있으면 기본 덱으로
hue = chosen.map(d => d?.attr || 32); const picksOf = await sleeves(); backs = chosen.map((d, i) => sleeveUrl(picksOf.picks[d?.key], hue[i], i === 1 && !picksOf.picks[d?.key] && hue[0] === hue[1]));
document.body.dataset.attr = hue[0]; paint($('life0'), 0); paint($('life1'), 1);
for (const [i, n] of [[0, '--log-me'], [1, '--log-foe']]) { document.body.style.setProperty(n, i && hue[0] === hue[1] ? '#e8ded0' : getComputedStyle($('life' + i)).getPropertyValue('--tint')); $('life' + i).style.setProperty('--sleeve', backs[i]); const url = artOf(card(chosen[i]?.cover?.[0])); lift(url).then(ok => ok && $('life' + i).style.setProperty('--face', `url("${url}")`)); }
callMates(); await loadFields(); document.documentElement.dataset.ready = 1; warm([...chosen.flatMap(d => [KIND[d?.attr]]), 'glass', 'sweep', 'link', 'synchro', 'xyz', 'fusion', ...STORMS, ...Object.values(KIND), 'ritual']); vfx.prepare([...new Set([...hue.map(h => GLOW[h]), '#3fe0c0', '#ff5fb8', '#ff5a3c', '#f3e6cf', '#cbb89a', '#ffffff', '#ffd27a'].filter(Boolean))]);
{ const ended = !pressed && !rest && JSON.parse(stored('ended') ?? 'null');
  if (rest && rest.tries < 2) begin(rest); else if (rest) { setup(`${rest.names[0]} 대 ${rest.names[1]}${rest.turn ? `, ${rest.turn}턴` : ''}`, '하던 듀얼', '새로 시작'); const b = el('button', 'btn main', '이어서 하기'); b.type = 'button'; $('go').classList.remove('main'); b.onclick = () => { b.remove(); $('go').classList.add('main'); begin(rest); }; $('go').before(b); }
  else if (ended) { $('gains').replaceChildren(); setup(ended.why, ended.title); $('setup').classList.toggle('won', ended.win); } else begin(); }
