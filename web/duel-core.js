// 듀얼 진행: ocgcore 엔진을 돌리면서 화면(frame)과 선택(ask)을 전달
export const LOC = { DECK: 1, HAND: 2, M: 4, S: 8, GY: 16, BAN: 32, EX: 64, OVER: 128 };
export const MSG = {
  RETRY: 1, HINT: 2, WIN: 5, BATTLE: 10, IDLE: 11, EFFECTYN: 12, YESNO: 13, OPTION: 14, CARD: 15, CHAIN: 16, PLACE: 18,
  POSITION: 19, TRIBUTE: 20, SORT_CHAIN: 21, COUNTER: 22, SUM: 23, DISFIELD: 24, SORT_CARD: 25, UNSELECT: 26,
  NEW_TURN: 40, NEW_PHASE: 41, CHAINING: 70, CHAIN_END: 74, DAMAGE: 91, RECOVER: 92, LPUPDATE: 94, PAY: 100,
  RPS: 132, RACE: 140, ATTRIB: 141, ANNOUNCE: 142, NUMBER: 143,
};
const ASKS = new Set([10, 11, 12, 13, 14, 15, 16, 18, 19, 20, 21, 22, 23, 24, 25, 26, 132, 140, 141, 142, 143]);
import { OcgDuelMode, OcgCoreInternal } from './index.js';
const MR5 = OcgDuelMode.MODE_MR5;  // 2020년 4월 개정 마스터 룰 (마스터 듀얼과 같음)
// 카드 종류(TYPE)는 라이브러리가 읽지 못하므로 카드 DB에서 가져옴
const FLAGS = 1 | 2 | 16 | 32 | 256 | 512 | 65536 | 131072 | 262144 | 2097152 | 4194304 | 8388608;

export const isXyz = t => !!(t & 0x800000), isLink = t => !!(t & 0x4000000);
export const down = c => !!(c.position & 10), defense = c => !!(c.position & 12);

export function engineCard(c) {
  const link = isLink(c.t);
  return { code: c.id, alias: c.alias, setcodes: c.sets, type: c.t, level: c.lv & 0xff, attribute: c.attr, race: BigInt(c.race),
    attack: c.atk, defense: link ? 0 : c.def, lscale: (c.lv >> 24) & 0xff, rscale: (c.lv >> 16) & 0xff, link_marker: link ? c.def : 0 };
}
// 비어 있는 존 목록 (mask의 비트가 1이면 사용 불가)
export function freeZones(msg) {
  const out = [];
  for (let i = 0; i < 32; i++) {
    const r = i % 16;
    if (r === 7 || (msg.field_mask >>> i) & 1) continue;
    out.push({ player: i < 16 ? msg.player : 1 - msg.player, location: r < 8 ? LOC.M : LOC.S, sequence: r % 8 });
  }
  return out;
}
// 레벨 합 등의 선택이 맞는지 검사
export function sumOK(msg, picked) {
  const all = [...msg.selects_must, ...picked.map(i => msg.selects[i])];
  let sums = new Set([0]);
  for (const c of all) {
    const a = c.amount & 0xffff, b = c.amount >>> 16, next = new Set();
    for (const s of sums) { next.add(s + a); if (b) next.add(s + b); }
    sums = next;
  }
  if (msg.select_max) {  // 합계가 기준 이상이면 되고, 불필요한 카드는 없어야 함
    const lo = all.map(c => { const a = c.amount & 0xffff, b = c.amount >>> 16; return b ? Math.min(a, b) : a; });
    const max = Math.max(...sums), least = lo.reduce((x, y) => x + y, 0) - Math.min(...lo);
    return all.length > 0 && max >= msg.amount && least < msg.amount;
  }
  return picked.length >= msg.min && picked.length <= msg.max && sums.has(msg.amount);
}

// { createCore, cards: Map, getScript, decks: [{main, extra}, ...], seed, onFrame(frame), players: [answer(msg, ctx), ...] }
// tape: 하던 듀얼을 이어 할 때 앞서 고른 답들. 같은 씨앗, 같은 덱, 같은 답이면 엔진은 같은 듀얼을 되풀이함
export async function runDuel(o) {
  const lib = await o.createCore({ sync: true });
  const lp = [8000, 8000], errors = [];
  const team = { startingLP: 8000, startingDrawCount: 5, drawCountPerTurn: 1 };
  const h = lib.createDuel({
    flags: o.flags ?? MR5, seed: o.seed, team1: team, team2: team,
    cardReader: code => { const c = o.cards.get(code); return c ? engineCard(c) : null; },
    scriptReader: name => o.getScript(name),
    errorHandler: (type, text) => { errors.push(text); o.onError?.(text); },
  });
  if (!h) throw new Error('듀얼 엔진을 시작하지 못했습니다');
  for (const s of ['constant.lua', 'utility.lua']) lib.loadScript(h, s, o.getScript(s));
  o.decks.forEach((d, p) => {
    for (const [part, location] of [['main', LOC.DECK], ['extra', LOC.EX]])
      for (const code of d[part]) lib.duelNewCard(h, { team: p, duelist: 0, code, controller: p, location, sequence: 0, position: 8 });
  });
  const ctx = { lp, turn: 0, active: 0, phase: 0, chain: [], hint: null, state: null, errors, event: 0 };
  const view = makeView(lib, h);
  const snapshot = () => ({ lp: [...lp], turn: ctx.turn, active: ctx.active, phase: ctx.phase, chain: ctx.chain.map(c => ({ ...c })), ...view(false) });
  lib.startDuel(h);
  const mem = memory(lib), saves = [];           // 엔진 안에서 오류가 나면 되돌아갈 자리 (최근 두 번의 메인 페이즈 선택)
  const tape = o.tape ?? []; let step = 0, live = !tape.length;
  const give = async retry => { if (step < tape.length) return tape[step++]; if (!live) { live = true; await o.onLive?.(ctx.state); } const a = await o.players[ask.player](ask, ctx, retry); step++; if (a !== 'surrender') o.onAnswer?.(a); return a; };
  let ask = null, retries = 0, winner = null, broken = 0;
  try {
    for (;;) {
      let status, r, shown;
      try {
        status = lib.duelProcess(h); const msgs = lib.duelGetMessage(h); r = apply(ctx, msgs);
        shown = msgs.filter(m => !ASKS.has(m.type) && m.type !== MSG.RETRY); if (shown.length || !ctx.state) ctx.state = snapshot(); else shown = null;
      } catch (e) {
        // 엔진 안의 드문 오류: 멀쩡했던 가장 가까운 메인 페이즈로 돌아가 그 선택부터 다시
        let back = null; while (!back && saves.length && broken < 6) { back = saves.shift(); broken++; mem.restore(back.mem); Object.assign(ctx, back.ctx, { chain: [] }); lp.splice(0, 2, ...back.lp); try { ctx.state = snapshot(); } catch { back = null; } }
        if (!back) throw e;
        errors.push('엔진 오류로 되돌림: ' + e.message); ask = back.ask; retries = 0; step = back.step; o.onRewind?.(step); await o.onFrame?.({ msgs: [], state: ctx.state });
        ctx.engine = { lib, h, mem }; const again = await give(0);
        if (again === 'surrender') { winner = 1 - ask.player; break; }
        lib.duelSetResponse(h, again); ctx.hint = null; continue;
      }
      if (r.ask) { ask = r.ask; retries = 0; }
      if (r.retry) retries++;
      if (r.winner !== null) winner = r.winner;
      if (shown) await o.onFrame?.({ msgs: shown, state: ctx.state, past: step < tape.length || !live });
      if (winner !== null || status === 0) break;
      if (status !== 1) continue;
      if (retries > 60) throw new Error('엔진이 선택을 받아들이지 않습니다: ' + ask?.type);
      if (ask.type === MSG.IDLE && !r.retry && o.rewind !== false && step >= tape.length) {
        const spare = saves.length > 1 ? saves.pop().mem : null;
        saves.unshift({ mem: mem.save(spare), ctx: { turn: ctx.turn, active: ctx.active, phase: ctx.phase, hint: ctx.hint }, lp: [...lp], ask, step });
      }
      ctx.engine = { lib, h, mem };
      const answer = await give(r.retry ? retries : 0);
      if (answer === 'surrender') { winner = 1 - ask.player; break; }
      lib.duelSetResponse(h, answer);
      if (ask.type !== MSG.UNSELECT) ctx.hint = null;
    }
  } finally { try { lib.destroyDuel(h); } catch { /* 망가진 엔진은 그대로 버림 */ } }
  return { winner, turn: ctx.turn, errors, lp };
}

// 엔진이 보낸 소식을 진행 상황(ctx)에 반영. 실제 듀얼과 AI의 머릿속 수읽기가 함께 씀
export function apply(ctx, msgs) {
  const { lp } = ctx; let ask = null, retry = false, winner = null;
  for (const m of msgs) {
    if (ASKS.has(m.type)) ask = m;
    else if (m.type === MSG.RETRY) retry = true;
    else if (m.type === MSG.HINT && m.hint_type === 3) ctx.hint = Number(m.hint);
    else if (m.type === MSG.WIN) winner = m.player;
    else if (m.type === MSG.NEW_TURN) { ctx.turn++; ctx.active = m.player; }
    else if (m.type === MSG.NEW_PHASE) ctx.phase = m.phase;
    else if (m.type === MSG.CHAINING) ctx.chain.push({ code: m.code, player: m.triggering_controller, location: m.location, controller: m.controller, sequence: m.sequence });
    else if (m.type === MSG.CHAIN_END) ctx.chain = [];
    else if (m.type === MSG.DAMAGE || m.type === MSG.PAY) lp[m.player] = Math.max(0, lp[m.player] - m.amount);
    else if (m.type === MSG.RECOVER) lp[m.player] += m.amount;
    else if (m.type === MSG.LPUPDATE) lp[m.player] = m.lp;
  }
  return { ask, retry, winner };
}
// 필드 상황. lazy면 실제로 들여다본 곳만 엔진에 물어봄
export function makeView(lib, h) {
  const ZONES = { hand: LOC.HAND, m: LOC.M, s: LOC.S, gy: LOC.GY, ban: LOC.BAN, ex: LOC.EX };
  const zone = (p, location) => lib.duelQueryLocation(h, { flags: FLAGS, controller: p, location });
  return lazy => ({ p: [0, 1].map(p => {
    const side = {};
    for (const [k, l] of Object.entries(ZONES)) if (lazy) { let v; Object.defineProperty(side, k, { get: () => v ??= zone(p, l) }); } else side[k] = zone(p, l);
    if (lazy) Object.defineProperty(side, 'deck', { get: () => lib.duelQueryCount(h, p, LOC.DECK) }); else side.deck = lib.duelQueryCount(h, p, LOC.DECK);
    return side;
  }) });
}
// 엔진의 상태는 모두 한 덩어리 메모리에 있어서, 통째로 복사해 두면 그 순간으로 정확히 돌아갈 수 있음
export function memory(lib) {
  const mod = lib[OcgCoreInternal].module, sp = mod.stackSave();
  return {
    save(reuse) { const a = mod.HEAPU8; if (reuse?.length === a.length) { reuse.set(a); return reuse; } return a.slice(); },
    restore(copy) { const a = mod.HEAPU8; a.set(copy); if (a.length > copy.length) a.fill(0, copy.length); mod.stackRestore(sp); },
    get size() { return mod.HEAPU8.length; },
  };
}
