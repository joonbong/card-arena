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
// 덱 보관함: 덱을 누르면 그 덱의 화면이 열리고, 뒤로 가기로 닫힘
const small = matchMedia('(max-width:800px) and (orientation:portrait),(max-height:500px) and (orientation:landscape)');
if (page === 'library') {
  const shut = el('button', 'btn', '목록으로'); shut.id = 'shut'; shut.onclick = () => history.state?.deck ? history.back() : document.body.classList.remove('open'); document.body.append(shut);
  $('list').addEventListener('click', e => { if (small.matches && e.target.closest('.plate')) { $('detail').scrollTop = 0; document.body.classList.add('open'); if (!history.state?.deck) history.pushState({ deck: 1 }, ''); } });
  addEventListener('popstate', () => document.body.classList.remove('open')); if (history.state?.deck) history.replaceState(null, '');
}
if (page === 'edit') {
  const bar = el('div'), tabs = [['덱', false], ['카드 찾기', true]].map(([t, find]) => { const b = el('button', '', t); b.type = 'button'; b.setAttribute('role', 'tab'); b.onclick = () => { if (document.body.classList.contains('find') === find) return; at[+!find] = scrollY; document.body.classList.toggle('find', find); mark(); scrollTo(0, at[+find]); }; return b; }), at = [0, 0]; bar.id = 'flip'; bar.setAttribute('role', 'tablist'); bar.append(...tabs); document.body.append(bar);
  const mark = () => { const n = $('main').childElementCount, x = $('extra').childElementCount; tabs[0].textContent = `덱 ${n}${x ? ` + ${x}` : ''}`; tabs.forEach((b, i) => b.setAttribute('aria-selected', document.body.classList.contains('find') === !!i)); };
  new MutationObserver(mark).observe($('main'), { childList: true }); new MutationObserver(mark).observe($('extra'), { childList: true }); if (!$('main').childElementCount) document.body.classList.add('find'); mark();
  let away; new MutationObserver(() => { clearTimeout(away); if ($('msg').textContent) away = setTimeout(() => $('msg').textContent = '', 4500); }).observe($('msg'), { childList: true, characterData: true, subtree: true });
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
