// 미션, 도전과제, 상점, 전적 화면
import { el, ask, library, match, refreshLimits } from './decks.js';
import { FEATS, SHOP, LEVELS, DAILY, DAILY_ALL, WEEKLY, missionText, swap, buy, titlesOf, dayOf, weekOf } from './goals.js';
import { mine, keep, gem } from './purse.js';
import { saveSleeve } from './sleeves.js';
import { play } from './sound.js';
import { mate } from './mate.js';
import { watchLimits } from './limits.js';
const $ = id => document.getElementById(id), view = $('view');
let save = await mine(true);
const decks = (await library()).decks, home = () => decks.find(d => d.key === match()[0]) ?? decks.find(d => d.key === 'preset:푸른 눈') ?? decks[0];
const TABS = [['mission', '미션'], ['feat', '도전과제'], ['shop', '상점'], ['record', '전적']];
const bar = (v, n) => { const b = el('span', 'bar'), i = el('i'); i.style.width = Math.min(100, v / n * 100) + '%'; b.append(i); b.setAttribute('role', 'img'); b.setAttribute('aria-label', `${n.toLocaleString()} 중 ${Math.min(v, n).toLocaleString()}`); return b; };
const count = (v, n) => `${Math.min(v, n).toLocaleString()} / ${n.toLocaleString()}`;
const purse = () => $('purse').replaceChildren(gem(save.gems));

function mission(m, gems, again) {
  const r = el('li', m.v >= m.n ? 'done' : ''), t = el('div', 'what'); t.append(el('b', '', missionText(m)), bar(m.v, m.n));
  r.append(t, el('span', 'num', m.v >= m.n ? '완료' : count(m.v, m.n)), gem(gems)); if (again) r.append(again); return r;
}
const draw = {
  mission() {
    const now = new Date(), left = 24 - now.getHours(), days = 7 - (now.getDay() + 6) % 7, day = el('ul', 'quests'), week = el('ul', 'quests'), done = save.day.list.filter(m => m.v >= m.n).length;
    save.day.list.forEach((m, i) => {
      let b = null; if (!save.day.swapped && m.v < m.n) { b = el('button', 'link', '바꾸기'); b.setAttribute('aria-label', `"${missionText(m)}" 미션 바꾸기`); b.onclick = async () => { if (!await ask(`"${missionText(m)}" 미션을 다른 것으로 바꿀까요?`, '하루에 한 번만 바꿀 수 있습니다. 지금까지 센 것은 사라집니다.', '미션 바꾸기', false)) return; if (swap(save, i)) { await keep(); play('shuffle'); show(); } }; }
      day.append(mission(m, DAILY, b));
    });
    save.week.list.forEach(m => week.append(mission(m, WEEKLY)));
    const all = el('p', 'all' + (save.day.all ? ' done' : '')); all.append(el('span', '', save.day.all ? '오늘의 미션을 모두 끝냈습니다' : `세 개를 모두 끝내면 더 받습니다 (${done} / 3)`), gem(DAILY_ALL));
    const col = (name, note, ...x) => { const s = el('section'), h = el('header'); h.append(el('h2', '', name), el('span', '', note)); s.append(h, ...x); return s; };
    const w = el('div', 'two'); w.append(col('오늘의 미션', left > 1 ? `${left}시간 뒤 새로 바뀜` : '곧 새로 바뀜', day, all), col('이번 주 미션', days > 1 ? `${days}일 뒤 새로 바뀜` : '내일 새로 바뀜', week)); return [w, el('p', 'tip', '듀얼을 끝내면 자동으로 세고, 끝낸 미션의 다이아는 바로 들어옵니다.')];
  },
  feat() {
    const g = el('div', 'feats'), got = FEATS.filter(f => save.got[f.id]).length, names = titlesOf(save), pick = el('label', 'title', '칭호 '), sel = el('select', 'field'); sel.id = 'title';
    sel.append(new Option('쓰지 않음', ''), ...names.map(n => new Option(n, n))); sel.value = names.includes(save.title) ? save.title : ''; sel.onchange = async () => { save.title = sel.value; await keep(); play('save'); }; pick.append(sel);
    const top = el('div', 'topline'); top.append(el('p', '', `${FEATS.length}개 중 ${got}개를 이루었습니다.${names.length ? '' : ' 칭호는 도전과제를 이루면 생깁니다.'}`), ...names.length ? [pick] : []);
    const order = f => save.got[f.id] ? 2 : f.now(save) > 0 ? 0 : 1;
    for (const f of [...FEATS].sort((a, b) => order(a) - order(b) || b.now(save) / b.goal - a.now(save) / a.goal)) {
      const ok = save.got[f.id], c = el('article', ok ? 'done' : ''), v = f.now(save); c.append(el('h3', '', f.name), el('p', '', f.text)); if (f.title) c.append(el('p', 'grant', `칭호 "${f.title}"`));
      const foot = el('footer'); foot.append(ok ? el('span', '', `${ok.split('-').map(Number).slice(1).join('월 ')}일에 이룸`) : f.goal > 1 ? bar(v, f.goal) : el('span'), ...ok || f.goal === 1 ? [] : [el('span', 'num', count(v, f.goal))], gem(f.gems)); c.append(foot); g.append(c);
    }
    return [top, g];
  },
  shop() {
    const d = home(), block = (kind, name) => {
      const s = el('section', 'shelf of-' + kind), g = el('div', 'goods'); s.append(el('h2', '', name), g);
      for (const x of [...kind === 'mate' ? [{ id: 'mate:rabbit', name: '달토끼', price: 0 }] : [], ...SHOP.filter(x => x.id.startsWith(kind))]) {
        const id = x.id.split(':')[1], own = !x.price || save.owned.includes(x.id), c = el('article'), p = el('div', 'pic'), b = el('button', 'btn' + (own ? '' : ' buy')); p.style.backgroundImage = `url("/card-arena/web/${kind}s/${id}${kind === 'field' ? '-s' : ''}.webp")`; if (kind === 'mate') { p.style.backgroundImage = ''; p.append(mate(id)); }
        if (own && kind === 'mate') { const on = save.mate === id; b.textContent = on ? '함께하는 중' : '함께하기'; b.setAttribute('aria-pressed', on); b.onclick = async () => { save.mate = on ? '' : id; await keep(); play('save'); show(); }; }
        else if (own) { b.textContent = '내 덱에 쓰기'; b.onclick = async () => { if (kind === 'sleeve') await saveSleeve(d.key, id); else { let f = {}; try { f = JSON.parse(localStorage.getItem('fields') ?? '{}'); } catch {} f[d.key] = id; localStorage.setItem('fields', JSON.stringify(f)); } play('sleeve'); b.textContent = `"${d.name}" 덱에 적용됨`; b.disabled = true; }; }
        else { b.append(gem(x.price)); b.setAttribute('aria-label', `${x.name}, 다이아 ${x.price}개로 사기`); b.disabled = save.gems < x.price; b.onclick = async () => {
          if (!await ask(`"${x.name}" ${name}를 ${kind === 'mate' ? '데려올까요' : '살까요'}?`, `다이아 ${x.price.toLocaleString()}개를 쓰고 ${(save.gems - x.price).toLocaleString()}개가 남습니다.`, kind === 'mate' ? '데려오기' : '사기', false)) return;
          save = await mine(true); if (!buy(save, x.id)) return show(); await keep(); play('coin'); purse(); show(); }; }
        c.append(p, el('h3', '', x.name), b); if (!own && save.gems < x.price) c.append(el('small', '', `다이아 ${(x.price - save.gems).toLocaleString()}개가 더 필요합니다`)); else c.append(el('small', '', own ? kind === 'mate' && save.mate === id ? '한 번 더 누르면 쉬게 함' : '가지고 있음' : '')); g.append(c);
      } return s; };
    return [el('p', 'tip top', `산 것은 계속 쓸 수 있습니다. "내 덱에 쓰기"를 누르면 지금 대진에 세운 "${d.name}" 덱에 적용됩니다.`), block('sleeve', '슬리브'), block('field', '배틀 필드'), block('mate', '메이트')];
  },
  record() {
    const st = save.stats, rate = (w, l) => w + l ? Math.round(w / (w + l) * 100) + '%' : '-', top = el('dl', 'sum');
    for (const [k, v] of [['듀얼', `${st.play.toLocaleString()}번`], ['승리', `${st.win.toLocaleString()}번`], ['승률', rate(st.win, st.lost)], ['지금 연승', `${st.streak}번`], ['최고 연승', `${st.best}번`], ['가장 큰 한 방', st.maxHit.toLocaleString()], ['가장 긴 체인', String(st.maxChain)]]) top.append(el('dt', '', k), el('dd', '', v));
    const table = (name, first, rows) => { const s = el('section'), t = el('table'), h = el('tr'), body = el('tbody'), head = el('thead'); for (const x of [first, '승', '패', '승률']) { const c = el('th', '', x); c.scope = 'col'; h.append(c); } head.append(h); for (const [n, w, l] of rows) { const r = el('tr'), c = el('th', '', n); c.scope = 'row'; r.append(c, ...[w, l, rate(w, l)].map(x => el('td', '', String(x)))); body.append(r); } t.append(head, body); s.append(el('h2', '', name), t); return s; };
    if (!st.play) return [el('p', 'none', '아직 끝까지 한 듀얼이 없습니다. 듀얼을 끝내면 여기에 전적이 쌓입니다.')];
    const w = el('div', 'two'); w.append(table('상대 실력별', '실력', LEVELS.map((n, i) => [n, st.levels[i]?.w ?? 0, st.levels[i]?.l ?? 0])), table('덱별', '내 덱', Object.values(st.decks).sort((a, b) => b.w + b.l - a.w - a.l).slice(0, 30).map(d => [d.name, d.w, d.l]))); return [top, w];
  },
};
function show(focus) {
  const tab = TABS.find(t => '#' + t[0] === location.hash)?.[0] ?? 'mission'; purse();
  $('tabs').replaceChildren(...TABS.map(([k, n]) => { const b = el('button', '', n); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', k === tab); b.tabIndex = k === tab ? 0 : -1; b.onclick = () => { location.hash = k; }; return b; }));
  $('navshop').toggleAttribute('aria-current', tab === 'shop'); $('navgoal').toggleAttribute('aria-current', tab !== 'shop'); view.className = tab; view.replaceChildren(...draw[tab]()); if (focus) $('tabs').querySelector('[aria-selected=true]').focus();
}
$('tabs').onkeydown = e => { const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!k) return; e.preventDefault(); const l = [...$('tabs').children], i = l.findIndex(b => b.tabIndex === 0); l[(i + k + l.length) % l.length].click(); setTimeout(() => show(true)); };
addEventListener('hashchange', () => { show(); scrollTo(0, 0); });
// 켜 둔 채로 날짜가 바뀌면 새 미션으로
const fresh = async () => { if (save.day.date !== dayOf(new Date()) || save.week.date !== weekOf(new Date())) { save = await mine(true); await keep(); show(); } };
setInterval(fresh, 60000); addEventListener('focus', async () => { save = await mine(true); show(); });
keep().catch(() => {}); show(); await refreshLimits(); watchLimits(); document.documentElement.dataset.ready = 1;
