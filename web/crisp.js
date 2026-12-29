// 카드 그림을 크게 쓸 때 또렷하게 키움: 윤곽선을 따라 늘인 뒤(EASU식) 대비에 맞춰 선명하게(RCAS식)
const VS = 'attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}';
const GROW = `precision highp float;varying vec2 v;uniform sampler2D t;uniform vec2 s;
float L(vec3 c){return dot(c,vec3(.3,.59,.11));}
vec3 T(vec2 p){return texture2D(t,(p+.5)/s).rgb;}
void main(){
  vec2 q=v*s-.5,b=floor(q),f=q-b;
  // 둘레 밝기로 윤곽의 방향을 찾음
  vec2 d=vec2(0.);float hi=0.,lo=1.;
  for(int y=0;y<2;y++)for(int x=0;x<2;x++){vec2 o=vec2(x,y),p=b+o;float w=(x==0?1.-f.x:f.x)*(y==0?1.-f.y:f.y);
    float l=L(T(p-vec2(1.,0.))),r=L(T(p+vec2(1.,0.))),n=L(T(p-vec2(0.,1.))),m=L(T(p+vec2(0.,1.)));d+=vec2(r-l,m-n)*w;}
  float g=length(d);vec2 e=g>1e-4?d/g:vec2(1.,0.);float k=clamp(g*3.,0.,1.);
  vec2 z=vec2(1.+k*.18,1.-k*.42);                 // 윤곽을 가로질러 좁게, 따라서 길게
  vec3 c=vec3(0.),mn=vec3(1.),mx=vec3(0.);float W=0.;
  for(int y=-1;y<3;y++)for(int x=-1;x<3;x++){vec2 o=vec2(x,y)-f,r=vec2(dot(o,e),dot(o,vec2(-e.y,e.x)))*z;float D=min(dot(r,r),4.);
    float A=.4*D-1.,B=(.25-.045*k)*D-1.;A*=A;B*=B;float w=(25./16.*A-9./16.)*B;vec3 p=T(b+vec2(x,y));c+=p*w;W+=w;
    if(x>=0&&x<2&&y>=0&&y<2){mn=min(mn,p);mx=max(mx,p);}}
  gl_FragColor=vec4(clamp(c/W,mn,mx),1.);}`;
const SHARP = `precision highp float;varying vec2 v;uniform sampler2D t;uniform vec2 s;uniform float k;
void main(){vec2 p=1./s;vec3 e=texture2D(t,v).rgb,b=texture2D(t,v-vec2(0.,p.y)).rgb,d=texture2D(t,v-vec2(p.x,0.)).rgb,f=texture2D(t,v+vec2(p.x,0.)).rgb,h=texture2D(t,v+vec2(0.,p.y)).rgb;
  vec3 mn=min(min(b,d),min(f,h)),mx=max(max(b,d),max(f,h));
  vec3 lo=mn/(4.*mx+1e-4),up=(1.-mx)/(4.*mn-4.-1e-4),l=max(-lo,up);float w=max(-.1875,min(max(l.r,max(l.g,l.b)),0.))*k;
  gl_FragColor=vec4((w*(b+d+f+h)+e)/(4.*w+1.),1.);}`;
let kit;
function setup() {
  const c = document.createElement('canvas'), gl = c.getContext('webgl', { alpha: false, antialias: false, preserveDrawingBuffer: true }); if (!gl) return null;
  const prog = fs => { const p = gl.createProgram(); for (const [k, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(k); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); } gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); return p; };
  const tex = () => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); for (const a of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, a, gl.CLAMP_TO_EDGE); for (const a of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, a, gl.NEAREST); return x; };
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  return { c, gl, grow: prog(GROW), sharp: prog(SHARP), a: tex(), b: tex(), f: gl.createFramebuffer(), max: gl.getParameter(gl.MAX_TEXTURE_SIZE) };
}
// 그림을 가로 want에 맞춰 최대 2.4배까지 키운 캔버스. 할 수 없으면 null
export function crisp(img, want, amount = .6) {
  const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, z = Math.min(2.4, want / w); if (!w || z < 1.08) return null;
  try {
    kit ??= setup(); if (!kit || kit.gl.isContextLost()) { kit = null; return null; }
    const { c, gl, grow, sharp, a, b, f, max } = kit, W = Math.round(w * z), H = Math.round(h * z); if (Math.max(W, H) > max) return null;
    c.width = W; c.height = H; gl.viewport(0, 0, W, H); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.bindTexture(gl.TEXTURE_2D, a); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.bindTexture(gl.TEXTURE_2D, b); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, b, 0);
    gl.useProgram(grow); gl.uniform2f(gl.getUniformLocation(grow, 's'), w, h); gl.bindTexture(gl.TEXTURE_2D, a); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.useProgram(sharp); gl.uniform2f(gl.getUniformLocation(sharp, 's'), W, H); gl.uniform1f(gl.getUniformLocation(sharp, 'k'), amount); gl.bindTexture(gl.TEXTURE_2D, b); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const o = document.createElement('canvas'); o.width = W; o.height = H; o.getContext('2d').drawImage(c, 0, 0); return o;
  } catch (e) { console.warn('선명하게 하기를 건너뜀: ' + e.message); return null; }
}
