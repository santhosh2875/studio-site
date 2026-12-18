// The Showroom: every card of every work on one endless wall, which can be rolled up into a globe.
// Motion follows the reference playground closely (the CAPS numbers are its own):
//  - intro: the globe rises from below (1.6 s), its cards pop in at random (1.3 s), it whirls and slows,
//    and leans back as it settles; the title rises with it.
//  - Enter (button, scroll down, swipe up, Space/Enter/↓): 2 s zoom; the globe grows, unrolls flat and the
//    spin glides on and lands on the home spot of the wall.
//  - wall: drag 1:1 with a throw, smoothed wheel, arrow keys step a card, slow drift when idle,
//    and the wall bends into a curve when it moves fast and springs back flat.
//  - Exit (ours): the zoom played backwards, back to the turning globe.
// One WebGL2 draw per tile copy; cards are instanced quads bent in the vertex shader.
const WORLD_V = (document.currentScript?.src.match(/\?v=\w+/) || [""])[0];   // the version this script was loaded with
(async () => {
  const host = document.querySelector("[data-world]"); if (!host) return;
  const canvas = host.querySelector("canvas");
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl) { host.classList.add("no-gl"); return; }
  const HOME = host.dataset.world === "globe";
  // data-flow: the globe is the top of a page that scrolls on. It rises a little as the page covers it, and rises again behind the footer.
  const FLOW = host.hasAttribute("data-flow"), foot = document.querySelector("[data-globe-foot]");
  const FOOT_ONLY = host.hasAttribute("data-foot-only"), gap = foot?.querySelector(".foot2-globe");   // foot-only: a page that ends with the globe but does not start with it
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const Q = window.QUICK || {};
  const BANDS = ["realestate", "luxury", "interiors", "food", "lab"];
  const B = document.body.classList;
  const $ = s => host.querySelector(s);
  const intro = $(".world-intro"), enterBtn = $("[data-enter]"), xyEl = $(".world-xy");

  // ---------- reference numbers ----------
  const INTRO_RISE = 600 + (document.documentElement.classList.contains("wipe-in") ? 240 : 0), INTRO_RISE_D = 1600, INTRO_ZOOM = 2000, EXIT_ZOOM = 2000;
  const INTRO_TURN = .05, INTRO_WHIRL = .55, INTRO_LEAN = .3, INTRO_SM = .2;
  const BEND_MAX = .6, BEND_FROM = .2, BEND_FULL = 1.6, BEND_HOLD = 320, BEND_IN = 170, BEND_OUT = 280, BEND_ZOOM = .12;
  const WHEEL_T = 100, DRIFT = .015, HOVER_HOLD = 3000, REVEAL_SPREAD = 2400;
  const cl = t => Math.min(1, Math.max(0, t)), eo = t => 1 - Math.pow(1 - cl(t), 3),
    eio = t => { t = cl(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };

  // ---------- cards ----------
  const meta = await fetch("/assets/world/cards.json" + WORLD_V).then(r => r.json());
  const AS = meta.size;
  let SW = 0, SH = 0, U = 256, G = 26, WIDE = 440, phone = false, mid = false, dpr = 1;
  let RX0 = 1200, RY0 = 2000, PP = 1100, TOPM = 90, BOTM = 80;
  function sizes() {
    SW = host.clientWidth; SH = host.clientHeight; phone = SW < 700; mid = !phone && SW < 1100;
    if (phone) { U = Math.round(SW * .6); G = 12; WIDE = Math.round(U * 1.32); }
    else if (mid) { U = Math.round(SW * .25); G = 18; WIDE = Math.round(U * 1.72); }
    else { U = Math.round(Math.max(240, Math.min(370, SW * .178))); G = SW > 1700 ? 30 : 26; WIDE = Math.round(U * 1.72); }
    RX0 = Math.max(520, SW * .86); RY0 = Math.max(1400, SH * 2.4); PP = Math.max(900, SW * .8);
    const top = document.querySelector(".top,.hdr"); TOPM = Math.round(top ? top.getBoundingClientRect().bottom : 70) + 16;
    const tab = document.querySelector(".tabbar"); BOTM = (tab && tab.offsetHeight ? tab.offsetHeight : 0) + 70;
  }
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const disp = (c, wide) => { const w = wide ? WIDE : U; return { w, h: Math.round(c.h / c.w * w) }; };

  // LAY: { cols:[{x,w,t,off,H,cards:[{c,y,w,h}]}], PW, fin, b, ox0, oy0 }
  let LAY = null, band = -1;
  function place(cols, ci, c) { const col = cols[ci], d = disp(c, col.t === "w"); col.cards.push({ c, y: col.H, w: d.w, h: d.h }); col.H += d.h + G; }
  function fill(cols, ids, bags, alt) {
    // lowest column first; alternate screen cards with the others; keep the same work apart
    const near = ci => [ci - 1, ci, ci + 1].flatMap(i => cols[(i + cols.length) % cols.length].cards.slice(-3).map(k => k.c.slug));
    let left = bags.reduce((n, b) => n + b.length, 0);
    while (left) {
      const ci = ids.reduce((a, i) => cols[i].H < cols[a].H ? i : a, ids[0]), col = cols[ci], last = col.cards[col.cards.length - 1];
      let order = bags;
      if (alt) { const j = last ? (last.c.kind === "journal" ? 1 : 0) : (ci % 2); order = [bags[j], bags[1 - j]]; }
      const bag = order.find(b => b.length), ban = near(ci);
      let k = bag.findIndex(c => !ban.includes(c.slug) && (!last || c.kind !== last.c.kind));
      if (k < 0) k = bag.findIndex(c => !ban.includes(c.slug)); if (k < 0) k = 0;
      place(cols, ci, bag.splice(k, 1)[0]); left--;
    }
  }
  function layout() {
    seed = 29;
    const pick = k => meta.cards.filter(c => c.kind === k && (band < 0 || c.band === BANDS[band]));
    if (band < 0) {
      const t = ["n", "n"]; for (let k = 0; k < 4; k++) { t.push("w"); for (let n = 0; n < (k < 3 ? 4 : 2); n++) t.push("n"); }
      const cols = t.map(tt => ({ t: tt, w: tt === "w" ? WIDE : U, H: 0, cards: [], off: 0 }));
      const W = shuffle(pick("desk")), J = shuffle(pick("journal")), P = shuffle([...pick("phone"), ...pick("crop"), ...pick("title")]);
      const wc = cols.map((c, i) => i).filter(i => t[i] === "w"), nc = cols.map((c, i) => i).filter(i => t[i] === "n");
      fill(cols, wc, [W], false); fill(cols, nc, [J, P], true);
      const tallest = Math.max(...cols.flatMap(c => c.cards.map(k => k.h)));
      for (const col of cols) {              // a column must be taller than the screen, or it would show itself twice
        const base = col.cards.slice(); let i = 0;
        while (col.H < SH + tallest + G * 2) { const k = base[i++ % base.length]; col.cards.push({ ...k, y: col.H }); col.H += k.h + G; }
        col.off = -Math.round(rnd() * col.H);
      }
      let x = 0; for (const col of cols) { col.x = x; x += col.w + G; }
      const home = cols[2];                   // home spot: the first wide column
      LAY = { cols, PW: x, fin: false, ox0: home.x + home.w / 2, oy0: home.off + home.cards[1].y };
    } else {
      // one type only: a finite wall that stops at its edges
      const W = pick("desk"), N = shuffle([...pick("journal"), ...pick("phone"), ...pick("crop"), ...pick("title")]);
      const nw = Math.max(1, Math.round(W.length / 3)), nn = Math.max(2, Math.round(N.length / 3.2));
      const t = []; let a = nw, b = nn;
      while (a || b) { if (b) { t.push("n"); b--; } if (a) { t.push("w"); a--; } if (b) { t.push("n"); b--; } }
      const cols = t.map(tt => ({ t: tt, w: tt === "w" ? WIDE : U, H: 0, cards: [], off: 0 }));
      const wc = cols.map((c, i) => i).filter(i => t[i] === "w"), nc = cols.map((c, i) => i).filter(i => t[i] === "n");
      fill(cols, wc, [W], false); fill(cols, nc, [N.filter(c => c.kind === "journal"), N.filter(c => c.kind !== "journal")], true);
      const used = cols.filter(c => c.cards.length);
      let x = 0; for (const col of used) { col.x = x; x += col.w + G; }
      const hMax = Math.max(...used.map(c => c.H - G));
      for (const col of used) col.off = Math.round((hMax - (col.H - G)) / 2);
      const b0 = { x0: 0, x1: x - G, y0: 0, y1: hMax };
      LAY = { cols: used, PW: x, fin: true, b: b0, ox0: (b0.x0 + b0.x1) / 2, oy0: 0 };
      LAY.oy0 = lim()[2];
    }
    upload();
  }
  const lim = () => {
    const b = LAY.b, sx = phone ? 12 : mid ? 24 : 48;
    let ax = b.x0 - sx + SW / 2, bx = b.x1 + sx - SW / 2; if (ax > bx) ax = bx = (b.x0 + b.x1) / 2;
    let ay = b.y0 - TOPM + SH / 2, by = b.y1 + BOTM - SH / 2; if (ay > by) ay = by = (b.y0 + b.y1) / 2 - (TOPM - BOTM) / 2;
    return [ax, bx, ay, by];
  };
  const cl2 = (v, a, b) => Math.min(b, Math.max(a, v));

  // ---------- GL ----------
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw gl.getShaderInfoLog(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, `#version 300 es
precision highp float;
layout(location=0) in vec2 aPos; layout(location=1) in vec4 aRect; layout(location=2) in vec4 aUV; layout(location=3) in vec4 aX; layout(location=4) in vec4 aImg;
uniform vec2 uCam, uTile, uScr; uniform float uPW, uWrap, uSM, uOy, uZ, uP, uMode, uR, uLean, uRx, uRy, uPop, uRev, uRevBase, uHX, uHY;
out vec2 vLocal, vSize; out vec4 vUVr, vImg; out float vA, vBand, vId;
void main(){
  float per = aX.x; vec2 rel; vec2 kab = vec2(0.);
  if (uWrap > .5) {
    float fx = aRect.x - uCam.x + uPW*.5, wx = floor(fx/uPW);
    float fy = aRect.y - uCam.y + per*.5, wy = floor(fy/per);
    rel = vec2(fx - wx*uPW - uPW*.5 + uTile.x*uPW, fy - wy*per - per*.5 + uTile.y*per);
    kab = vec2(uTile.x - wx, uTile.y - wy);
  } else rel = aRect.xy - uCam;
  vec2 ctr = rel + aRect.zw*.5;
  float a = 1., sc = 1.;
  if (uRev >= 0.) { float e = clamp((uRev - uRevBase - length(ctr)/${REVEAL_SPREAD}.)/.9, 0., 1.); e = 1. - pow(1. - e, 3.); a = e; sc = mix(.92, 1., e); }
  if (uPop < 1.) { float h = fract(abs(sin((aX.w + kab.x*7.3 + kab.y*3.1)*12.9898))); a *= clamp((uPop - h*.75)/.25, 0., 1.); }
  vec2 p = (ctr + (aPos - .5)*aRect.zw*sc)*uSM, c2 = ctr*uSM, scr;
  if (uMode > .5) {
    float R = uR, laC = abs(c2.y/R), loC = abs(c2.x/R);
    if (laC > 1.3 || loC > 1.75) a = 0.; else if (laC > 1.05) a *= (1.3 - laC)/.25;
    float lo = p.x/R, la = p.y/R, sa = sin(la*.5), sb = sin(lo*.5), A = sa*sa, Bq = sb*sb, q = 2.*A + 2.*Bq - 4.*A*Bq;
    float X = R*cos(la)*sin(lo), Y = R*sin(la), st = sin(uLean), ct = cos(uLean), sh = sin(uLean*.5);
    float Yp = Y*ct - R*st + R*q*st, Zp = -2.*R*sh*sh - R*q*ct + Y*st, s = uP/(uP - Zp)*uZ;
    scr = vec2(uScr.x*.5 + X*s, uScr.y*.5 + uOy + Yp*s);
  } else {
    if (abs(ctr.x) - aRect.z*.5 > uHX || abs(ctr.y) - aRect.w*.5 > uHY) a = 0.;
    float ax = p.x/uRx, ay = p.y/uRy, sx = sin(ax*.5), sy = sin(ay*.5);
    float Z = -2.*uRx*sx*sx - 2.*uRy*sy*sy, s = uP/(uP - Z)*uZ;
    scr = vec2(uScr.x*.5 + uRx*sin(ax)*s, uScr.y*.5 + uRy*sin(ay)*s);
  }
  if (a <= .003) { gl_Position = vec4(3., 3., 3., 1.); vA = 0.; return; }
  gl_Position = vec4(scr.x/uScr.x*2. - 1., 1. - scr.y/uScr.y*2., 0., 1.);
  vLocal = aPos*aRect.zw; vSize = aRect.zw; vUVr = aUV; vImg = aImg; vA = a; vBand = aX.y; vId = aX.z;
}`));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, `#version 300 es
precision highp float;
in vec2 vLocal, vSize; in vec4 vUVr, vImg; in float vA, vBand, vId;
uniform sampler2D uTex; uniform float uH1, uA1, uH2, uA2, uVig, uGy, uGR, uDpr, uRad; uniform vec2 uScr; out vec4 o;
float rbox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
const vec3 CARD = vec3(25.)/255., BG = vec3(15., 15., 14.)/255.;
// one card picture. -.8 picks a sharper copy when cards are small; when a card is shown at its own size or larger
// (the Showroom on a sharp screen) the edges are made a little crisper, so type on the cards stays readable
vec3 pick(vec2 uv){
  vec3 c = texture(uTex, uv, -.8).rgb;
  vec2 ts = 1./vec2(textureSize(uTex, 0)), w = fwidth(uv)/ts;
  float k = .9*clamp(1.5 - max(w.x, w.y), 0., 1.);
  if (k > .01) {
    vec2 s = ts*.8;
    vec3 b = (textureLod(uTex, uv + vec2(s.x, 0.), 0.).rgb + textureLod(uTex, uv - vec2(s.x, 0.), 0.).rgb + textureLod(uTex, uv + vec2(0., s.y), 0.).rgb + textureLod(uTex, uv - vec2(0., s.y), 0.).rgb)*.25;
    c = clamp(c + (c - b)*k, 0., 1.);
  }
  return c;
}
void main(){
  if (vA <= .003) discard;
  vec2 hs = vSize*.5; float d = rbox(vLocal - hs, hs, uRad), aa = max(fwidth(d), .35);
  float cov = 1. - smoothstep(-aa, aa, d); if (cov <= 0.) discard;
  vec2 f = vLocal/vSize; vec3 c;
  float hv = (abs(vId - uH1) < .5 ? uA1 : 0.) + (abs(vId - uH2) < .5 ? uA2 : 0.);
  if (hv > .001 && vImg.z > 0. && f.x > vImg.x && f.x < vImg.x + vImg.z && f.y > vImg.y && f.y < vImg.y + vImg.w) {
    vec2 ic = vImg.xy + vImg.zw*.5, g = ic + (f - ic)/(1. + .04*hv);
    float di = rbox((f - ic)*vSize, vImg.zw*vSize*.5, 6.);
    c = di > 0. ? CARD : pick(vUVr.xy + g*vUVr.zw);
  } else c = pick(vUVr.xy + f*vUVr.zw);
  if (uVig > .004) {
    vec2 P = vec2(gl_FragCoord.x/uDpr, uScr.y - gl_FragCoord.y/uDpr), e = P - vec2(uScr.x*.5, uGy + uGR*.1);
    float r0 = .05*uGR, dr = .97*uGR, dy = .4*uGR, A = dy*dy - dr*dr, Bq = e.y*dy + r0*dr, C = dot(e, e) - r0*r0;
    float t = clamp((Bq - sqrt(max(Bq*Bq - A*C, 0.)))/A, 0., 1.);
    float op = t < .28 ? mix(0., .08, t/.28) : t < .5 ? mix(.08, .34, (t - .28)/.22) : t < .72 ? mix(.34, .7, (t - .5)/.22) : mix(.7, .96, (t - .72)/.28);
    c = mix(c, BG, op*uVig);
  }
  float al = cov*vA; o = vec4(c*al, al);
}`));
  gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw gl.getProgramInfoLog(prog);
  gl.useProgram(prog);
  const u = {}; for (const n of ["uCam", "uTile", "uScr", "uPW", "uWrap", "uSM", "uOy", "uZ", "uP", "uMode", "uR", "uLean", "uRx", "uRy", "uPop", "uRev", "uRevBase", "uTex", "uH1", "uA1", "uH2", "uA2", "uVig", "uGy", "uGR", "uDpr", "uRad", "uHX", "uHY"]) u[n] = gl.getUniformLocation(prog, n);

  const SEG = 6, verts = [], idx = [];
  for (let j = 0; j <= SEG; j++) for (let i = 0; i <= SEG; i++) verts.push(i / SEG, j / SEG);
  for (let j = 0; j < SEG; j++) for (let i = 0; i < SEG; i++) { const a = j * (SEG + 1) + i; idx.push(a, a + 1, a + SEG + 1, a + 1, a + SEG + 2, a + SEG + 1); }
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const mkBuf = (loc, size, div, data) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); if (data) gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0); if (div) gl.vertexAttribDivisor(loc, 1); return b; };
  mkBuf(0, 2, 0, verts);
  const bufs = [1, 2, 3, 4].map(l => mkBuf(l, 4, 1));
  const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
  let inst = [], minPer = 1;
  function upload() {
    inst = []; const A = [[], [], [], []];
    LAY.cols.forEach((col, ci) => col.cards.forEach((k, j) => {
      const per = LAY.fin ? 1e6 : col.H, c = k.c, i = inst.length;
      inst.push({ x: col.x, y: col.off + k.y, w: k.w, h: k.h, c, col });
      A[0].push(col.x, col.off + k.y, k.w, k.h);
      A[1].push(c.x / AS, c.y / AS, c.w / AS, c.h / AS);
      A[2].push(per, BANDS.indexOf(c.band), i, ci * 131 + j * 17);
      A[3].push(c.img[0] / c.w, c.img[1] / c.h, c.img[2] / c.w, c.img[3] / c.h);
    }));
    A.forEach((a, i) => { gl.bindBuffer(gl.ARRAY_BUFFER, bufs[i]); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.STATIC_DRAW); });
    minPer = LAY.fin ? 1e6 : Math.min(...LAY.cols.map(c => c.H));
  }

  const tex = gl.createTexture();
  const loadTex = src => new Promise(res => { const im = new Image(); im.decoding = "async"; im.onload = () => {
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
    gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const an = gl.getExtension("EXT_texture_filter_anisotropic"); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(16, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 8));
    res(); }; im.onerror = res; im.src = src; });
  sizes();
  await loadTex("/assets/world/atlas-s.webp" + WORLD_V);
  // the large sheet: at once on big screens; on a phone only when the visitor opens the Showroom, where cards are big enough to need it
  let bigTex = innerWidth > 700;
  const needBig = () => { if (bigTex || (navigator.connection && navigator.connection.saveData)) return; bigTex = true; loadTex("/assets/world/atlas.webp" + WORLD_V); };
  if (bigTex) loadTex("/assets/world/atlas.webp" + WORLD_V);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.enable(gl.CULL_FACE); gl.frontFace(gl.CW);

  // ---------- state ----------
  let px = 0, py = 0, vx = 0, vy = 0, tgt = null, wgl = null, lpx = NaN, lpy = NaN;
  let bend = 0, bMid = 0, bHold = 0, bAt = 0, lastIn = performance.now(), hovAt = -1e9, driftK = 0;
  let mode = HOME && (!reduce || FLOW) ? "intro" : "wall";   // intro | zoom | wall | exit
  let IW = null, SM = 1, GLk = 0, GLy = 0, GLR = 1, pop = 1, revAt = -1, revBase = .6;
  let t0 = 0, zoomAt = 0, z0 = null, off = 0, tilt = 1, oyB = 0, exitEnd = 0, exitFrom = null, lastNow = 0;

  function resize() {
    const ox = LAY ? px - LAY.ox0 : 0, oy = LAY ? py - LAY.oy0 : 0;
    dpr = Math.min(devicePixelRatio || 1, 2); sizes();
    canvas.width = Math.round(SW * dpr); canvas.height = Math.round(SH * dpr);
    layout(); px = LAY.ox0 + ox; py = LAY.oy0 + oy; tgt = null;
  }
  resize(); px = LAY.ox0; py = LAY.oy0; oyB = LAY.oy0;
  let rsT = 0; addEventListener("resize", () => { clearTimeout(rsT); rsT = setTimeout(() => { if (host.clientWidth === SW && host.clientHeight === SH && Math.min(devicePixelRatio || 1, 2) === dpr) return; const keep = oyB - LAY.oy0; resize(); oyB = LAY.oy0 + keep; }, 120); });
  if (mode === "wall") { B.add("in-world"); revAt = performance.now(); revBase = HOME ? .1 : .6; }
  else { B.add("world-intro-on"); t0 = performance.now(); }

  const geo = () => {
    const W = SW, H = SH, R = Math.min(H * .85, W * (W < 700 ? .62 : .72)), bar = W <= 700 ? 60 : 72;
    const h = intro ? intro.offsetHeight : 200, bh = enterBtn ? enterBtn.offsetHeight : 44;
    const y = Math.max(bar + 10, H / 2 - h + bh / 2), top = Math.max(H * .61, y + h + Math.max(24, H * .07));
    return { W, H, R, P: R * 4, top, y };
  };
  const TV = () => INTRO_TURN * SW / INTRO_SM;
  let sink = 0, sY = 0, shown = true, inFoot = false, summon = 0, fTop = 0, blank = false;   // summon: the globe was called up over the middle of the page
  function flow() {
    if (!FLOW) return;
    sY = scrollY; const f = foot ? foot.getBoundingClientRect().top : 1e9;
    if (summon) { inFoot = false; shown = true; sink = (1 - eo((performance.now() - summon) / 650)) * SH * .55; }
    else if (f < SH) { inFoot = true; shown = true;
      const g0 = gap ? gap.getBoundingClientRect().top - f + 14 : 0;
      sink = f >= 0 ? f * .55 : Math.max(f, Math.min(0, 84 - g0)); }   // past the ending (small screens): the globe goes up with it, then waits under the header, behind the see-through footer
    else { inFoot = false; shown = !FOOT_ONLY && sY < SH * 1.05; sink = -sY * .55; }
    fTop = inFoot && gap ? gap.getBoundingClientRect().top - f + 14 : 0;   // in the ending the globe starts right under the buttons   // the globe rises a little as the page slides over it
    B.toggle("globe-foot", inFoot); B.toggle("globe-past", inFoot && f < -30);   // globe-past: the ending is scrolling out under the header
  }

  // ---------- draw ----------
  function draw(now) {
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const sphere = !!IW;
    gl.uniform2f(u.uScr, SW, SH); gl.uniform2f(u.uCam, px, py); gl.uniform1f(u.uPW, LAY.PW); gl.uniform1f(u.uWrap, LAY.fin ? 0 : 1);
    gl.uniform1f(u.uSM, SM); gl.uniform1f(u.uMode, sphere ? 1 : 0); gl.uniform1i(u.uTex, 0); gl.uniform1f(u.uDpr, dpr); gl.uniform1f(u.uRad, 10);
    let Rx = 1e9, Ry = 1e9;
    if (sphere) { gl.uniform1f(u.uR, IW.R); gl.uniform1f(u.uLean, IW.t); gl.uniform1f(u.uOy, IW.oy); gl.uniform1f(u.uZ, IW.z); gl.uniform1f(u.uP, IW.P); }
    else {
      const b = Math.max(1e-4, BEND_MAX * bend); Rx = RX0 / b; Ry = RY0 / b;
      gl.uniform1f(u.uRx, Rx); gl.uniform1f(u.uRy, Ry); gl.uniform1f(u.uOy, 0); gl.uniform1f(u.uZ, 1 + BEND_ZOOM * BEND_MAX * bend); gl.uniform1f(u.uP, PP);
    }
    gl.uniform1f(u.uPop, pop); gl.uniform1f(u.uRev, revAt < 0 ? -1 : (now - revAt) / 1000); gl.uniform1f(u.uRevBase, revBase);
    if (revAt >= 0 && now - revAt > 6000) revAt = -1;
    gl.uniform1f(u.uH1, hov.id); gl.uniform1f(u.uA1, hov.a); gl.uniform1f(u.uH2, hov.pid); gl.uniform1f(u.uA2, hov.pa);
    gl.uniform1f(u.uVig, sphere ? GLk : 0); gl.uniform1f(u.uGy, GLy); gl.uniform1f(u.uGR, GLR);
    const BUF = 420; let hx, hy;           // how far the wall reaches on screen, in wall units
    if (sphere) { hx = Math.min(IW.R * 1.75, (SW / 2 + BUF) * 2) / SM; hy = Math.min(IW.R * 1.3, (SH / 2 + BUF) * 2 + Math.abs(IW.oy) * 2) / SM; }
    else { hx = Math.min(Rx * 1.6, (SW / 2 + BUF) * (1 + bend * 2.4)); hy = Math.min(Ry * 1.6, (SH / 2 + BUF * .6) * (1 + bend * 1.4)); }
    gl.uniform1f(u.uHX, sphere ? 1e9 : hx); gl.uniform1f(u.uHY, sphere ? 1e9 : hy);
    if (LAY.fin) { gl.uniform2f(u.uTile, 0, 0); gl.drawElementsInstanced(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0, inst.length); }
    else {
      const kx = Math.ceil(hx / LAY.PW + .5), ky = Math.ceil(hy / minPer + .5);
      for (let j = -ky; j <= ky; j++) for (let i = -kx; i <= kx; i++) { gl.uniform2f(u.uTile, i, j); gl.drawElementsInstanced(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0, inst.length); }
    }
  }
  const fmt = v => (v < 0 ? "−" : "+") + String(Math.abs(v)).padStart(4, "0");
  let lxy = "";

  // ---------- intro and zoom (the reference's timing) ----------
  function introFrame(now, dt) {
    const g = geo(), { H, R, P, y } = g, top = fTop || g.top, a = now - t0 - INTRO_RISE;
    if (a < 0) { IW = { R, P, oy: H * 3, z: 1.25, t: INTRO_LEAN }; SM = INTRO_SM; pop = 0; if (intro) { intro.style.opacity = 0; intro.style.transform = `translateY(${(y + H).toFixed(1)}px)`; } return; }
    const r = eo(a / INTRO_RISE_D), dn = (H + 40 - top) * (1 - r), lift = top + dn - H / 2 + R + sink;
    GLy = top + dn + sink; GLR = R; GLk = 1; SM = INTRO_SM;
    IW = { R, P, oy: lift, z: 1.25, t: INTRO_LEAN };
    pop = reduce ? 1 : a < 1300 ? cl(a / 1300) : 1;
    const back = exitEnd ? eo((now - exitEnd) / 600) : 1;
    if (intro) { intro.style.opacity = inFoot || summon ? 0 : Math.min(eo((a - 250) / 700), back) * Math.max(0, 1 - sY / (H * .42)); intro.style.transform = `translateY(${(y + dn - sY).toFixed(1)}px)`; intro.style.visibility = inFoot || summon ? "hidden" : ""; }
    const k = exitEnd ? 0 : Math.exp(-a / 650), ramp = exitEnd ? eo((now - exitEnd) / 900) : 1;
    if (!reduce) off += (TV() * ramp + INTRO_WHIRL * SW / INTRO_SM / .65 * k) * dt / 1000;
    tilt = .2 + .8 * k;
    px = LAY.ox0 + off; py = oyB - R * .9 * tilt / SM;
  }
  function zoomGeom(p, R, P, d, lift, tl, v, land) {
    const c = eio(p), k = 1 - c, uu = 1 - (1 - p) * (1 - p), h = 2 * uu * uu * uu - 3 * uu * uu + 1;
    SM = INTRO_SM + (1 - INTRO_SM) * c;
    IW = { R: R / Math.pow(Math.max(k, .002), 1.7), P, oy: lift * k, z: 1 + .25 * k, t: INTRO_LEAN * k * k * k };
    GLk = k * k;
    return { x: land.x - d * h + v * (uu * uu * uu - 2 * uu * uu + uu), y: land.y - R * .9 * tl * h / SM };
  }
  function zoomFrame(now) {
    const { R, P } = geo(), p = Math.min(1, (now - zoomAt) / INTRO_ZOOM);
    const q = zoomGeom(p, R, P, z0.d, z0.lift, z0.tilt, z0.v, { x: z0.lx, y: oyB });
    px = q.x; py = q.y;
    if (p >= 1) { IW = null; SM = 1; GLk = 0; px = z0.lx; py = oyB; mode = "wall"; B.remove("world-moving"); lastIn = now; }
  }
  function exitFrame(now) {
    flow(); const g = geo(), { H, R, P } = g, top = fTop || g.top, p = 1 - Math.min(1, (now - zoomAt) / EXIT_ZOOM), lift = top - H / 2 + R + sink;
    GLy = top + sink; GLR = R;
    const q = zoomGeom(p, R, P, exitFrom.d, lift, .2, 0, exitFrom);   // d: the wall spins back the other way as it rolls up
    px = q.x; py = q.y;
    if (p <= 0) { mode = "intro"; exitEnd = now; off = px - LAY.ox0; oyB = exitFrom.y; t0 = now - INTRO_RISE - INTRO_RISE_D - 4000; B.remove("world-moving", "in-world"); B.add("world-intro-on");
      if (summon) { B.add("world-out"); setTimeout(() => { summon = 0; B.remove("world-summon", "world-out"); }, 520); } }
  }
  function enter() {
    needBig();
    if (mode !== "intro" || B.contains("world-out")) return false;
    const now = performance.now();
    if (!exitEnd && now - t0 < INTRO_RISE + 900) return false;
    if (FLOW && !summon) { flow(); if (!shown) { summon = now; B.add("world-summon"); setTimeout(enter, 430); return true; } }   // mid-page: the globe rises over the page first
    const PW = LAY.PW, m = ((off % PW) + PW) % PW; let d = PW - m; if (d < SW * .35) d += PW;
    z0 = { d, lift: IW.oy, tilt, v: TV() * INTRO_ZOOM / 1000 / 2, lx: LAY.ox0 + off + d };
    zoomAt = now; mode = "zoom"; exitEnd = 0; vx = vy = 0; wgl = tgt = null;
    if (intro) { const o = +intro.style.opacity || 0; intro.animate([{ opacity: o }, { opacity: 0 }], { duration: 320, fill: "forwards" }).onfinish = function () { intro.style.opacity = 0; this.cancel(); }; }
    enterBtn?.blur();
    B.remove("world-intro-on"); B.add("in-world", "world-moving");
    if (location.hash !== "#world") history.pushState({ world: 1 }, "", "#world");
    return true;
  }
  function exit(fromPop) {
    if (!HOME) { window.studioGo ? window.studioGo("/") : (location.href = "/"); return; }
    if (mode !== "wall") return;
    closeQuick(true); if (band >= 0) setBand(-1);
    exitFrom = { x: px, y: py, d: Math.max(LAY.PW * .55, SW * .5) }; zoomAt = performance.now(); mode = "exit"; vx = vy = 0; wgl = tgt = null; bend = bMid = bHold = 0;
    B.add("world-moving");
    if (!fromPop && history.state?.world) history.back();
  }

  // ---------- the loop ----------
  function loop(now) {
    const dt = Math.min(50, Math.max(1, now - (lastNow || now - 16))), f = dt / 16.67;
    if (mode === "intro") {
      flow();
      if (FLOW && !shown) {
        if (FOOT_ONLY && !blank) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); blank = true; }   // leave nothing of the globe behind the page
        lastNow = now; requestAnimationFrame(loop); return; }
      blank = false;   // covered by the page: nothing to draw
      introFrame(now, dt);
    }
    else if (mode === "zoom") zoomFrame(now);
    else if (mode === "exit") exitFrame(now);
    else if (!drag?.cap) {
      if (tgt) { const k = 1 - Math.pow(.915, f); wgl = null; px += (tgt[0] - px) * k; py += (tgt[1] - py) * k; if (Math.hypot(tgt[0] - px, tgt[1] - py) < .4) { px = tgt[0]; py = tgt[1]; tgt = null; } }
      else if (wgl) {
        const g = wgl, k = 1 - Math.exp(-dt / WHEEL_T);
        if (LAY.fin) { const [ax, bx, ay, by] = lim(); g.x = cl2(g.x, ax, bx); g.y = cl2(g.y, ay, by); }
        g.mx += (g.x - g.mx) * k; g.my += (g.y - g.my) * k; px += (g.mx - px) * k; py += (g.my - py) * k;
        if (Math.hypot(g.x - px, g.y - py) < .4) { px = g.x; py = g.y; wgl = null; }
      } else if (Math.abs(vx) + Math.abs(vy) > .03) { const k = Math.pow(.94, f); px += vx * f; py += vy * f; vx *= k; vy *= k; }
      else {
        vx = vy = 0;
        if (!reduce && !LAY.fin && now - lastIn > 2500 && !qOpen && (!pop0 || pop0.hidden)) {
          const hold = now - hovAt < HOVER_HOLD; driftK += ((hold ? 0 : 1) - driftK) * (1 - Math.exp(-dt / (hold ? 130 : 480)));
          if (driftK < .004) driftK = 0; py += DRIFT * driftK * dt;
        } else driftK = 0;
      }
      if (LAY.fin) {
        const [ax, bx, ay, by] = lim(); if (tgt) { tgt[0] = cl2(tgt[0], ax, bx); tgt[1] = cl2(tgt[1], ay, by); }
        const cx = cl2(px, ax, bx), cy = cl2(py, ay, by);
        if (cx !== px) { vx *= .5; px += (cx - px) * .2; if (Math.abs(cx - px) < .4) px = cx; }
        if (cy !== py) { vy *= .5; py += (cy - py) * .2; if (Math.abs(cy - py) < .4) py = cy; }
      }
    }
    // the wall bends when it moves fast
    const sp = isNaN(lpx) || mode !== "wall" ? 0 : Math.hypot(px - lpx, py - lpy) / dt;
    const q = reduce || mode !== "wall" ? 0 : cl((sp - BEND_FROM) / (BEND_FULL - BEND_FROM)), target = q * q * (3 - 2 * q);
    if (target >= bHold) { bHold = target; bAt = now; } else if (now - bAt > BEND_HOLD || mode !== "wall") bHold = target;
    const bk = 1 - Math.exp(-dt / (bHold > bend ? BEND_IN : BEND_OUT));
    bMid += (bHold - bMid) * bk; bend += (bMid - bend) * bk; if (bend < .002 && bMid < .004 && !bHold) bend = bMid = 0;
    lpx = px; lpy = py;
    const hk = 1 - Math.exp(-dt / 140); hov.a += ((hov.id >= 0 ? 1 : 0) - hov.a) * hk; hov.pa += (0 - hov.pa) * hk;   // hover zoom, about .45 s
    draw(now);
    const t = `X ${fmt(Math.round((px - LAY.ox0) / 10))}  ·  Y ${fmt(Math.round((py - LAY.oy0) / 10))}`;
    if (t !== lxy && xyEl) { xyEl.textContent = t; lxy = t; }
    lastNow = now; requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // ---------- input ----------
  let drag = null, moved = 0;
  const hov = { id: -1, a: 0, pid: -1, pa: 0 };
  const setHover = id => { if (id === hov.id) return; if (hov.id >= 0) { hov.pid = hov.id; hov.pa = hov.a; } hov.id = id; hov.a = 0; canvas.style.cursor = id >= 0 ? "pointer" : ""; };
  canvas.addEventListener("pointerdown", e => {
    if (e.button || mode !== "wall") return;
    drag = { x: e.clientX, y: e.clientY, px, py, id: e.pointerId, cap: false }; moved = 0; vx = vy = 0; wgl = null; tgt = null; lastIn = performance.now();
  });
  addEventListener("pointermove", e => {
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; moved = Math.max(moved, Math.hypot(dx, dy));
      if (moved > 4 && !drag.cap) { drag.cap = true; try { canvas.setPointerCapture(drag.id); } catch (_) {} host.classList.add("dragging"); setHover(-1); }
      if (drag.cap) {
        let nx = drag.px - dx, ny = drag.py - dy;
        if (LAY.fin) { const [ax, bx, ay, by] = lim(), cx = cl2(nx, ax, bx), cy = cl2(ny, ay, by); nx = cx + (nx - cx) * .3; ny = cy + (ny - cy) * .3; }
        const n = performance.now(), fr = 16.67 / Math.max(4, n - (drag.t || n - 16));
        vx += ((nx - px) * fr - vx) * .5; vy += ((ny - py) * fr - vy) * .5; drag.t = n; px = nx; py = ny; lastIn = n; return;
      }
    }
    if (e.pointerType === "mouse" && mode === "wall" && e.target === canvas) { const hit = pick(e.clientX, e.clientY); setHover(hit ? hit.i : -1); if (hit) hovAt = performance.now(); }
  });
  const up = () => { if (!drag) return; if (drag.t && performance.now() - drag.t > 90) vx = vy = 0; drag = null; host.classList.remove("dragging"); };
  addEventListener("pointerup", up); addEventListener("pointercancel", up);
  canvas.addEventListener("pointerleave", () => setHover(-1));
  canvas.addEventListener("click", e => { if (FLOW && mode === "intro") { enter(); return; } if (moved > 5 || mode !== "wall") return; const hit = pick(e.clientX, e.clientY); if (hit) openQuick(hit.c.slug); });
  addEventListener("wheel", e => {
    if (e.target.closest?.(".quick,.filter-pop") || !B.contains("in-world")) return;
    e.preventDefault(); if (mode !== "wall") return;
    tgt = null; const k = e.deltaMode === 1 ? 16 : 1;
    const g = wgl || { x: px + vx * 16.6, y: py + vy * 16.6, mx: px, my: py }; vx = vy = 0; wgl = g;
    g.x += (e.deltaX + (e.shiftKey ? e.deltaY : 0)) * k; if (!e.shiftKey) g.y += e.deltaY * k; lastIn = performance.now();
  }, { passive: false });
  // on the intro: scroll down, swipe up or Space / Enter / ↓ goes in
  if (!FLOW) { let wh = 0, wt = 0, ty = null;
    host.addEventListener("wheel", e => { if (mode !== "intro") return; e.preventDefault(); const n = performance.now(); if (n - wt > 250) wh = 0; wt = n; wh = Math.max(0, wh + e.deltaY); if (wh >= 30 && enter()) wh = 0; }, { passive: false });
    host.addEventListener("pointerdown", e => { if (mode === "intro") ty = e.clientY; });
    addEventListener("pointerup", () => { ty = null; });
    host.addEventListener("pointermove", e => { if (mode === "intro" && ty !== null && e.pointerType !== "mouse" && ty - e.clientY > 36) { ty = null; enter(); } });
    host.addEventListener("touchmove", e => { if (mode === "intro") e.preventDefault(); }, { passive: false });
    addEventListener("keydown", e => { if (mode !== "intro" || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.("input,textarea,.top a,.top button,.tabbar a")) return; if ([" ", "Enter", "ArrowDown", "PageDown"].includes(e.key)) { e.preventDefault(); enter(); } }, true);
  }
  enterBtn?.addEventListener("click", enter);
  if (FLOW) document.addEventListener("click", e => {            // every Showroom link on this page opens the wall the same way
    const a = e.target.closest?.("[data-showroom]"); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault(); let n = 0;
    const go = () => { if (!enter() && mode === "intro" && !B.contains("world-out") && n++ < 30) setTimeout(go, 150); };   // too early: the globe is still rising, try again
    go();
  });
  $("[data-exit]")?.addEventListener("click", () => exit());
  addEventListener("keydown", e => {
    if (FLOW && B.contains("in-world") && [" ", "PageDown", "PageUp", "Home", "End"].includes(e.key) && !e.target.closest?.("input,textarea,button,a")) e.preventDefault();
    if (e.key === "Escape") { if (FLOW && mode === "intro") return; if (qOpen) closeQuick(); else if (pop0 && !pop0.hidden) pop0.hidden = true; else exit(); return; }
    if (mode !== "wall" || e.target.closest?.("input,textarea")) return;
    const st = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (st) { e.preventDefault(); const b = tgt || [px, py]; tgt = [b[0] + st[0] * (U + G), b[1] + st[1] * Math.round(U * .75)]; lastIn = performance.now(); }
  });
  addEventListener("popstate", e => {
    if (qOpen && !e.state?.q) { closeQuick(true); return; }
    if (mode === "wall" && HOME && !e.state?.world && !e.state?.q) exit(true);
  });
  if (HOME && location.hash && !(FLOW && document.getElementById(location.hash.slice(1)))) history.replaceState(null, "", location.pathname);

  // which card is under a screen point (flat wall; close enough while it bends)
  function pick(sx, sy) {
    const r = host.getBoundingClientRect(), qx = px + (sx - r.left - SW / 2), qy = py + (sy - r.top - SH / 2);
    for (let i = 0; i < inst.length; i++) {
      const k = inst[i], per = k.col.H;
      let dx = qx - k.x, dy = qy - k.y;
      if (!LAY.fin) { dx = ((dx % LAY.PW) + LAY.PW) % LAY.PW; dy = ((dy % per) + per) % per; }
      if (dx >= 0 && dx < k.w && dy >= 0 && dy < k.h) return { i, c: k.c };
    }
    return null;
  }

  // ---------- filters: rebuild the wall with one type; cards fade and grow in from the middle ----------
  const fbtn = $("[data-filters]"), pop0 = $(".filter-pop");
  function setBand(i) {
    band = i; pop0?.querySelectorAll("button").forEach(b => b.classList.toggle("on", +b.dataset.i === i));
    if (fbtn) fbtn.querySelector("span").textContent = i < 0 ? "Filters" : pop0.querySelector(`[data-i="${i}"]`).textContent;
    layout(); px = LAY.ox0; py = LAY.oy0; vx = vy = 0; wgl = tgt = null; setHover(-1);
    revAt = performance.now(); revBase = .1;
  }
  fbtn?.addEventListener("click", () => { pop0.hidden = !pop0.hidden; });
  pop0?.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; setBand(+b.dataset.i === band ? -1 : +b.dataset.i); pop0.hidden = true; });

  // ---------- quick look ----------
  const quick = document.querySelector("[data-quick]"); let qOpen = null;
  function openQuick(slug) {
    const d = Q[slug]; if (!d || !quick) return;
    quick.querySelector(".quick-media").innerHTML = d.clip
      ? `<video muted loop playsinline autoplay poster="/assets/works/${slug}-d.jpg" src="/assets/clips/${slug}.mp4"></video>`
      : `<img src="/assets/works/${slug}-d.jpg" alt="">`;
    quick.querySelector(".q-band").textContent = `${d.band} · ${d.kind} · ${d.place}`;
    quick.querySelector(".q-name").textContent = d.name; quick.querySelector(".q-line").textContent = d.line;
    quick.querySelector(".q-open").href = `/work/${slug}/`;
    const live = quick.querySelector(".q-live"); live.hidden = !d.live; live.href = d.live || "#";
    quick.hidden = false; qOpen = slug; history.pushState({ q: slug, world: 1 }, "", `#${slug}`);
  }
  function closeQuick(fromPop) {
    if (!qOpen || !quick) return; quick.hidden = true; quick.querySelector(".quick-media").innerHTML = ""; qOpen = null;
    if (!fromPop && history.state?.q) history.back();
  }
  quick?.querySelector(".quick-x").addEventListener("click", () => closeQuick());

  // /work/#slug: start centred on that work
  const want = decodeURIComponent(location.hash.slice(1));
  if (!HOME && want && Q[want]) {
    const k = inst.find(r => r.c.slug === want && r.c.kind === "desk") || inst.find(r => r.c.slug === want);
    if (k) { px = k.x + k.w / 2; py = k.y + k.h / 2; }
  }
  host.classList.add("ready");
  window.world = { enter, exit, get mode() { return mode; }, get cam() { return { x: px, y: py }; }, set cam(v) { px = v.x; py = v.y; }, get bend() { return bend; } };
})().catch(err => { console.error(err); document.querySelector("[data-world]")?.classList.add("no-gl"); });
