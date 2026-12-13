/* Worlds: the backdrop, light, fog, floating dust, ground, colour grade and sound bed a scene plays in.
   Every value is a plain number or colour so two worlds can be blended frame by frame. */
import { THREE, U, V3, col, lerp, GL_NOISE, onSphere, rng } from './kit.js';

const W = (o) => Object.assign({
  top: '#05070d', mid: null, bottom: '#020306', glowA: '#1b3a7a', glowAD: [-.5, .6, -.6], glowB: '#5a1a5e', glowBD: [.6, -.3, -.7], glowK: .5,
  haze: .35, stars: 0, sun: 0, sunCol: '#fff4dc', sunD: [.4, .55, -.7],
  fog: '#020307', fogDen: .028,
  keyD: [.45, .75, .5], key: '#ffffff', keyK: 1, fillD: [-.6, -.25, -.55], fill: '#3a4f80', amb: '#12161f', rim: '#8cd2ff', rimK: 1,
  dust: '#7fb8ff', dustK: .5, dustSize: .035, dustKind: 0,
  ground: 'none', groundY: -1.6, g1: '#3b2a1c', g2: '#1e140c',
  exp: 1.0, bloom: .85, thr: .72, sat: 1.06, con: 1.04, vig: .6, grain: .045, tint: [1, 1, 1], lift: [0, 0, 0],
  audio: { pad: .12, air: .04 }, scale: 'lydian', light: false
}, o);

export const WORLDS = {
  void: W({ desc: 'black fluorescence-microscope space; default for cells and molecules' }),
  cell: W({ desc: 'inside the cytoplasm: teal haze with drifting granules', top: '#06202c', bottom: '#020a10', glowA: '#0f6b80', glowB: '#4b2a8a', fog: '#03121a', fogDen: .045, dust: '#6fe7ff', dustK: .9, rim: '#7ff0ff', audio: { pad: .12, bubbles: .05, air: .03 } }),
  nucleus: W({ desc: 'inside the nucleus: deep violet with chromatin haze', top: '#140a2a', bottom: '#05030c', glowA: '#3b2aa0', glowB: '#8a1f7a', fog: '#090515', fogDen: .045, dust: '#b9a0ff', dustK: .8, rim: '#c2a8ff', audio: { pad: .13, drone: .05 } }),
  blood: W({ desc: 'inside a blood vessel: dark red, pulsing', top: '#2c060b', bottom: '#0b0103', glowA: '#a0101e', glowB: '#5a0820', fog: '#160206', fogDen: .07, dust: '#ff6a6a', dustK: .6, rim: '#ff9a9a', fill: '#6a1020', amb: '#1a0608', audio: { heart: .22, pad: .07, drone: .05 } }),
  body: W({ desc: 'clinical hologram of the human body: blue glow, grid floor', top: '#041430', bottom: '#01050e', glowA: '#0a4fa0', glowB: '#0a7a8a', fog: '#020a18', fogDen: .02, dust: '#64c8ff', dustK: .5, rim: '#7fd8ff', ground: 'grid', groundY: -2.2, g1: '#2a8cff', g2: '#03101f', audio: { pad: .11, drone: .04, heart: .05 } }),
  tissue: W({ desc: 'living tissue: rose and plum haze', top: '#26081a', bottom: '#0a0207', glowA: '#a0205a', glowB: '#4a1a7a', fog: '#12040b', fogDen: .045, dust: '#ff8fc0', dustK: .6, rim: '#ffb0d6', audio: { pad: .12, bubbles: .04 } }),
  leaf: W({ desc: 'inside a leaf: green glow with light from above', top: '#0b3412', bottom: '#010a04', glowA: '#3aa01a', glowAD: [0, 1, -.3], glowB: '#a08a10', fog: '#031407', fogDen: .04, dust: '#b6ff6a', dustK: .7, rim: '#c8ff9a', key: '#fff3c4', keyD: [.2, 1, .3], audio: { pad: .13, air: .04 } }),
  garden: W({ desc: 'daylight outdoors on grass (gardens, fields, Mendel, pollination)', light: true, top: '#5d98e6', mid: '#a9cdf2', bottom: '#e8f0f2', glowA: '#ffffff', glowK: .15, haze: .1, sun: 1, sunD: [.5, .5, -.7], fog: '#d7e6f0', fogDen: .012, keyD: [.5, .7, .4], key: '#fff1d6', keyK: 1.15, fill: '#6f90c0', amb: '#3a4a5c', rim: '#ffffff', rimK: .45, dust: '#fff0a0', dustK: .25, dustSize: .02, ground: 'grass', g1: '#4f8f2e', g2: '#2f5e1c', exp: .95, bloom: .35, thr: .9, sat: 1.04, con: 1.02, vig: .35, grain: .03, audio: { birds: .12, air: .07, pad: .08 }, scale: 'major' }),
  pond: W({ desc: 'underwater in a pond or sea: teal light shafts, bubbles', top: '#2a8a96', bottom: '#021419', glowA: '#5ff0ff', glowAD: [.1, 1, -.2], glowB: '#0a4a40', fog: '#063440', fogDen: .06, dust: '#bff8ff', dustK: .7, dustKind: 1, rim: '#9ff4ff', key: '#d9fbff', keyD: [.1, 1, .2], ground: 'silt', groundY: -2, g1: '#3a4a2c', g2: '#16200e', audio: { water: .12, bubbles: .08, pad: .09 } }),
  lab: W({ desc: 'a dark old laboratory with a wooden bench and a warm lamp (history experiments)', top: '#0e0c0a', bottom: '#040303', glowA: '#a0622a', glowAD: [-.6, .7, .2], glowB: '#202a40', glowK: .45, fog: '#060504', fogDen: .03, keyD: [-.5, .8, .4], key: '#ffd9a0', keyK: 1.1, fill: '#2a3550', amb: '#16120e', rim: '#ffcf8a', rimK: .7, dust: '#ffcf8a', dustK: .35, dustSize: .02, ground: 'bench', groundY: -1.3, g1: '#5a3a1e', g2: '#2a1a0c', sat: .98, tint: [1.04, 1, .94], audio: { room: .06, pad: .09, tick: .03 }, scale: 'dorian' }),
  study: W({ desc: 'a candlelit study or archive: sepia, old paper, a desk (history of science)', top: '#120c06', bottom: '#030201', glowA: '#c0782a', glowAD: [.5, .4, .3], glowB: '#3a2410', glowK: .55, fog: '#070402', fogDen: .035, keyD: [.6, .5, .4], key: '#ffc47a', keyK: 1.05, fill: '#3a3040', amb: '#2a1e12', rim: '#ffb860', rimK: .8, exp: 1.15, dust: '#ffc070', dustK: .4, dustSize: .018, ground: 'desk', groundY: -1.3, g1: '#4a2e16', g2: '#1e1208', sat: .9, con: 1.06, vig: .75, grain: .06, tint: [1.08, .98, .86], audio: { room: .05, tick: .05, pad: .09 }, scale: 'dorian' }),
  map: W({ desc: 'a parchment map seen from above (journeys, places, hotspots)', top: '#1a120a', bottom: '#0a0603', glowA: '#6a4a20', glowK: .3, fog: '#0d0804', fogDen: .004, keyD: [.2, 1, .3], key: '#ffe6bf', fill: '#3a3020', amb: '#2a2015', rimK: .3, dust: '#ffd9a0', dustK: .1, ground: 'parchment', groundY: -.05, g1: '#c9a46a', g2: '#8a6a3a', sat: .95, vig: .85, grain: .05, tint: [1.04, 1, .9], bloom: .4, audio: { air: .06, pad: .1 }, scale: 'major' }),
  space: W({ desc: 'outer space with stars (origin of life, the biosphere, Earth)', top: '#00030c', bottom: '#000105', glowA: '#0a2a6a', glowB: '#2a0a4a', glowK: .35, stars: 1, fog: '#000105', fogDen: .004, key: '#fff4e0', keyD: [1, .3, .4], fill: '#101a30', amb: '#05070c', rim: '#6aa8ff', dustK: 0, audio: { pad: .13, drone: .07 } }),
  ocean: W({ desc: 'the open sea in daylight (voyages, islands, marine life)', light: true, top: '#3f7fd0', mid: '#9cc4ec', bottom: '#dce9ef', glowA: '#ffffff', glowK: .12, haze: .1, sun: 1, sunD: [-.4, .35, -.8], fog: '#b8d0e0', fogDen: .012, key: '#fff0d4', keyD: [-.4, .6, -.5], keyK: 1.1, fill: '#5a80b0', amb: '#304050', rim: '#ffffff', rimK: .4, dustK: 0, ground: 'water', groundY: -1.2, g1: '#1f5a80', g2: '#0a2a40', bloom: .35, thr: .85, vig: .35, grain: .03, audio: { water: .14, air: .09, pad: .08 }, scale: 'major' }),
  soil: W({ desc: 'underground in the soil: roots, microbes, decomposers', top: '#1e140a', bottom: '#060301', glowA: '#6a4a1a', glowB: '#2a3a10', fog: '#0c0703', fogDen: .05, dust: '#d9a86a', dustK: .6, rim: '#ffcf8a', key: '#ffe0b0', audio: { room: .05, pad: .1, drone: .04 }, scale: 'dorian' }),
  clinic: W({ desc: 'a bright clean clinic or classroom (health, medicine, reproductive health)', light: true, top: '#c9d9ec', mid: '#e4edf6', bottom: '#f3f6f9', glowA: '#ffffff', glowK: .2, haze: .05, fog: '#e6eef6', fogDen: .01, key: '#ffffff', keyD: [.3, .8, .5], keyK: 1, fill: '#9ab0d0', amb: '#5a6878', rim: '#ffffff', rimK: .35, dust: '#ffffff', dustK: .12, ground: 'tile', groundY: -1.5, g1: '#dfe6ee', g2: '#c4ced9', exp: .92, bloom: .3, thr: .95, sat: 1, vig: .25, grain: .025, audio: { pad: .09, room: .03 }, scale: 'major' })
};
export const WORLD_NAMES = Object.keys(WORLDS);

/* ---- flatten a world into numbers for blending ---- */
const COLS = ['top', 'mid', 'bottom', 'glowA', 'glowB', 'sunCol', 'fog', 'key', 'fill', 'amb', 'rim', 'dust', 'g1', 'g2'];
const VECS = ['glowAD', 'glowBD', 'sunD', 'keyD', 'fillD', 'tint', 'lift'];
const NUMS = ['glowK', 'haze', 'stars', 'sun', 'fogDen', 'keyK', 'rimK', 'dustK', 'dustSize', 'groundY', 'exp', 'bloom', 'thr', 'sat', 'con', 'vig', 'grain'];
const GROUNDS = { none: 0, grid: 1, grass: 2, silt: 3, bench: 4, desk: 5, parchment: 6, water: 7, tile: 8 };
export function flatWorld(name) {
  const w = WORLDS[name] || WORLDS.void, o = { name, light: w.light, audio: w.audio, scale: w.scale };
  for (const k of COLS) { const c = col(w[k] || w.mid || w.top); o[k] = [c.r, c.g, c.b]; }
  if (!w.mid) { o.mid = o.top.map((v, i) => lerp(v, o.bottom[i], .5)); }
  for (const k of VECS) o[k] = w[k].slice();
  for (const k of NUMS) o[k] = w[k];
  o.groundK = {}; for (const g in GROUNDS) o.groundK[g] = w.ground === g ? 1 : 0;
  return o;
}
export function blendWorld(a, b, k, o) {
  o = o || {};
  for (const key of COLS.concat(VECS)) { o[key] = o[key] || [0, 0, 0]; for (let i = 0; i < 3; i++) o[key][i] = lerp(a[key][i], b[key][i], k); }
  for (const key of NUMS) o[key] = lerp(a[key], b[key], k);
  o.groundK = o.groundK || {}; for (const g in GROUNDS) o.groundK[g] = lerp(a.groundK[g], b.groundK[g], k);
  o.light = k > .5 ? b.light : a.light; o.name = k > .5 ? b.name : a.name;
  return o;
}

/* ---- the stage: backdrop sphere, ground, dust ---- */
export function makeStage(scene, MOBILE) {
  const SU = {
    uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uBot: { value: new THREE.Color() },
    uGA: { value: new THREE.Color() }, uGB: { value: new THREE.Color() }, uGAD: { value: V3() }, uGBD: { value: V3() }, uGK: { value: .5 },
    uHaze: { value: .3 }, uStars: { value: 0 }, uSun: { value: 0 }, uSunCol: { value: new THREE.Color() }, uSunD: { value: V3() },
    uG1: { value: new THREE.Color() }, uG2: { value: new THREE.Color() }, uGY: { value: -1.6 }, uGKa: { value: new THREE.Vector4() }, uGK2: { value: new THREE.Vector4() }, uGK3: { value: 0 }
  };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 24), new THREE.ShaderMaterial({
    uniforms: Object.assign({}, U, SU), side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir=position; vec4 p=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); gl_Position=p.xyww; }`,
    fragmentShader: `uniform vec3 uTop,uMid,uBot,uGA,uGB,uGAD,uGBD,uSunCol,uSunD; uniform float uGK,uHaze,uStars,uSun,uTime; varying vec3 vDir;
      ${GL_NOISE}
      void main(){ vec3 d=normalize(vDir); float h=d.y;
        vec3 c=h>0.?mix(uMid,uTop,pow(h,.7)):mix(uMid,uBot,pow(-h,.6));
        c+=uGA*uGK*pow(max(dot(d,normalize(uGAD)),0.),3.)*1.2; c+=uGB*uGK*pow(max(dot(d,normalize(uGBD)),0.),3.)*1.1;
        float n=snoise(d*2.2+vec3(0.,0.,uTime*.01))*.5+.5; float n2=snoise(d*5.5-vec3(uTime*.012,0.,0.))*.5+.5;
        c*=1.+uHaze*(n*.9+n2*.5-.7);
        if(uSun>0.){ float s=max(dot(d,normalize(uSunD)),0.); c+=uSunCol*uSun*(pow(s,6.)*.25+pow(s,200.)*3.+smoothstep(.9994,.9998,s)*6.); }
        if(uStars>0.){ vec3 q=d*180.; vec3 id=floor(q); float hh=hash12(id.xy+id.z*31.7); vec3 f=fract(q)-.5; float st=smoothstep(.15,.0,length(f))*step(.982,hh);
          c+=vec3(.85,.9,1.)*st*uStars*(.5+.5*sin(uTime*1.3+hh*80.))*1.6; }
        gl_FragColor=vec4(c,1.); }`
  }));
  sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);

  /* one ground disc whose shader blends between ground kinds */
  const ground = new THREE.Mesh(new THREE.CircleGeometry(120, 96), new THREE.ShaderMaterial({
    uniforms: Object.assign({}, U, SU), transparent: true, depthWrite: true, extensions: { derivatives: true },
    vertexShader: `uniform float uGY; varying vec3 vW; void main(){ vec4 wp=modelMatrix*vec4(position,1.); wp.y=uGY; vW=wp.xyz; gl_Position=projectionMatrix*viewMatrix*wp; }`,
    fragmentShader: `uniform vec3 uG1,uG2,uFogCol,uKeyCol,uKeyDir,uAmb; uniform float uFogDen,uTime; uniform vec4 uGKa,uGK2; uniform float uGK3; varying vec3 vW;
      ${GL_NOISE}
      void main(){ vec2 p=vW.xz; float r=length(p); vec3 c=vec3(0.); float a=0.; float lit=.35+.65*max(uKeyDir.y,0.);
        float fw=max(fwidth(p.x),fwidth(p.y))+1e-4;
        /* grid */ if(uGKa.x>0.){ vec2 g=abs(fract(p*.5-.5)-.5)/fw*.5; float l=1.-min(min(g.x,g.y),1.); float rr=abs(fract(r*.25)-.5)/fw*.25; float ring=1.-min(rr,1.);
          c+=(uG1*(l*.5+ring*.35)+uG2)*uGKa.x; a+=uGKa.x*(.55+l*.4); }
        /* grass */ if(uGKa.y>0.){ float n=snoise(vec3(p*.35,0.))*.5+.5, n2=snoise(vec3(p*3.1,1.))*.5+.5, bl=snoise(vec3(p*22.,2.))*.5+.5;
          vec3 g=mix(uG2,uG1,n*.6+n2*.25+bl*.25)*(uAmb*1.5+uKeyCol*lit*.85); c+=g*uGKa.y; a+=uGKa.y; }
        /* silt */ if(uGKa.z>0.){ float n=snoise(vec3(p*.5,uTime*.02))*.5+.5; float ca=pow(abs(snoise(vec3(p*1.4,uTime*.25))),2.);
          c+=(mix(uG2,uG1,n)*(.5+.5*lit)+vec3(.3,.6,.6)*ca*.25)*uGKa.z; a+=uGKa.z; }
        /* bench wood */ if(uGKa.w>0.){ float gr=snoise(vec3(p.x*.25,p.y*4.,0.))*.5+.5+.3*sin(p.y*9.+snoise(vec3(p*.5,3.))*4.);
          float plank=smoothstep(.0,.04,abs(fract(p.y*.22)-.5)-.47); vec3 w=mix(uG2,uG1,clamp(gr,0.,1.))*(1.-plank*.6);
          c+=w*(uAmb*1.4+uKeyCol*lit*.7)*uGKa.w; a+=uGKa.w; }
        /* desk */ if(uGK2.x>0.){ float gr=snoise(vec3(p.x*.2,p.y*3.,5.))*.5+.5+.25*sin(p.y*7.+snoise(vec3(p*.4,6.))*3.);
          vec3 w=mix(uG2,uG1,clamp(gr,0.,1.)); c+=w*(uAmb*1.4+uKeyCol*lit*.6)*uGK2.x; a+=uGK2.x; }
        /* parchment */ if(uGK2.y>0.){ float n=snoise(vec3(p*.08,7.))*.5+.5, n2=snoise(vec3(p*.9,8.))*.5+.5; vec3 pc=mix(uG2,uG1,n*.7+n2*.3);
          vec2 gl=abs(fract(p*.1-.5)-.5)/fw*.1; float l=1.-min(min(gl.x,gl.y),1.); pc=mix(pc,uG2*.5,l*.35);
          c+=pc*(uAmb*1.2+uKeyCol*.85)*uGK2.y; a+=uGK2.y; }
        /* water */ if(uGK2.z>0.){ float w1=snoise(vec3(p*.18,uTime*.15)), w2=snoise(vec3(p*.7,uTime*.35)); vec3 wc=mix(uG2,uG1,.5+.25*w1+.15*w2);
          float glint=pow(max(w1*.5+w2*.5,0.),6.)*2.; c+=(wc*(uAmb*1.5+uKeyCol*.6)+uKeyCol*glint*.4)*uGK2.z; a+=uGK2.z; }
        /* tile */ if(uGK2.w>0.){ vec2 g=abs(fract(p*.4)-.5); float l=smoothstep(.47,.49,max(g.x,g.y)); vec3 tc=mix(uG1,uG2,l)*(uAmb*1.2+uKeyCol*.8); c+=tc*uGK2.w; a+=uGK2.w; }
        float d=length(vW-cameraPosition); c=mix(c,uFogCol,1.-exp(-d*uFogDen*1.4));
        a*=1.-smoothstep(60.,118.,r);
        gl_FragColor=vec4(c,clamp(a,0.,1.)); }`
  }));
  ground.rotation.x = -Math.PI / 2; ground.renderOrder = -5; ground.frustumCulled = false; scene.add(ground);

  /* drifting dust / granules / bubbles around the camera */
  const N = MOBILE ? 380 : 900, dg = new THREE.BufferGeometry(), dp = new Float32Array(N * 3), ds = new Float32Array(N), r = rng(42);
  for (let i = 0; i < N; i++) { const v = onSphere(r, 1).multiplyScalar(2 + r() * 22); dp.set([v.x, v.y, v.z], i * 3); ds[i] = r(); }
  dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dg.setAttribute('aS', new THREE.BufferAttribute(ds, 1));
  const DU = { uDust: { value: new THREE.Color() }, uDustK: { value: .5 }, uDustSize: { value: .035 }, uCam: { value: V3() }, uKind: { value: 0 }, uPR: { value: 1 } };
  const dust = new THREE.Points(dg, new THREE.ShaderMaterial({
    uniforms: Object.assign({}, U, DU), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aS; uniform vec3 uCam; uniform float uTime, uDustSize, uPR; varying float vA, vS;
      void main(){ vec3 p=position; p+=vec3(sin(uTime*.07+aS*40.)*1.5, sin(uTime*.05+aS*17.)*1.2+uTime*.04*(aS-.3), cos(uTime*.06+aS*23.)*1.5);
        vec3 w=uCam+mod(p-uCam+24.,48.)-24.; vec4 mv=viewMatrix*vec4(w,1.); float d=-mv.z;
        vA=smoothstep(.6,2.5,d)*(1.-smoothstep(14.,24.,d)); vS=aS;
        gl_PointSize=uDustSize*(.4+aS*1.4)*1400.*uPR/max(d,.1); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uDust; uniform float uDustK, uKind; varying float vA, vS;
      void main(){ vec2 q=gl_PointCoord*2.-1.; float r=length(q); if(r>1.) discard;
        float a=uKind>.5? smoothstep(1.,.75,r)*(.35+.65*smoothstep(.55,.9,r)) : pow(1.-r,2.);
        gl_FragColor=vec4(uDust*a*vA*uDustK*(.5+vS),0.); }`
  }));
  dust.frustumCulled = false; dust.renderOrder = 45; scene.add(dust);

  function apply(w, camera, post) {
    SU.uTop.value.fromArray(w.top); SU.uMid.value.fromArray(w.mid); SU.uBot.value.fromArray(w.bottom);
    SU.uGA.value.fromArray(w.glowA); SU.uGB.value.fromArray(w.glowB); SU.uGAD.value.fromArray(w.glowAD); SU.uGBD.value.fromArray(w.glowBD); SU.uGK.value = w.glowK;
    SU.uHaze.value = w.haze; SU.uStars.value = w.stars; SU.uSun.value = w.sun; SU.uSunCol.value.fromArray(w.sunCol); SU.uSunD.value.fromArray(w.sunD);
    SU.uG1.value.fromArray(w.g1); SU.uG2.value.fromArray(w.g2); SU.uGY.value = w.groundY;
    const g = w.groundK; SU.uGKa.value.set(g.grid, g.grass, g.silt, g.bench); SU.uGK2.value.set(g.desk, g.parchment, g.water, g.tile);
    ground.visible = g.none < .99;
    U.uKeyDir.value.fromArray(w.keyD).normalize(); U.uKeyCol.value.fromArray(w.key).multiplyScalar(w.keyK);
    U.uFillDir.value.fromArray(w.fillD).normalize(); U.uFillCol.value.fromArray(w.fill); U.uAmb.value.fromArray(w.amb);
    U.uRimCol.value.fromArray(w.rim); U.uRimK.value = w.rimK; U.uFogCol.value.fromArray(w.fog); U.uFogDen.value = w.fogDen;
    DU.uDust.value.fromArray(w.dust); DU.uDustK.value = w.dustK; DU.uDustSize.value = w.dustSize; DU.uCam.value.copy(camera.position);
    DU.uKind.value = w.groundK.silt > .5 ? 1 : 0; dust.visible = w.dustK > .01;
    const u = post.u; u.uExp.value = w.exp; u.uBloom.value = w.bloom; u.uSat.value = w.sat; u.uCon.value = w.con; u.uVig.value = w.vig; u.uGrain.value = w.grain;
    u.uTint.value.fromArray(w.tint); u.uLift.value.fromArray(w.lift); post.pre.uniforms.thr.value = w.thr;
  }
  return { sky, ground, dust, apply, setPR(pr) { DU.uPR.value = pr; } };
}
