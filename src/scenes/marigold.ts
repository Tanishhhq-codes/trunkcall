/** One marigold in WebGL2, with no library. Every petal is the same small sheet, placed by the golden angle, so a whole flower is one draw call.
 *  Speech travels through it: each ring of petals moves with what was said a moment ago. */
const VERT = `#version 300 es
precision highp float;
layout(location=0) in vec2 uv;
layout(location=1) in vec4 I; // place 0..1 from centre to rim, angle, chance, loose
uniform float uT, uAspect, uOpen, uR, uDrift, uBlow, uFall;
uniform vec2 uC, uTilt, uP;
uniform float uPress;
uniform float uW[24];
out vec3 vN; out vec4 vC; // u, v, place, glow
out float vDepth, vChance;
mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1,0,0, 0,c,s, 0,-s,c);}
mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0,-s, 0,1,0, s,0,c);}
mat3 rz(float a){float c=cos(a),s=sin(a);return mat3(c,s,0, -s,c,0, 0,0,1);}
void main(){
  float u=uv.x, v=uv.y, t=I.x, k=I.z;
  float wide=pow(v,.55)*(1.-.12*pow(v,6.));
  float frill=sin(u*8.+k*40.)*.55+sin(u*15.-k*70.)*.45;
  float tall=v*(1.-.2*u*u*v)+.05*frill*v*v;
  vec3 pos, nor; float glow=0.;
  if(I.w<.5){
    int ring=int(clamp(t,0.,.999)*24.);
    float w=uW[ring];
    float th=mix(.05,1.92,pow(t,.68))*mix(.2,1.,uOpen)+(k-.5)*.2+w*.13+sin(uT*.7+k*6.28)*.014;
    float len=mix(.5,.94,sqrt(t))*(.9+.2*fract(k*7.))*(1.+w*.2)*mix(.75,1.,uOpen);
    float wd=mix(.15,.35,sqrt(t));
    float ph=I.y;
    vec3 L=vec3(sin(th)*cos(ph),sin(th)*sin(ph),cos(th));
    vec3 N=vec3(-cos(th)*cos(ph),-cos(th)*sin(ph),sin(th));
    vec3 T=vec3(-sin(ph),cos(ph),0.);
    float cup=.12*u*u*v, back=(.16+.22*t)*v*v;
    mat3 tilt=ry(uTilt.y)*rx(uTilt.x)*rz(uT*.02);
    // The petals under the pointer lean away from it.
    vec3 tip=tilt*(L*(.16+len))*uR;
    vec2 at=uC+tip.xy/(1.-tip.z*.22);
    float d=length(at-uP), near=exp(-d*d*34.)*uPress*step(0.,tip.z);
    back+=near*.42*v; len*=1.+near*.1;
    pos=L*(.16+tall*len)+T*(u*wide*wd)+N*(cup-back+frill*.05*v*v);
    nor=normalize(N*.55+T*(-u*.55*v)+L*(.45+.55*v)+T*frill*.3*v);
    pos=tilt*pos*uR; nor=tilt*nor;
    pos.xy+=uC; glow=w+near*.5;
  } else {
    // A loose petal, drifting down past the page.
    float s=.035+.05*fract(k*9.);
    float fall=fract(k*3.7-uT*(.012+.014*fract(k*5.))+uDrift*(.35+.5*fract(k*11.)));
    // It keeps near the flower and is gone before it reaches the words.
    vec2 off=vec2((t*2.-1.)*uR*1.5+sin(uT*.35+k*20.)*.1+uBlow*(.2+k)*.3,(fall*2.-1.)*uR*1.75);
    float near=1.-smoothstep(1.15,1.6,length(off)/uR);
    vec3 q=vec3(u*wide*.62,tall-.5,.35*u*u-.45*v*v);
    float a=uT*(.3+.5*fract(k*13.))+k*30.;
    mat3 R=rz(a*.6)*rx(a+uBlow*2.)*ry(a*.7);
    pos=R*q*s*2.*uFall*near; nor=R*normalize(vec3(-u*.6,.5*v,1.));
    pos+=vec3(uC+off,.5*uR-fract(k*17.)*uR);
  }
  float p=1.-pos.z*.22;
  gl_Position=vec4(pos.x/uAspect,pos.y,-pos.z*.18*p,p);
  vN=nor; vC=vec4(u,v,t,glow); vDepth=I.w<.5?(pos.z/uR):.5; vChance=k;
}`
const FRAG = `#version 300 es
precision highp float;
in vec3 vN; in vec4 vC; in float vDepth, vChance;
uniform float uShow;
out vec4 o;
void main(){
  float u=abs(vC.x), v=vC.y, t=vC.z;
  vec3 n=normalize(vN); if(n.z<0.) n=-n;
  float rim=max(smoothstep(.45,1.,u)*smoothstep(.3,.8,v),smoothstep(.8,1.,v));
  vec3 deep=vec3(.36,.045,.0), mid=vec3(.98,.33,.0), gold=vec3(1.,.66,.05);
  vec3 c=mix(deep,mid,smoothstep(.1,.62,v));
  c=mix(c,gold,clamp(rim*.85+(vChance-.5)*.3*v,0.,1.));
  c*=1.-.13*abs(sin(vC.x*17.))*(1.-rim)*v; // veins
  vec3 key=normalize(vec3(-.55,.7,.55));
  float d=dot(n,key), lit=smoothstep(-.55,1.,d);
  // Shadows stay warm: light that has come through the petals around them.
  c=mix(c*vec3(.34,.13,.06),c,lit);
  c+=gold*pow(max(d,0.),6.)*.2;
  c*=mix(.4,1.08,smoothstep(-.6,.7,vDepth));
  c*=mix(.34,1.,smoothstep(.15,.92,v)); // the gaps between them
  c+=gold*vC.w*.28*v;
  o=vec4(pow(min(c,vec3(1.)),vec3(.88)),1.)*uShow;
}`

export interface Pose { x: number; y: number; r: number; tiltX: number; tiltY: number; open: number }
export interface Frame { t: number; pose: Pose; pointer: [number, number]; press: number; wave: Float32Array; drift: number; blow: number; fall: number; show: number }

/** Draws into the canvas, or gives nothing back when the browser has no WebGL2. */
export function marigold(c: HTMLCanvasElement, small: boolean) {
  const gl = c.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' })
  if (!gl) return
  const program = gl.createProgram()!
  for (const [kind, text] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const s = gl.createShader(kind)!
    gl.shaderSource(s, text)
    gl.compileShader(s)
    gl.attachShader(program, s)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return
  gl.useProgram(program)

  const across = small ? 6 : 8, along = small ? 6 : 8
  const sheet: number[] = [], order: number[] = []
  for (let j = 0; j <= along; j++) for (let i = 0; i <= across; i++) sheet.push((i / across) * 2 - 1, j / along)
  for (let j = 0; j < along; j++) for (let i = 0; i < across; i++) { const a = j * (across + 1) + i, b = a + across + 1; order.push(a, a + 1, b, b, a + 1, b + 1) }
  const petals = small ? 420 : 760, loose = small ? 14 : 30, each: number[] = []
  let seed = 7
  const chance = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < petals; i++) each.push((i + 0.5) / petals, i * 2.399963, chance(), 0)
  for (let i = 0; i < loose; i++) each.push(chance(), 0, chance(), 1)

  gl.bindVertexArray(gl.createVertexArray())
  const fill = (target: number, data: AllowSharedBufferSource) => (gl.bindBuffer(target, gl.createBuffer()), gl.bufferData(target, data, gl.STATIC_DRAW))
  fill(gl.ARRAY_BUFFER, new Float32Array(sheet))
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  fill(gl.ARRAY_BUFFER, new Float32Array(each))
  gl.enableVertexAttribArray(1)
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0)
  gl.vertexAttribDivisor(1, 1)
  fill(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(order))
  gl.enable(gl.DEPTH_TEST)
  const at = Object.fromEntries(['uT', 'uAspect', 'uOpen', 'uR', 'uDrift', 'uBlow', 'uFall', 'uC', 'uTilt', 'uP', 'uPress', 'uW', 'uShow'].map((n) => [n, gl.getUniformLocation(program, n)]))

  return {
    size(w: number, h: number, dpr: number) {
      c.width = Math.round(w * dpr)
      c.height = Math.round(h * dpr)
      gl.viewport(0, 0, c.width, c.height)
      gl.uniform1f(at.uAspect!, w / h)
    },
    draw(f: Frame) {
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.uniform1f(at.uT!, f.t)
      gl.uniform1f(at.uOpen!, f.pose.open)
      gl.uniform1f(at.uR!, Math.max(0.001, f.pose.r / 1.1))
      gl.uniform2f(at.uC!, f.pose.x, f.pose.y)
      gl.uniform2f(at.uTilt!, f.pose.tiltX, f.pose.tiltY)
      gl.uniform2f(at.uP!, f.pointer[0], f.pointer[1])
      gl.uniform1f(at.uPress!, f.press)
      gl.uniform1fv(at.uW!, f.wave)
      gl.uniform1f(at.uDrift!, f.drift)
      gl.uniform1f(at.uBlow!, f.blow)
      gl.uniform1f(at.uFall!, f.fall)
      gl.uniform1f(at.uShow!, f.show)
      gl.drawElementsInstanced(gl.TRIANGLES, order.length, gl.UNSIGNED_SHORT, 0, petals + loose)
    },
  }
}
