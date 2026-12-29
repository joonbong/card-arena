// 엔진과 AI는 화면이 멈추지 않도록 별도 작업자에서 실행
import createCore, { cardMatchesOpcode } from './index.js';
import { runDuel, engineCard, MSG } from './duel-core.js';
import { createAI } from './ai.js';
import { createThinker } from './think.js';
import { get, cardList, Scripts } from './store.js';
import { chainWatch } from './chain.js';

let resolve = null, chainMode = 'auto', ack = null;
let scripts;
const getScript = name => scripts.read(name);
// 초급: 발동할 수 있는 효과나 대응을 자주 놓침
const clumsy = ai => (m, c, r) => {
  if (!r && m.type === MSG.CHAIN && !m.forced && m.spe_count !== 0x7f && Math.random() < .5) return { type: 8, index: null };
  const a = ai(m, c, r);
  if (!r && m.type === MSG.IDLE && a.action === 5 && Math.random() < .3) return m.to_bp && Math.random() < .5 ? { type: 1, action: 6, index: null } : m.to_ep ? { type: 1, action: 7, index: null } : a;
  return a;
};
self.onmessage = async ({ data }) => {
  if (data.kind === 'answer') { const r = resolve; resolve = null; r?.(data.answer); return; }
  if (data.kind === 'ack') { const r = ack; ack = null; r?.(); return; }
  if (data.kind === 'mode') { chainMode = data.mode; return; }
  if (data.kind !== 'start') return;
  try {
    const list = await cardList(), cards = new Map(list.map(c => [c.id, c])); scripts = new Scripts(cards, await get('kv', 'info'));
    await scripts.ready(data.decks.flatMap(d => [...d.main, ...d.extra]), (done, all) => postMessage({ kind: 'load', done, all })); postMessage({ kind: 'load' });
    const me = data.me, match = (c, ops) => cardMatchesOpcode(engineCard(c), ops);
    // 상대 실력: 초급은 가끔 놓치고, 중급은 정해진 규칙대로, 상급부터는 여러 수를 둬 보고 고름
    const foe = 1 - me, level = data.level ?? 2;
    const ai = level >= 2 ? createThinker(cards, foe, match, level === 3 ? { time: 700, reply: 2, sims: 60 } : { time: 250, deep: false, reply: 0 }) : level === 0 ? clumsy(createAI(cards, foe, match)) : createAI(cards, foe, match);
    const watch = chainWatch(me); let why = '';
    const human = (msg, ctx, retry) => {
      if (msg.type === MSG.CHAIN && !msg.forced && !retry) {
        why = watch.why(msg, ctx, chainMode); if (!why) return { type: 8, index: null };
      }
      return new Promise(r => {
        resolve = r;
        const options = msg.type === MSG.ANNOUNCE ? list.filter(c => match(c, msg.opcodes)).map(c => c.id) : null;
        postMessage({ kind: 'ask', msg, hint: ctx.hint, chain: ctx.chain, retry, options, why });
      });
    };
    const players = []; players[me] = human; players[1 - me] = async (m, c, r) => {
      if (level < 2 || m.type === MSG.CHAIN && !m.selects.length) return ai(m, c, r);
      postMessage({ kind: 'think' }); const a = ai(m, c, r); postMessage({ kind: 'thought' }); return a;
    };
    const seed = data.seed ? data.seed.map(BigInt) : [...crypto.getRandomValues(new BigUint64Array(4))].map(x => x | 1n); postMessage({ kind: 'seed', seed: seed.map(String) });
    const result = await runDuel({
      createCore, cards, getScript, decks: data.decks, seed, players,
      tape: data.tape, onAnswer: answer => postMessage({ kind: 'taped', answer }), onLive: state => postMessage({ kind: 'live', state }),
      onFrame: f => { watch.see(f.msgs); if (f.past) { postMessage({ kind: 'frame', ...f }); return; } return new Promise(r => { ack = r; postMessage({ kind: 'frame', ...f }); }); },
      onRewind: n => postMessage({ kind: 'rewind', n }),
      onError: text => postMessage({ kind: 'log', text }),
    });
    postMessage({ kind: 'end', ...result });
  } catch (e) { postMessage({ kind: 'error', text: String(e?.message ?? e) }); }
};
