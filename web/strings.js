// 엔진 안내 문구의 한글 표시
const pairs = (s, start) => Object.fromEntries(s.split('|').map((t, i) => [start + i, t]));
export const SYS = {
  1: '일반 소환', 2: '특수 소환', 3: '반전 소환', 7: '발동', 10: '카운터를 제거', 11: 'LP를 지불', 12: '소재를 제거',
  ...pairs('드로우 페이즈|스탠바이 페이즈|메인 페이즈|메인 페이즈를 끝내려 합니다|배틀 페이즈|배틀 페이즈 종료|엔드 페이즈|일반 드로우 전|배틀 페이즈 개시|배틀 페이즈를 끝내려 합니다|전투가 되감기되었습니다. 공격을 계속할까요?|직접 공격할까요?|배틀 페이즈를 한 번 더 할까요?', 20),
  40: '데미지 스텝 개시', 41: '데미지 계산 전', 42: '데미지 계산 시', 43: '데미지 계산 후', 44: '데미지 스텝 종료',
  60: '앞면', 61: '뒷면', 65: '효과 사용', 66: '공개 상태 유지', 70: '몬스터 카드', 71: '마법 카드', 72: '함정 카드',
  ...pairs('릴리스 없이 일반 소환할까요?|추가 일반 소환을 사용할까요?|상대 몬스터를 사용할까요?|소재를 계속 고를까요?|이 카드의 효과를 지금 발동할까요?|"%ls"의 효과를 사용할까요?|"%ls"의 효과로 파괴를 막을까요?|"%ls"을(를) 마법 & 함정 존에 놓을까요?|코스트를 대신하는 효과를 적용할까요?', 90),
  200: '"%ls"의 효과를 사용할까요?', 203: '카드의 효과를 발동할까요?', 210: '카드를 계속 고를까요?', 221: '"%ls"의 효과를 발동할까요?', 222: '유발 효과를 발동할까요?',
  ...pairs('릴리스할 카드를 고르세요|버릴 카드를 고르세요|파괴할 카드를 고르세요|제외할 카드를 고르세요|묘지로 보낼 카드를 고르세요|패로 되돌릴 카드를 고르세요|패에 넣을 카드를 고르세요|덱으로 되돌릴 카드를 고르세요|일반 소환할 카드를 고르세요|특수 소환할 카드를 고르세요|세트할 카드를 고르세요|융합 소재를 고르세요|싱크로 소재를 고르세요|엑시즈 소재를 고르세요|앞면 표시 카드를 고르세요|뒷면 표시 카드를 고르세요|공격 표시 몬스터를 고르세요|수비 표시 몬스터를 고르세요|장착할 카드를 고르세요|제거할 엑시즈 소재를 고르세요|컨트롤을 바꿀 몬스터를 고르세요|대신할 카드를 고르세요|앞면 공격 표시 몬스터를 고르세요|앞면 수비 표시 몬스터를 고르세요|뒷면 공격 표시 몬스터를 고르세요|뒷면 수비 표시 몬스터를 고르세요|보여 줄 카드를 고르세요|필드에 놓을 카드를 고르세요|표시 형식을 바꿀 몬스터를 고르세요|자신의 카드를 고르세요|상대의 카드를 고르세요|어드밴스 소환할 때 릴리스할 몬스터를 고르세요|엑시즈 소재를 제거할 몬스터를 고르세요|링크 소재를 고르세요|필드에 남길 카드를 고르세요', 500),
  ...pairs('공격 대상을 고르세요|발동할 효과를 고르세요|효과의 대상을 고르세요|앞면과 뒷면 중에서 고르세요|주사위 결과를 고르세요|카드 종류를 선언하세요|선택지를 고르세요|적용할 효과를 고르세요', 549),
  ...pairs('선택하세요|표시 형식을 고르세요|속성을 선언하세요|종족을 선언하세요|카드 이름을 선언하세요|숫자를 선언하세요|발동할 효과를 고르세요|레벨/랭크를 선언하세요|처리할 카드를 고르세요|놓을 존을 고르세요|사용할 수 없게 할 존을 고르세요|이동할 존을 고르세요|카운터를 놓을 카드를 고르세요|패에 넣을 카드를 고르세요|묘지로 보낼 카드를 고르세요|효과를 무효로 할 카드를 고르세요|공격력/수비력을 바꿀 카드를 고르세요|효과를 적용할 카드를 고르세요|소재로 할 카드를 고르세요|묘지로 되돌릴 카드를 고르세요', 560),
  ...pairs('덱|패|몬스터 존|마법 & 함정 존|묘지|제외|엑스트라 덱|엑시즈 소재|필드 존|펜듈럼 존|땅|물|화염|바람|빛|어둠|신', 1000),
  ...pairs('전사족|마법사족|천사족|악마족|언데드족|기계족|물족|화염족|암석족|비행야수족|식물족|곤충족|번개족|드래곤족|야수족|야수전사족|공룡족|어류족|해룡족|파충류족|사이킥족|환신야수족|창조신족|환룡족|사이버스족|환상마족', 1020),
  ...pairs('몬스터|마법|함정||일반|효과|융합|의식|함정 몬스터|스피릿|유니온|듀얼|튜너|싱크로|토큰||속공|지속|장착|필드|카운터|리버스|툰|엑시즈|펜듈럼|특수 소환|링크', 1050),
  ...pairs('몬스터 파괴|마법/함정 파괴|덱 파괴|패 버리기|묘지로 보내기|패로 되돌리기|덱으로 되돌리기|제외|드로우|서치|공격력/수비력 변경|레벨/랭크 변경|표시 형식 변경|관통|직접 공격|복수 공격|발동 무효|효과 무효|데미지|LP 회복|특수 소환', 1100),
  ...pairs('발동|일반 소환|특수 소환|세트|반전 소환|수비 표시로|공격 표시로|공격|보기|세트|펜듈럼 존에 발동|효과 처리|효과 리셋|펜듈럼 소환', 1150),
  ...pairs('융합 소환|의식 소환|싱크로 소환|엑시즈 소환|링크 소환', 1170),
};
export function describe(desc, cards, name = '') {
  const n = BigInt(desc ?? 0), code = Number(n >> 20n), i = Number(n & 0xfffffn);
  if (!code) return (SYS[i] ?? '').replace('%ls', name);
  return cards.get(code)?.str[i] ?? '';   // 카드 데이터를 만들 때 이미 한글로 옮겨 둠
}
const named = (bits, base, v) => { const out = []; for (let i = 0; i < bits; i++) if ((BigInt(v) >> BigInt(i)) & 1n) out.push(SYS[base + i]); return out; };
export const attrName = v => named(7, 1010, v).join('/');
export const raceName = v => named(26, 1020, v).join('/');
// 카드에 적힌 종류 줄: [드래곤족 / 싱크로 / 튜너 / 효과], 【지속 마법】
const KINDS = [[0x80, '의식'], [0x40, '융합'], [0x2000, '싱크로'], [0x800000, '엑시즈'], [0x4000000, '링크'], [0x1000000, '펜듈럼'], [0x2000000, '특수 소환'], [0x200, '스피릿'], [0x400000, '툰'], [0x400, '유니온'], [0x800, '듀얼'], [0x200000, '리버스'], [0x1000, '튜너'], [0x4000, '토큰'], [0x20, '효과'], [0x10, '일반']];
export function typeLine(c) {
  if (c.t & 1) return `[${[raceName(c.race), ...KINDS.filter(([b]) => c.t & b).map(k => k[1])].join(' / ')}]`;
  return `${c.t & 2 ? '마법' : '함정'} 카드`;
}
export const levelOf = c => c.pl ?? (c.lv & 0xff);
const val = v => v < 0 ? '?' : v;
export const atkLine = c => `ATK/${val(c.atk)}` + (c.t & 0x4000000 ? '' : ` DEF/${val(c.def)}`);
export function statLine(c) {
  if (!(c.t & 1)) { const sub = named(27, 1050, c.t & ~6).filter(Boolean).at(-1) ?? '일반'; return `${sub} ${c.t & 2 ? '마법' : '함정'} 카드`; }
  const kind = c.t & 0x4000000 ? 'LINK－' : c.t & 0x800000 ? '랭크 ' : '레벨 ';
  return `${typeLine(c)}\n${attrName(c.attr)} 속성, ${kind}${levelOf(c)}${c.t & 0x1000000 ? `, 펜듈럼 스케일 ${c.lv >>> 24}` : ''}\n${atkLine(c)}`;
}
export const WIN_REASON = { 0: '항복', 1: 'LP가 0이 됨', 2: '덱에서 드로우할 수 없음', 3: '시간 초과' };
// 카드의 효과로 승리한 이유
for (const [i, n] of '봉인된 엑조디아|종언의 카운트다운|독사신 베노미나가|빛의 창조신 호르아크티|궁극봉인신 엑조디오스|위저 보드|라스트 배틀!|No.88 기믹 퍼핏－데스티니 레오|CNo.88 기믹 퍼핏－디저스터 레오|잭팟 7|영혼의 릴레이|고스트릭의 타천사|환황룡의 천와|F.A. 위너즈|비행코끼리|수호신 엑조디아|진 엑조디아|CiNo.1000 몽환허광신 누메로니어스 누메로니아|자리뺏기－육쌍환'.split('|').entries()) WIN_REASON[16 + i] = `"${n}"의 효과`;

// ---------- 카드 글을 효과별로 ----------
const memo = new Map();
export function segments(c) {
  if (memo.has(c.id)) return memo.get(c.id);
  const lines = [], parts = []; let zone = '';
  for (const block of c.desc.split(/(\[펜듈럼 효과\]|\[몬스터 효과\])/)) {
    if (/^\[(펜듈럼|몬스터) 효과\]$/.test(block)) { zone = block.includes('펜듈럼') ? '펜듈럼 ' : ''; lines.push({ head: block.slice(1, -1) }); continue; }
    if (!block.trim()) continue;
    const at = [...block.matchAll(/[①②③④⑤⑥⑦⑧⑨]:/g)].map(m => m.index), lead = (at.length ? block.slice(0, at[0]) : block).trim();
    if (lead) { const own = !at.length && zone ? parts.push({ mark: zone.trim(), text: lead }) - 1 : -1; lines.push({ text: lead, i: own }); }
    at.forEach((a, k) => { const text = block.slice(a + 2, at[k + 1] ?? block.length).trim(), i = parts.push({ mark: zone + block[a], text }) - 1; lines.push({ mark: block[a], text, i }); });
  }
  if (!parts.length) { parts.push({ mark: '', text: c.desc.trim() }); lines.length = 0; lines.push({ text: c.desc.trim(), i: 0 }); }
  const out = { lines, parts }; memo.set(c.id, out); return out;
}
const SUMMONS = { 1170: '융합 소환', 1171: '의식 소환', 1172: '싱크로 소환', 1173: '엑시즈 소환', 1174: '링크 소환', 1068: '장착' };
// 발동한 효과가 몇 번째인지. 모르면 -1, 카드를 놓기만 하는 발동이면 -2
// fresh: 마법과 함정을 지금 막 발동했는지 (이미 앞면이던 카드의 효과와 구분)
export function effectOf(c, desc, where = 0, fresh = where === 2) {
  const { parts } = segments(c), n = BigInt(desc ?? 0), code = Number(n >> 20n), i = Number(n & 0xfffffn);
  if (!code && i === 1160) return -2;
  const known = n === 0n ? c.fx?.[-1] : code === c.id || code === c.alias ? c.fx?.[i] : undefined;
  if (known !== undefined) return known;
  if (fresh && c.t & 6 && c.t & 0xe0000 && !code) { const k = parts.findIndex(p => /(이 카드의 발동시의 효과 처리|이 카드를 발동할 수|이 카드를 발동한다)/.test(p.text)); return k < 0 ? -2 : k; }
  if (parts.length === 1) return parts[0].text.includes('발동') || c.t & 6 ? 0 : -1;
  if (SUMMONS[i] && !code) { const k = parts.findIndex(p => p.text.includes(SUMMONS[i])); if (k >= 0) return k; }
  // 번호가 없는 효과는 발동한 자리와 카드 글로 좁힘
  const PLACES = [[16, /(묘지의 이 카드|이 카드가 묘지(에|로)|묘지에서 이 카드|이 카드를 묘지에서|묘지에 존재하는 이 카드)/], [2, /(패의 이 카드|이 카드를 패에서|패에서 이 카드|이 카드가 패에|이 카드를 버리|이 카드를 상대에게 보여|이 카드가 덱에서 패에)/], [32, /(제외된 이 카드|제외되어 있는 이 카드|이 카드가 제외)/]];
  const does = p => /(발동할 수 있다|발동한다|할 수 있다|효과를 (발동|적용))/.test(p.text), here = PLACES.find(x => x[0] === where)?.[1];
  let fit = parts.map((p, k) => k).filter(k => does(parts[k]) && (fresh || !/이 카드의 발동시의 효과 처리/.test(parts[k].text)) && !(parts[k].mark.startsWith('펜듈럼') !== !!(where & 8 && c.t & 0x1000000 && c.t & 1)));
  if (here) fit = fit.filter(k => here.test(parts[k].text)); else if (where & 12) fit = fit.filter(k => !PLACES.some(x => x[1].test(parts[k].text) && !/이 카드가 (묘지|제외)/.test(parts[k].text)));
  const unnamed = fit.filter(k => !Object.values(c.fx ?? {}).includes(k)); if (unnamed.length === 1) return unnamed[0]; if (fit.length === 1) return fit[0];
  if (c.t & 6) return c.t & 0xe0000 ? fresh ? -2 : -1 : parts.findIndex(p => /발동할 수|발동한다/.test(p.text));
  return -1;
}
// 카드 글을 화면에 그림. active가 지금 발동한 효과
export function writeText(box, c, active = -1) {
  box.replaceChildren(...segments(c).lines.map(l => {
    const p = document.createElement('p'); if (l.head) { p.className = 'fx-head'; p.textContent = l.head; return p; }
    p.className = 'fx' + (l.i >= 0 && l.i === active ? ' now' : ''); if (l.mark) { const m = document.createElement('b'); m.textContent = l.mark; p.append(m); } p.append(l.text); return p;
  }));
  box.classList.toggle('picked', active >= 0); box.querySelector('.now')?.scrollIntoView({ block: 'nearest' });
}
