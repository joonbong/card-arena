// AI 상대: 엔진이 알려 주는 "할 수 있는 행동" 중에서 고름. 상대(사람)의 패와 뒷면 카드는 보지 않음
import { LOC, MSG, freeZones, sumOK, isXyz, isLink, down, defense } from './duel-core.js';

const GAIN = new Set([506, 509, 508, 510, 518, 527, 573, 529, 534]);            // 좋은 카드를 고를 때
const HIT = new Set([502, 503, 504, 505, 507, 520, 530, 551, 575, 560, 568]);   // 가능하면 상대 카드를 고를 때
const range = n => Array.from({ length: n }, (_, i) => i);
const by = f => (a, b) => f(b) - f(a);

// 요령의 숫자들: AI끼리 수천 판을 둬 보고 더 많이 이긴 값
export const KNACK = { again: 2, each: 4, set: 4, call: 1300, bold: 1000, blind: 1500, gain: 0, weak: 1000, spell: 60, mon: 65, grave: 45, cont: 35, field: 50, respond: 40, idle: 1, flip: 1000, link: 0, sac: 1, early: 0, eq: 0 };
export function createAI(cards, me, matches, knack = {}) {
  const K = { ...KNACK, ...knack };
  let turnKey = '', used, acts, specials, plan = null, repos;
  const info = code => cards.get(code) ?? { t: 0, atk: 0, def: 0, lv: 0, desc: '' };
  const text = code => info(code).desc;
  const value = code => {
    const c = info(code);
    if (!(c.t & 1)) return 1600;
    return Math.max(c.atk, 0) + (c.t & 0x20 ? 500 : 0) + (c.t & 0x4802040 ? 600 : 0);
  };
  const opp = 1 - me;

  // 수읽기용: 이번 턴에 무엇을 몇 번 했는지까지 되돌림
  answer.save = () => ({ turnKey, used: new Map(used), acts, specials, plan, repos: new Set(repos) });
  answer.load = s => { ({ turnKey, acts, specials, plan } = s); used = new Map(s.used); repos = new Set(s.repos); };
  answer.value = value;
  answer.fallback = fallback;
  // 수읽기로 고른 행동도 횟수에 넣음
  answer.note = (msg, a) => {
    const c = msg.type === MSG.CHAIN ? msg.selects[a.index] : msg.type === MSG.IDLE && a.action === 5 ? msg.activates[a.index] : null, up = k => used.set(k, (used.get(k) ?? 0) + 1);
    if (c) { up(c.code + ':' + c.description); up(c.code); acts++; }
    if (msg.type === MSG.IDLE && a.action === 1) { up('sp' + msg.special_summons[a.index].code); specials++; }
    if (msg.type === MSG.IDLE && a.action === 2) { const q = msg.pos_changes[a.index]; repos.add(q.sequence + ':' + q.code); }
  };
  answer.count = k => used?.get(k) ?? 0;
  answer.dry = false;                                // 수읽기 중에는 뒷면 몬스터를 공격해 보지 않음 (정체를 미리 알게 되므로)

  function answer(msg, ctx, retry) {
    const key = ctx.turn + '';
    if (key !== turnKey) { turnKey = key; used = new Map(); acts = specials = 0; repos = new Set(); }
    if (retry) return fallback(msg, retry);
    if (msg.type === MSG.CHAIN && !msg.selects.length) return { type: 8, index: null };
    const st = ctx.state, mine = st.p[me], foe = st.p[opp];
    const myM = mine.m.filter(Boolean), foeM = foe.m.filter(Boolean);
    const at = c => {
      const z = { [LOC.HAND]: 'hand', [LOC.M]: 'm', [LOC.S]: 's', [LOC.GY]: 'gy', [LOC.BAN]: 'ban', [LOC.EX]: 'ex' }[c.location];
      return z && st.p[c.controller][z][c.sequence];
    };
    // 필드 카드의 가치. 상대의 뒷면 카드는 내용을 모르는 것으로 취급
    const worth = c => {
      const q = at(c);
      if (c.controller === opp && q && down(q)) return 1500;
      if (c.location === LOC.M && q) return Math.max(q.attack ?? 0, value(c.code));
      return value(c.code || q?.code || 0);
    };
    const wall = q => down(q) ? answer.dry ? Infinity : 1500 : defense(q) ? q.defense ?? 0 : q.attack ?? 0;
    const foeAtk = Math.max(0, ...foeM.filter(q => !down(q)).map(q => q.attack ?? 0));
    const count = k => used.get(k) ?? 0, mark = k => used.set(k, count(k) + 1);

    function actScore(c) {
      const d = info(c.code), t = d.desc, k = c.code + ':' + c.description;
      if (count(k) >= K.again || count(c.code) >= K.each || acts > 45) return -1;
      if (/LP를? ?(절반|반)/.test(t) && ctx.lp[me] <= 2000) return -1;
      const wipe = /필드의[^.。]*(전부|모두) (파괴|제외|묘지)/.test(t) && !/상대 필드의[^.。]*(전부|모두)/.test(t);
      if (wipe && c.location !== LOC.GY) {
        const m = myM.length + mine.s.filter(Boolean).length, f = foeM.length + foe.s.filter(Boolean).length;
        return f > m || foeAtk > Math.max(0, ...myM.map(q => q.attack ?? 0)) && f >= m ? 90 : -1;
      }
      if (c.location === LOC.HAND && d.t & 1 && /(자신.{0,3}상대 ?턴|상대 턴)에/.test(t.slice(0, 120))) return -1;
      if (d.t & 4) return d.t & 0x20000 ? K.field : 15;
      if (d.t & 0x10000 && c.location === LOC.HAND && /무효|상대 ?턴/.test(t)) return -1;
      if (d.t & 2) return d.t & 0x40000 ? K.cont : K.spell;
      return c.location === LOC.GY ? K.grave : K.mon;
    }
    const best = (list, f) => list.map((c, i) => [f(c), i]).sort((a, b) => b[0] - a[0])[0] ?? [-1, 0];

    // 특수 소환할 때 소재로 쓰일 몬스터보다 나아지는지 어림
    function spScore(c) {
      const d = info(c.code);
      if (count('sp' + c.code) >= 3 || specials > 15) return -1;
      if (c.location === LOC.S) return 95;                       // 펜듈럼 소환
      if (c.location !== LOC.EX) return 80 + value(c.code) / 1000;
      const need = isLink(d.t) ? Math.max(1, Math.min(d.lv & 0xff, myM.length)) : 2;
      const mats = myM.map(q => q.attack ?? 0).sort((a, b) => a - b).slice(0, need);
      const lost = mats.length ? Math.max(...mats) : 0;
      const gain = Math.max(d.atk, 0) + (d.t & 0x20 ? 500 : 0) - lost;
      return gain > K.gain || need === 1 && lost < K.weak ? Math.max(1, 50 + gain / 100) : -1;
    }
    function attackPlan(attacks) {
      let pick = null;
      for (const [i, a] of attacks.entries()) {
        const atk = at(a)?.attack ?? 0;
        if (!foeM.length || a.can_direct) {
          if (atk > 0 && (!pick || 5000 + atk > pick.score)) pick = { i, score: 5000 + atk, target: null };
          if (!foeM.length) continue;
        }
        for (const q of foeM) {
          const w = wall(q);
          if (atk <= w && !(down(q) && atk >= K.blind && !answer.dry)) continue;
          const score = (q.attack ?? 0) + 1000 - (atk - w) / 10;
          if (!pick || score > pick.score) pick = { i, score, target: q };
        }
      }
      return pick;
    }

    switch (msg.type) {
      case MSG.IDLE: {
        const idle = (action, index = null) => ({ type: 1, action, index });
        const [as, ai] = best(msg.activates, actScore);
        if (as >= 50) { const c = msg.activates[ai]; mark(c.code + ':' + c.description); mark(c.code); acts++; return idle(5, ai); }
        // 일반 소환: 릴리스 비용까지 고려
        const [ns, ni] = best(msg.summons, c => {
          const lv = info(c.code).lv & 0xff, n = lv >= 7 ? 2 : lv >= 5 ? 1 : 0;
          const lost = n ? myM.map(q => q.attack ?? 0).sort((a, b) => a - b).slice(0, n).reduce((x, y) => x + y, 0) : 0;
          if (/패에서[^.]{0,30}(버리고|묘지로 보내고) 발동/.test(text(c.code)) && value(c.code) < 1200 && myM.length) return -1;
          return value(c.code) - lost + (/소환했을 (때|경우)|소환에 성공/.test(text(c.code)) ? 1500 : 0);
        });
        const [ss, si] = best(msg.special_summons, spScore), goSs = () => { mark('sp' + msg.special_summons[si].code); specials++; return idle(1, si); };
        if (K.early && ss > 0) return goSs();
        if (ns > 0 && (ns > K.call || !myM.length || foeAtk < K.bold)) return idle(0, ni);
        if (ss > 0) return goSs();
        if (as > 0) { const c = msg.activates[ai]; mark(c.code + ':' + c.description); mark(c.code); acts++; return idle(5, ai); }
        if (msg.monster_sets.length && !myM.length) return idle(3, best(msg.monster_sets, c => info(c.code).def)[1]);
        const sets = msg.spell_sets.map((c, i) => [c, i]).filter(([c]) => info(c.code).t & 0x10004);
        if (sets.length && mine.s.slice(0, 5).filter(Boolean).length < K.set) return idle(4, sets[0][1]);
        // 표시 형식: 질 것 같으면 수비, 공격할 만하면 공격
        for (const [i, c] of msg.pos_changes.entries()) {
          const q = at(c), id = c.sequence + ':' + c.code;
          if (!q || repos.has(id)) continue;
          const atk = Math.max(info(c.code).atk, q.attack ?? 0), df = q.defense ?? info(c.code).def;
          const safe = atk >= foeAtk || !foeM.length;
          if (defense(q) ? safe && atk >= K.flip : !safe && df > atk - 500) { repos.add(id); return idle(2, i); }
        }
        const can = myM.map(q => ({ q })).filter(x => !defense(x.q));
        const good = can.some(({ q }) => (q.attack ?? 0) > 0 && (!foeM.length || foeM.some(f => (q.attack ?? 0) > wall(f))));
        return msg.to_bp && good ? idle(6) : msg.to_ep ? idle(7) : idle(6);
      }
      case MSG.BATTLE: {
        plan = attackPlan(msg.attacks);
        if (plan) return { type: 0, action: 1, index: plan.i };
        return leaveBattle(msg);
      }
      case MSG.CHAIN: {
        if (!msg.selects.length) return { type: 8, index: null };
        const trigger = msg.spe_count === 0x7f, top = ctx.chain.at(-1);
        const ok = c => {
          const k = c.code + ':' + c.description, t = text(c.code);
          if (count(k) >= K.again || count(c.code) >= K.each) return -1;
          if (trigger) return 50;
          if (top && top.player === me) return -1;               // 자기 효과에는 체인하지 않음
          if (top) return /무효/.test(t) ? 90 : K.respond;               // 상대 효과에 대응
          if (ctx.active === me) return -1;
          return msg.spe_count > 0 && K.idle ? actScore({ ...c, location: LOC.GY }) : -1;  // 상대 턴의 소환·공격·엔드 페이즈
        };
        const [s, i] = best(msg.selects, ok);
        if (s <= 0 && !msg.forced) return { type: 8, index: null };
        const c = msg.selects[i]; mark(c.code + ':' + c.description); mark(c.code);
        return { type: 8, index: i };
      }
      case MSG.EFFECTYN: return { type: 2, yes: count('yn' + msg.code) < 6 && (mark('yn' + msg.code), true) };
      case MSG.YESNO:
        if (msg.description === 30n) return { type: 3, yes: !foeM.length || !plan || foeM.some(q => wall(q) < 2000) };
        if (msg.description === 210n) return { type: 3, yes: false };
        return { type: 3, yes: true };
      case MSG.OPTION: return { type: 4, index: 0 };
      case MSG.CARD: {
        const hint = ctx.hint, foeSide = msg.selects.some(c => c.controller === opp);
        let order = range(msg.selects.length), n = Math.max(msg.min, 1);
        if (hint === 549) {
          order.sort(by(i => {
            const c = msg.selects[i], q = at(c);
            return plan?.target && q === plan.target ? 1e6 : q ? -wall(q) : 0;
          }));
        } else if (GAIN.has(hint)) {
          order.sort(by(i => worth(msg.selects[i]) - (msg.selects[i].controller === opp ? -100 : 0)));
          if (hint === 509) n = msg.max;
        } else if (foeSide && (HIT.has(hint) || hint === null || hint > 600)) {
          order.sort(by(i => (msg.selects[i].controller === opp ? 1e5 : -1e5 - 2 * worth(msg.selects[i])) + worth(msg.selects[i])));
          n = Math.max(n, Math.min(msg.max, msg.selects.filter(c => c.controller === opp).length));
        } else order.sort(by(i => -worth(msg.selects[i])));     // 코스트·소재는 약한 카드부터
        return { type: 5, indicies: order.slice(0, Math.min(n, msg.max, order.length)) };
      }
      case MSG.UNSELECT: {
        if (msg.can_finish) return { type: 7, index: null };
        if (!msg.select_cards.length) return { type: 7, index: msg.unselect_cards.length ? 0 : null };
        const good = GAIN.has(ctx.hint) && ctx.hint !== 508;
        const f = c => (good ? 1 : -1) * worth(c) + (HIT.has(ctx.hint) && c.controller === opp ? 1e5 + 2 * worth(c) : 0);
        return { type: 7, index: best(msg.select_cards, f)[1] };
      }
      case MSG.PLACE: case MSG.DISFIELD: {
        const free = freeZones(msg);
        const rank = z => (z.player === me ? 100 : 0) - Math.abs(z.sequence - 2) + (z.location === LOC.M && z.sequence >= 5 ? 20 : 0);
        free.sort(by(msg.type === MSG.DISFIELD ? z => -rank(z) : rank));
        return { type: msg.type === MSG.PLACE ? 10 : 9, places: free.slice(0, Math.max(1, msg.count)) };
      }
      case MSG.POSITION: {
        const c = info(msg.code), attack = c.atk >= foeAtk || c.atk >= c.def && c.atk >= 1800 || !foeM.length && c.atk >= 1000;
        for (const p of attack ? [1, 4, 8, 2] : [4, 8, 1, 2]) if (msg.positions & p) return { type: 11, position: p };
        return fallback(msg, 1);
      }
      case MSG.TRIBUTE: {
        const order = range(msg.selects.length).sort(by(i => (msg.selects[i].controller === opp ? 1e5 : 0) - worth(msg.selects[i])));
        const out = []; let n = 0;
        for (const i of order) { if (n >= msg.min) break; out.push(i); n += msg.selects[i].release_param; }
        return { type: 12, indicies: out };
      }
      case MSG.SUM: {
        const order = range(msg.selects.length).sort(by(i => -worth(msg.selects[i])));
        return { type: 14, indicies: solveSum(msg, order) ?? [] };
      }
      case MSG.COUNTER: {
        let left = msg.count;
        return { type: 13, counters: msg.cards.map(c => { const n = Math.min(left, c.count); left -= n; return n; }) };
      }
      case MSG.SORT_CHAIN: case MSG.SORT_CARD: return { type: 15, order: null };
      case MSG.RACE: case MSG.ATTRIB: return declareBits(msg, mine);
      case MSG.ANNOUNCE: return { type: 18, card: declareCard(msg) };
      case MSG.NUMBER: return { type: 19, value: msg.options.length - 1 };
      case MSG.RPS: return { type: 20, value: 1 };
    }
    return fallback(msg, 1);
  }
  // 반드시 공격해야 하는 효과가 있으면 페이즈를 끝낼 수 없음
  function leaveBattle(msg) {
    if (msg.to_m2 || msg.to_ep) return { type: 0, action: msg.to_m2 ? 2 : 3, index: null };
    return { type: 0, action: msg.attacks.length ? 1 : 0, index: 0 };
  }
  function declareBits(msg) {
    const race = msg.type === MSG.RACE, avail = BigInt(msg.available), bits = [];
    for (let b = 1n; b <= avail && bits.length < msg.count; b <<= 1n) if (avail & b) bits.push(race ? b : Number(b));
    return race ? { type: 16, races: bits } : { type: 17, attributes: bits };
  }
  function declareCard(msg) {
    for (const c of cards.values()) if (c.md && matches(c, msg.opcodes)) return c.id;
    for (const c of cards.values()) if (matches(c, msg.opcodes)) return c.id;
    return 89631139;
  }
  // 엔진이 거절했을 때: 가능한 답을 무작위로 시도
  function fallback(msg, n) {
    const r = k => Math.floor(Math.random() * k);
    const some = (len, min, max) => range(len).sort(() => Math.random() - .5).slice(0, Math.max(min, Math.min(max, min + r(max - min + 1))));
    switch (msg.type) {
      case MSG.IDLE: return { type: 1, action: msg.to_ep ? 7 : 6, index: null };
      case MSG.BATTLE: return leaveBattle(msg);
      case MSG.CHAIN: return { type: 8, index: msg.forced ? r(msg.selects.length) : null };
      case MSG.CARD: return { type: 5, indicies: msg.can_cancel && n > 20 ? null : some(msg.selects.length, msg.min, msg.max) };
      case MSG.UNSELECT: return { type: 7, index: n % 3 && msg.select_cards.length ? r(msg.select_cards.length) : null };
      case MSG.TRIBUTE: return { type: 12, indicies: msg.can_cancel && n > 20 ? null : some(msg.selects.length, 1, msg.max) };
      case MSG.SUM: return { type: 14, indicies: some(msg.selects.length, 1, msg.selects.length) };
      case MSG.PLACE: case MSG.DISFIELD: return { type: msg.type === MSG.PLACE ? 10 : 9, places: freeZones(msg).sort(() => Math.random() - .5).slice(0, Math.max(1, msg.count)) };
      case MSG.POSITION: return { type: 11, position: [1, 2, 4, 8].filter(p => msg.positions & p)[0] };
      case MSG.OPTION: return { type: 4, index: r(msg.options.length) };
      case MSG.NUMBER: return { type: 19, value: r(msg.options.length) };
      case MSG.SORT_CHAIN: case MSG.SORT_CARD: return { type: 15, order: range(msg.cards.length) };
      case MSG.EFFECTYN: return { type: 2, yes: false };
      case MSG.YESNO: return { type: 3, yes: false };
      case MSG.RACE: case MSG.ATTRIB: return declareBits(msg);
      case MSG.ANNOUNCE: { const ok = [...cards.values()].filter(c => matches(c, msg.opcodes)); return { type: 18, card: ok[r(ok.length)]?.id ?? 89631139 }; }
      case MSG.RPS: return { type: 20, value: 1 + r(3) };
      case MSG.COUNTER: { let left = msg.count; return { type: 13, counters: msg.cards.map(c => { const k = Math.min(left, c.count); left -= k; return k; }) }; }
    }
  }
  return answer;
}
export function solveSum(msg, order) {
  if (sumOK(msg, [])) return [];
  let steps = 0;
  const top = msg.select_max ? order.length : Math.min(msg.max, order.length);
  for (let size = Math.max(1, msg.select_max ? 1 : msg.min); size <= top; size++) {
    const pick = (start, cur) => {
      if (++steps > 60000) return null;
      if (cur.length === size) return sumOK(msg, cur) ? cur : null;
      for (let i = start; i < order.length; i++) { const r = pick(i + 1, [...cur, order[i]]); if (r) return r; }
      return null;
    };
    const r = pick(0, []); if (r) return r;
  }
  return null;
}
