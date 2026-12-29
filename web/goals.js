// 미션, 도전과제, 다이아, 상점의 규칙. 화면과 상관없는 계산만 있음
export const DAILY = 50, DAILY_ALL = 50, WEEKLY = 150;
export const LEVELS = ['초급', '중급', '상급', '최상급'];

// 상점에서 다이아로 사는 것. 처음부터 있던 슬리브와 필드는 그대로 무료
export const SHOP = [
  { id: 'sleeve:snow', name: '은빛 눈꽃', price: 300 }, { id: 'sleeve:maple', name: '단풍 홍엽', price: 300 }, { id: 'sleeve:scale', name: '비취 비늘', price: 400 },
  { id: 'sleeve:gate', name: '천상의 문', price: 500 }, { id: 'sleeve:eclipse', name: '일식', price: 600 },
  { id: 'mate:toad', name: '금두꺼비', price: 700 }, { id: 'mate:wisp', name: '도깨비불', price: 900 }, { id: 'mate:drake', name: '아기 용', price: 1200 },
  { id: 'field:frost', name: '서리 왕좌', price: 800 }, { id: 'field:dunes', name: '태양의 유적', price: 800 }, { id: 'field:blossom', name: '벚꽃 물가', price: 1000 }, { id: 'field:neon', name: '한밤의 회로', price: 1200 },
];
export const priceOf = id => SHOP.find(x => x.id === id);

// 한 판에서 세는 것. [이름, 단위]
const WHAT = {
  win: ['듀얼에서 이기기', '번'], play: ['듀얼 끝까지 하기', '번'], hard: ['상급 이상의 상대에게 이기기', '번'], fusion: ['융합 소환하기', '번'], synchro: ['싱크로 소환하기', '번'], xyz: ['엑시즈 소환하기', '번'], link: ['링크 소환하기', '번'],
  ritual: ['의식 소환하기', '번'], extra: ['엑스트라 덱에서 특수 소환하기', '번'], special: ['몬스터를 특수 소환하기', '번'], spell: ['마법 카드 발동하기', '번'], trap: ['함정 카드 발동하기', '번'], effect: ['몬스터 효과 발동하기', '번'],
  destroy: ['상대 카드 파괴하기', '장'], damage: ['상대에게 데미지 주기', ''], direct: ['직접 공격하기', '번'], battle: ['공격하기', '번'], chain: ['체인 2 이상으로 발동하기', '번'], negate: ['상대의 효과를 무효로 하기', '번'], heal: ['LP 회복하기', ''],
};
const KIND = new Set(['fusion', 'synchro', 'xyz', 'link', 'ritual']);
const DAY = [['win', 1], ['win', 2], ['play', 2], ['play', 3], ['hard', 1], ['fusion', 2], ['synchro', 2], ['xyz', 2], ['link', 3], ['extra', 4], ['special', 8], ['spell', 6], ['trap', 3], ['effect', 8], ['destroy', 6], ['damage', 8000], ['direct', 3], ['battle', 6], ['chain', 3]];
const WEEK = [['win', 7], ['play', 12], ['hard', 4], ['extra', 35], ['special', 80], ['spell', 60], ['trap', 20], ['effect', 80], ['destroy', 60], ['damage', 100000], ['direct', 20], ['chain', 30], ['negate', 5]];
export const missionText = m => { const [t, u] = WHAT[m.k]; return `${t.replace(/기$/, '기')} ${m.n.toLocaleString()}${u}`; };

// 도전과제: [번호, 이름, 설명, 다이아, 지금 값, 목표, 칭호]
const s = f => ({ stats }) => f(stats);
export const FEATS = [
  ['first', '첫 승리', '듀얼에서 처음으로 이기기', 50, s(x => x.win), 1, '새내기 듀얼리스트'],
  ['win10', '열 번의 승리', '10번 이기기', 100, s(x => x.win), 10],
  ['win50', '숙련된 손놀림', '50번 이기기', 300, s(x => x.win), 50, '숙련된 듀얼리스트'],
  ['win200', '백전노장', '200번 이기기', 800, s(x => x.win), 200, '백전노장'],
  ['lv2', '상급자를 꺾다', '상급 상대에게 이기기', 100, s(x => x.lv2 ?? 0), 1],
  ['lv3', '정점에 서다', '최상급 상대에게 이기기', 200, s(x => x.lv3 ?? 0), 1, '정점의 듀얼리스트'],
  ['lv3x10', '왕좌의 주인', '최상급 상대에게 10번 이기기', 600, s(x => x.lv3 ?? 0), 10, '왕좌의 주인'],
  ['streak3', '연승 행진', '3번 연달아 이기기', 100, s(x => x.best), 3],
  ['streak7', '멈추지 않는 질주', '7번 연달아 이기기', 300, s(x => x.best), 7, '질주하는 자'],
  ['close', '벼랑 끝의 승리', '내 LP가 1000 이하인 채로 이기기', 150, s(x => x.close ?? 0), 1, '벼랑 끝의 승부사'],
  ['back', '대역전', '상대보다 LP가 5000 넘게 뒤졌던 듀얼에서 이기기', 200, s(x => x.back ?? 0), 1, '역전의 명수'],
  ['perfect', '흠집 하나 없이', 'LP를 잃지 않고 이기기', 150, s(x => x.perfect ?? 0), 1],
  ['fast', '전광석화', '5턴 안에 이기기', 100, s(x => x.fast ?? 0), 1, '전광석화'],
  ['long', '끈질긴 승부', '20턴 넘게 이어진 듀얼에서 이기기', 150, s(x => x.long ?? 0), 1],
  ['hit3', '묵직한 일격', '한 번에 3000 데미지 주기', 50, s(x => x.maxHit), 3000],
  ['hit5', '파멸의 일격', '한 번에 5000 데미지 주기', 200, s(x => x.maxHit), 5000, '파멸을 부르는 자'],
  ['effectwin', '칼을 뽑지 않고', '전투가 아닌 효과 데미지로 끝내기', 150, s(x => x.burn ?? 0), 1, '불씨를 다루는 자'],
  ['deckout', '마지막 한 장까지', '상대의 덱이 떨어져서 이기기', 200, s(x => x.deckout ?? 0), 1],
  ['chain4', '얽히는 사슬', '체인 4 이상 쌓기', 100, s(x => x.maxChain), 4],
  ['chain6', '사슬의 대가', '체인 6 이상 쌓기', 300, s(x => x.maxChain), 6, '사슬의 대가'],
  ['fusion', '융합의 길', '융합 소환 30번', 200, s(x => x.fusion), 30, '융합술사'],
  ['synchro', '동조의 길', '싱크로 소환 30번', 200, s(x => x.synchro), 30, '싱크로 조율사'],
  ['xyz', '겹침의 길', '엑시즈 소환 30번', 200, s(x => x.xyz), 30, '엑시즈 지휘자'],
  ['link', '연결의 길', '링크 소환 50번', 200, s(x => x.link), 50, '링크 설계자'],
  ['ritual', '강림의 길', '의식 소환 15번', 200, s(x => x.ritual), 15, '의식의 집행자'],
  ['every', '모든 길을 걷다', '융합, 싱크로, 엑시즈, 링크, 의식 소환을 한 번씩 하기', 200, s(x => ['fusion', 'synchro', 'xyz', 'link', 'ritual'].filter(k => x[k]).length), 5, '만능 듀얼리스트'],
  ['negate', '허락하지 않는다', '상대의 효과를 30번 무효로 하기', 200, s(x => x.negate), 30, '침묵의 파수꾼'],
  ['destroy', '남김없이', '상대 카드를 300장 파괴하기', 300, s(x => x.destroy), 300],
  ['damage', '백만의 상처', '데미지를 모두 합쳐 1,000,000 주기', 800, s(x => x.damage), 1000000, '백만의 일격'],
  ['decks5', '여러 얼굴', '서로 다른 덱 5개로 이기기', 150, s(x => Object.values(x.decks).filter(d => d.w).length), 5],
  ['decks20', '덱 수집가', '서로 다른 덱 20개로 이기기', 500, s(x => Object.values(x.decks).filter(d => d.w).length), 20, '덱 수집가'],
  ['own', '내 손으로', '직접 만든 덱으로 이기기', 100, s(x => x.own ?? 0), 1, '덱 장인'],
].map(([id, name, text, gems, now, goal, title]) => ({ id, name, text, gems, now, goal, title }));
export const titlesOf = save => FEATS.filter(f => f.title && save.got[f.id]).map(f => f.title);

const COUNTS = ['win', 'play', 'hard', 'fusion', 'synchro', 'xyz', 'link', 'ritual', 'extra', 'special', 'spell', 'trap', 'effect', 'destroy', 'damage', 'direct', 'battle', 'chain', 'negate', 'heal'];
// 저장된 것을 읽어 빠진 곳을 채움. 망가진 파일이어도 새로 시작할 수 있게
export function open(raw, date = new Date()) {
  const r = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}, num = v => Number.isFinite(v) && v > 0 ? Math.floor(v) : 0, st = r.stats && typeof r.stats === 'object' ? r.stats : {};
  const save = { gems: num(r.gems), got: r.got && typeof r.got === 'object' ? r.got : {}, owned: Array.isArray(r.owned) ? r.owned.filter(priceOf) : [], title: typeof r.title === 'string' ? r.title : '', mate: typeof r.mate === 'string' ? r.mate : 'rabbit', day: r.day ?? null, week: r.week ?? null,
    stats: { ...st, maxHit: num(st.maxHit), maxChain: num(st.maxChain), streak: num(st.streak), best: num(st.best), lost: num(st.lost), decks: st.decks && typeof st.decks === 'object' ? st.decks : {}, levels: st.levels && typeof st.levels === 'object' ? st.levels : {} } };
  for (const k of COUNTS) save.stats[k] = num(st[k]);
  return renew(save, date);
}
const pad = n => String(n).padStart(2, '0');
export const dayOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const weekOf = d => { const m = new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7); return dayOf(m); };   // 월요일에 바뀜
function dice(text) { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ h >>> 15, 2246822507) + 0x9e3779b9 | 0; return ((h ^ h >>> 13) >>> 0) / 4294967296; }; }
function draw(pool, seed, count, avoid = []) {
  const r = dice(seed), out = [], left = pool.filter(([k]) => !avoid.includes(k));
  while (out.length < count && left.length) {
    const [k, n] = left.splice(Math.floor(r() * left.length), 1)[0];
    // 같은 일이나, 특정 소환법이 필요한 미션이 겹치지 않게
    if ([...avoid, ...out.map(m => m.k)].some(x => x === k || KIND.has(x) && KIND.has(k))) continue;
    out.push({ k, n, v: 0 });
  }
  return out;
}
const sound = (x, date, count) => x && x.date === date && Array.isArray(x.list) && x.list.length === count && x.list.every(m => WHAT[m?.k] && m.n > 0 && Number.isFinite(m.v));
export function renew(save, date = new Date()) {
  const d = dayOf(date), w = weekOf(date);
  if (!sound(save.day, d, 3)) save.day = { date: d, list: draw(DAY, 'day' + d, 3), swapped: false, all: false };
  if (!sound(save.week, w, 3)) save.week = { date: w, list: draw(WEEK, 'week' + w, 3) };
  return save;
}
// 하루에 한 번, 마음에 들지 않는 일일 미션을 바꿈
export function swap(save, i) {
  const m = save.day.list[i]; if (save.day.swapped || !m || m.v >= m.n) return false;
  const got = draw(DAY, 'swap' + save.day.date + i, 1, save.day.list.map(x => x.k))[0]; if (!got) return false;
  save.day.list[i] = got; save.day.swapped = true; return true;
}
// 달토끼는 처음부터 함께함
export const hasMate = (save, id) => id === 'rabbit' || save.owned.includes('mate:' + id);
export function buy(save, id) {
  const x = priceOf(id); if (!x || save.owned.includes(id) || save.gems < x.price) return false;
  save.gems -= x.price; save.owned.push(id); return true;
}

// ---------- 한 판을 지켜보며 세기 ----------
export function watch(me, cardOf) {
  const t = Object.fromEntries(COUNTS.map(k => [k, 0])), foe = 1 - me, links = []; let gap = 0, lost = false, turn = 0, lp = [8000, 8000], lastHurt = '';
  Object.assign(t, { maxHit: 0, maxChain: 0 }); let fight = false;
  return {
    see({ msgs, state }) {
      for (const m of msgs) switch (m.type) {
        case 62: if (m.controller === me) { const c = cardOf(m.code).t; t.special++; const k = c & 0x4000000 ? 'link' : c & 0x800000 ? 'xyz' : c & 0x2000 ? 'synchro' : c & 0x40 ? 'fusion' : c & 0x80 ? 'ritual' : ''; if (k && m.position & 5) { t[k]++; if (k !== 'ritual') t.extra++; } } break;
        case 70: {
          links.push(m.triggering_controller); if (m.triggering_controller !== me) break;
          const c = cardOf(m.code).t; t[c & 2 ? 'spell' : c & 4 ? 'trap' : 'effect']++; if (m.chain_size > 1) t.chain++; t.maxChain = Math.max(t.maxChain, m.chain_size); break;
        }
        case 74: links.length = 0; break;
        case 75: case 76: if (links[m.chain_size - 1] === foe) t.negate++; break;
        case 50: if (m.reason & 1 && m.from.controller === foe && m.from.location & 12) t.destroy++; break;
        case 110: if (m.card.controller === me) { t.battle++; if (!m.target?.location) t.direct++; } break;
        case 113: fight = true; break; case 114: fight = false; break;
        case 91: if (m.player === foe) { t.damage += m.amount; t.maxHit = Math.max(t.maxHit, m.amount); lastHurt = fight ? 'battle' : 'effect'; } else lost = true; break;
        case 100: if (m.player === me) lost = true; break;
        case 92: if (m.player === me) t.heal += m.amount; break;
      }
      lp = state.lp; turn = state.turn; gap = Math.max(gap, lp[foe] - lp[me]); if (lp[me] < 8000) lost = true;
    },
    // reason: 엔진이 알려 준 승리 이유 (1: LP 0, 2: 덱 없음)
    end({ winner, level, deck, reason, quit }) {
      const win = winner === me; Object.assign(t, { play: quit ? 0 : 1, win: +win, hard: +(win && level >= 2) });
      return { ...t, level, deck, draw: winner !== 0 && winner !== 1, close: win && lp[me] <= 1000, back: win && gap >= 5000, perfect: win && !lost, fast: win && turn <= 5, long: win && turn > 20, burn: win && lp[foe] <= 0 && lastHurt === 'effect', deckout: win && reason === 2, own: win && !!deck?.own };
    },
  };
}
// 한 판의 결과를 더하고, 새로 이룬 것과 받은 다이아를 돌려줌
export function settle(save, r, date = new Date()) {
  renew(save, date); const st = save.stats, news = [], give = (n, name, kind) => { save.gems += n; news.push({ name, gems: n, kind }); };
  for (const k of COUNTS) st[k] += r[k] ?? 0;
  st.maxHit = Math.max(st.maxHit, r.maxHit); st.maxChain = Math.max(st.maxChain, r.maxChain);
  for (const k of ['close', 'back', 'perfect', 'fast', 'long', 'burn', 'deckout', 'own']) if (r[k]) st[k] = (st[k] ?? 0) + 1;
  if (r.win) { st.streak++; st.best = Math.max(st.best, st.streak); st['lv' + r.level] = (st['lv' + r.level] ?? 0) + 1; } else { st.streak = 0; if (!r.draw) st.lost++; }
  const lv = st.levels[r.level] ??= { w: 0, l: 0 }; if (r.win) lv.w++; else if (!r.draw) lv.l++;
  if (r.deck?.key) { const d = st.decks[r.deck.key] ??= { w: 0, l: 0 }; d.name = r.deck.name; if (r.win) d.w++; else if (!r.draw) d.l++; }
  const step = (list, gems, kind) => { for (const m of list) { if (m.v >= m.n) continue; m.v = Math.min(m.n, m.v + (r[m.k] ?? 0)); if (m.v >= m.n) give(gems, missionText(m), kind); } };
  step(save.day.list, DAILY, '일일 미션'); step(save.week.list, WEEKLY, '주간 미션');
  if (!save.day.all && save.day.list.every(m => m.v >= m.n)) { save.day.all = true; give(DAILY_ALL, '오늘의 미션을 모두 완료', '일일 미션'); }
  for (const f of FEATS) if (!save.got[f.id] && f.now(save) >= f.goal) { save.got[f.id] = dayOf(date); give(f.gems, f.name, '도전과제'); if (f.title) news.at(-1).title = f.title; }
  return news;
}
