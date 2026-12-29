// 일러스트 3D 연출: 그림 한 장에서 앞뒤 거리를 어림해, 입체로 기울고 숨 쉬듯 움직이게 함 (WebGL)
import { power, onPower, drop } from './power.js';
import { crisp } from './crisp.js';
const still = matchMedia('(prefers-reduced-motion: reduce)');
const VERT = 'attribute vec2 a;varying vec2 p;void main(){p=a;gl_Position=vec4(a,0.,1.);}';
const FRAG = `precision highp float;
varying vec2 p; uniform sampler2D art,dep; uniform vec2 res,look,at,asp; uniform float t,k,yaw,size,fade,burst,live; uniform vec3 c1,c2,c3; uniform int el;
float h(vec2 q){vec3 v=fract(vec3(q.xyx)*.1031+.37);v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fb(vec2 q){return n(q)*.55+n(q*2.1+7.)*.3+n(q*4.3+3.)*.15;}
float D(vec2 u){return texture2D(dep,clamp(u,.01,.99)).r;}
// 그림을 살아 있는 것처럼: 숨쉬기, 흔들림, 거리 차이에 따른 밀림
vec3 alive(vec2 u,vec2 v){
  vec2 q=(u-.5)*.94*asp+.5; q.y+=(1.-asp.y)*.28; float d=D(q);
  for(int i=0;i<3;i++){d=mix(d,D(q-v*(d-.35)*.11),.7);}
  float e=4.*d*(1.-d),up=q.y;
  q-=v*(d-.35)*.11;
  q.y-=(up-.15)*.016*sin(t*1.7)*d; q.x+=.012*sin(t*1.15+up*2.2)*d*up;
  q+=.0042*e*vec2(sin(t*2.6+q.y*15.),cos(t*2.1+q.x*13.));
  vec3 c=texture2D(art,clamp(q,.004,.996)).rgb;
  vec2 g=vec2(D(q+vec2(.03,0))-D(q-vec2(.03,0)),D(q+vec2(0,.03))-D(q-vec2(0,.03)));
  vec2 s=normalize(vec2(sin(t*.9)+v.x*4.,.7+v.y*3.));
  c*=1.+clamp(-dot(g,s),-.35,.5)*1.1;
  float w=fract(t*.28)*2.6-.8; c+=c3*.30*(1.-smoothstep(0.,.10,abs(u.x+u.y*.5-w)));
  return c;}
// 속성마다 다른 기운. y는 위로 증가
float aura(vec2 q,float s){
  if(el==0||el==8){float a=fb(q*2.3+vec2(sin(t*.7+q.y*2.),-t*.55)+s);return smoothstep(.52,.86,a);}
  if(el==4){float a=fb(vec2(q.x*3.4+s,q.y*2.2-t*2.3));return smoothstep(min(.8,.50+q.y*.18),.95,a+.16);}
  if(el==3){float a=sin(q.x*7.+sin(q.y*6.-t*3.)*1.2+s)+sin(q.y*9.-t*4.2+q.x*3.);return smoothstep(1.2,1.95,a);}
  if(el==5){float r=length(q),w=r*2.2-t*3.2;vec2 v=mat2(cos(w),-sin(w),sin(w),cos(w))*q/(r+.001);return smoothstep(.60,.9,n(vec2(r*6.5-t*.5+s,v.x*2.2+4.))*(.55+.45*v.y+.25))*(1.-smoothstep(.5,1.9,r));}
  if(el==2){vec2 v=q*3.1+vec2(s,-t*.8),i=floor(v),f=fract(v);float a=9.,b=9.;vec2 id=i;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(float(x),float(y)),o=vec2(h(i+g),h(i+g+9.));float d=length(g+o-f);if(d<a){b=a;a=d;id=i+g;}else b=min(b,d);}
    float dust=smoothstep(.45,.9,fb(q*2.4+vec2(s,-t*.4)));return smoothstep(.16,.22,b-a)*step(.62,h(id+3.))*(1.-smoothstep(.2,.62,a))*.9+dust*.45;}
  float g=atan(q.y,q.x); vec2 dr=q/(length(q)+.001); if(el==7){float r=length(q);return (1.-smoothstep(0.,.022,abs(r-.80-.03*sin(t*2.))))+(1.-smoothstep(0.,.014,abs(r-.68)))*step(.35,fract(g*3.8+t*.4));}
  float ray=n(dr*4.5+vec2(t*.35,s))*.6+n(dr*9.-vec2(t*.5,s))*.4;return pow(ray,3.)*2.6;}
float motes(vec2 q,float s){float a=0.;
  for(int i=0;i<16;i++){float f=float(i),r=h(vec2(f,s)),z=fract(t*(.22+.3*r)+r*7.);
    vec2 c=vec2((h(vec2(f,s+3.))-.5)*3.2,mix(-1.2,1.3,z)); if(el==5)c=vec2(mix(-1.9,1.9,z),c.x*.6); if(el==3||el==2)c.y=-c.y; c.x+=.09*sin(t*2.+f);
    a+=(1.-z)*(1.-smoothstep(0.,.024*(.5+r),length(q-c)));}
  return a;}
void main(){
  if(live>.5){vec2 u=p*.5+.5;vec3 c=alive(u,look);c+=c3*motes(p*vec2(res.x/res.y,1.),2.)*.45*(1.-D(u)*.8);gl_FragColor=vec4(c,1.);return;}
  vec2 q=p*vec2(res.x/res.y,1.)-at; float cy=cos(yaw),sy=sin(yaw),tx=look.y;
  // 기울어진 판과 시선이 만나는 점
  vec3 ro=vec3(0,0,2.6),rd=normalize(vec3(q,-2.6)),X=vec3(cy,0,-sy),Y=vec3(sy*sin(tx),cos(tx),cy*sin(tx)),N=cross(X,Y);
  float den=dot(rd,N); vec4 o=vec4(0.); float z=abs(den)<.02?-1.:-dot(ro,N)/den; vec3 hit=ro+rd*z; vec2 u=vec2(dot(hit,X),dot(hit,Y))/size;
  u.x-=u.y*.12; float edge=max(abs(u.x),abs(u.y)); bool on=z>0.&&edge<1.;
  vec2 big=q/size; float far=length(big);
  float a=aura(big*.8,1.),glow=exp(-max(0.,edge-1.)*3.2)*(z>0.?1.:.4);
  if(el==1||el==6)a*=1.-smoothstep(.6,2.6,far);
  vec3 e=mix(c1,c3,clamp(a*.8,0.,1.));
  o=vec4(e,1.)*clamp(a*glow*1.15+glow*glow*.42,0.,1.);
  if(on){vec3 c; if(den<0.){vec2 v=u*.5+.5;c=alive(v,look+vec2(sy*.9,0.));c=mix(c,c3,smoothstep(.955,.97,edge));}
    else{float s=u.x*.9+u.y*.45;c=abs(s)<.09?c3:abs(s)<.2?c1:c2;c=mix(c,vec3(1.),step(.94,edge));}
    float shine=pow(max(0.,1.-abs(den)),2.);o=vec4(c+shine*.25,1.);
    float front=aura(big*.95,9.)*(1.-.75*smoothstep(.35,.75,D(u*.5+.5)))*.42;o.rgb=mix(o.rgb,c3,den<0.?front*.6:0.);}
  float m=motes(q,1.);o+=vec4(c3,1.)*m*.9*(1.-o.a*.4);
  float ring=(1.-smoothstep(0.,.05,abs(length(q)-burst*2.6)))*(1.-burst)*step(.001,burst);o+=vec4(mix(c3,vec3(1.),.5),1.)*ring;
  gl_FragColor=min(o,1.)*fade;}`;
const EL = { 32: 0, 16: 1, 1: 2, 2: 3, 4: 4, 8: 5, 64: 6 };
const TONE = [['#5a2fc2', '#1a0a47', '#d9a6ff'], ['#f7bf1e', '#5b3900', '#fff6cf'], ['#a8552a', '#2f1204', '#ffcf7a'], ['#0f6fd0', '#04204a', '#a5ecff'], ['#e0401c', '#430903', '#ffd24a'],
  ['#0c8553', '#02301c', '#c4ffd9'], ['#f2a30f', '#4a1c00', '#ffffff'], ['#1f9476', '#0a4436', '#b9ffe9'], ['#b0357a', '#3d0d28', '#ffb3df']];
const rgb = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255);
const element = c => c.t & 2 ? 7 : c.t & 4 ? 8 : EL[c.attr] ?? 0;

function start(canvas) {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false }); if (!gl) return null;
  const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const pr = gl.createProgram(); gl.attachShader(pr, make(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, make(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'a');
  const at = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const u = new Proxy({}, { get: (o, k) => o[k] ??= gl.getUniformLocation(pr, k) }), tex = [0, 1].map(i => { const x = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b); return x; });
  gl.uniform1i(u.art, 0); gl.uniform1i(u.dep, 1); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  return {
    gl, load(c, pic) {
      const [a, b] = pic; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[0]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, a);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex[1]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, b);
      const e = element(c); gl.uniform1i(u.el, e); TONE[e].forEach((x, i) => gl.uniform3fv(u['c' + (i + 1)], rgb(x)));
    },
    draw(v) {
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform2f(u.res, canvas.width, canvas.height);
      for (const [n, d] of [['look', [0, 0]], ['at', [0, 0]], ['asp', [1, 1]]]) gl.uniform2fv(u[n], v[n] ?? d); for (const [n, d] of [['t', 0], ['k', 0], ['yaw', 0], ['size', .6], ['fade', 1], ['burst', 0], ['live', 0]]) gl.uniform1f(u[n], v[n] ?? d);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
// 거리 그림: 가장자리 색과 다를수록, 가운데일수록 앞에 있다고 봄
function depth(img) {
  const N = 48, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, N, N);
  const im = g.getImageData(0, 0, N, N), d = im.data, edge = []; let v = new Float32Array(N * N);
  for (let i = 0; i < N; i++) for (const [x, y] of [[i, 0], [0, i], [N - 1, i]]) edge.push((y * N + x) * 4);
  for (let i = 0; i < N * N; i++) { let m = 1e9; for (let k = 0; k < edge.length; k += 9) { const e = edge[k]; m = Math.min(m, Math.abs(d[i * 4] - d[e]) + Math.abs(d[i * 4 + 1] - d[e + 1]) + Math.abs(d[i * 4 + 2] - d[e + 2])); }
    const x = (i % N) / N - .5, y = (i / N | 0) / N - .55; v[i] = (Math.min(1, m / 150) * .75 + .4) * Math.exp(-(x * x * 5.5 + y * y * 3.2)); }
  for (let r = 0; r < 5; r++) { const o = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0, n = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= N || Y >= N) continue; s += v[Y * N + X]; n++; } o[y * N + x] = s / n; } v = o; }
  const lo = Math.min(...v), hi = Math.max(...v); for (let i = 0; i < N * N; i++) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 255 * (v[i] - lo) / (hi - lo || 1); d[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0); return c;
}
import { lift } from './art.js';
const pics = new Map(), SIDE = [512, 1024, 1536];
// [그림, 거리 그림]. 그림이 없는 카드는 속성 문양을 그려서 씀
export function picture(c, url) {
  if (!pics.has(c.id)) {
    if (pics.size > 40) pics.delete(pics.keys().next().value);
    pics.set(c.id, (async () => {
      const a = document.createElement('canvas'); a.width = a.height = 512; const g = a.getContext('2d');
      const img = null;   // 그림 사이트가 가공을 막으므로 배경 문양만 그리고, 그림은 그 위에 얹음
      if (img) { const n = SIDE[power.level], big = power.level ? crisp(img, n) ?? img : img; a.width = a.height = power.level ? Math.min(n, Math.max(512, big.width)) : 512; g.imageSmoothingQuality = 'high'; g.drawImage(big, 0, 0, a.width, a.height); return [a, depth(a), img.width / img.height]; }
      pics.delete(c.id);
      const tone = TONE[element(c)], bg = g.createLinearGradient(0, 0, 512, 512); bg.addColorStop(0, tone[0]); bg.addColorStop(1, tone[1]); g.fillStyle = bg; g.fillRect(0, 0, 512, 512);
      g.translate(256, 256); for (const [r, fill] of [[190, tone[1]], [168, tone[0]], [138, tone[1]]]) { g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(Math.sin(i * Math.PI / 3) * r, Math.cos(i * Math.PI / 3) * r); g.fillStyle = fill; g.fill(); }
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '400 130px "Song Myung",serif'; g.fillText({ 32: '어둠', 16: '빛', 1: '땅', 2: '물', 4: '화염', 8: '바람', 64: '신' }[c.t & 1 ? c.attr : 0] ?? (c.t & 2 ? '마법' : '함정'), 0, 8);
      return [a, depth(a)];
    })());
  }
  return pics.get(c.id);
}
// 그림(비율 a)을 칸(비율 r)에 꽉 채울 때 보이는 범위
const cover = (r, a = 1) => r > a ? [1, a / r] : [r / a, 1];
const ease = x => 1 - (1 - x) ** 3, clamp = x => Math.max(0, Math.min(1, x));
let stage, kit, broken = false, skip = null;
// 그리는 해상도(가로). 버벅이면 스스로 낮추고 기억함
let quality = 2200; onPower(level => { let q = 0; try { q = +localStorage.getItem('fxq2') || 0; } catch {} quality = [560, 1200, 2200][level]; if (q) quality = Math.min(quality, q); });
addEventListener('pointerdown', () => skip?.(), true); addEventListener('keydown', e => { if (e.key === 'Escape' || e.key === ' ') skip?.(); }, true);
// 발동·소환 연출. 할 수 없는 환경이면 false를 돌려주고, 부른 쪽이 기본 알림을 띄움
export async function show(c, url, { label = '', text: words = '', foe = false, ms = 1700, hit = .27, from = null, onHit = null } = {}) {
  if (broken || still.matches || document.hidden || ms < 80) return false;
  try {
    if (!stage) { stage = document.createElement('div'); stage.id = 'fx'; stage.append(document.createElement('canvas'), document.createElement('p')); document.body.append(stage); kit = start(stage.firstChild); if (!kit) { broken = true; stage.remove(); return false; } stage.firstChild.addEventListener('webglcontextlost', () => { stage.remove(); stage = kit = null; }); }
    const canvas = stage.firstChild, text = stage.lastChild, [pic, real] = await Promise.all([picture(c, url), lift(url)]), fit = () => { const k = Math.min(devicePixelRatio || 1, quality / innerWidth); canvas.width = innerWidth * k; canvas.height = innerHeight * k; }; if (!kit) return false;
    fit(); kit.load(c, pic); if (real) { real.className = 'real'; canvas.after(real); }
    // 그림을 입체 판과 같은 자리, 같은 기울기로
    const paint = v => { kit.draw(v); if (!real) return; const H = innerHeight, S = v.size * H; Object.assign(real.style, { width: S * .955 + 'px', height: S * .955 + 'px', left: innerWidth / 2 + v.at[0] * H / 2 + 'px', top: H / 2 - v.at[1] * H / 2 + 'px', opacity: v.fade, filter: `brightness(${1 + 1.6 * Math.max(0, 1 - v.burst * 2) * (v.burst > 0)})`, transform: `translate(-50%,-50%) perspective(${H * 1.3}px) rotateY(${v.yaw}rad) rotateX(${-v.look[1]}rad) skewX(-6.84deg)` }); };
    text.replaceChildren(...[c.name, label].filter(Boolean).map((s, i) => { const e = document.createElement(i ? 'small' : 'b'); e.textContent = s; return e; })); if (words) { const e = document.createElement('q'); e.textContent = words; text.append(e); }
    text.style.setProperty('--fx', TONE[element(c)][0]); stage.className = foe ? 'on foe' : 'on'; stage.style.setProperty('--ms', ms + 'ms');
    const W = innerWidth / innerHeight, a = from ? [(from.x / innerWidth * 2 - 1) * W, 1 - from.y / innerHeight * 2] : [0, foe ? 1 : -1], tall = W < .85 ? Math.min(1, W * 1.2) : 1, rest = tall < 1 ? [0, .36] : [foe ? W * .2 : -W * .2, .06], dir = foe ? -1 : 1; let cut = false;
    await new Promise(done => {
      const t0 = performance.now(); skip = () => cut = true;
      let struck = false, last = 0, slow = 0; const step = now => {
        if (last) slow = Math.max(0, slow + (now - last > 26 ? 1 : -.5)); last = now; if (slow >= 5 && quality <= 520) { slow = 0; if (!drop() && !power.level) broken = true; }
        if (slow >= 5 && quality > 520) { slow = 0; quality = Math.round(quality * .72); fit(); try { localStorage.setItem('fxq2', quality); } catch {} }
        if (!kit) return done(); const x = (now - t0) / ms; if (x >= 1 || cut) return done();
        if (x >= hit * .8 && !struck) { struck = true; onHit?.(); } const i = ease(clamp(x / hit)), o = clamp((x - .86) / .14), h = clamp((x - hit) / (.86 - hit));
        paint({ asp: cover(1, pic[2]), t: (now - t0) / 1000 + 1, yaw: dir * ((1 - i) * 5.2 + .42 - h * .62), look: [dir * (.42 - h * .9), .13 * Math.sin(h * 3.1) - .05], at: [a[0] + (rest[0] - a[0]) * i, a[1] + (rest[1] - a[1]) * i], size: (.08 + .54 * i + .05 * h + .5 * o * o) * tall, fade: clamp(x / .05) * (1 - o), burst: clamp((x - hit * .8) / .34) });
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
    skip = null; real?.remove(); if (stage) stage.className = ''; return true;
  } catch (e) { console.warn('연출을 끕니다: ' + e.message); broken = true; stage?.remove(); skip = null; return false; }
}
// 크게 보기: 카드의 그림 칸이 마우스를 따라 입체로 움직임
let small, smallKit;
export async function liveArt(box, c, url) {
  if (still.matches || broken || !power.level) return;
  try {
    if (url) {   // 그림이 있으면 카드만 손가락과 기기를 따라 기울임
      const card = box.firstElementChild, aim = [0, 0], now = [0, 0], t0 = performance.now(); box.onpointermove = e => { const r = box.getBoundingClientRect(); aim[0] = ((e.clientX - r.left) / r.width - .5) * 1.6; aim[1] = (.5 - (e.clientY - r.top) / r.height) * 1.6; }; box.onpointerleave = box.onpointerup = () => aim.fill(0);
      const sway = t => { if (!card.isConnected) return; const s = (t - t0) / 1000; for (const i of [0, 1]) now[i] += (aim[i] - now[i]) * .1; card.style.transform = `perspective(900px) rotateY(${now[0] * 14 + 4 * Math.sin(s * .8)}deg) rotateX(${now[1] * 11 + 2.5 * Math.cos(s * .65)}deg)`; requestAnimationFrame(sway); }; return requestAnimationFrame(sway);
    }
    const pic = await picture(c, url); if (!box.isConnected) return;
    if (!small) { small = document.createElement('canvas'); smallKit = start(small); if (!smallKit) return; }
    const art = box.querySelector('.cf-art'); if (!art) return; const k = Math.min(2, devicePixelRatio || 1); small.className = 'live'; small.width = art.clientWidth * k; small.height = art.clientHeight * k; if (!small.width) return;
    // 그림 칸이 정사각형이 아니면 위쪽을 기준으로 채움
    smallKit.load(c, pic); art.append(small); const aim = [0, 0], now = [0, 0], card = box.firstElementChild, t0 = performance.now(); let mine = small.dataset.run = String(t0);
    box.onpointermove = e => { const r = box.getBoundingClientRect(); aim[0] = ((e.clientX - r.left) / r.width - .5) * 1.6; aim[1] = (.5 - (e.clientY - r.top) / r.height) * 1.6; }; box.onpointerleave = () => aim.fill(0);
    const step = t => { if (!small.isConnected || small.dataset.run !== mine) return; for (const i of [0, 1]) now[i] += (aim[i] - now[i]) * .1; const s = (t - t0) / 1000; smallKit.draw({ live: 1, asp: cover(small.width / small.height, pic[2]), t: s, look: [now[0] + .25 * Math.sin(s * .7), now[1] + .12 * Math.cos(s * .6)] }); card.style.transform = `perspective(900px) rotateY(${now[0] * 11}deg) rotateX(${now[1] * 9}deg)`; requestAnimationFrame(step); };
    requestAnimationFrame(step);
  } catch (e) { console.warn(e.message); }
}

// 마지막 일격의 컷인: 가로로 긴 띠 안에서 그림이 살아 움직임. 그리기를 멈추는 함수를 돌려줌
export async function reel(box, c, url) {
  try {
    const real = await lift(url); if (real) { real.className = 'reel'; box.append(real); return () => {}; }
    const pic = await picture(c, url), cv = document.createElement('canvas'), k = Math.min(devicePixelRatio || 1, quality / innerWidth); cv.width = box.clientWidth * k; cv.height = box.clientHeight * k; const kit2 = start(cv); if (!kit2) return () => {};
    kit2.load(c, pic); box.append(cv); let on = true; const t0 = performance.now(), asp = cover(cv.width / cv.height, pic[2]);
    const step = t => { if (!on || !cv.isConnected) { kit2.gl.getExtension('WEBGL_lose_context')?.loseContext(); return; } const s = (t - t0) / 1000; kit2.draw({ live: 1, asp: asp.map(v => v * (.98 - s * .06)), t: s * 1.6, look: [.5 - s * .55, .1 - s * .08] }); requestAnimationFrame(step); };
    step(t0); return () => { on = false; };
  } catch { return () => {}; }
}
