// 휴대폰판에만 있는 것: 백업, 덱 파일 불러오기
import { el, ask } from './decks.js';
import { backup, restore, readYdk, saveDeck, plain } from './backend.js';
const $ = id => document.getElementById(id), page = document.documentElement.dataset.page;
function window_(title, ...parts) {
  const box = el('dialog', 'tell'), row = el('div', 'line'), x = el('button', 'btn', '닫기'), msg = el('p'); msg.setAttribute('role', 'status'); x.onclick = () => box.close(); box.onclose = () => box.remove(); box.onclick = e => { if (e.target === box) box.close(); };
  row.append(x); box.append(el('h2', '', title), ...parts, msg, row); document.body.append(box); box.showModal(); return { box, row, msg };
}
// 백업 파일이면 되돌리고, 덱 파일이면 내 덱에 넣음
async function take(files, msg) {
  let decks = 0, back = false; const wrong = [];
  for (const f of files) try {
    const text = await f.text();
    if (/^\s*\{/.test(text)) { await restore(JSON.parse(text)); back = true; }
    else { const { d, lost } = readYdk(text); if (!d.main.length && !d.extra.length) throw 0; await saveDeck(f.name.replace(/\.\w+$/, ''), d); decks++; if (lost) wrong.push(`"${plain(f.name.replace(/\.\w+$/, ''))}"에서 모르는 카드 ${lost}장은 뺐습니다.`); }
  } catch (e) { wrong.push(`"${f.name}"은(는) 덱 파일이나 백업 파일이 아닙니다.`); }
  msg.textContent = [back ? '백업을 되돌렸습니다.' : '', decks ? `덱 ${decks}개를 내 덱에 넣었습니다.` : '', ...wrong].filter(Boolean).join(' '); return back || decks;
}
function fileButton(label, msg, done) { const b = el('label', 'btn filebtn', label), i = el('input'); i.type = 'file'; i.multiple = true; i.onchange = async () => { const files = [...i.files]; i.value = ''; if (await take(files, msg)) done(); }; b.append(i); return b; }
if (page === 'home') $('offline').onclick = () => {
  let changed = false; const { box, row, msg } = window_('백업', el('p', '', '덱과 다이아, 미션 기록은 이 휴대폰의 브라우저 안에만 있습니다. 브라우저 기록을 지우면 함께 사라지니 가끔 파일로 저장해 두세요.'), el('p', '', '노트북판의 decks 폴더에 있는 덱 파일(.ydk)도 여기서 불러올 수 있습니다.'));
  const save = el('button', 'btn main', '파일로 저장하기');
  save.onclick = async () => {
    const name = `카드아레나 백업 ${new Date().toISOString().slice(0, 10)}.json`, file = new File([JSON.stringify(await backup())], name, { type: 'application/json' });
    if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); msg.textContent = '저장했습니다.'; } catch (e) { if (e.name !== 'AbortError') down(file); } } else down(file);
  };
  const down = file => { const a = el('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); msg.textContent = '내려받은 파일에 저장했습니다.'; };
  row.prepend(save, fileButton('파일 불러오기', msg, () => changed = true)); box.addEventListener('close', () => { if (changed) location.reload(); });
};
if (page === 'library') $('import').onclick = () => {
  let changed = false; const text = el('textarea', 'field'), name = el('input', 'field'), l1 = el('label', '', '덱 이름'), l2 = el('label', '', '덱 내용'); name.maxLength = 60; text.rows = 5; text.placeholder = '#main\n89631139\n...'; l1.append(name); l2.append(text);
  const { box, row, msg } = window_('덱 파일 불러오기', el('p', '', '.ydk 파일을 고르거나, 파일 내용을 붙여 넣으세요.'), l1, l2), put = el('button', 'btn main', '붙여 넣은 덱 저장하기'); box.classList.add('paste');
  put.onclick = async () => { const { d, lost } = readYdk(text.value), n = d.main.length + d.extra.length; if (!n) return msg.textContent = '카드 번호를 찾지 못했습니다.'; try { await saveDeck(name.value, d); changed = true; msg.textContent = `카드 ${n}장을 저장했습니다.${lost ? ` 모르는 카드 ${lost}장은 뺐습니다.` : ''}`; } catch (e) { msg.textContent = e.message; } };
  row.prepend(put, fileButton('파일 고르기', msg, () => changed = true)); box.addEventListener('close', () => { if (changed) location.href = location.pathname + '?tab=mine'; });
};

// 길게 누르면 크게 보기 (노트북판의 오른쪽 클릭). 빈 곳을 길게 눌러도 '아니요'로 답하지 않게 막음
let hold = 0, from = null, held = false, ours = false;
addEventListener('pointerdown', e => {
  clearTimeout(hold); held = false; if (e.pointerType === 'mouse') return; const c = e.target.closest?.('.card,.pic,.pile'); if (!c) return; from = [e.clientX, e.clientY];
  hold = setTimeout(() => { const t = c.isConnected && (c.matches('.pile') ? null : c); if (!t) return; held = true; ours = true; t.dispatchEvent(new MouseEvent('contextmenu', { bubbles: false, cancelable: true })); ours = false; navigator.vibrate?.(12); }, 430);
}, true);
addEventListener('pointermove', e => { if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 10) clearTimeout(hold); }, true);
for (const n of ['pointerup', 'pointercancel', 'scroll']) addEventListener(n, () => clearTimeout(hold), true);
addEventListener('click', e => { if (held) { held = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
if (matchMedia('(pointer:coarse)').matches) addEventListener('contextmenu', e => { if (!ours && !e.target.closest('input,textarea')) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
// ---------- 뼈대: 위 막대와 아래 메뉴 ----------
const small = matchMedia('(max-width:800px) and (orientation:portrait),(max-height:500px) and (orientation:landscape)'), HOME = '/card-arena/';
const act = (label, fn, cls = '') => { const b = el('button', cls, label); b.type = 'button'; b.onclick = fn; return b; };
const ICON = { duel: '<path d="M12 2.5 20.5 7v10L12 21.500 3.500 17V7z"/><path d="m8.500 15.500 7-7M8.500 8.500l7 7"/>', deck: '<path d="M8 4.500h9.500v14H8z"/><path d="M8 7.500 5 8.300l3 11.200 5.500-1"/>', mission: '<path d="M12 2.800 21.200 12 12 21.200 2.800 12z"/><path d="m8.500 12 2.500 2.500 4.500-5"/>', shop: '<path d="M5 8.500h14l1 12H4z"/><path d="M8.500 11V7a3.500 3.500 0 0 1 7 0v4"/>', more: '<path d="M4 7h16M4 12h16M4 17h16"/>' };
const icon = k => { const t = document.createElement('template'); t.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`; return t.content.firstChild; };
// 목록 창. items: [이름, 설명, 하는 일, 모양, 못 누름]
function listBox(title, items) {
  const box = el('dialog', 'tell sheetlist'), list = el('div', 'more'), row = el('div', 'line'), x = act('닫기', () => box.close(), 'btn');
  for (const [name, note, fn, cls = '', off = false] of items) { const b = act('', () => { box.close(); fn(); }, cls); b.append(el('b', '', name)); if (note) b.append(el('small', '', note)); b.disabled = off; list.append(b); }
  row.append(x); box.append(el('h2', '', title), list, row); box.onclose = () => box.remove(); box.onclick = e => { if (e.target === box) box.close(); }; document.body.append(box); box.showModal(); x.focus({ preventScroll: true });
}
const hit = s => document.querySelector(s)?.click(), dotted = () => !!document.querySelector('[data-limits].dot');
if (page !== 'duel' && page !== 'edit') {
  const top = el('header'), name = el('strong'); top.id = 'topbar'; if (page !== 'quest') { name.setAttribute('role', 'heading'); name.setAttribute('aria-level', 1); } top.append(name); document.body.prepend(top);
  const dock = el('nav'); dock.id = 'dock'; dock.setAttribute('aria-label', '주 메뉴');
  const tab = (k, label, href) => { const a = el('a'); a.href = href; a.dataset.tab = k; a.append(icon(k), label); dock.append(a); return a; };
  tab('duel', '듀얼', HOME); tab('deck', '덱', HOME + 'decks.html'); tab('mission', '미션', HOME + 'goals.html#mission'); tab('shop', '상점', HOME + 'goals.html#shop');
  const away = where => page === 'home' ? hit('#' + where) : location.href = HOME + '#' + where;
  const more = act('', () => listBox('더보기', [
    ['금제', '지금 시행 중인 금지, 제한 카드와 바뀔 카드', () => hit('[data-limits]'), dotted() ? 'new' : ''],
    ['소리', '음악, 효과음, 배경음 크기', () => hit('[data-sound]')],
    ['백업과 불러오기', '덱과 다이아를 파일로 저장하거나 되돌리기', () => away('offline')],
    ['카드 자료', '새로 나온 카드 받기', () => away('update')],
    ...matchMedia('(display-mode:standalone)').matches || navigator.standalone ? [] : [['앱처럼 쓰기', '주소창 없이 화면을 꽉 채워서 듀얼하기', () => window_('앱처럼 쓰기', el('p', '', '아이폰: 사파리 아래의 공유 단추를 누르고 "홈 화면에 추가"를 고르세요.'), el('p', '', '안드로이드: 크롬 메뉴에서 "홈 화면에 추가"를 고르세요.'), el('p', '', '홈 화면에 생긴 아이콘으로 열면 주소창이 사라져 듀얼판이 더 커집니다.')).box]]
  ])); more.append(icon('more'), '더보기'); dock.append(more); document.body.append(dock);
  const mark = () => { const k = page === 'home' ? 'duel' : page === 'library' ? 'deck' : location.hash === '#shop' ? 'shop' : 'mission'; for (const a of dock.querySelectorAll('a')) a.dataset.tab === k ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); name.textContent = { duel: '카드 아레나', deck: '덱', mission: '미션', shop: '상점' }[k]; document.body.classList.toggle('shop', k === 'shop'); };
  mark(); addEventListener('hashchange', mark); new MutationObserver(() => more.classList.toggle('new', dotted())).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] }); more.classList.toggle('new', dotted());
  const nav = document.querySelector('nav.go'), purse = $('purse'), seat = () => { if (purse) (small.matches ? top : nav).append(purse); }; seat(); small.addEventListener('change', seat);
  if (page === 'home' && ['#offline', '#update'].includes(location.hash)) { const k = location.hash; history.replaceState(null, '', location.pathname); hit(k); }
  if (page === 'quest') { const t = el('nav'); t.id = 'shoptabs'; t.setAttribute('aria-label', '상품 종류'); for (const [k, n] of [['sleeve', '슬리브'], ['field', '필드'], ['mate', '메이트']]) t.append(act(n, () => document.querySelector('.of-' + k)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }))); document.querySelector('main').prepend(t); }
  if (page === 'library') { const a = el('a', 'act', '새 덱'); a.href = HOME + 'edit.html'; top.append(act('불러오기', () => hit('#import'), 'act'), a); }
}
// 덱 보관함: 덱을 누르면 그 덱의 화면이 열리고, 뒤로 가기로 닫힘
if (page === 'library') {
  const shut = act('덱 목록', () => history.state?.deck ? history.back() : document.body.classList.remove('open')); shut.id = 'shut'; document.body.append(shut);
  $('list').addEventListener('click', e => { if (small.matches && e.target.closest('.plate')) { $('detail').scrollTop = 0; document.body.classList.add('open'); if (!history.state?.deck) history.pushState({ deck: 1 }, ''); } });
  addEventListener('popstate', () => document.body.classList.remove('open')); if (history.state?.deck) history.replaceState(null, '');
}
if (page === 'edit') {
  const back = el('a'); back.id = 'back'; back.href = HOME + 'decks.html?tab=mine'; back.setAttribute('aria-label', '덱 목록으로'); document.body.append(back);
  const bar = el('div'), at = [0, 0], tabs = [['덱', false], ['카드 찾기', true]].map(([t, find]) => { const b = act(t, () => { if (document.body.classList.contains('find') === find) return; at[+!find] = scrollY; document.body.classList.toggle('find', find); mark(); scrollTo(0, at[+find]); }); b.setAttribute('role', 'tab'); return b; }); bar.id = 'flip'; bar.setAttribute('role', 'tablist'); bar.append(...tabs); document.body.append(bar);
  const mark = () => { const n = $('main').childElementCount, x = $('extra').childElementCount; tabs[0].textContent = `덱 ${n}장${x ? ` + ${x}` : ''}`; tabs.forEach((b, i) => b.setAttribute('aria-selected', document.body.classList.contains('find') === !!i)); };
  new MutationObserver(mark).observe($('main'), { childList: true }); new MutationObserver(mark).observe($('extra'), { childList: true }); if (!$('main').childElementCount) document.body.classList.add('find'); mark();
  // 조건은 단추 하나로 접어 두고, 몇 개를 걸었는지 보여 줌
  const filter = act('조건', () => { const on = document.body.classList.toggle('filters'); filter.setAttribute('aria-expanded', on); }, 'btn'), count = () => { const n = ['attr', 'kind', 'race', 'level', 'scope'].filter(k => $(k).value).length; filter.replaceChildren('조건', ...n ? [el('b', '', String(n))] : []); }; filter.id = 'filter'; filter.setAttribute('aria-expanded', false); $('q').before(filter); $('search').addEventListener('input', count); $('chips').addEventListener('click', () => setTimeout(count));
  let away; new MutationObserver(() => { clearTimeout(away); if ($('msg').textContent) away = setTimeout(() => $('msg').textContent = '', 4500); }).observe($('msg'), { childList: true, characterData: true, subtree: true });
}
if (page === 'duel') {
  const minor = t => [...document.querySelectorAll('#flow .minor')].find(b => b.textContent === t);
  const m = act('', () => listBox('듀얼 메뉴', [
    ['듀얼 기록', '지금까지 일어난 일 보기', () => { if ($('log').hidden) hit('#logopen'); }],
    ['상대 덱 보기', '상대 덱에 든 카드 목록', () => minor('상대 덱 보기')?.click(), '', !minor('상대 덱 보기')],
    ['설정', '소리, 속도, 연출, 필드', () => hit('#setopen')],
    ['나가기', '듀얼은 저장됩니다. 홈에서 이어서 할 수 있습니다', () => location.href = HOME],
    ['항복', minor('항복') ? '이 듀얼을 패배로 끝냅니다' : '내가 고를 차례에 할 수 있습니다', () => minor('항복')?.click(), 'bad', !minor('항복')]
  ]), 'cut8'); m.id = 'duelmenu'; m.setAttribute('aria-label', '듀얼 메뉴'); m.append(icon('more')); $('tools').before(m);
  const shut = act('기록 닫기', () => { if (!$('log').hidden) hit('#logopen'); }, 'btn'); shut.id = 'logshut'; document.body.append(shut);
  addEventListener('pointerdown', e => { if (small.matches && !$('log').hidden && !e.target.closest('#log,#logshut,dialog')) hit('#logopen'); }, true);
  new MutationObserver(() => { if ($('menu').hidden) document.querySelector('.held')?.classList.remove('held'); }).observe($('menu'), { attributes: true, attributeFilter: ['hidden'] });
}

// 아래쪽 알림 한 줄
function note(text, label, act) {
  document.querySelector('.notice.mine')?.remove(); const n = el('aside', 'notice mine'), x = el('button', 'link', '닫기'); n.setAttribute('role', 'status'); n.append(el('p', '', text)); if (label) { const b = el('button', 'btn', label); b.onclick = () => { b.disabled = true; act(); }; n.append(b); } x.onclick = () => n.remove(); n.append(x); document.body.append(n);
}
// 그림 사이트가 막았을 때
addEventListener('art-rest', e => { if (page !== 'duel') note(`그림 사이트가 요청을 잠시 막았습니다. ${new Date(e.detail).toLocaleTimeString('ko', { hour: 'numeric', minute: '2-digit' })} 이후에 다시 받습니다. 듀얼은 그대로 할 수 있습니다.`); });
// 새 판이 받아지면 바로 바꿀 수 있게 알림
navigator.serviceWorker?.getRegistration().then(reg => {
  if (!reg) return; const offer = w => { if (w?.state === 'installed' && navigator.serviceWorker.controller && page !== 'duel') note('새 판이 준비되었습니다.', '지금 바꾸기', () => { navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); w.postMessage('go'); }); };
  offer(reg.waiting); reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => offer(w)); });
}).catch(() => {});
