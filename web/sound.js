// 효과음, 필드 배경음, 음악. 음량은 셋을 따로 조절
const LIST = 'draw1 draw2 draw3 set pos summon special spell trap effect chain resolve slash hit damage lp grave turn phase hover click open close deny'.split(' ');   // 자주 쓰는 소리는 미리 풀어 둠
const REST = 'shuffle back ace negate charge hitbig destroy banish heal battle coin dice start win lose sleeve save finalcut finalcharge finalhit a-light a-dark a-fire a-water a-wind a-earth a-divine s-fusion s-synchro s-xyz s-link s-ritual quickspell fieldspell counter handtrap fromgrave bounce tribute discard mill limited heart glass impact collapse meteor petal swarm seal thunder hole gale judge ripple barrier revive coins reward m-rabbit m-toad m-wisp m-drake'.split(' ');   // 나머지는 받아만 두고 처음 쓸 때 풂
const GAIN = { finalhit: 1, finalcharge: .95, finalcut: .95,  hover: .5, ace: 1, special: .9, lp: .8, 'm-rabbit': .6, 'm-toad': .7, 'm-wisp': .6, 'm-drake': .6, limited: .8, discard: 1, mill: 1, grave: .7, resolve: .7 };
export const volume = { fx: .8, amb: .35, mus: .5 };
try { Object.assign(volume, JSON.parse(localStorage.getItem('volume') ?? '{}')); } catch {}
// 되풀이 구간: 파일 앞뒤에 겹쳐 둔 부분을 빼고 정확히 한 바퀴
const LOOPS = {"amb-crypt": 9.514331, "amb-forge": 7.05, "amb-garden": 7.022517, "amb-sky": 11.8, "amb-stars": 15.466667, "amb-tide": 12.175034, "bgm-chance": 58.536599, "bgm-danger": 57.142857, "bgm-defeat": 58.181837, "bgm-duel": 89.6, "bgm-duel2": 81.126757, "bgm-home": 101.05263, "bgm-victory": 40.0}, around = (s, k) => { s.loop = true; s.loopStart = .12; s.loopEnd = .12 + LOOPS[k]; return LOOPS[k]; };
let ctx, fx, amb, mus, scene = '', loop = null; const raw = new Map(), bufs = new Map(), last = new Map();
function boot() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const C = window.AudioContext ?? window.webkitAudioContext; if (!C) return; ctx = new C({ latencyHint: 'interactive' });
  const out = ctx.createDynamicsCompressor(); out.threshold.value = -9; out.ratio.value = 6; out.attack.value = .002; out.release.value = .16; out.connect(ctx.destination);
  fx = ctx.createGain(); amb = ctx.createGain(); mus = ctx.createGain(); mus.gain.value = volume.mus ** 1.6; mus.connect(ctx.destination); fx.gain.value = volume.fx ** 1.6; amb.gain.value = volume.amb ** 1.6; fx.connect(out); amb.connect(out);
  for (const n of LIST) load(n); if (document.getElementById('table')) setTimeout(async () => { for (const n of REST) await bytes(n); }, 1500); if (scene) ambience(scene); if (song) music(song);
}
const bytes = n => { if (!raw.has(n)) raw.set(n, fetch(`/card-arena/web/sound/${n}.mp3`).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null)); return raw.get(n); };
async function load(n) { if (!bufs.has(n)) bufs.set(n, bytes(n).then(b => { raw.delete(n); return ctx.decodeAudioData(b); }).catch(() => { bufs.delete(n); return null; })); return bufs.get(n); }
for (const e of ['pointerdown', 'pointerup', 'touchend', 'keydown']) addEventListener(e, boot, { capture: true });
export function setVolume(kind, v) { volume[kind] = v; try { localStorage.setItem('volume', JSON.stringify(volume)); } catch {} if (ctx) ({ fx, amb, mus })[kind].gain.setTargetAtTime(v ** 1.6, ctx.currentTime, .03); }
// 소리 내기. rate 높낮이, pan 왼쪽(-1)~오른쪽(1), delay 초
export async function play(name, { vol = 1, rate = 1, pan = 0, delay = 0 } = {}) {
  if (!ctx || ctx.state !== 'running' || !volume.fx || document.hidden) return;
  const now = performance.now(); if (now + delay * 1000 - (last.get(name) ?? -1e9) < 45) return; last.set(name, now + delay * 1000);   // 같은 소리가 한꺼번에 겹치지 않게
  const at = ctx.currentTime + delay, b = await load(name); if (!b) return;
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.playbackRate.value = rate * (.985 + Math.random() * .03); g.gain.value = vol * (GAIN[name] ?? .85);
  let node = s.connect(g); if (pan) { const p = ctx.createStereoPanner(); p.pan.value = pan; node = node.connect(p); } node.connect(fx); s.start(Math.max(at, ctx.currentTime));
}
// 큰 장면 동안 음악을 낮췄다가 되돌림
export function duck(sec, to = .3) { if (!ctx || !tune) return; const g = tune.g.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(to, t, .12); g.setTargetAtTime(1, t + sec, .5); }
// 필드마다 다른 배경음(불, 물, 바람)이 부드럽게 바뀜
export async function ambience(name) {
  scene = name; if (!ctx) return; const b = name && await load('amb-' + name); if (scene !== name) return;
  const old = loop; loop = null; if (old) { old.g.gain.setTargetAtTime(0, ctx.currentTime, .5); old.s.stop(ctx.currentTime + 2.5); } if (!b) return;
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; around(s, 'amb-' + name); g.gain.value = 0; g.gain.setTargetAtTime(1, ctx.currentTime, 1.2); s.connect(g).connect(amb); s.start(0, .12); loop = { s, g };
}
// 음악: 필요한 곡만 풀어 두고, 곡이 바뀌면 서로 겹치며 넘어감. 화면을 옮겨도 하던 곳에서 이어짐
let song = '', tune = null; const tapes = new Map();
export async function music(name, fade = 1.4) {
  song = name; if (!ctx || tune?.name === name) return;
  if (name && !tapes.has(name)) tapes.set(name, fetch(`/card-arena/web/sound/bgm-${name}.mp3`).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b)).catch(() => null));
  const b = name && await tapes.get(name); if (song !== name || tune?.name === name) return;
  const old = tune, now = ctx.currentTime; tune = null; if (old) { old.g.gain.setTargetAtTime(0, now, fade / 3); old.s.stop(now + fade * 1.6); }
  if (!b) { if (!name) tapes.clear(); return; }
  let from = 0; try { const m = JSON.parse(sessionStorage.getItem('song') ?? 'null'); if (m?.name === name && Date.now() - m.time < 15000) from = (m.at + (Date.now() - m.time) / 1000) % b.duration; } catch {}
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; const long = around(s, 'bgm-' + name); g.gain.value = 0; g.gain.setTargetAtTime(1, now, from ? .15 : fade / 3); s.connect(g).connect(mus); s.start(now, .12 + from % long); tune = { s, g, name, start: now - from, long };
}
addEventListener('pagehide', () => { if (tune) try { sessionStorage.setItem('song', JSON.stringify({ name: tune.name, at: (ctx.currentTime - tune.start) % tune.long, time: Date.now() })); } catch {} });
// 소리 창 (듀얼 화면은 설정 안에 있음)
export function soundBox() {
  const box = document.createElement('dialog'), h = document.createElement('h2'), row = document.createElement('div'), x = document.createElement('button'); box.className = 'tell soundbox'; h.textContent = '소리'; box.append(h);
  for (const [k, name] of [['mus', '음악'], ['fx', '효과음'], ['amb', '필드 배경음']]) { const l = document.createElement('label'), i = document.createElement('input'); l.textContent = name; i.type = 'range'; i.min = 0; i.max = 100; i.value = volume[k] * 100; i.oninput = () => { setVolume(k, i.value / 100); if (k === 'fx') play('summon'); }; l.append(i); box.append(l); }
  x.className = 'btn main'; x.textContent = '닫기'; x.onclick = () => box.close(); row.className = 'line'; row.append(x); box.append(row); box.onclick = e => { if (e.target === box) box.close(); }; box.onclose = () => box.remove(); document.body.append(box); box.showModal();
}
for (const b of document.querySelectorAll('[data-sound]')) b.onclick = soundBox;
if (!document.getElementById('table')) music('home');
document.addEventListener('visibilitychange', () => { if (ctx) mus.gain.setTargetAtTime(document.hidden ? 0 : volume.mus ** 1.6, ctx.currentTime, .2); if (ctx && loop) amb.gain.setTargetAtTime(document.hidden ? 0 : volume.amb ** 1.6, ctx.currentTime, .2); });
// 화면 단추의 소리
let hovered = null;
addEventListener('pointerover', e => { const b = e.target.closest?.('button:not(:disabled),a.btn,.plate'); if (b && b !== hovered) play('hover'); hovered = b; }, { passive: true });
addEventListener('click', e => { const b = e.target.closest?.('button,a'); if (b && !b.dataset.quiet && !b.closest('#board,.hand')) play(b.disabled ? 'deny' : 'click'); }, { capture: true, passive: true });
boot();   // 전용 창에서는 누르기 전에도 소리가 남
