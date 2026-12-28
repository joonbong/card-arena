// 체인할 기회를 사람에게 물어볼지 정함. 규칙상 기회는 엔진이 모두 알려 주고, 여기서는 같은 질문이 되풀이되는 것만 막음
// auto(자동): 상대가 무언가 했을 때, 그리고 상대 턴의 모든 페이즈와 내 드로우 페이즈에 한 번씩 / on(항상): 기회가 있을 때마다 / off(끄기): 유발 효과만
const PHASE = { 1: '드로우 페이즈', 2: '스탠바이 페이즈', 4: '메인 페이즈 1', 8: '배틀 페이즈', 16: '배틀 스텝', 32: '데미지 스텝', 64: '데미지 계산', 128: '배틀 페이즈', 256: '메인 페이즈 2', 512: '엔드 페이즈' };
export const phaseName = p => PHASE[p] ?? '';
const TRIGGER = 0x7f, SUMMONED = new Set([61, 63, 65]), ATTACK = 110, SET = 54;
export function chainWatch(me) {
  let asked = new Set(), turn = -1, news = '';
  return {
    // 화면에 보낸 소식을 함께 보며, 상대가 소환하거나 공격했는지 기억
    see(msgs) { for (const m of msgs) { if (SUMMONED.has(m.type)) news = 'summon'; else if (m.type === ATTACK) news = 'attack'; else if (m.type === SET && m.controller !== me) news = 'set'; else if (m.type === 41) news = ''; } },
    // 물어볼 까닭. 빈 글이면 묻지 않고 넘어감
    why(msg, ctx, mode) {
      if (!msg.selects.length) return ''; if (msg.forced) return 'forced'; if (msg.spe_count === TRIGGER) return 'trigger'; if (mode === 'off') return '';
      const said = news; news = ''; if (ctx.chain.length) return 'chain'; if (said === 'attack') return 'attack'; if (said === 'summon') return 'summon';
      if (mode === 'on') return 'open'; if (msg.spe_count && ctx.active !== me) return 'open'; if (ctx.active === me && !msg.spe_count && ctx.phase !== 1) return '';
      if (turn !== ctx.turn) { asked = new Set(); turn = ctx.turn; }
      const key = ctx.phase + ':' + msg.selects.map(c => `${c.code}/${c.location}/${c.sequence}`).sort(); if (asked.has(key)) return ''; asked.add(key); return 'open';
    },
  };
}
