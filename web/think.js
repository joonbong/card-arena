// 앞을 내다보는 AI: 엔진을 그 순간 그대로 복사해 두고, 할 수 있는 행동을 하나씩 실제로 둬 본 뒤 가장 좋은 결과가 나온 것을 고름
// 공정하게: 상대의 패·뒷면 카드는 모르는 것으로 둠. 내 턴을 둬 볼 때 상대는 대응하지 않고, 상대의 다음 턴을 짐작할 때는
// 그 카드들을 상대 덱의 아무 카드로 바꿔 놓고 둬 봄. 덱 순서도 둬 보기 전에 다시 섞음
import { LOC, MSG, apply, makeView, down, defense, freeZones, sumOK } from './duel-core.js';
import { createAI, solveSum } from './ai.js';
import { weights as learned } from './weights.js';

const range = n => Array.from({ length: n }, (_, i) => i);

export function createThinker(cards, me, matches, { time = 700, deep = true, reply = 2, top = 3, mixin = .6, sims = 1e9, trace, learn, weights = learned } = {}) {
  const rule = createAI(cards, me, matches), rival = createAI(cards, 1 - me, matches), opp = 1 - me, traits = new Map(), stats = { asks: 0, sims: 0, ms: 0, changed: 0 };
  let seenTurn = -1, spent = 0;

  // 카드 글에서 읽은 성질
  function trait(code) {
    if (traits.has(code)) return traits.get(code);
    const c = cards.get(code), t = c?.desc ?? '';
    const quick = /(자신.{0,3}상대 ?턴|상대 ?턴|상대의? ?메인 페이즈|상대가[^.]{0,40}발동했을 때|이 효과는[^.]{0,20}상대)/.test(t);
    const out = { quick, negate: /(발동|효과|소환)[을를]?[^.]{0,14}무효로/.test(t), tough: /파괴되지 않|대상으로 할 수 없|효과를 받지 않/.test(t), grave: /묘지(에서|의 이 카드|에 존재)/.test(t), hand: quick && /패에서/.test(t) };
    traits.set(code, out); return out;
  }

  // 판세를 숫자 몇 개로 요약. 상대 쪽은 공개된 것만 씀 (패·뒷면은 장수만)
  function features(ctx, view, me_ = me) {
    const me = me_, opp = 1 - me;
    const f = [], side = (p, mine) => {
      const z = view.p[p], ms = z.m.filter(Boolean), up = ms.filter(q => !down(q)), dn = ms.length - up.length, sum = (l, g) => l.reduce((x, q) => x + g(q), 0);
      const st = z.s.filter(Boolean), face = st.filter(q => !down(q)), T = q => cards.get(q.code)?.t ?? 0, live = up.filter(q => !(q.status & 1));
      f.push(up.length, dn, sum(up.filter(q => !defense(q)), q => Math.max(q.attack ?? 0, 0)) / 1000, sum(up.filter(defense), q => Math.max(q.defense ?? 0, 0)) / 1000,
        sum(live, q => trait(q.code).negate && trait(q.code).quick ? 1 : 0), sum(live, q => trait(q.code).quick && !trait(q.code).negate ? 1 : 0), sum(live, q => trait(q.code).tough ? 1 : 0),
        sum(up, q => T(q) & 0x4802040 ? 1 : 0), sum(up, q => Math.min(q.overlayCards?.length ?? 0, 3)), Math.max(0, ...up.map(q => q.attack ?? 0)) / 1000,
        st.length - face.length, sum(face, q => T(q) & 0xa0000 ? 1 : 0), sum(face, q => T(q) & 1 ? 1 : 0),
        Math.min(z.hand.filter(Boolean).length, 8), Math.min(z.gy.filter(Boolean).length, 20) / 5, Math.min(sum(z.gy.filter(Boolean), q => trait(q.code).grave ? 1 : 0), 8), z.ex.filter(Boolean).length / 5,
        Math.min(ctx.lp[p], 10000) / 1000, Math.max(0, 4000 - ctx.lp[p]) / 1000, Math.max(0, 6 - z.deck));
      if (mine) f.push(sum(st.filter(down), q => T(q) & 4 ? 1 : 0), sum(z.hand.filter(Boolean), q => trait(q.code).hand ? 1 : 0), sum(z.hand.filter(Boolean), q => T(q) & 1 ? 1 : 0));
      return { ms, up };
    };
    const a = side(me, true), b = side(opp, false);
    // 다음 턴에 지금 보이는 몬스터만으로 주고받을 피해
    const clash = (from, to) => {
      const walls = to.map(q => down(q) ? to === a.ms ? cards.get(q.code)?.def ?? 0 : 1500 : defense(q) ? q.defense ?? 0 : q.attack ?? 0).sort((x, y) => x - y); let hurt = 0, dead = 0;
      for (const x of from.map(q => q.attack ?? 0).sort((x, y) => y - x)) { const k = walls.findLastIndex(w => w < x); if (k >= 0) { dead++; walls.splice(k, 1); } else if (!walls.length) hurt += x; }
      return [hurt / 1000, dead, 0];
    };
    const h1 = clash(b.up, a.ms), h2 = clash(a.up, b.ms); h1[2] = h1[0] * 1000 >= ctx.lp[me] ? 1 : 0; h2[2] = h2[0] * 1000 >= ctx.lp[opp] ? 1 : 0;
    f.push(...h1, ...h2, a.ms.length ? 0 : 1, b.ms.length ? 0 : 1, 1);
    return f;
  }
  // 판세 점수: 이길 가능성에 비례. 무게는 AI끼리 둔 듀얼의 승패에서 배운 값 (weights.js)
  function worthOf(ctx, view, over) {
    if (over === me || ctx.lp[opp] <= 0) return 1e6 - view.p[opp].s.filter(q => q && down(q)).length * 4000 + ctx.lp[me] / 10;   // 이길 수 있어도 상대의 뒷면 카드를 치우고 이기는 쪽으로
    if (over === opp || ctx.lp[me] <= 0) return -1e6; if (over === 2) return -2e5;
    const f = features(ctx, view); let v = 0; for (let i = 0; i < f.length; i++) v += f[i] * weights[i];
    return v * 1000;
  }

  // 상대가 자기 턴을 마친 뒤의 판세: 상대 눈으로 본 점수를 뒤집음
  function after(ctx, view) { const f = features(ctx, view, opp); let v = 0; for (let i = 0; i < f.length; i++) v += f[i] * weights[i]; return -v * 1000; }
  // 상대의 패와 뒷면 카드를 덱의 아무 카드와 맞바꿈. 나에게 보이지 않는 카드끼리만 섞이므로 실제 내용은 쓰이지 않음
  const GUESS = `local p=${opp} local d=Duel.GetFieldGroup(p,LOCATION_DECK,0)
local function swap(c,b) if not b then return end local x,y=c:GetOriginalCode(),b:GetOriginalCode() if x~=y then c:Recreate(y,nil,nil,nil,nil,nil,nil,nil,nil,nil,nil,nil,true) b:Recreate(x,nil,nil,nil,nil,nil,nil,nil,nil,nil,nil,nil,true) end d:RemoveCard(b) end
local busy=Group.CreateGroup() for i=1,Duel.GetCurrentChain() do local e=Duel.GetChainInfo(i,CHAININFO_TRIGGERING_EFFECT) if e then busy:AddCard(e:GetHandler()) end end
local h=Duel.GetFieldGroup(p,LOCATION_HAND,0):Filter(function(c) return not c:IsPublic() and not busy:IsContains(c) end,nil)
for c in h:Iter() do if #d>0 then swap(c,d:RandomSelect(p,1):GetFirst()) end end
local s=Duel.GetFieldGroup(p,LOCATION_SZONE,0):Filter(function(c) return c:IsFacedown() and not busy:IsContains(c) end,nil)
for c in s:Iter() do local g=d:Filter(function(q) return q:IsType(TYPE_TRAP) or q:IsType(TYPE_QUICKPLAY) end,nil) if #g>0 then swap(c,g:RandomSelect(p,1):GetFirst()) end end
local m=Duel.GetFieldGroup(p,LOCATION_MZONE,0):Filter(Card.IsFacedown,nil)
for c in m:Iter() do local g=d:Filter(function(q) return q:IsType(TYPE_MONSTER) and q:GetLevel()<5 end,nil) if #g>0 then swap(c,g:RandomSelect(p,1):GetFirst()) end end`;

  // 수읽기 안에서 상대가 하는 답: 반드시 골라야 하는 것만 고르고, 고를 수 있으면 하지 않음
  function passive(m, n) {
    if (n) return rule.fallback(m, n);
    switch (m.type) {
      case MSG.CHAIN: return { type: 8, index: m.forced ? 0 : null };
      case MSG.EFFECTYN: return { type: 2, yes: false };
      case MSG.YESNO: return { type: 3, yes: false };
      case MSG.CARD: return { type: 5, indicies: range(Math.max(m.min, 0)) };
      case MSG.UNSELECT: return { type: 7, index: m.can_finish || m.can_cancel ? null : 0 };
      case MSG.SUM: return { type: 14, indicies: solveSum(m, range(m.selects.length)) ?? [] };
      case MSG.TRIBUTE: { const p = []; let t = 0; for (const i of range(m.selects.length)) { if (t >= m.min) break; p.push(i); t += m.selects[i].release_param; } return { type: 12, indicies: p }; }
      case MSG.OPTION: return { type: 4, index: 0 };
      case MSG.SORT_CARD: case MSG.SORT_CHAIN: return { type: 15, order: null };
      case MSG.PLACE: case MSG.DISFIELD: return { type: m.type === MSG.PLACE ? 10 : 9, places: freeZones(m).slice(0, Math.max(1, m.count)) };
    }
    return rule.fallback(m, 1);
  }

  const THINK = new Set([MSG.IDLE, MSG.BATTLE, MSG.CHAIN, MSG.EFFECTYN, MSG.YESNO, MSG.OPTION, MSG.CARD, MSG.UNSELECT, MSG.POSITION]);
  const sign = m => m.type + ':' + (m.selects?.length ?? m.select_cards?.length ?? m.options?.length ?? (m.activates ? m.activates.length + ',' + m.summons.length + ',' + m.special_summons.length : m.attacks?.length ?? m.description ?? ''));

  // line(정해 둔 답들)을 차례로 두고, 그 뒤는 규칙 AI로 정해진 곳까지 흘려 본 결과
  function simulate(ctx, line, base, stop, until, luck = 1, beyond = false) {
    const { lib, h } = ctx.engine, c = { lp: [...ctx.lp], turn: ctx.turn, active: ctx.active, phase: ctx.phase, chain: ctx.chain.map(x => ({ ...x })), hint: ctx.hint };
    const view = makeView(lib, h), steps = []; let ask = base.msg, retries = 0, answer = null, over = null, n = 0, at = 0, follow = true, first = null;
    rule.load(base.rule); rule.dry = true; stats.sims++;
    // 앞으로 나올 카드와 코인·주사위 결과는 모르는 것으로: 난수를 진행시키고 덱을 다시 섞음
    // (섞기는 이 자리에서 끝난 뒤에 오류를 내므로 pcall로 감쌈)
    lib.loadScript(h, 'luck', `for i=1,${luck} do Duel.GetRandomNumber(1,99) ${ctx.active === me && !ctx.chain.length && ask.type === MSG.IDLE ? 'pcall(Duel.ShuffleDeck,0) pcall(Duel.ShuffleDeck,1)' : ''} end`);
    c.state = ctx.state;
    // 상대 턴의 판단은 턴이 끝날 때까지 상대가 계속 둔다고 보고 봄
    const last = beyond === 'turn' ? ctx.turn : ctx.turn + 1, foeTurn = () => { rival.load({ turnKey: '', used: new Map(), acts: 0, specials: 0, plan: null, repos: new Set() }); lib.loadScript(h, 'guess', GUESS); };
    if (beyond === 'turn') { first = 0; foeTurn(); }
    for (;;) {
      if (first !== null && !(line && !n)) answer = (ask.player === me ? rule : rival)(ask, c, retries);
      else if (ask.player !== me) answer = passive(ask, retries);
      else if (retries || !THINK.has(ask.type) || ask.type === MSG.CHAIN && !ask.selects.length) answer = rule(ask, c, retries);
      else {
        const old = rule.save(), pick = rule(ask, c, 0), now = rule.save(), plan = follow ? line[at++] : null; rule.load(old);
        const opts = options(ask, pick), sig = sign(ask);
        if (plan && plan.sig === sig) { answer = plan.a; rule.note(ask, answer); } else { if (plan || !line[at]) follow = false; answer = pick; rule.load(now); }
        steps.push({ sig, a: answer, opts });
      }
      lib.duelSetResponse(h, answer); if (ask.type !== MSG.UNSELECT) c.hint = null;
      let status;
      for (;;) {
        status = lib.duelProcess(h);
        const r = apply(c, lib.duelGetMessage(h));
        if (r.ask) { ask = r.ask; retries = 0; }
        if (r.retry && (++retries > 8 || steps.length < 2)) return null;
        if (r.winner !== null) over = r.winner;
        if (over !== null || status !== 2) break;
      }
      c.state = view(true);
      if (over !== null || status === 0) { const v = worthOf(c, c.state, over ?? 2); return first === null ? { v, w: v, steps } : { v: first, w: Math.max(-2e4, Math.min(2e4, v)), steps }; }
      if (first !== null) { if (c.turn > last) return { v: first, w: after(c, c.state), steps }; }
      else if (stop(ask, c)) {
        const v = worthOf(c, c.state, null); if (!beyond) return { v, steps };
        first = v; foeTurn(); c.state = view(true);
      }
      if (++n > (first === null ? 260 : 520) || performance.now() > until) return first === null ? null : { v: first, w: null, steps };
    }
  }

  // 이 자리에서 해 볼 만한 답들. 첫 번째는 늘 규칙 AI의 답
  function options(m, pick) {
    const out = [pick], seen = new Set([JSON.stringify(pick)]), add = a => { const k = JSON.stringify(a); if (!seen.has(k)) { seen.add(k); out.push(a); } };
    const same = new Set(), once = (list, action, tag, ok = () => true) => list.forEach((c, i) => { const k = tag + c.code + ':' + (c.description ?? '') + (c.location === LOC.M || c.location === LOC.S ? c.sequence : c.location); if (!same.has(k) && ok(c)) { same.add(k); add({ type: 1, action, index: i }); } });
    switch (m.type) {
      case MSG.IDLE:
        if (m.to_bp) add({ type: 1, action: 6, index: null });
        if (m.to_ep) add({ type: 1, action: 7, index: null });
        once(m.activates, 5, 'a', c => rule.count(c.code + ':' + c.description) < 2 && rule.count(c.code) < 4);
        once(m.special_summons, 1, 'p', c => rule.count('sp' + c.code) < 3);
        once(m.summons, 0, 's'); once(m.monster_sets, 3, 'm'); once(m.spell_sets, 4, 't', c => cards.get(c.code)?.t & 0x10004); once(m.pos_changes, 2, 'c', c => rule.count('pos' + c.sequence) < 1);
        break;
      case MSG.BATTLE:
        m.attacks.forEach((_, i) => add({ type: 0, action: 1, index: i })); m.chains.forEach((_, i) => add({ type: 0, action: 0, index: i }));
        if (m.to_m2) add({ type: 0, action: 2, index: null }); if (m.to_ep) add({ type: 0, action: 3, index: null });
        break;
      case MSG.CHAIN: if (!m.forced) add({ type: 8, index: null }); m.selects.forEach((c, i) => { if (rule.count(c.code + ':' + c.description) < 2 && rule.count(c.code) < 4) add({ type: 8, index: i }); }); break;
      case MSG.EFFECTYN: add({ type: 2, yes: true }); add({ type: 2, yes: false }); break;
      case MSG.YESNO: add({ type: 3, yes: true }); add({ type: 3, yes: false }); break;
      case MSG.OPTION: m.options.forEach((_, i) => add({ type: 4, index: i })); break;
      case MSG.POSITION: for (const p of [1, 4, 8, 2]) if (m.positions & p) add({ type: 11, position: p }); break;
      case MSG.CARD: {
        const kinds = new Map(); m.selects.forEach((c, i) => { const k = c.location & (LOC.M | LOC.S) ? 'f' + c.controller + c.location + c.sequence : c.location + ':' + c.controller + ':' + c.code; if (!kinds.has(k)) kinds.set(k, i); });
        const l = [...kinds.values()];
        if (m.max === 1 || m.min === 1) for (const i of l) add({ type: 5, indicies: [i] });
        else if (m.min === m.max) for (const i of l) { if (!pick.indicies?.includes(i) && pick.indicies) { const p = [...pick.indicies]; p[p.length - 1] = i; add({ type: 5, indicies: p }); } }
        if (m.min === 0) add({ type: 5, indicies: [] });
        break;
      }
      case MSG.UNSELECT: m.select_cards.forEach((_, i) => add({ type: 7, index: i })); if (m.can_finish) add({ type: 7, index: null }); break;
    }
    return out;
  }

  let plan = null, spare = null;
  function answer(msg, ctx, retry) {
    if (seenTurn !== ctx.turn) { seenTurn = ctx.turn; spent = 0; plan = null; }
    if (retry || !ctx.engine || !THINK.has(msg.type) || msg.type === MSG.CHAIN && !msg.selects.length) return rule(msg, ctx, retry);
    const mineTurn = ctx.active === me, foe = ctx.state.p[opp], before = rule.save(), pick = rule(msg, ctx, 0), after = rule.save();
    if (msg.type === MSG.BATTLE && foe.m.some(q => q && down(q))) return pick;
    if (msg.type === MSG.CARD && msg.selects.some(c => c.controller === opp && c.location === LOC.HAND)) return pick;   // 상대 패는 모르고 고름
    const start = performance.now(), fresh = before.turnKey === ctx.turn + '' ? before : { ...after, used: new Map(), acts: 0, specials: 0, repos: new Set() };
    rule.load(fresh);
    const list = options(msg, pick), sig = sign(msg);
    if (list.length < 2) { rule.load(after); if (plan?.[0]?.sig === sig) plan = plan.slice(1); return pick; }
    // 내 턴은 턴을 끝까지, 상대 턴은 지금 일이 마무리될 때까지 봄
    const turn = ctx.turn, stop = mineTurn ? (a, c) => c.turn !== turn || c.phase === 0x200 && !c.chain.length && a.type !== MSG.CARD : (a, c) => c.turn !== turn || !c.chain.length && (a.type === MSG.IDLE || a.type === MSG.BATTLE);
    const { mem } = ctx.engine, saved = spare = mem.save(spare), base = { rule: fresh, msg }, errors = ctx.errors.length;
    const until = start + Math.max(120, spent > time * 20 ? time / 5 : spent > time * 10 ? time / 2 : time);
    const search = reply && mineTurn && msg.type === MSG.IDLE ? start + (until - start) * .55 : until, sims0 = stats.sims;
    const lines = [], seen = new Set(), run = (line, luck, beyond) => {
      let r = null; try { r = simulate(ctx, line, base, stop, Math.max(until, performance.now() + 150), luck, beyond); } catch { r = null; }
      mem.restore(saved); return r;
    };
    const same = (x, y) => JSON.stringify(x) === JSON.stringify(y), extra = a => (same(a, pick) ? 60 : 0) + (msg.type === MSG.IDLE && a.action === 7 || msg.type === MSG.CHAIN && a.index === null ? 40 : 0);   // 비슷하면 하지 않는 쪽
    const keep = (r, a) => { if (r) { r.v += extra(a); r.a = a; lines.push(r); lines.sort((x, y) => y.v - x.v); if (lines.length > 12) lines.pop(); } };
    // 1) 지난번에 세워 둔 계획 2) 지금 할 수 있는 행동마다 한 번씩
    if (plan?.[0]?.sig === sig && list.some(a => same(a, plan[0].a))) keep(run(plan), plan[0].a);
    let tried = 0;
    // 상대 턴: 지금 일이 마무리된 직후의 점수에, 모르는 카드를 바꿔 가며 턴 끝까지 둬 본 결과를 보탬.
    // 몇 번 둬 본 것은 들쭉날쭉하므로 적게 믿고, 확실히 이득일 때만 카드를 씀
    if (!mineTurn && reply) {
      const few = list.slice(0, 7).map(a => ({ a, steps: [], q: run([{ sig, a }], 1)?.v ?? null, ws: [] })).filter(x => x.q !== null);
      const idle = few.find(x => msg.type === MSG.CHAIN ? x.a.index === null : same(x.a, pick)) ?? few[0];
      if (idle) {
        for (let k = 0; k < 5; k++) { for (const x of few) x.ws.push(run([{ sig, a: x.a }], 1 + k, 'turn')?.w ?? null); if (performance.now() > until) break; }
        for (const x of few) {
          const d = x.ws.map((w, i) => w === null || idle.ws[i] === null ? null : w - idle.ws[i]).filter(w => w !== null), n = d.length, m = n ? d.reduce((p, q) => p + q, 0) / n : 0;
          x.v = x === idle ? 0 : (x.q - idle.q) * .6 + m * n / (n + 3) - (msg.type === MSG.CHAIN ? 160 : 0); lines.push(x);
        }
        lines.sort((x, y) => y.v - x.v);
      }
    } else for (const a of list) { if (tried++ && performance.now() > until) break; keep(run([{ sig, a }]), a); }
    if (learn && mineTurn) learn(msg, ctx, lines);
    // 3) 남은 시간에는 좋았던 진행의 중간을 바꿔 보며 더 나은 길을 찾음
    if (mineTurn && deep) for (let k = 0; k < 400 && lines.length && performance.now() < search && stats.sims - sims0 < sims; k++) {
      const from = lines[Math.min(lines.length - 1, Math.floor(Math.random() ** 2 * 4))], spots = from.steps.map((s, i) => i).filter(i => i && from.steps[i].opts.length > 1);
      if (!spots.length) { if (lines.length < 2) break; continue; }
      const i = spots[Math.floor(Math.random() * spots.length)], s = from.steps[i], a = s.opts[Math.floor(Math.random() * s.opts.length)];
      const line = [...from.steps.slice(0, i), { sig: s.sig, a }].map(x => ({ sig: x.sig, a: x.a })), key = JSON.stringify(line);
      if (same(a, s.a) || seen.has(key)) continue;
      seen.add(key); keep(run(line), line[0].a);
    }
    // 4) 운이 좋았던 것뿐인지 다른 패 순서로 다시 보고, 상대가 다음 턴에 어떻게 나올지까지 몇 번 둬 봄
    let best = lines[0] ?? null;
    if (best && mineTurn && msg.type === MSG.IDLE && lines.length > 1 && best.v < 9e5) {
      const few = []; for (const l of lines) if (few.length < top && !few.some(x => same(x.a, l.a))) few.push(l);
      if (few.length > 1) {
        for (const l of few) { l.vs = [l.v]; l.ws = []; }
        for (let k = 0; k < Math.max(1, reply); k++) for (const l of few) {
          if (k && performance.now() > until) break;
          const r = run(l.steps, 2 + k, !!reply); if (!r) { if (!k) l.vs.push(l.v - 300); continue; } l.vs.push(r.v + extra(l.a)); if (r.w != null) l.ws.push(r.w + extra(l.a));
        }
        const mean = a => a.reduce((x, y) => x + y, 0) / a.length, base = few[0].ws; for (const l of few) { const n = Math.min(l.ws.length, base.length); l.sum = mean(l.vs) + (n ? (mean(l.ws.slice(0, n)) - mean(base.slice(0, n))) * mixin * n / (n + 3) : 0); }
        best = few.sort((x, y) => y.sum - x.sum)[0];
      }
    }
    ctx.errors.length = errors; rule.dry = false; rival.dry = false;
    const ms = performance.now() - start; spent += ms; stats.asks++; stats.ms += ms;
    trace?.(msg, ctx, lines, best, pick);
    if (!best) { rule.load(after); return pick; }
    plan = mineTurn ? best.steps.slice(1) : null;
    if (same(best.a, pick)) { rule.load(after); return pick; }
    stats.changed++; rule.load(fresh); rule.note(msg, best.a);
    return best.a;
  }
  answer.stats = stats;
  answer.features = features;
  return answer;
}
