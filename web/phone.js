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
