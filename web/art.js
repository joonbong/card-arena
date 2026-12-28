// 카드 그림: 어디서 받는지, 못 받았을 때 어떻게 하는지. 그림을 받는 일 자체는 sw.js가 한 번씩만 함
const HOST = 'https://images.ygoprodeck.com/images/', sw = navigator.serviceWorker;
const lost = new Map();   // 못 받은 그림과 다시 볼 시각
export const picUrl = (id, kind = 'cards_cropped') => { const u = `${HOST}${kind}/${id}.jpg`; return (lost.get(u) ?? 0) > Date.now() ? '' : u; };
// 다른 일러스트의 그림이 없으면 원래 카드의 그림
export const artUrl = c => picUrl(c.id) || (c.alias ? picUrl(c.alias) : '');
const tell = m => sw?.controller?.postMessage(m);
export const good = url => tell({ pic: 'ok', url });
export const bad = url => { lost.set(url, Date.now() + 9e4); if (navigator.onLine) tell({ pic: 'bad', url }); };
// 그림을 지켜볼 준비가 되었는지: 처음 열 때는 보관을 맡은 쪽이 켜질 때까지 잠시 기다려 두 번 받지 않게 함
export const ready = !sw || sw.controller ? Promise.resolve() : Promise.race([new Promise(r => sw.addEventListener('controllerchange', r, { once: true })), new Promise(r => setTimeout(r, 12000))]);
let last = 0; export const gap = () => { if (sw?.controller) return Promise.resolve(); const at = Math.max(Date.now(), last + 220); last = at; return new Promise(r => setTimeout(r, at - Date.now())); };
export const watch = i => { i.addEventListener('load', () => good(i.src), { once: true }); i.addEventListener('error', () => i.src && bad(i.src), { once: true }); return i; };
export const lift = url => !url ? Promise.resolve(null) : new Promise(r => { const i = watch(new Image()); i.addEventListener('load', () => r(i)); i.addEventListener('error', () => r(null)); i.src = url; setTimeout(() => r(null), 1500); });
export const state = () => !sw?.controller ? Promise.resolve(null) : new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = e => r(e.data); sw.controller.postMessage({ pic: 'state' }, [c.port2]); setTimeout(() => r(null), 1500); });
sw?.addEventListener('message', e => { if (e.data?.rest) dispatchEvent(new CustomEvent('art-rest', { detail: e.data.rest })); });
