/* Post-processing: HDR scene → bloom (mip chain) → ACES tone map → grade → vignette, grain, fade, flash → FXAA. */
import { THREE, U } from './kit.js';

export function makePost(renderer, Q) {
  const fsScene = new THREE.Scene(), fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); quad.frustumCulled = false; fsScene.add(quad);
  const VS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
  const mk = (fs, u, blend) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, blending: blend || THREE.NoBlending });
  const HDR = renderer.capabilities.isWebGL2;
  const type = HDR ? THREE.HalfFloatType : THREE.UnsignedByteType;
  const rt = (depth, ty) => new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, type: ty || type, depthBuffer: !!depth, stencilBuffer: false, samples: depth && HDR && Q.msaa ? 4 : 0 });
  const main = rt(true), ldr = rt(false, THREE.UnsignedByteType), mips = [];
  for (let i = 0; i < Q.bloom; i++) mips.push(rt(false));
  const pre = mk(`varying vec2 vUv; uniform sampler2D tex; uniform vec2 px; uniform float thr;
    void main(){ vec3 c=(texture2D(tex,vUv+px*vec2(-1.,-1.)).rgb+texture2D(tex,vUv+px*vec2(1.,-1.)).rgb+texture2D(tex,vUv+px*vec2(-1.,1.)).rgb+texture2D(tex,vUv+px*vec2(1.,1.)).rgb)*.25;
      c=min(c,vec3(20.)); float b=max(c.r,max(c.g,c.b)); float w=max(b-thr,0.)/max(b,1e-4); gl_FragColor=vec4(c*w,1.); }`,
    { tex: { value: null }, px: { value: new THREE.Vector2() }, thr: { value: .75 } });
  const down = mk(`varying vec2 vUv; uniform sampler2D tex; uniform vec2 px;
    void main(){ vec3 c=texture2D(tex,vUv).rgb*4.; c+=texture2D(tex,vUv+px*vec2(-1.,-1.)).rgb+texture2D(tex,vUv+px*vec2(1.,-1.)).rgb+texture2D(tex,vUv+px*vec2(-1.,1.)).rgb+texture2D(tex,vUv+px*vec2(1.,1.)).rgb; gl_FragColor=vec4(c*.125,1.); }`,
    { tex: { value: null }, px: { value: new THREE.Vector2() } });
  const up = mk(`varying vec2 vUv; uniform sampler2D tex; uniform vec2 px;
    void main(){ vec3 c=texture2D(tex,vUv+px*vec2(-2.,0.)).rgb+texture2D(tex,vUv+px*vec2(2.,0.)).rgb+texture2D(tex,vUv+px*vec2(0.,-2.)).rgb+texture2D(tex,vUv+px*vec2(0.,2.)).rgb;
      c+=2.*(texture2D(tex,vUv+px*vec2(-1.,-1.)).rgb+texture2D(tex,vUv+px*vec2(1.,-1.)).rgb+texture2D(tex,vUv+px*vec2(-1.,1.)).rgb+texture2D(tex,vUv+px*vec2(1.,1.)).rgb);
      gl_FragColor=vec4(c/12.,1.); }`,
    { tex: { value: null }, px: { value: new THREE.Vector2() } }, THREE.AdditiveBlending);
  const FILM = `
    uniform float uGrain, uTime, uVig, uFade, uFlash; uniform vec2 uRes; uniform vec3 uFlashCol;
    float h12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
    vec3 film(vec3 c, vec2 uv){
      vec2 q=(uv-.5)*vec2(min(uRes.x/uRes.y,1.),min(uRes.y/uRes.x,1.))*2.;
      c*=1.-uVig*smoothstep(.4,1.6,length(q));
      float t=floor(uTime*24.); float g=h12(gl_FragCoord.xy+t*17.13)+h12(gl_FragCoord.xy*1.37-t*7.7)-1.;
      float l=dot(c,vec3(.3,.5,.2)); c+=g*uGrain*(.35+.65*smoothstep(.0,.25,l)*(1.-.5*l));
      c=mix(c,uFlashCol,uFlash); c*=1.-uFade; return c; }`;
  const comp = mk(`varying vec2 vUv; uniform sampler2D tScene, tBloom; uniform float uBloom, uExp, uSat, uCon, uFinal; uniform vec3 uTint, uLift;
    ${FILM}
    vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
    void main(){
      vec3 c=texture2D(tScene,vUv).rgb; vec3 b=texture2D(tBloom,vUv).rgb;
      c=(c+b*uBloom)*uExp*uTint; c=aces(c); c=pow(c,vec3(1./2.2));
      float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,uSat); c=(c-.5)*uCon+.5; c=max(c+uLift*(1.-c),0.);
      if(uFinal>.5) c=film(c,vUv);
      gl_FragColor=vec4(c,1.); }`, {
    tScene: { value: null }, tBloom: { value: null }, uBloom: { value: .6 }, uExp: { value: 1 }, uSat: { value: 1 }, uCon: { value: 1 }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uLift: { value: new THREE.Vector3(0, 0, 0) }, uFinal: { value: 1 },
    uGrain: { value: .045 }, uTime: U.uTime, uVig: { value: .55 }, uFade: { value: 1 }, uFlash: { value: 0 }, uFlashCol: { value: new THREE.Vector3(1, .98, .94) }, uRes: { value: new THREE.Vector2(1, 1) }
  });
  const fxaa = mk(`varying vec2 vUv; uniform sampler2D tex; uniform vec2 px;
    ${FILM}
    float lum(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
    void main(){
      vec3 m=texture2D(tex,vUv).rgb;
      float nw=lum(texture2D(tex,vUv+px*vec2(-1.,-1.)).rgb), ne=lum(texture2D(tex,vUv+px*vec2(1.,-1.)).rgb), sw=lum(texture2D(tex,vUv+px*vec2(-1.,1.)).rgb), se=lum(texture2D(tex,vUv+px*vec2(1.,1.)).rgb), lm=lum(m);
      float mn=min(lm,min(min(nw,ne),min(sw,se))), mx=max(lm,max(max(nw,ne),max(sw,se)));
      vec2 d=vec2(-((nw+ne)-(sw+se)),(nw+sw)-(ne+se));
      float red=max((nw+ne+sw+se)*.03125,.0078125); float rm=1./(min(abs(d.x),abs(d.y))+red);
      d=clamp(d*rm,vec2(-8.),vec2(8.))*px;
      vec3 a=.5*(texture2D(tex,vUv+d*(1./3.-.5)).rgb+texture2D(tex,vUv+d*(2./3.-.5)).rgb);
      vec3 b=a*.5+.25*(texture2D(tex,vUv+d*-.5).rgb+texture2D(tex,vUv+d*.5).rgb);
      float lb=lum(b); vec3 c=(lb<mn||lb>mx)?a:b;
      gl_FragColor=vec4(film(c,vUv),1.); }`, { tex: { value: null }, px: { value: new THREE.Vector2() }, uGrain: comp.uniforms.uGrain, uTime: U.uTime, uVig: comp.uniforms.uVig, uFade: comp.uniforms.uFade, uFlash: comp.uniforms.uFlash, uFlashCol: comp.uniforms.uFlashCol, uRes: comp.uniforms.uRes });
  let W = 4, H = 4, scale = Q.scale;
  function pass(mat, target) { quad.material = mat; renderer.setRenderTarget(target); renderer.render(fsScene, fsCam); }
  function resize() {
    const pr = renderer.getPixelRatio(), cw = Math.max(2, Math.floor(innerWidth * pr)), ch = Math.max(2, Math.floor(innerHeight * pr));
    W = Math.max(2, Math.round(cw * scale)); H = Math.max(2, Math.round(ch * scale));
    main.setSize(W, H); ldr.setSize(W, H);
    let w = W, h = H; for (const m of mips) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); m.setSize(w, h); }
    comp.uniforms.uRes.value.set(cw, ch);
  }
  function render(scene, camera) {
    renderer.setRenderTarget(main); renderer.clear(); renderer.render(scene, camera);
    pre.uniforms.tex.value = main.texture; pre.uniforms.px.value.set(.5 / W, .5 / H); pass(pre, mips[0]);
    for (let i = 1; i < mips.length; i++) { down.uniforms.tex.value = mips[i - 1].texture; down.uniforms.px.value.set(.5 / mips[i - 1].width, .5 / mips[i - 1].height); pass(down, mips[i]); }
    for (let i = mips.length - 1; i > 0; i--) { up.uniforms.tex.value = mips[i].texture; up.uniforms.px.value.set(.5 / mips[i].width, .5 / mips[i].height); pass(up, mips[i - 1]); }
    comp.uniforms.tScene.value = main.texture; comp.uniforms.tBloom.value = mips[0].texture;
    if (Q.fxaa) { comp.uniforms.uFinal.value = 0; pass(comp, ldr); fxaa.uniforms.tex.value = ldr.texture; fxaa.uniforms.px.value.set(1 / W, 1 / H); pass(fxaa, null); }
    else { comp.uniforms.uFinal.value = 1; pass(comp, null); }
  }
  return { resize, render, u: comp.uniforms, pre, get scale() { return scale; }, set scale(v) { scale = v; resize(); } };
}
