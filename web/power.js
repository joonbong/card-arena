// 화면 품질: 2 높음, 1 보통, 0 가벼움. 자동이면 컴퓨터를 보고 정하고, 버벅이면 스스로 낮춤
const get = k => { try { return localStorage.getItem(k); } catch { return null; } }, put = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const cores = navigator.hardwareConcurrency || 4, ram = navigator.deviceMemory || 8;
const guess = () => matchMedia('(pointer:coarse)').matches ? /iPhone|iPad|Macintosh/.test(navigator.userAgent) ? 1 : cores <= 4 || ram <= 3 ? 0 : 1 : cores <= 2 || ram <= 2 ? 0 : cores <= 4 || ram <= 4 ? 1 : 2;
export const power = { mode: ['0', '1', '2'].includes(get('power')) ? get('power') : 'auto', level: 2 };
const told = new Set(), apply = () => { document.documentElement.classList.toggle('low', power.level === 0); for (const f of told) f(power.level); };
export const onPower = f => { told.add(f); f(power.level); };
const decide = () => { power.level = power.mode === 'auto' ? Math.min(guess(), +(get('power-found') ?? 2)) : +power.mode; apply(); };
export function setPower(mode) { power.mode = mode; put('power', mode); if (mode === 'auto') put('power-found', '2'); decide(); }
// 해상도를 낮춰도 느릴 때 한 단계 내림. 다음에 켤 때도 기억
export function drop() { if (power.mode !== 'auto' || !power.level) return false; power.level--; put('power-found', power.level); apply(); return true; }
decide();
