// 눈의 마을 — 해가 뜨지 않는 크리스마스 마을. 배치는 design/layout.js(설계도와 같은 데이터)를 그대로 3D로 세운다.
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const MOBILE = matchMedia('(pointer:coarse)').matches, LQ = /lq/.test(location.search);
  const setLoad = (k, t) => { $('bar').firstElementChild.style.width = (k * 100) + '%'; if (t) $('loadTxt').textContent = t; };
  const frame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
  const L = window.SnowLayout(null), O = L.OUT;
  const X = x => x - 1200, Z = y => y - 800; // 배치 좌표(m) → 3D 좌표
  const sstep = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  let seed = 7; const R = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const rr = (a, b) => a + R() * (b - a), pick = a => a[Math.floor(R() * a.length)];
  const hash = (a, b) => { let h = (a * 73856093) ^ (b * 19349663); h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

  // ---------- 지형 ----------
  const COAST = L.SEA.slice(0, 9);
  const noise2 = (x, y) => Math.sin(x * .021 + Math.sin(y * .017) * 2) * Math.cos(y * .019 + Math.sin(x * .013) * 2);
  function townMask(x, y) { const d = Math.min(x - 730, 1975 - x, y - 545, 1320 - y); return sstep(-45, 5, d); }
  function hgt(x, y) {
    let h = Math.max(0, 330 - y) * .5 * (.85 + .15 * Math.sin(x * .009)) + noise2(x, y) * 2.2;
    h += 90 * Math.exp(-((x - 1052) ** 2 + (y - 436) ** 2) / (2 * 105 * 105));
    const dS = Math.hypot(x - 2062, (y - 318) / 1.15); h = Math.max(h, 185 * Math.pow(Math.max(0, 1 - dS / 470), 1.35) + noise2(x * 2, y * 2) * 3 * (dS < 470 ? 1 : 0));
    h += 30 * Math.exp(-((x - 520) ** 2 + (y - 560) ** 2) / (2 * 120 * 120));
    h *= 1 - townMask(x, y);
    // 바다
    const dc = L.lineD(x, y, COAST), sea = L.inPoly(L.SEA, x, y);
    if (sea) h = Math.min(h, -1 - 5 * sstep(0, 30, dc)); else if (dc < 18) h = Math.min(h, .6 + dc * .25);
    // 얼음 호수와 개울
    const e = ((x - L.LAKE.x) / L.LAKE.rx) ** 2 + ((y - L.LAKE.y) / L.LAKE.ry) ** 2; if (e < 1.35) h = Math.min(h, -1.1 + 1.1 * sstep(.85, 1.35, e));
    const ds = L.lineD(x, y, L.STREAM); if (ds < 6) h -= (1 - ds / 6) * 1.3;
    return h;
  }
  // 걸을 수 있는 바닥 높이 (부두 위, 얼음 위 포함)
  const PIER = [[1870, 1262], [1902, 1410]];
  function floorAt(x, y) {
    if (L.lineD(x, y, PIER) < 3.8) return Math.max(hgt(x, y), .7);
    const e = ((x - L.LAKE.x) / L.LAKE.rx) ** 2 + ((y - L.LAKE.y) / L.LAKE.ry) ** 2; if (e < 1) return -.12;
    return hgt(x, y);
  }

  // ---------- 렌더러·장면 ----------
  const canvas = $('c');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !MOBILE, powerPreference: 'high-performance' });
  renderer.setPixelRatio(LQ ? .6 : Math.min(devicePixelRatio || 1, MOBILE ? 1.4 : 1.6)); renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.35;
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2('#1a2744', .0026);
  const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, .3, 4000);
  addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
  const hemi = new THREE.HemisphereLight('#7d92c8', '#1c2438', 1.15); scene.add(hemi);
  const moon = new THREE.DirectionalLight('#b9c9f0', .55); moon.position.set(-300, 500, -400); scene.add(moon);
  const C = c => new THREE.Color(c);

  // 지오메트리 합치기 (색 포함)
  function merge(parts) {
    const pos = [], nor = [], col = [];
    for (const [geo0, color, mat4] of parts) { const geo = geo0.index ? geo0.toNonIndexed() : geo0; if (mat4) geo.applyMatrix4(mat4); const p = geo.attributes.position.array, n = geo.attributes.normal.array, c = C(color); for (let i = 0; i < p.length; i += 3) { pos.push(p[i], p[i + 1], p[i + 2]); nor.push(n[i], n[i + 1], n[i + 2]); col.push(c.r, c.g, c.b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
  }
  const M4 = (x, y, z, ry, sx, sy, sz) => new THREE.Matrix4().compose(new THREE.Vector3(x || 0, y || 0, z || 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry || 0, 0)), new THREE.Vector3(sx || 1, sy || sx || 1, sz || sx || 1));
  const vcMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();

  // ---------- 하늘 (늘 밤: 푸른 저녁 ~ 깊은 밤, 오로라, 별) ----------
  const skyU = { uTop: { value: C('#0b1630') }, uHor: { value: C('#3a4f86') }, uAur: { value: 0 }, uTime: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }',
    fragmentShader: `varying vec3 vD; uniform vec3 uTop, uHor; uniform float uAur, uTime;
      float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h1(i), h1(i+vec2(1,0)), f.x), mix(h1(i+vec2(0,1)), h1(i+vec2(1,1)), f.x), f.y); }
      void main(){ float y = max(vD.y, 0.0); vec3 c = mix(uHor, uTop, pow(y, .55));
        vec2 sp = vD.xz / (vD.y + .25) * 180.0; float st = step(.9965, h1(floor(sp))) * smoothstep(.0, .25, vD.y); c += st * (0.6 + 0.4 * sin(uTime * 3. + h1(floor(sp)) * 40.)) * vec3(.9,.95,1.);
        // 오로라: 하늘을 가로지르는 커튼
        vec2 ap = vec2(atan(vD.x, vD.z) * 2.2, y * 3.0);
        float band = 0.; for (int i = 0; i < 3; i++) { float fi = float(i); float x = ap.x * (1.0 + fi * .35) + uTime * (.03 + fi * .015); float wv = sin(x * 1.7 + n2(vec2(x * .8, fi)) * 4.0) * .12 + .42 + fi * .09; float d = abs(ap.y - wv * 3.0 * .55 - .25); band += smoothstep(.5, 0., d) * (0.55 + 0.45 * n2(vec2(x * 6.0, uTime * .4 + fi))) * (1.0 - fi * .25); }
        float curtain = band * smoothstep(.04, .2, y) * smoothstep(.95, .35, y);
        vec3 ac = mix(vec3(.25,1.,.62), vec3(.75,.35,1.), smoothstep(.35, .9, y * 1.6));
        c += ac * curtain * uAur * .55;
        gl_FragColor = vec4(c, 1.0); }` }));
  scene.add(sky);

  // ---------- 지형 메시 ----------
  function buildGround() {
    const W = 2600, Hh = 1800, step = LQ ? 16 : 8, nx = W / step, nz = Hh / step, pos = [], col = [], idx = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = -100 + i * step, y = -100 + j * step, h = hgt(x, y); pos.push(X(x), h, Z(y)); const v = .93 + noise2(x * 3, y * 3) * .03, rock = h > 40 ? sstep(60, 160, h) * .25 : 0; col.push(v - rock, v - rock * .9, v + .03 - rock * .7); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; idx.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); { const n = g.attributes.normal.array; for (let i = 0; i < n.length; i += 3) if (!(n[i] === n[i]) || !(n[i + 1] === n[i + 1]) || !(n[i + 2] === n[i + 2])) { n[i] = 0; n[i + 1] = 1; n[i + 2] = 0; } }
    scene.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, color: '#e8eef7' })));
    // 바다와 유빙
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(4000, 3000), new THREE.MeshLambertMaterial({ color: '#0f2440', emissive: '#06101e' })); sea.rotation.x = -Math.PI / 2; sea.position.set(0, -2.2, 900); scene.add(sea);
    const floe = []; for (let k = 0; k < 160; k++) { const x = rr(1250, 2500), y = rr(1330, 1700); if (!L.inPoly(L.SEA, x, y) || L.lineD(x, y, COAST) < 25) continue; floe.push([new THREE.CylinderGeometry(rr(3, 12), rr(3, 13), .7, 6 + Math.floor(R() * 3)), '#eef4fa', M4(X(x), -1.9, Z(y), R() * 6, 1, 1, rr(.5, 1))]); }
    if (floe.length) scene.add(new THREE.Mesh(merge(floe), vcMat));
    // 얼음 호수
    const ice = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshLambertMaterial({ color: '#cfe4f4', emissive: '#203248', transparent: true, opacity: .96 })); ice.rotation.x = -Math.PI / 2; ice.scale.set(L.LAKE.rx, L.LAKE.ry, 1); ice.position.set(X(L.LAKE.x), -.15, Z(L.LAKE.y)); scene.add(ice);
  }

  // ---------- 길 ----------
  function texCanvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
  const cobble = texCanvas(128, 128, (x, w, h) => { x.fillStyle = '#7d8590'; x.fillRect(0, 0, w, h); for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const v = 150 + ((i * 37 + j * 91) % 7) * 9; x.fillStyle = `rgb(${v},${v + 2},${v + 8})`; x.beginPath(); x.ellipse(i * 16 + 8 + (j % 2) * 8 - 4, j * 16 + 8, 7, 6.5, 0, 0, 7); x.fill(); } x.fillStyle = 'rgba(240,245,250,.55)'; for (let i = 0; i < 60; i++) x.fillRect((i * 53) % w, (i * 29) % h, 6 + i % 7, 3); });
  const trodden = texCanvas(64, 64, (x, w, h) => { x.fillStyle = '#d3dbe6'; x.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { x.fillStyle = i % 3 ? 'rgba(255,255,255,.55)' : 'rgba(140,150,170,.35)'; x.fillRect((i * 37) % w, (i * 23) % h, 2 + i % 5, 2 + i % 3); } });
  function ribbonGeo(list, lift, tile) {
    const pos = [], uv = [], idx = [];
    for (const { pts, w } of list) {
      const P = []; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], Lg = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(Lg / 3)); for (let k = i ? 1 : 0; k <= n; k++) P.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
      let acc = 0; const base = pos.length / 3;
      for (let i = 0; i < P.length; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l; if (i) acc += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
        for (const s of [-1, 1]) { const x = P[i][0] + nx * s * w / 2, y = P[i][1] + ny * s * w / 2; pos.push(X(x), Math.max(hgt(x, y), hgt(P[i][0], P[i][1])) + lift, Z(y)); uv.push((s + 1) / 2 * w / tile, acc / tile); }
        if (i) { const k = base + i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(idx); return g;
  }
  function buildRoads() {
    const st = O.roads.filter(r => r.kind === 'street'), pa = O.roads.filter(r => r.kind === 'path'), fa = O.roads.filter(r => r.kind === 'fair');
    const mk = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.renderOrder = 1; scene.add(m); };
    const pm = (map, color, off) => new THREE.MeshLambertMaterial({ map, color, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: off, polygonOffsetUnits: off });
    mk(ribbonGeo(pa, .05, 3), pm(trodden, '#ffffff', -1)); mk(ribbonGeo(fa, .06, 3), pm(trodden, '#fff3e2', -2)); mk(ribbonGeo(st, .08, 4), pm(cobble, '#ffffff', -3));
    // 광장 바닥
    const pl = new THREE.Mesh(new THREE.CircleGeometry(31, 64), pm(cobble, '#ffffff', -4)); pl.rotation.x = -Math.PI / 2; pl.position.set(X(L.PLAZA[0]), .1, Z(L.PLAZA[1])); pl.material.map = cobble.clone(); pl.material.map.repeat.set(12, 12); pl.material.map.needsUpdate = true; scene.add(pl);
    // 스키 슬로프 (다진 눈)
    mk(ribbonGeo(L.RUNS.map(r => ({ pts: r.pts, w: r.w })), .12, 6), new THREE.MeshLambertMaterial({ color: '#f7fbff', emissive: '#1a2436', side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  }

  // ---------- 건물: 실제 배치 그대로, 창·문·목조 무늬는 셰이더로 ----------
  const bMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  bMat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aWall; attribute vec4 aInfo; varying vec2 vWall; varying vec4 vInfo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWall = aWall; vInfo = aInfo;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vWall; varying vec4 vInfo; float gWin = 0.0;
      float hh(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { float u = vWall.x, v = vWall.y, fh = vInfo.y, st = vInfo.z, shop = vInfo.w; float bay = st > 2.5 ? 3.2 : 2.6;
        float row = floor(v / fh), fv = fract(v / fh), col = floor(u / bay), fu = fract(u / bay);
        bool ground = row < .5; bool big = ground && shop > .5;
        float wx = big ? step(.07, fu) * step(fu, .93) : step(.3, fu) * step(fu, .7);
        float wy = big ? step(.12, fv) * step(fv, .8) : step(.32, fv) * step(fv, .82);
        float fx = big ? step(.04, fu) * step(fu, .96) : step(.26, fu) * step(fu, .74);
        float fy = big ? step(.09, fv) * step(fv, .84) : step(.28, fv) * step(fv, .86);
        float valid = step(.55, v) * step(fh, 50.0) * step(.9, vInfo.x);
        float door = 0.0;
        float lit = step(.3, hh(vec3(vInfo.x * 13.1, col, row)));
        if (st > .5 && st < 1.5 && !ground && (fv < .05 || fu < .045 || fu > .955)) diffuseColor.rgb = vec3(.23, .15, .1);
        if (st > 1.5 && st < 2.5) diffuseColor.rgb *= .93 + .07 * step(.5, fract(u * 6.5));
        if (st > 2.5) diffuseColor.rgb *= .9 + .1 * step(.5, fract(v * 4.0));
        if (valid > .5) {
          if (door > .5) diffuseColor.rgb = vec3(.3, .16, .09) * (1. + step(.48, abs(fu - .5)) * 0.);
          else if (fx * fy > .5 && wx * wy < .5) diffuseColor.rgb = st > 2.5 ? vec3(.25,.16,.1) : vec3(.93, .92, .88);
          else if (wx * wy > .5) { diffuseColor.rgb = mix(vec3(.08, .1, .16), vec3(.95, .74, .45), lit); gWin = lit * (big ? 1.7 : 1.25); }
        } }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, .7, .38) * gWin;');
  };
  const roofMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const STYLES = [
    { test: f => ['#5b6676', '#6a5048', '#4f5a6a', '#7a5a4a'].includes(f), walls: ['#d9cfbf', '#cfc3ad', '#e3dccd', '#c9bba1', '#ddd4c4'], floors: [4, 5, 5], fh: 3.3, st: 0, shop: .8, pitch: .32 },
    { test: f => ['#c0392b', '#2e6f9e', '#e6b422', '#3e7c5a', '#f4f1ea', '#8e5aa8', '#d9733a'].includes(f), wallIsFill: 1, roof: ['#3a3f48', '#2c3038', '#5a2a24'], floors: [2, 2, 3], fh: 2.8, st: 2, shop: .25, pitch: .5 },
    { test: f => ['#6b4226', '#5a3825', '#7a4b2a'].includes(f), walls: ['#7a5236', '#6a4630', '#85593a'], floors: [2, 2], fh: 3, st: 3, shop: .1, pitch: .62 },
    { test: f => ['#b23a2e', '#d65a48', '#c4473a', '#a8322a', '#9e3328'].includes(f), walls: ['#a8322a', '#b4392f', '#9a2e26'], roof: ['#eef3f8'], floors: [1, 2], fh: 3.2, st: 3, shop: .5, pitch: .55 },
    { test: f => f === '#9a8f86' || f === '#8a8078', walls: ['#cfc8bd'], floors: [1], fh: 7, st: 0, shop: 0, pitch: .7 },
    { test: f => f === '#b9d3e6', walls: ['#d8e8f4'], floors: [1], fh: 9, st: 0, shop: 1, pitch: .25, glass: 1 },
    { test: f => f === '#a0522d', walls: ['#a0522d'], roof: ['#fbf4ec'], floors: [1], fh: 4.2, st: 1, shop: 1, pitch: .9 },
    { test: () => true, walls: ['#efe6d2', '#e8d9b8', '#f2e0c8', '#dcc8a8', '#e6c9a8', '#efe9df'], floors: [3, 3, 4], fh: 2.9, st: 1, shop: .5, pitch: .55 },
  ];
  const colliders = [], grid = new Map(), GS = 24;
  const addCol = c => { c.br = c.t === 'c' ? c.r : Math.hypot(c.hw, c.hd); for (let i = Math.floor((c.x - c.br) / GS); i <= Math.floor((c.x + c.br) / GS); i++) for (let j = Math.floor((c.z - c.br) / GS); j <= Math.floor((c.z + c.br) / GS); j++) { const k = i * 9973 + j; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(c); } colliders.push(c); };
  const eaveLights = [], warmLights = [], colorLights = [];
  function buildBuildings() {
    const tiles = new Map(), T = k => { if (!tiles.has(k)) tiles.set(k, { w: { pos: [], nor: [], col: [], wall: [], info: [] }, r: { pos: [], nor: [], col: [] } }); return tiles.get(k); };
    const XCOL = ['#ffd27a', '#ffd27a', '#fff1c4', '#ff7a6a', '#7fd0ff', '#9fe0b8'];
    let id = 0;
    for (const b of O.buildings) {
      id++; const area = b.w * b.d, small = area < 10, stall = !small && area < 26 && (b.fill === '#c4473a' || b.fill === '#e6b422');
      const S = STYLES.find(s => s.test(b.fill)), hs = hash(Math.round(b.x * 10), Math.round(b.y * 10));
      const wallC = S.wallIsFill ? b.fill : S.walls[Math.floor(hs * S.walls.length)];
      const roofC = small ? '#eef3f8' : S.roof ? S.roof[Math.floor(hs * 7) % S.roof.length] : b.fill;
      const floors = small ? 1 : stall ? 1 : S.floors[Math.floor(hs * 13) % S.floors.length], fh = small ? 99 : stall ? 99 : S.fh, Ht = small ? 2.1 : stall ? 2.5 : floors * fh;
      const ca = Math.cos(b.ang), sa = Math.sin(b.ang), cs = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, c]) => [b.x + a * b.w / 2 * ca - c * b.d / 2 * sa, b.y + a * b.w / 2 * sa + c * b.d / 2 * ca]);
      let lo = 1e9, hi = -1e9; for (const [x, y] of cs) { const h = hgt(x, y); lo = Math.min(lo, h); hi = Math.max(hi, h); } hi = Math.max(hi, hgt(b.x, b.y));
      const base = hi + .05, top = base + Ht, tk = Math.floor(X(b.x) / 300) + ',' + Math.floor(Z(b.y) / 300), t = T(tk), wc = C(wallC);
      const info = [b.ridge === false && !stall ? 0 : 1, fh, small ? 0 : S.st, stall ? 1 : (hash(id, 3) < S.shop ? 1 : 0)];
      // 벽 4면
      for (let i = 0; i < 4; i++) { const a = cs[i], c = cs[(i + 1) % 4], ex = c[0] - a[0], ey = c[1] - a[1], Lg = Math.hypot(ex, ey), nx = ey / Lg, nz = -ex / Lg;
        const quad = [[a, lo - .6], [c, lo - .6], [c, top], [a, lo - .6], [c, top], [a, top]];
        for (const [[px, py], yy] of quad) { t.w.pos.push(X(px), yy, Z(py)); t.w.nor.push(nx, 0, nz); t.w.col.push(wc.r, wc.g, wc.b); t.w.wall.push(Math.hypot(px - a[0], py - a[1]), yy - base); t.w.info.push(...info); } }
      // 지붕: 긴 변 방향 용마루 맞배지붕 + 박공벽
      const long = b.w >= b.d, half = (long ? b.d : b.w) / 2 + .35, run = (long ? b.w : b.d) / 2 + .3, rh = Math.max(.6, half * (S.pitch || .5) * 1.8);
      const ux = long ? ca : -sa, uy = long ? sa : ca, vx = long ? -sa : ca, vy = long ? ca : sa;
      const P = (s, q, y) => [X(b.x + ux * s + vx * q), y, Z(b.y + uy * s + vy * q)];
      const rc = C(roofC), snow = C('#eef3f8'), rcol = small || stall ? (stall ? C(roofC) : snow) : rc.clone().lerp(snow, S.glass ? .1 : .72);
      const tri = (A, B, Cc, col, arr) => { const n = new THREE.Vector3().subVectors(new THREE.Vector3(...B), new THREE.Vector3(...A)).cross(new THREE.Vector3().subVectors(new THREE.Vector3(...Cc), new THREE.Vector3(...A))).normalize(); for (const v of [A, B, Cc]) { arr.pos.push(...v); arr.nor.push(n.x, n.y, n.z); arr.col.push(col.r, col.g, col.b); } };
      const y0 = top - .05, yr = top + rh;
      for (const q of [-1, 1]) { const A = P(-run, q * half, y0), B = P(run, q * half, y0), Cc = P(run, 0, yr), Dd = P(-run, 0, yr); if (q < 0) { tri(A, B, Cc, rcol, t.r); tri(A, Cc, Dd, rcol, t.r); } else { tri(B, A, Dd, rcol, t.r); tri(B, Dd, Cc, rcol, t.r); }
        const ec = rc.clone().multiplyScalar(.7); const A2 = P(-run, q * half, y0 - .18), B2 = P(run, q * half, y0 - .18); tri(A, B, B2, ec, t.r); tri(A, B2, A2, ec, t.r); }
      for (const s of [-1, 1]) { const A = P(s * (run - .3), -half + .35, top), B = P(s * (run - .3), half - .35, top), Cc = P(s * (run - .3), 0, yr - .1); tri(s < 0 ? A : B, s < 0 ? B : A, Cc, wc, t.r); }
      if (b.chimney && !small) { const cx = b.x + ux * run * .45 + vx * half * .35, cy = b.y + uy * run * .45 + vy * half * .35, hb = top + rh * .5, g = new THREE.BoxGeometry(.7, rh * .7 + 1.1, .7).toNonIndexed(); g.translate(X(cx), hb + (rh * .7 + 1.1) / 2, Z(cy)); const p = g.attributes.position.array, n = g.attributes.normal.array, cc = C(S.st === 3 ? '#6e6a66' : '#9b6b55'); for (let i = 0; i < p.length; i += 3) { t.r.pos.push(p[i], p[i + 1], p[i + 2]); t.r.nor.push(n[i], n[i + 1], n[i + 2]); const top2 = n[i + 1] > .5; t.r.col.push(top2 ? .93 : cc.r, top2 ? .95 : cc.g, top2 ? .97 : cc.b); } }
      // 처마 전구 (집의 40%), 가게 앞 전구
      if (!small && (stall || hash(id, 9) < .42)) { const colorful = stall || hash(id, 5) < .35; for (const q of [-1, 1]) for (let s = -run; s <= run; s += .5) { const p = P(s, q * (half + .02), y0 - .12); (colorful ? colorLights : warmLights).push(p[0], p[1] - Math.abs(Math.sin(s * 2.1)) * .14, p[2]); } }
      if (stall) { for (let s = -b.w / 2; s <= b.w / 2; s += .35) { const p = [X(b.x + ca * s), base + 2.3, Z(b.y + sa * s)]; colorLights.push(...p); } }
      addCol({ t: 'b', x: X(b.x), z: Z(b.y), hw: b.w / 2, hd: b.d / 2, cs: ca, sn: sa, y1: top + rh });
      if (!small && !stall && !S.glass && S.fh < 6) decorateHouse(b, cs, base, lo, S, id, wallC, info[3]);
    }
    for (const [, t] of tiles) {
      if (t.w.pos.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(t.w.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(t.w.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(t.w.col, 3)); g.setAttribute('aWall', new THREE.Float32BufferAttribute(t.w.wall, 2)); g.setAttribute('aInfo', new THREE.Float32BufferAttribute(t.w.info, 4)); g.computeBoundingSphere(); scene.add(new THREE.Mesh(g, bMat)); }
      if (t.r.pos.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(t.r.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(t.r.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(t.r.col, 3)); g.computeBoundingSphere(); scene.add(new THREE.Mesh(g, roofMat)); }
    }
  }

  // ---------- 나무: 눈 쌓인 전나무 (구역별 묶음) ----------
  const firGeo = (() => { const parts = [[new THREE.CylinderGeometry(.08, .12, .5, 5).translate(0, .25, 0), '#4a3626']]; for (let k = 0; k < 4; k++) { const r = .5 - k * .1, y = .35 + k * .19; parts.push([new THREE.ConeGeometry(r, .34, 8).translate(0, y + .17, 0), k % 2 ? '#2f4f40' : '#35574a']); parts.push([new THREE.ConeGeometry(r * .82, .16, 8).translate(0, y + .3, 0), '#e9f0f6']); } return merge(parts); })();
  const treeTiles = [];
  function buildTrees() {
    const tiles = new Map(), all = O.trees.map(([x, y, r]) => [x, y, r * 3.4]).concat(O.firs);
    for (const [x, y, hgtT] of all) { const k = Math.floor(X(x) / 250) + ',' + Math.floor(Z(y) / 250); if (!tiles.has(k)) tiles.set(k, []); tiles.get(k).push([x, y, hgtT]); }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (const [k, list] of tiles) { const im = new THREE.InstancedMesh(firGeo, vcMat, list.length); let cx = 0, cz = 0;
      list.forEach(([x, y, h], i) => { e.set(0, hash(Math.round(x), Math.round(y)) * 6.28, 0); q.setFromEuler(e); m.compose(new THREE.Vector3(X(x), hgt(x, y) - .05, Z(y)), q, new THREE.Vector3(h * .55, h, h * .55)); im.setMatrixAt(i, m); cx += X(x); cz += Z(y); if (h > 3) addCol({ t: 'c', x: X(x), z: Z(y), r: Math.max(.3, h * .05) }); });
      im.computeBoundingSphere(); scene.add(im); treeTiles.push({ im, x: cx / list.length, z: cz / list.length }); }
    // 장식 트리 (놀이공원 작은 트리): 전구
    for (const [x, y, h] of O.firs) for (let i = 0; i < 26; i++) { const t = i / 26, a = t * 25, r = (1 - t) * h * .28; colorLights.push(X(x) + Math.cos(a) * r, hgt(x, y) + .3 + t * h * .92, Z(y) + Math.sin(a) * r); }
  }

  // ---------- 가로등 ----------
  function buildLamps() {
    const post = merge([[new THREE.CylinderGeometry(.06, .09, 4.2, 6).translate(0, 2.1, 0), '#1c1f24'], [new THREE.BoxGeometry(.38, .5, .38).translate(0, 4.4, 0), '#2a2c30'], [new THREE.ConeGeometry(.33, .3, 4).rotateY(.785).translate(0, 4.8, 0), '#1c1f24'], [new THREE.BoxGeometry(.3, .4, .3).translate(0, 4.4, 0), '#ffe0a8']]);
    const im = new THREE.InstancedMesh(post, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#000' }), O.lamps.length), m = new THREE.Matrix4();
    const pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(10, 10).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowTex, color: '#ffae5a', transparent: true, opacity: .32, depthWrite: false, blending: THREE.AdditiveBlending, fog: true }), O.lamps.length);
    O.lamps.forEach(([x, y], i) => { const h = floorAt(x, y); m.makeTranslation(X(x), h, Z(y)); im.setMatrixAt(i, m); m.makeTranslation(X(x), h + .15, Z(y)); pool.setMatrixAt(i, m); warmLights.push(X(x), h + 4.4, Z(y)); addCol({ t: 'c', x: X(x), z: Z(y), r: .2 }); });
    im.computeBoundingSphere(); pool.computeBoundingSphere(); scene.add(im); scene.add(pool);
  }

  // ---------- 빛 점들 (전구) ----------
  const lightMats = [];
  function lightPoints(arr, color, size) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    const cols = []; const base = Array.isArray(color) ? color.map(C) : [C(color)]; for (let i = 0; i < arr.length / 3; i++) { const c = base[i % base.length]; cols.push(c.r, c.g, c.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTex: { value: glowTex }, uSize: { value: size }, uScale: { value: 1 }, uTime: { value: 0 } },
      vertexShader: 'attribute vec3 color; varying vec3 vC; varying float vTw; uniform float uSize, uScale, uTime; void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position,1.0); vTw = .75 + .25 * sin(uTime * 2.0 + position.x * 3.1 + position.z * 1.7); gl_PointSize = clamp(uSize * 2.2 * uScale / -mv.z, 1.5, 64.0); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform sampler2D uTex; varying vec3 vC; varying float vTw; void main(){ vec4 t = texture2D(uTex, gl_PointCoord); gl_FragColor = vec4(vC * t.a * 1.6 * vTw, t.a); }' });
    lightMats.push(mat); const p = new THREE.Points(g, mat); p.frustumCulled = false; scene.add(p); return p;
  }

  // ---------- 특별한 곳들 ----------
  const anim = [];
  function personGeo(coat) { return merge([[new THREE.CapsuleGeometry(.09, .62, 3, 6).translate(-.1, .42, 0), '#2a2d36'], [new THREE.CapsuleGeometry(.09, .62, 3, 6).translate(.1, .42, 0), '#2a2d36'], [new THREE.CylinderGeometry(.2, .27, .8, 10).translate(0, 1.13, 0), coat], [new THREE.CapsuleGeometry(.065, .5, 3, 6).translate(-.29, 1.12, 0), coat], [new THREE.CapsuleGeometry(.065, .5, 3, 6).translate(.29, 1.12, 0), coat], [new THREE.SphereGeometry(.14, 10, 8).translate(0, 1.64, 0), '#f1d2b6'], [new THREE.SphereGeometry(.15, 10, 6, 0, 6.3, 0, 1.6).translate(0, 1.67, 0), coat], [new THREE.SphereGeometry(.05, 6, 5).translate(0, 1.83, 0), '#ffffff'], [new THREE.TorusGeometry(.14, .055, 5, 10).rotateX(1.57).translate(0, 1.48, 0), '#f4f1ea']]); }
  function santaGeo() { return merge([[new THREE.CapsuleGeometry(.1, .6, 3, 6).translate(-.11, .42, 0), '#1a1a1a'], [new THREE.CapsuleGeometry(.1, .6, 3, 6).translate(.11, .42, 0), '#1a1a1a'], [new THREE.CylinderGeometry(.26, .36, .9, 12).translate(0, 1.15, 0), '#c0262c'], [new THREE.CylinderGeometry(.37, .37, .1, 12).translate(0, .86, 0), '#2a1a10'], [new THREE.CapsuleGeometry(.08, .5, 3, 6).translate(-.37, 1.15, 0), '#c0262c'], [new THREE.CapsuleGeometry(.08, .5, 3, 6).translate(.37, 1.15, 0), '#c0262c'], [new THREE.SphereGeometry(.16, 10, 8).translate(0, 1.72, 0), '#f1d2b6'], [new THREE.SphereGeometry(.17, 10, 8, 0, 6.3, 1.4, 1.8).translate(0, 1.66, .02), '#ffffff'], [new THREE.ConeGeometry(.17, .42, 10).translate(0, 2.0, 0), '#c0262c'], [new THREE.SphereGeometry(.06, 6, 5).translate(0, 2.22, 0), '#ffffff']]); }
  function bearGeo() { const W = '#f6f1e4'; return merge([[new THREE.SphereGeometry(.5, 12, 10).scale(1.55, 1, 1).translate(0, .78, 0), W], [new THREE.SphereGeometry(.3, 10, 8).translate(.82, 1.0, 0), W], [new THREE.SphereGeometry(.15, 8, 6).scale(1.3, .9, 1).translate(1.08, .94, 0), W], [new THREE.SphereGeometry(.05, 6, 5).translate(1.26, .97, 0), '#222'], [new THREE.SphereGeometry(.035, 6, 5).translate(1.0, 1.1, .14), '#222'], [new THREE.SphereGeometry(.035, 6, 5).translate(1.0, 1.1, -.14), '#222'], [new THREE.SphereGeometry(.08, 6, 5).translate(.75, 1.27, .17), W], [new THREE.SphereGeometry(.08, 6, 5).translate(.75, 1.27, -.17), W], ...[[.45, .22], [.45, -.22], [-.45, .22], [-.45, -.22]].map(([x, z]) => [new THREE.CylinderGeometry(.14, .13, .5, 8).translate(x, .25, z), W]), [new THREE.TorusGeometry(.2, .06, 5, 10).rotateY(1.57).translate(.62, 1.02, 0), '#c0262c']]); }
  function deerGeo() { const B = '#7a5236', D = '#4a3020'; return merge([[new THREE.CapsuleGeometry(.24, .75, 4, 8).rotateZ(1.57).translate(0, .95, 0), B], [new THREE.CapsuleGeometry(.09, .4, 3, 6).rotateZ(.6).translate(.55, 1.25, 0), B], [new THREE.SphereGeometry(.13, 8, 6).scale(1.5, 1, 1).translate(.75, 1.48, 0), B], [new THREE.SphereGeometry(.045, 6, 5).translate(.95, 1.47, 0), '#d22'], ...[[.3, .12], [.3, -.12], [-.32, .12], [-.32, -.12]].map(([x, z]) => [new THREE.CylinderGeometry(.04, .035, .72, 5).translate(x, .36, z), D]), ...[-1, 1].flatMap(s => [[new THREE.CylinderGeometry(.018, .02, .38, 4).rotateX(s * .5).translate(.68, 1.72, s * .09), '#d9c8a8'], [new THREE.CylinderGeometry(.015, .016, .2, 4).rotateZ(.9).translate(.76, 1.84, s * .17), '#d9c8a8']])]); }
  function sleighGeo() { return merge([[new THREE.BoxGeometry(2.0, .7, 1.2).translate(0, .75, 0), '#b3252b'], [new THREE.BoxGeometry(.5, 1.1, 1.2).translate(-.8, 1.1, 0), '#b3252b'], [new THREE.BoxGeometry(2.4, .06, .08).translate(0, .2, .5), '#e0b84a'], [new THREE.BoxGeometry(2.4, .06, .08).translate(0, .2, -.5), '#e0b84a'], [new THREE.SphereGeometry(.45, 8, 6).translate(.1, 1.3, 0), '#2e6f3e']]); }
  function buildSpecials() {
    const P = L.PLAZA, px = X(P[0]), pz = Z(P[1]);
    // 큰 트리 20m + 전구 900개 + 별
    { const parts = [[new THREE.CylinderGeometry(.5, .8, 3, 8).translate(0, 1.5, 0), '#4a3626']]; for (let k = 0; k < 8; k++) { const r = 6 - k * .7, y = 2 + k * 2.2; parts.push([new THREE.ConeGeometry(r, 3.4, 16).translate(0, y + 1.7, 0), k % 2 ? '#24463a' : '#2b5243']); } const tr = new THREE.Mesh(merge(parts), vcMat); tr.position.set(px, 0, pz); scene.add(tr);
      for (let i = 0; i < 1000; i++) { const t = i / 1000, a = t * 70, r = (1 - t) * 6.1 + .3; colorLights.push(px + Math.cos(a) * r, 2 + t * 17.5, pz + Math.sin(a) * r); }
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(.9), new THREE.MeshBasicMaterial({ color: '#ffe08a' })); star.position.set(px, 21, pz); scene.add(star); anim.push(t => { star.rotation.y = t * .8; });
      addCol({ t: 'c', x: px, z: pz, r: 6 });
      // 트리 꼭대기에서 광장 가장자리로 전구 줄 16가닥
      for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283, ex = px + Math.cos(a) * 32.5, ez = pz + Math.sin(a) * 32.5; for (let s = 0; s <= 1; s += .012) { const x = px + (ex - px) * s, z = pz + (ez - pz) * s, y = 19 + (4.6 - 19) * s - Math.sin(s * Math.PI) * 2.2; warmLights.push(x, y, z); } } }
    // 종탑 (시계탑)
    { const tx = px, tz = pz - 38; const tw = new THREE.Mesh(merge([[new THREE.BoxGeometry(10, 22, 10).translate(0, 11, 0), '#b9b0a4'], [new THREE.BoxGeometry(11, .8, 11).translate(0, 22.4, 0), '#8a8078'], [new THREE.ConeGeometry(7.4, 14, 4).rotateY(.785).translate(0, 29.8, 0), '#3e5f58'], [new THREE.CylinderGeometry(.15, .15, 3, 5).translate(0, 38, 0), '#c9a24a']]), vcMat); tw.position.set(tx, 0, tz); scene.add(tw);
      const face = new THREE.Mesh(new THREE.CircleGeometry(2.2, 32), new THREE.MeshBasicMaterial({ color: '#ffe8b8' })); face.position.set(tx, 17, tz + 5.02); scene.add(face); addCol({ t: 'b', x: tx, z: tz, hw: 5, hd: 5, cs: 1, sn: 0 }); }
    // 장터 오두막 (광장)
    for (const s of O.stalls) buildStall(s.x, s.y, s.ang, s.color);
    // 회전목마 (광장, 놀이공원)
    const carousel = (x, y, r) => { const g = new THREE.Group(); g.position.set(X(x), hgt(x, y), Z(y)); scene.add(g); const rot = new THREE.Group(); g.add(rot);
      rot.add(new THREE.Mesh(merge([[new THREE.CylinderGeometry(r, r, .4, 24).translate(0, .2, 0), '#d8b6c4'], [new THREE.ConeGeometry(r * 1.08, r * .45, 24).translate(0, 4.2 + r * .22, 0), '#c0392b'], [new THREE.CylinderGeometry(.25, .25, 4.2, 8).translate(0, 2.1, 0), '#e6b422']]), vcMat));
      for (let k = 0; k < Math.round(r * 2); k++) { const a = k / Math.round(r * 2) * 6.283; rot.add(new THREE.Mesh(merge([[new THREE.CylinderGeometry(.04, .04, 3.8, 4).translate(0, 2.1, 0), '#e6b422'], [new THREE.BoxGeometry(.9, .5, .25).translate(0, 1.3, 0), k % 2 ? '#f4f1ea' : '#7a5236']]), vcMat)).position.set(Math.cos(a) * r * .78, 0, Math.sin(a) * r * .78); }
      const lp = []; for (let k = 0; k < 60; k++) { const a = k / 60 * 6.283; lp.push(Math.cos(a) * r * 1.05, 4.05, Math.sin(a) * r * 1.05); } const pts = lightPointsLocal(lp, ['#ffd27a', '#fff1c4'], .5); rot.add(pts);
      anim.push((t, dt) => { rot.rotation.y += dt * .35; rot.children.forEach((c, i) => { if (i > 0 && c.position) c.position.y = Math.sin(t * 2 + i) * .25; }); }); addCol({ t: 'c', x: X(x), z: Z(y), r: r + .3 }); };
    carousel(P[0] + 16, P[1] + 14, 5.5);
    for (const s of O.specials) {
      if (s.type === 'carousel') carousel(s.x, s.y, s.r);
      if (s.type === 'ferris') buildFerrisBig(s.x, s.y);
      if (s.type === 'coaster') buildCoasterBig(s.pts);
      if (s.type === 'swing') buildSwing(s.x, s.y, s.r);
      if (s.type === 'slide') { const g = new THREE.Mesh(merge([[new THREE.CylinderGeometry(2.4, 2.8, 11, 12).translate(0, 5.5, 0), '#e8f4fb'], [new THREE.ConeGeometry(3.2, 3, 12).translate(0, 12.5, 0), '#2e6f9e']]), vcMat); g.position.set(X(s.x), 0, Z(s.y)); scene.add(g); const cv = []; for (let i = 0; i <= 60; i++) { const t = i / 60, a = t * 12.5; cv.push(new THREE.Vector3(X(s.x) + Math.cos(a) * 4.6, 10.5 - t * 10, Z(s.y) + Math.sin(a) * 4.6)); } scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cv), 120, .55, 6), new THREE.MeshLambertMaterial({ color: '#7fc8e8' }))); addCol({ t: 'c', x: X(s.x), z: Z(s.y), r: 5.4 }); }
      if (s.type === 'train') buildTrain(s.pts);
      if (s.type === 'fairground') { const sh = new THREE.Shape(s.poly.map(([x, y]) => new THREE.Vector2(X(x), -Z(y)))); const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshLambertMaterial({ color: '#f3ede4', polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); m.rotation.x = -Math.PI / 2; m.position.y = .04; scene.add(m);
        const poly = s.poly.concat([s.poly[0]]); for (let i = 0; i < poly.length - 1; i++) { const a = poly[i], b = poly[i + 1], Lg = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let d = 0; d < Lg; d += .8) { const x = a[0] + (b[0] - a[0]) * d / Lg, y = a[1] + (b[1] - a[1]) * d / Lg; colorLights.push(X(x), 1.25 + Math.sin(d * .8) * .1, Z(y)); } } }
    }
    // 빛의 대로: 천사 날개 조명
    for (const a of O.arches) { const cx = X(a.x), cz = Z(a.y), nx = -a.uy, nz = a.ux; for (const s of [-1, 1]) { for (let t = 0; t <= 1; t += .02) { const w = t * a.half * .98; warmLights.push(cx + nx * s * w, 8.2 + Math.sin(t * Math.PI) * 2.6 - t * 1.2, cz + nz * s * w); }
        for (let f = 1; f <= 6; f++) { const t = f / 7, w = t * a.half * .98, y0 = 8.2 + Math.sin(t * Math.PI) * 2.6 - t * 1.2; for (let d = 0; d <= 1; d += .1) warmLights.push(cx + nx * s * (w - d * .5), y0 - d * (1.2 + Math.sin(t * Math.PI) * 1.6), cz + nz * s * (w - d * .5) + a.ux * d * .4); } }
      for (const s of [-1, 1]) { const x = cx + nx * s * a.half, z = cz + nz * s * a.half; const pole = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 8.4, 5), new THREE.MeshLambertMaterial({ color: '#222' })); pole.position.set(x, 4.2, z); scene.add(pole); } }
    // 부두와 등대
    { const [a, b] = PIER, len = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]); const deck = new THREE.Mesh(new THREE.BoxGeometry(len, .5, 7.5), new THREE.MeshLambertMaterial({ color: '#8b7355' })); deck.position.set(X((a[0] + b[0]) / 2), .45, Z((a[1] + b[1]) / 2)); deck.rotation.y = -ang; scene.add(deck);
      const lx = X(b[0]), lz = Z(b[1] + 4), parts = []; for (let k = 0; k < 6; k++) parts.push([new THREE.CylinderGeometry(2.4 - k * .15, 2.5 - k * .15, 3.5, 16).translate(0, 1.75 + k * 3.5, 0), k % 2 ? '#c0392b' : '#f4f1ea']); parts.push([new THREE.CylinderGeometry(1.5, 1.5, 2, 12).translate(0, 22, 0), '#ffe8b0']); parts.push([new THREE.ConeGeometry(1.9, 1.8, 12).translate(0, 23.9, 0), '#2c3038']);
      const lh = new THREE.Mesh(merge(parts), vcMat); lh.position.set(lx, 0, lz); scene.add(lh); addCol({ t: 'c', x: lx, z: lz, r: 2.6 });
      const beam = new THREE.Mesh(new THREE.ConeGeometry(14, 160, 24, 1, true).translate(0, -80, 0).rotateZ(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff2c8', transparent: true, opacity: .07, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); const bg = new THREE.Group(); bg.position.set(lx, 22, lz); bg.add(beam); scene.add(bg); anim.push(t => { bg.rotation.y = t * .6; }); }
    // 노천 온천: 김
    for (const [x, y, r] of [[1830, 1305, 7], [1845, 1318, 4]]) { const w = new THREE.Mesh(new THREE.CircleGeometry(r, 24), new THREE.MeshBasicMaterial({ color: '#7fd6cf' })); w.rotation.x = -Math.PI / 2; w.position.set(X(x), hgt(x, y) + .12, Z(y)); scene.add(w); steamSpots.push([X(x), hgt(x, y), Z(y), r]); }
    // 별빛 언덕: 유리 오두막과 모닥불
    { const x = 1052, y = 436, h = hgt(x, y); for (let k = 0; k < 4; k++) { const a = k / 4 * 6.283 + .5, gx = X(x + Math.cos(a) * 15), gz = Z(y + Math.sin(a) * 15); const d = new THREE.Mesh(new THREE.SphereGeometry(3.6, 16, 10, 0, 6.3, 0, 1.6), new THREE.MeshLambertMaterial({ color: '#cfe7f2', emissive: '#ffb860', emissiveIntensity: .35, transparent: true, opacity: .72 })); d.position.set(gx, h, gz); scene.add(d); addCol({ t: 'c', x: gx, z: gz, r: 3.6 }); }
      fireSpots.push([X(x), h, Z(y)]); }
    // 스키 리프트
    { const a = L.BASE, b = L.PEAK, n = 9, cable = []; for (let i = 0; i <= n; i++) { const t = i / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, h = hgt(x, y); const tower = new THREE.Mesh(new THREE.CylinderGeometry(.3, .4, 9, 6), new THREE.MeshLambertMaterial({ color: '#3a3f48' })); tower.position.set(X(x) + 3, h + 4.5, Z(y)); scene.add(tower); cable.push(new THREE.Vector3(X(x) + 3, h + 9, Z(y))); }
      const curve = new THREE.CatmullRomCurve3(cable); scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 80, .05, 4), new THREE.MeshBasicMaterial({ color: '#111' })));
      const chairs = new THREE.InstancedMesh(new THREE.BoxGeometry(1.4, .9, .8).translate(0, -1.2, 0), new THREE.MeshLambertMaterial({ color: '#c0392b' }), 24), mm = new THREE.Matrix4(); scene.add(chairs);
      anim.push(t => { for (let i = 0; i < 24; i++) { const u = ((t * .006 + i / 24) % 1), p = curve.getPointAt(u); mm.makeTranslation(p.x, p.y, p.z); chairs.setMatrixAt(i, mm); } chairs.instanceMatrix.needsUpdate = true; }); }
  }
  const steamSpots = [], fireSpots = [];
  function lightPointsLocal(arr, color, size) { const p = lightPoints(arr, color, size); scene.remove(p); p.frustumCulled = false; return p; }
  function buildStall(x, y, ang, color) {
    const g = new THREE.Group(); g.position.set(X(x), hgt(x, y), Z(y)); g.rotation.y = -ang; scene.add(g);
    g.add(new THREE.Mesh(merge([[new THREE.BoxGeometry(3.4, 2.4, 2.6).translate(0, 1.2, 0), '#7a4b2a'], [new THREE.BoxGeometry(3.0, 1.1, .05).translate(0, 1.45, 1.31), '#ffcf88'], [new THREE.BoxGeometry(3.6, .1, 3.0).translate(0, .95, .5), '#5a3825'], [new THREE.ConeGeometry(2.6, 1.3, 4).rotateY(.785).scale(1, 1, .8).translate(0, 3.05, 0), color], [new THREE.ConeGeometry(2.5, .5, 4).rotateY(.785).scale(1, 1, .8).translate(0, 3.45, 0), '#eef3f8']]), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#2a1606' })));
    for (let s = -1.7; s <= 1.7; s += .3) colorLights.push(X(x) + Math.cos(-ang) * s, hgt(x, y) + 2.4, Z(y) - Math.sin(-ang) * s);
    addCol({ t: 'b', x: X(x), z: Z(y), hw: 1.7, hd: 1.3, cs: Math.cos(ang), sn: Math.sin(ang) });
  }
  function buildFerris(x, y, r) {
    const cx = X(x), cz = Z(y), hy = r + 5, g = new THREE.Group(); g.position.set(cx, hy, cz); scene.add(g);
    const wheel = new THREE.Group(); g.add(wheel); const red = new THREE.MeshLambertMaterial({ color: '#c0392b' });
    wheel.add(new THREE.Mesh(new THREE.TorusGeometry(r, .35, 6, 64), red)); wheel.add(new THREE.Mesh(new THREE.TorusGeometry(r * .55, .2, 6, 48), red));
    const sp = []; for (let k = 0; k < 24; k++) { const a = k / 24 * 6.283; sp.push([new THREE.CylinderGeometry(.08, .08, r, 4).translate(0, r / 2, 0).applyMatrix4(new THREE.Matrix4().makeRotationZ(a)), '#d6d6d6']); } wheel.add(new THREE.Mesh(merge(sp), vcMat));
    const lp = []; for (let k = 0; k < 240; k++) { const a = k / 240 * 6.283; lp.push(Math.cos(a) * r, Math.sin(a) * r, 0); if (k % 2 === 0) lp.push(Math.cos(a) * r * .55, Math.sin(a) * r * .55, 0); } wheel.add(lightPointsLocal(lp, ['#ff7a6a', '#ffd27a', '#7fd0ff', '#9fe0b8'], .9));
    const gond = []; const gcol = ['#ffd27a', '#e0645c', '#7fc8e8', '#9fe0b8']; for (let k = 0; k < 24; k++) { const m = new THREE.Mesh(merge([[new THREE.BoxGeometry(2, 2, 2).translate(0, -1.4, 0), gcol[k % 4]], [new THREE.BoxGeometry(1.6, .8, 2.02).translate(0, -1.2, 0), '#ffe8b8']]), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#3a2410' })); g.add(m); gond.push(m); }
    for (const s of [-1, 1]) for (const q of [-1, 1]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(.4, .5, hy * 1.08, 6), new THREE.MeshLambertMaterial({ color: '#7a2a24' })); leg.position.set(cx + q * r * .35, hy / 2, cz + s * 2.2); leg.rotation.z = q * .34; scene.add(leg); addCol({ t: 'c', x: cx + q * r * .7, z: cz + s * 2.2, r: .8 }); }
    anim.push((t, dt) => { wheel.rotation.z += dt * .05; gond.forEach((m, k) => { const a = wheel.rotation.z + k / 24 * 6.283; m.position.set(Math.cos(a) * r, Math.sin(a) * r, 0); }); });
  }
  function buildCoaster(pts2) {
    const cv = pts2.map(([x, y], i) => new THREE.Vector3(X(x), 0, Z(y))); cv.forEach((v, i) => { const t = i / cv.length; v.y = 4 + 8 * (.5 + .5 * Math.sin(t * 6.283 * 2 + .5)) + 4 * Math.max(0, Math.sin(t * 6.283)); });
    const curve = new THREE.CatmullRomCurve3(cv, true); scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 400, .35, 6, true), new THREE.MeshLambertMaterial({ color: '#c0392b' })));
    const sup = []; for (let i = 0; i < 70; i++) { const p = curve.getPointAt(i / 70); sup.push([new THREE.CylinderGeometry(.12, .15, p.y, 4).translate(p.x, p.y / 2, p.z), '#8a8f99']); } scene.add(new THREE.Mesh(merge(sup), vcMat));
    const lp = []; for (let i = 0; i < 500; i++) { const p = curve.getPointAt(i / 500); lp.push(p.x, p.y + .4, p.z); } lightPoints(lp, ['#ffd27a', '#ff7a6a'], .55);
    const cars = []; for (let k = 0; k < 5; k++) { const m = new THREE.Mesh(sleighGeo(), vcMat); m.scale.setScalar(.8); scene.add(m); cars.push(m); }
    anim.push(t => { const u0 = (t * .028) % 1; cars.forEach((m, k) => { const u = (u0 - k * .006 + 1) % 1, p = curve.getPointAt(u), q = curve.getPointAt((u + .002) % 1); m.position.copy(p).y += .4; m.lookAt(q.x, q.y + .4, q.z); m.rotateY(-Math.PI / 2); }); });
  }
  function buildSwing(x, y, r) { const g = new THREE.Group(); g.position.set(X(x), 0, Z(y)); scene.add(g); g.add(new THREE.Mesh(new THREE.CylinderGeometry(.5, .7, 13, 10).translate(0, 6.5, 0), new THREE.MeshLambertMaterial({ color: '#2e6f9e' })));
    const top = new THREE.Group(); top.position.y = 12.5; g.add(top); top.add(new THREE.Mesh(new THREE.CylinderGeometry(r * .7, r * .7, .6, 20), new THREE.MeshLambertMaterial({ color: '#e6b422', emissive: '#3a2a08' })));
    const seats = []; for (let k = 0; k < 16; k++) { const s = new THREE.Group(); s.rotation.y = k / 16 * 6.283; top.add(s); const arm = new THREE.Group(); arm.position.x = r * .68; s.add(arm); arm.add(new THREE.Mesh(merge([[new THREE.CylinderGeometry(.02, .02, 6, 3).translate(0, -3, 0), '#ccc'], [new THREE.BoxGeometry(.6, .15, .6).translate(0, -6, 0), '#c0392b']]), vcMat)); seats.push(arm); }
    const lp = []; for (let k = 0; k < 50; k++) { const a = k / 50 * 6.283; lp.push(Math.cos(a) * r * .7, .4, Math.sin(a) * r * .7); } top.add(lightPointsLocal(lp, ['#ffd27a', '#fff1c4'], .6));
    anim.push((t, dt) => { const sp = .8 + .4 * Math.sin(t * .15); top.rotation.y += dt * sp; seats.forEach(a => a.rotation.z = -.5 * sp); }); addCol({ t: 'c', x: X(x), z: Z(y), r: 1 }); }
  function buildTrain(pts2) { const cv = pts2.slice(0, -1).map(([x, y]) => new THREE.Vector3(X(x), .3, Z(y))), curve = new THREE.CatmullRomCurve3(cv, true, 'catmullrom', .05);
    const cars = []; const colors = ['#2e6f3e', '#c0392b', '#e6b422', '#2e6f9e']; for (let k = 0; k < 5; k++) { const m = new THREE.Mesh(merge(k === 0 ? [[new THREE.BoxGeometry(2.6, 1.4, 1.3).translate(0, .9, 0), '#1f3a2c'], [new THREE.CylinderGeometry(.25, .3, .9, 8).translate(.9, 2, 0), '#222']] : [[new THREE.BoxGeometry(2.2, .9, 1.2).translate(0, .65, 0), colors[k % 4]]]), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#1a1006' })); scene.add(m); cars.push(m); }
    anim.push(t => { const u0 = (t * .004) % 1; cars.forEach((m, k) => { const u = (u0 - k * .0035 + 1) % 1, p = curve.getPointAt(u), q = curve.getPointAt((u + .001) % 1); m.position.copy(p); m.lookAt(q); m.rotateY(-Math.PI / 2); }); }); }

  // ---------- 사람·산타·북극곰·순록 ----------
  const walkers = [];
  function buildPeople() {
    const NV = LQ ? 16 : 32, vars = Array.from({ length: NV }, () => personVariant(R)), geos = vars.map(v => merge(personParts(v))), N = LQ ? 120 : MOBILE ? 220 : 420;
    const streets = O.roads.filter(r => (r.kind === 'street' || r.kind === 'fair') && r.pts.length > 1);
    const assign = Array.from({ length: N + 18 }, () => Math.floor(R() * NV)), counts = new Array(NV).fill(0); assign.forEach(v => counts[v]++);
    const meshes = geos.map((g, i) => { const m = new THREE.InstancedMesh(g, vcMat, Math.max(1, counts[i])); m.count = 0; m.frustumCulled = false; scene.add(m); return m; });
    const mkScale = () => { const kid = R() < .14, hh = kid ? rr(.58, .7) : rr(.92, 1.07), w = kid ? hh * 1.05 : rr(.88, 1.18); return new THREE.Vector3(w, hh, w); };
    for (let i = 0; i < N; i++) { const s = pick(streets), k = Math.floor(R() * (s.pts.length - 1)), mi = assign[i]; walkers.push({ pts: s.pts, seg: k, t: R(), dir: R() < .5 ? 1 : -1, lat: (R() - .5) * Math.max(.6, s.w - 1.2), sp: rr(.9, 1.4), mesh: meshes[mi], idx: meshes[mi].count++, ph: R() * 6, sc: mkScale(), pause: 0 }); }
    // 호수 스케이터
    for (let i = 0; i < 18; i++) { const mi = assign[N + i]; walkers.push({ lake: true, a: R() * 6.28, rad: rr(.35, .8), sp: rr(.05, .09) * (R() < .2 ? -1 : 1), mesh: meshes[mi], idx: meshes[mi].count++, ph: R() * 6, sc: mkScale(), pause: 0 }); }
    // 산타들
    const sg = santaGeo(), santas = new THREE.InstancedMesh(sg, vcMat, 12), m = new THREE.Matrix4(); santas.frustumCulled = false; scene.add(santas);
    const spots = [[L.PLAZA[0] - 12, L.PLAZA[1] + 8], [L.PLAZA[0] + 10, L.PLAZA[1] - 12], [520, 625], [560, 648], [590, 690], [480, 705], [455, 640], [600, 640], [1592, 812], [1720, 930], [1052, 450], [758, 790]];
    spots.forEach(([x, y], i) => { m.compose(new THREE.Vector3(X(x), floorAt(x, y), Z(y)), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, R() * 6, 0)), new THREE.Vector3(1.05, 1.05, 1.05)); santas.setMatrixAt(i, m); addCol({ t: 'c', x: X(x), z: Z(y), r: .4 }); });
    // 북극곰 주민
    const bears = new THREE.InstancedMesh(bearGeo(), vcMat, O.bears.length); bears.frustumCulled = false; scene.add(bears);
    const bearState = O.bears.map((b, i) => ({ x: X(b.x), z: Z(b.y), s: Math.max(.7, b.s) * 1.25, a: R() * 6, ph: R() * 6, roam: !b.name || /아기곰|형제|강사/.test(b.name) }));
    bearState.forEach(b => addCol({ t: 'c', x: b.x, z: b.z, r: .9 * b.s }));
    anim.push((t, dt) => { bearState.forEach((b, i) => { let x = b.x, z = b.z, a = b.a + Math.sin(t * .3 + b.ph) * .6; if (b.roam) { x += Math.cos(t * .2 + b.ph) * 3; z += Math.sin(t * .2 + b.ph) * 3; a = -(t * .2 + b.ph) - Math.PI; } m.compose(new THREE.Vector3(x, floorAt(x + 1200, z + 800) + Math.abs(Math.sin(t * 2 + b.ph)) * .04, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a, 0)), new THREE.Vector3(b.s, b.s, b.s)); bears.setMatrixAt(i, m); }); bears.instanceMatrix.needsUpdate = true; });
    // 순록 (마구간 울타리 마당)
    const deer = new THREE.InstancedMesh(deerGeo(), vcMat, 8); deer.frustumCulled = false; scene.add(deer);
    const dState = Array.from({ length: 8 }, (_, i) => ({ x: X(440 + R() * 20), z: Z(702 + R() * 16), ph: R() * 6 }));
    anim.push(t => { dState.forEach((d, i) => { m.compose(new THREE.Vector3(d.x + Math.sin(t * .1 + d.ph) * 2, floorAt(d.x + 1200, d.z + 800), d.z + Math.cos(t * .12 + d.ph) * 1.5), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, t * .1 + d.ph, 0)), new THREE.Vector3(1.1, 1.1, 1.1)); deer.setMatrixAt(i, m); }); deer.instanceMatrix.needsUpdate = true; });
  }
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(), tmpV = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  function updatePeople(t, dt) {
    const dirty = new Set();
    for (const w of walkers) {
      let x, y, a, yy;
      if (w.pause > 0 && w.px !== undefined) { w.pause -= dt; x = w.px; y = w.py; yy = w.yy; a = Math.atan2(player.x - X(x), player.z - Z(y)); }
      else if (w.lake) { w.a += w.sp * dt * 6; x = L.LAKE.x + Math.cos(w.a) * L.LAKE.rx * w.rad; y = L.LAKE.y + Math.sin(w.a) * L.LAKE.ry * w.rad; a = -w.a - (w.sp > 0 ? 0 : Math.PI); yy = -.1; }
      else { const p = w.pts, A2 = p[w.seg], B = p[w.seg + 1], Lg = Math.hypot(B[0] - A2[0], B[1] - A2[1]) || 1; w.t += w.dir * w.sp * dt / Lg;
        if (w.t > 1) { if (w.seg < p.length - 2) { w.seg++; w.t = 0; } else { w.t = 1; w.dir = -1; } } else if (w.t < 0) { if (w.seg > 0) { w.seg--; w.t = 1; } else { w.t = 0; w.dir = 1; } }
        const P2 = p[w.seg], Q = p[w.seg + 1], ux = (Q[0] - P2[0]), uy = (Q[1] - P2[1]), l2 = Math.hypot(ux, uy) || 1; x = P2[0] + ux * w.t - uy / l2 * w.lat; y = P2[1] + uy * w.t + ux / l2 * w.lat; a = Math.atan2(ux * w.dir, uy * w.dir);
        yy = hgt(x, y) + .08 + Math.abs(Math.sin(t * 6 * w.sp + w.ph)) * .04; }
      w.px = x; w.py = y; w.yy = yy;
      tmpV.set(X(x), yy, Z(y)); tmpE.set(0, a, 0); tmpQ.setFromEuler(tmpE); tmpM.compose(tmpV, tmpQ, w.sc); w.mesh.setMatrixAt(w.idx, tmpM); dirty.add(w.mesh);
    }
    dirty.forEach(m => m.instanceMatrix.needsUpdate = true);
  }

  // ---------- 자정: 산타들이 썰매를 타고 사방으로 ----------
  const sleighs = [], trail = { pos: new Float32Array(3 * 1500), life: new Float32Array(1500), i: 0 };
  let trailPts;
  function buildSleighs() {
    const sg = sleighGeo(), dg = deerGeo(), sant = santaGeo();
    const ra = L.RUNWAY.a, rb = L.RUNWAY.b, dirs = [[700, 120], [1300, 60], [2300, 120], [60, 80], [900, 0], [2000, 1500]];
    dirs.forEach(([fx, fy], k) => { const g = new THREE.Group(); g.add(new THREE.Mesh(sg, vcMat)); const s = new THREE.Mesh(sant, vcMat); s.position.set(-.2, .6, 0); s.scale.setScalar(.8); g.add(s); for (let i = 0; i < 4; i++) for (const q of [-1, 1]) { const d = new THREE.Mesh(dg, vcMat); d.position.set(2.2 + i * 1.6, 0, q * .5); d.scale.setScalar(.75); g.add(d); }
      g.visible = false; scene.add(g);
      const p0 = new THREE.Vector3(X(ra[0]), hgt(ra[0], ra[1]) + .2, Z(ra[1])), p1 = new THREE.Vector3(X(rb[0]), hgt(rb[0], rb[1]) + 3, Z(rb[1])), c = new THREE.Vector3(X(L.PLAZA[0]) + (k - 2.5) * 60, 140 + k * 12, Z(L.PLAZA[1]) - 60), far = new THREE.Vector3(X(fx), 420, Z(fy));
      sleighs.push({ g, curve: new THREE.CatmullRomCurve3([p0, p0.clone().lerp(p1, .5), p1, p1.clone().lerp(c, .4).setY(70), c, c.clone().lerp(far, .5).setY(300), far]), delay: k * 3.2 }); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(trail.pos, 3)); trail.pos.fill(-9999);
    trailPts = new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffd27a', size: 2.2, map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true })); trailPts.frustumCulled = false; scene.add(trailPts);
  }
  function updateSleighs(clockMin, dt) {
    // 23:50 출발 준비 ~ 00:05 하늘로 사라짐 (게임 시각 분)
    const tm = clockMin - 23 * 60 - 50; // 0 = 23:50
    for (const s of sleighs) {
      const T = (tm - 10) * 4.5 - s.delay; // 자정(00:00)에 출발
      if (tm < 0 || tm > 40) { s.g.visible = false; continue; }
      s.g.visible = true; const u = Math.max(0, Math.min(1, T / 60)), uu = u < .15 ? u * u / .15 : u, p = s.curve.getPointAt(Math.min(.999, uu)), q = s.curve.getPointAt(Math.min(.9999, uu + .004));
      s.g.position.copy(p); s.g.lookAt(q); s.g.rotateY(-Math.PI / 2);
      if (u > .05 && u < .999) for (let k = 0; k < 3; k++) { const i = trail.i = (trail.i + 1) % 1500; trail.pos[i * 3] = p.x + rr(-.6, .6); trail.pos[i * 3 + 1] = p.y + rr(-.3, .5); trail.pos[i * 3 + 2] = p.z + rr(-.6, .6); trail.life[i] = 4; }
    }
    for (let i = 0; i < 1500; i++) if (trail.life[i] > 0) { trail.life[i] -= dt; trail.pos[i * 3 + 1] -= dt * .4; if (trail.life[i] <= 0) trail.pos[i * 3 + 1] = -9999; }
    trailPts.geometry.attributes.position.needsUpdate = true;
  }

  // ---------- 눈 ----------
  let snow;
  function buildSnow() { const N = LQ ? 2500 : MOBILE ? 5000 : 9000, p = new Float32Array(N * 3); for (let i = 0; i < N; i++) { p[i * 3] = rr(-60, 60); p[i * 3 + 1] = rr(0, 40); p[i * 3 + 2] = rr(-60, 60); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    snow = new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffffff', size: .22, map: glowTex, transparent: true, depthWrite: false, opacity: .9 })); snow.frustumCulled = false; scene.add(snow); }
  function updateSnow(dt, cx, cy, cz, k) { const p = snow.geometry.attributes.position.array; for (let i = 0; i < p.length; i += 3) { p[i + 1] -= dt * (1.1 + (i % 7) * .12) * (.6 + k); p[i] += Math.sin(p[i + 1] * .3 + i) * dt * .3; if (p[i + 1] < cy - 6) { p[i + 1] += 40; p[i] = cx + rr(-60, 60); p[i + 2] = cz + rr(-60, 60); } if (Math.abs(p[i] - cx) > 60) p[i] = cx + rr(-60, 60); if (Math.abs(p[i + 2] - cz) > 60) p[i + 2] = cz + rr(-60, 60); } snow.geometry.attributes.position.needsUpdate = true; }

  // ---------- 플레이어 ----------
  const player = { x: 0, z: 0, y: 0, vy: 0, face: 0, onGround: true };
  let pm; const cam = { yaw: .6, pitch: .22, dist: 7 };
  function buildPlayer() { playerLook = { coat: '#3a78c8', pants: '#2a2d36', skin: '#f1d2b6', hair: '#2b1d14', hairStyle: 0, hat: 1, hatCol: '#e07a3a', scarf: '#c0392b', mitten: '#c0392b', coatType: 2 }; try { const sv = JSON.parse(localStorage.getItem('snow.look') || 'null'); if (sv) Object.assign(playerLook, sv); IN.gifts = JSON.parse(localStorage.getItem('snow.gifts') || '{}'); } catch (e) {} pm = new THREE.Mesh(new THREE.BufferGeometry(), vcMat); scene.add(pm); playerGeos();
    const st = L.pointAt(L.PATHS.forest.pts, .9); player.x = X(st[0]); player.z = Z(st[1]); player.face = Math.atan2(X(L.PLAZA[0]) - player.x, Z(L.PLAZA[1]) - player.z); cam.yaw = player.face + Math.PI; player.y = floorAt(st[0], st[1]); }
  function collide(nx, nz) {
    const r = .35, k0 = Math.floor(nx / GS), k1 = Math.floor(nz / GS);
    for (let i = k0 - 1; i <= k0 + 1; i++) for (let j = k1 - 1; j <= k1 + 1; j++) { const list = grid.get(i * 9973 + j); if (!list) continue; for (const c of list) {
      if (c.y1 !== undefined && player.y > c.y1) continue;
      if (c.t === 'c') { const dx = nx - c.x, dz = nz - c.z, d = Math.hypot(dx, dz); if (d < c.r + r && d > 1e-4) { nx = c.x + dx / d * (c.r + r); nz = c.z + dz / d * (c.r + r); } }
      else { const dx = nx - c.x, dz = nz - c.z, lx = dx * c.cs + dz * c.sn, lz = -dx * c.sn + dz * c.cs, ox = c.hw + r - Math.abs(lx), oz = c.hd + r - Math.abs(lz); if (ox > 0 && oz > 0) { let ax = lx, az = lz; if (ox < oz) ax = Math.sign(lx || 1) * (c.hw + r); else az = Math.sign(lz || 1) * (c.hd + r); nx = c.x + ax * c.cs - az * c.sn; nz = c.z + ax * c.sn + az * c.cs; } } } }
    const fx = nx + 1200, fy = nz + 800; if (hgt(fx, fy) < -.7 && !(L.lineD(fx, fy, PIER) < 3.8) && !(((fx - L.LAKE.x) / L.LAKE.rx) ** 2 + ((fy - L.LAKE.y) / L.LAKE.ry) ** 2 < 1)) return [player.x, player.z]; // 바다에는 못 들어감
    if (fx < -60 || fx > 2460 || fy < -60 || fy > 1660) return [player.x, player.z];
    return [nx, nz];
  }

  let camDist = 7;
  function insideSolid(x, z, y) { const list = grid.get(Math.floor(x / GS) * 9973 + Math.floor(z / GS)); if (!list) return false; for (const c of list) { if (c.t !== 'b') continue; if (c.y1 !== undefined && y > c.y1) continue; const dx = x - c.x, dz = z - c.z, lx = dx * c.cs + dz * c.sn, lz = -dx * c.sn + dz * c.cs; if (Math.abs(lx) < c.hw + .25 && Math.abs(lz) < c.hd + .25) return true; } return false; }
  // ---------- 조작 ----------
  const keys = {}; let running = false, touchMove = null, touchLook = null, drag = null;
  addEventListener('keydown', e => { keys[e.code] = true; if (e.code === 'KeyM') toggleMap(); if (e.code === 'Space') jump(); });
  addEventListener('keyup', e => { keys[e.code] = false; });
  const jump = () => { if (player.onGround) { player.vy = 5.2; player.onGround = false; } };
  canvas.addEventListener('pointerdown', e => { try { canvas.setPointerCapture(e.pointerId); } catch (err) {} if (e.pointerType === 'touch' && e.clientX < innerWidth * .45 && !touchMove) { touchMove = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; const s = $('stick'); s.style.display = 'block'; s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; } else drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
  canvas.addEventListener('pointermove', e => { if (touchMove && e.pointerId === touchMove.id) { touchMove.dx = Math.max(-1, Math.min(1, (e.clientX - touchMove.x) / 50)); touchMove.dy = Math.max(-1, Math.min(1, (e.clientY - touchMove.y) / 50)); $('stick').firstElementChild.style.transform = `translate(${touchMove.dx * 30}px,${touchMove.dy * 30}px)`; } else if (drag && e.pointerId === drag.id) { const k = MOBILE ? .007 : .005; cam.yaw -= (e.clientX - drag.x) * k; cam.pitch = Math.max(-.2, Math.min(1.25, cam.pitch + (e.clientY - drag.y) * k * .8)); drag.x = e.clientX; drag.y = e.clientY; } });
  const up = e => { if (touchMove && e.pointerId === touchMove.id) { touchMove = null; $('stick').style.display = 'none'; } if (drag && e.pointerId === drag.id) drag = null; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', e => { cam.dist = Math.max(3, Math.min(40, cam.dist * Math.exp(e.deltaY * .001))); }, { passive: true });
  $('jumpBtn').onclick = jump; $('runBtn').onclick = () => { running = !running; $('runBtn').textContent = running ? '걷기' : '달리기'; };

  // ---------- 지도 ----------
  let mapBase = null;
  function drawMapBase() { const c = document.createElement('canvas'); c.width = 1200; c.height = 800; const x = c.getContext('2d'), k = .5;
    x.fillStyle = '#dfe7f1'; x.fillRect(0, 0, 1200, 800); x.fillStyle = '#9cc0e0'; x.beginPath(); L.SEA.forEach(([a, b], i) => i ? x.lineTo(a * k, b * k) : x.moveTo(a * k, b * k)); x.fill();
    x.fillStyle = '#5d7a6b'; for (const [a, b] of O.trees) x.fillRect(a * k, b * k, 1.4, 1.4);
    x.fillStyle = '#cfe2f2'; x.beginPath(); x.ellipse(L.LAKE.x * k, L.LAKE.y * k, L.LAKE.rx * k, L.LAKE.ry * k, 0, 0, 7); x.fill();
    x.lineCap = 'round'; x.lineJoin = 'round'; for (const r of O.roads) { x.strokeStyle = r.kind === 'street' ? '#ffffff' : '#f1e3c2'; x.lineWidth = Math.max(1, r.w * k); x.beginPath(); r.pts.forEach(([a, b], i) => i ? x.lineTo(a * k, b * k) : x.moveTo(a * k, b * k)); x.stroke(); }
    for (const b of O.buildings) { x.save(); x.translate(b.x * k, b.y * k); x.rotate(b.ang); x.fillStyle = b.fill; x.fillRect(-b.w * k / 2, -b.d * k / 2, b.w * k, b.d * k); x.restore(); }
    x.font = 'bold 13px system-ui'; x.textAlign = 'center'; x.fillStyle = '#1d2c45'; const seen = new Set(); for (const p of O.pois) { if (seen.has(p.group)) continue; seen.add(p.group); x.strokeStyle = '#fff'; x.lineWidth = 3; x.strokeText(p.group, p.x * k, p.y * k - 8); x.fillText(p.group, p.x * k, p.y * k - 8); }
    mapBase = c; }
  function toggleMap() { const m = $('map'); m.classList.toggle('open'); if (m.classList.contains('open')) drawMapNow(); }
  function drawMapNow() { if (!mapBase) drawMapBase(); const x = $('mapc').getContext('2d'); x.drawImage(mapBase, 0, 0); const px = (player.x + 1200) * .5, py = (player.z + 800) * .5; x.fillStyle = '#ff8a2a'; x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.arc(px, py, 7, 0, 7); x.fill(); x.stroke(); x.beginPath(); x.moveTo(px + Math.sin(player.face) * 16, py + Math.cos(player.face) * 16); x.lineTo(px + Math.sin(player.face + 2.6) * 8, py + Math.cos(player.face + 2.6) * 8); x.lineTo(px + Math.sin(player.face - 2.6) * 8, py + Math.cos(player.face - 2.6) * 8); x.fill(); }
  $('mapBtn').onclick = toggleMap; $('map').onclick = toggleMap;

  // ---------- 소리 ----------
  const A = window.ISL.Audio; let sound = true;
  $('sndBtn').onclick = () => { sound = !sound; if (A) { A.on = sound; if (A.musicGain) A.musicGain.gain.value = sound ? .36 : 0; if (A.el) A.el.volume = sound ? .55 : 0; if (!sound && A.el) A.el.pause(); } $('sndBtn').textContent = sound ? '소리 켜짐' : '소리 꺼짐'; };

  // ---------- 하늘의 흐름: 16:00(푸른 저녁) → 04:00, 8분에 한 바퀴 ----------
  const CYCLE = 480; let gameT = 0;
  function skyState(p) { // p: 0..1
    const clockMin = (16 * 60 + p * 12 * 60) % (24 * 60);
    const evening = 1 - sstep(.05, .3, p) + sstep(.9, 1, p), aur = sstep(.25, .45, p) * (1 - sstep(.92, 1, p)), heavy = sstep(.7, .78, p) * (1 - sstep(.95, 1, p));
    return { clockMin, evening, aur, heavy };
  }

  // ======================================================================
  // 생활감: 생김새가 다른 주민, 집집마다 다른 현관과 소품, 들어갈 수 있는 집과 가구, 놀이기구 탑승, 미로
  // ======================================================================
  // ---------- 사람 생김새 ----------
  const SKINS = ['#f3d6bd', '#e9c4a3', '#d7a57e', '#b97f57', '#8d5a3b', '#f6dcc8'];
  const HAIRS = ['#2b1d14', '#4a2f1e', '#6b4226', '#a8743f', '#d9b56a', '#e8d9b0', '#9b9b9b', '#1a1a1a', '#8b3a1e'];
  const COATS2 = ['#b23a34', '#2f5d8f', '#3f7a5a', '#d9a23a', '#6b4a8f', '#f1ece2', '#333c4a', '#c96a8a', '#8a5a3a', '#2a6f6f', '#e07a3a', '#5a5f6a'];
  const PANTS = ['#2a2d36', '#3a3f4a', '#4a3a2e', '#2e3a52', '#5a4a3a'];
  const KNIT = ['#c0392b', '#f4f1ea', '#e6b422', '#2e6f9e', '#3e7c5a', '#c96a8a', '#6b4a8f'];
  function personVariant(r) { const pk = a => a[Math.floor(r() * a.length)]; const hr = r(); return { coat: pk(COATS2), pants: pk(PANTS), skin: pk(SKINS), hair: pk(HAIRS), hairStyle: Math.floor(r() * 6), hat: hr < .4 ? 1 : hr < .55 ? 2 : hr < .6 ? 3 : 0, hatCol: pk(KNIT), scarf: pk(KNIT), mitten: pk(KNIT), coatType: Math.floor(r() * 3) }; }
  function personParts(o, pose) {
    const P = [], U = [], add = (arr, g, c) => arr.push([g, c]);
    const Sph = (rad, a, b) => new THREE.SphereGeometry(rad, 14, 10, 0, Math.PI * 2, a || 0, b || Math.PI);
    // 다리
    if (pose === 'sit') for (const sx of [-.1, .1]) { add(P, new THREE.CapsuleGeometry(.085, .34, 3, 8).rotateX(Math.PI / 2).translate(sx, .47, .2), o.pants); add(P, new THREE.CapsuleGeometry(.08, .32, 3, 8).translate(sx, .26, .4), o.pants); add(P, new THREE.BoxGeometry(.15, .1, .26).translate(sx, .05, .45), '#3a2a20'); }
    else for (const sx of [-.1, .1]) { add(P, new THREE.CapsuleGeometry(.085, .6, 3, 8).translate(sx, .42, 0), o.pants); add(P, new THREE.BoxGeometry(.15, .1, .26).translate(sx, .05, .04), '#3a2a20'); }
    // 외투: 짧은 재킷 / 긴 코트 / 누빔 패딩
    if (o.coatType === 1) add(U, new THREE.CylinderGeometry(.2, .3, 1.0, 16).translate(0, .99, 0), o.coat);
    else if (o.coatType === 2) { add(U, new THREE.CylinderGeometry(.235, .265, .74, 16).translate(0, 1.13, 0), o.coat); for (let k = 0; k < 3; k++) add(U, new THREE.TorusGeometry(.25 - k * .004, .02, 4, 18).rotateX(Math.PI / 2).translate(0, .9 + k * .21, 0), o.coat); }
    else add(U, new THREE.CylinderGeometry(.2, .26, .74, 16).translate(0, 1.13, 0), o.coat);
    for (const sx of [-1, 1]) { add(U, new THREE.CapsuleGeometry(.065, .48, 3, 8).rotateZ(sx * .12).translate(sx * .3, 1.12, 0), o.coat); add(U, Sph(.065).translate(sx * .33, .84, 0), o.mitten); }
    // 목도리
    add(U, new THREE.TorusGeometry(.13, .055, 6, 14).rotateX(Math.PI / 2).translate(0, 1.47, 0), o.scarf); add(U, new THREE.BoxGeometry(.09, .32, .04).translate(.08, 1.3, .17), o.scarf);
    // 얼굴: 머리, 귀, 눈, 눈썹, 코, 볼, 입
    add(U, Sph(.14).translate(0, 1.64, 0), o.skin);
    for (const sx of [-1, 1]) { add(U, Sph(.035).translate(sx * .138, 1.635, 0), o.skin); add(U, Sph(.019).translate(sx * .048, 1.668, .127), '#1c1c22'); add(U, new THREE.BoxGeometry(.05, .012, .012).translate(sx * .048, 1.705, .13), o.hair); add(U, Sph(.022).translate(sx * .078, 1.61, .113), '#eaa49a'); }
    add(U, Sph(.024).translate(0, 1.632, .139), o.skin); add(U, new THREE.BoxGeometry(.045, .012, .012).translate(0, 1.586, .133), '#8a3a3a');
    // 머리카락: 두피를 감싸는 반구를 뒤로 기울여 이마를 드러냄 (떠 보이지 않도록 머리보다 8mm만 크게)
    const capA = o.hairStyle === 5 ? .36 : .56, cap = Sph(.148, 0, Math.PI * capA).rotateX(-.42).translate(0, 1.64, -.004);
    add(U, cap, o.hairStyle === 5 ? '#b8b8b8' : o.hair);
    if (o.hairStyle === 1) { add(U, new THREE.BoxGeometry(.27, .36, .08).translate(0, 1.5, -.105), o.hair); for (const sx of [-1, 1]) add(U, new THREE.BoxGeometry(.05, .28, .09).translate(sx * .13, 1.53, -.02), o.hair); }
    if (o.hairStyle === 2) add(U, Sph(.07).translate(0, 1.76, -.1), o.hair);
    if (o.hairStyle === 3) add(U, new THREE.CapsuleGeometry(.045, .2, 3, 8).rotateX(.35).translate(0, 1.55, -.17), o.hair);
    if (o.hairStyle === 4) for (let k = 0; k < 9; k++) { const a = Math.PI * (.55 + k / 8 * .9); add(U, Sph(.05).translate(Math.cos(a) * .135, 1.66 + (k % 2) * .03, Math.sin(a) * .135 * -1 + .0), o.hair); }
    // 모자: 털모자 / 귀마개 / 산타 모자
    if (o.hat === 1) { add(U, Sph(.155, 0, Math.PI * .48).rotateX(-.3).translate(0, 1.645, -.005), o.hatCol); add(U, new THREE.TorusGeometry(.142, .028, 5, 18).rotateX(Math.PI / 2 - .3).translate(0, 1.645 + .02, -.035), '#f4f1ea'); add(U, Sph(.05).translate(0, 1.8, -.06), '#f4f1ea'); }
    if (o.hat === 2) { add(U, new THREE.TorusGeometry(.155, .018, 4, 14, Math.PI).translate(0, 1.64, 0), '#e9e2d4'); for (const sx of [-1, 1]) add(U, Sph(.055).translate(sx * .155, 1.635, 0), o.hatCol); }
    if (o.hat === 3) { add(U, new THREE.ConeGeometry(.145, .36, 14).rotateX(-.35).translate(0, 1.85, -.06), '#c0262c'); add(U, new THREE.TorusGeometry(.14, .035, 5, 16).rotateX(Math.PI / 2 - .35).translate(0, 1.7, -.02), '#ffffff'); add(U, Sph(.045).translate(0, 1.99, -.14), '#ffffff'); }
    if (pose === 'sit') U.forEach(p => p[0].translate(0, -.29, 0));
    return P.concat(U);
  }
  const TALK = ['안녕하세요! 오늘 밤도 눈이 예쁘네요.', '광장 트리 보셨어요? 자정이 지나면 산타들이 날아가요.', '빛의 대로 끝에 놀이공원이 있어요. 대관람차 꼭대기에서 마을이 다 보여요.', '미로 한가운데 생강빵 집이 있대요. 저는 아직 못 갔어요.', '코코아 파는 곰 아저씨네 코코아가 제일 맛있어요.', '오늘은 장갑을 떠서 동생한테 줄 거예요.', '집에 가서 벽난로 앞에 앉아 있고 싶네요.', '롤러코스터 타 봤어요? 첫 내리막에서 소리 질렀어요.', '호수에서 스케이트 타다가 넘어졌어요. 그래도 재밌었어요!', '산타 우체국에 편지를 넣으면 답장이 온대요.', '저 언덕 위 예배당은 늘 조용해요. 마음이 편해져요.', '오로라는 자정 무렵이 제일 진해요.', '이 골목 빵집 생강빵 냄새 맡아 보셨어요?', '눈사람 만들 사람? 아기곰들이 벌써 시작했어요.', '조심해서 다니세요, 길이 조금 미끄러워요.', '메리 크리스마스!'];
  const TALK_KID = ['산타 할아버지 썰매 봤어요?!', '눈싸움 할래요?', '대관람차 또 타고 싶어요!', '저 선물 받았어요! 나무 기차예요!'];

  // ---------- 집집마다 다른 현관과 소품 ----------
  const propTiles = new Map(), doors = [];
  const gc = {}, GC = (k, f) => gc[k] || (gc[k] = f());
  const DOORC = ['#7a2a24', '#2e4f3a', '#2a3a5a', '#6b4226', '#f1ece2', '#b5892e', '#5a2a4a', '#3a3f48', '#8a3a2a'];
  let roadPts = null;
  function nearRoad(x, y) {
    if (!roadPts) { roadPts = new Map(); for (const r of O.roads) { if (r.kind === 'fair') continue; for (let i = 0; i < r.pts.length - 1; i++) { const a = r.pts[i], b2 = r.pts[i + 1], Lg = Math.hypot(b2[0] - a[0], b2[1] - a[1]); if (Lg < .01) continue; for (let d = 0; d <= Lg; d += 2) { const px = a[0] + (b2[0] - a[0]) * d / Lg, py = a[1] + (b2[1] - a[1]) * d / Lg, k = Math.floor(px / 20) * 9973 + Math.floor(py / 20); if (!roadPts.has(k)) roadPts.set(k, []); roadPts.get(k).push(px, py); } } } }
    let best = null, bd = 1e9; const i0 = Math.floor(x / 20), j0 = Math.floor(y / 20);
    for (let i = i0 - 2; i <= i0 + 2; i++) for (let j = j0 - 2; j <= j0 + 2; j++) { const l = roadPts.get(i * 9973 + j); if (!l) continue; for (let k = 0; k < l.length; k += 2) { const d = (l[k] - x) ** 2 + (l[k + 1] - y) ** 2; if (d < bd) { bd = d; best = [l[k], l[k + 1]]; } } }
    return best;
  }
  function decorateHouse(b, cs, base, lo, S, id, wallC, shop) {
    const q = nearRoad(b.x, b.y); if (!q) return;
    let W = null, bd = -1e9;
    for (let i = 0; i < 4; i++) { const a = cs[i], c = cs[(i + 1) % 4], mx = (a[0] + c[0]) / 2, my = (a[1] + c[1]) / 2, Lg = Math.hypot(c[0] - a[0], c[1] - a[1]); if (Lg < 3.3) continue; let nx = (c[1] - a[1]) / Lg, ny = -(c[0] - a[0]) / Lg; if ((mx - b.x) * nx + (my - b.y) * ny < 0) { nx = -nx; ny = -ny; } const dq = Math.hypot(q[0] - mx, q[1] - my) || 1, s = ((q[0] - mx) * nx + (q[1] - my) * ny) / dq; if (s > bd) { bd = s; W = { mx, my, Lg, nx, ny, ux: (c[0] - a[0]) / Lg, uy: (c[1] - a[1]) / Lg }; } }
    if (!W) return;
    const h = k => hash(id, k), off = (h(11) - .5) * Math.max(0, W.Lg - 3.6) * .6, dx = W.mx + W.ux * off, dy = W.my + W.uy * off, ang = Math.atan2(W.nx, W.ny);
    const parts = [], at = (geo, col, s, n, y, rx, rz) => { const px = dx + W.ux * s + W.nx * n, py = dy + W.uy * s + W.ny * n; const m = new THREE.Matrix4().compose(new THREE.Vector3(X(px), base + y, Z(py)), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ang, rz || 0, 'YXZ')), new THREE.Vector3(1, 1, 1)); parts.push([geo, col, m]); return [px, py]; };
    const box = (w, hh, d) => GC('b' + w + ',' + hh + ',' + d, () => new THREE.BoxGeometry(w, hh, d));
    const wood = S.st === 3 || S.st === 1, trim = wood ? '#4a3020' : '#ece6da', step = base - lo;
    // 현관 계단 (땅이 낮으면 단을 쌓음)
    if (step > .12) { const n = Math.min(4, Math.ceil(step / .17)); for (let k = 0; k < n; k++) at(box(1.6, step / n, .34), '#8f8a84', 0, .2 + (n - 1 - k) * .34, -step + (k + .5) * step / n); }
    // 문, 문틀, 손잡이, 리스, 발판
    const dc = DOORC[Math.floor(h(13) * DOORC.length)];
    at(box(1.32, 2.32, .05), trim, 0, .03, 1.16); at(box(1.06, 2.12, .09), shop ? '#2a3a4a' : dc, 0, .06, 1.06);
    if (!shop) { at(box(.72, .7, .03), C(dc).multiplyScalar(.82), 0, .11, 1.55); at(box(.72, .7, .03), C(dc).multiplyScalar(.82), 0, .11, .62); }
    else at(box(.8, 1.5, .03), '#ffd79a', 0, .11, 1.2);
    at(GC('knob', () => new THREE.SphereGeometry(.045, 8, 6)), '#d4b24a', W.ux * 0 + .36, .13, 1.0);
    if (h(15) < .85) { at(GC('wreath', () => new THREE.TorusGeometry(.2, .065, 5, 12)), '#2e5a34', 0, .14, 1.62); at(box(.16, .09, .05), '#c0392b', 0, .17, 1.43); }
    at(box(.95, .025, .55), h(16) < .5 ? '#7a5a3a' : '#8a3a2e', 0, .32, .015);
    // 처마 덮개: 없음 / 박공 지붕 / 평평한 차양 / 기둥 있는 포치
    const ct = h(17), snowC = '#eef3f8';
    if (ct > .3 && ct < .6) { for (const s2 of [-1, 1]) { at(box(.84, .07, 1.0), wood ? '#5a3a24' : '#6a2e26', s2 * .36, .5, 2.52, 0, s2 * .55); at(box(.82, .05, .98), snowC, s2 * .36, .5, 2.57, 0, s2 * .55); } }
    else if (ct >= .6 && ct < .82) { at(box(1.7, .08, .85), wood ? '#5a3a24' : '#3a3f48', 0, .42, 2.5, -.18); at(box(1.66, .06, .8), snowC, 0, .42, 2.56, -.18); }
    else if (ct >= .82 && W.Lg > 4.5) { for (const s2 of [-1, 1]) { at(box(.14, 2.45, .14), trim, s2 * 1.0, 1.3, 1.22); addCol({ t: 'c', x: X(dx + W.ux * s2 * 1.0 + W.nx * 1.3), z: Z(dy + W.uy * s2 * 1.0 + W.ny * 1.3), r: .14 }); } at(box(2.4, .14, 1.55), wood ? '#5a3a24' : '#5a2a24', 0, .72, 2.52); at(box(2.36, .1, 1.5), snowC, 0, .72, 2.62); }
    // 문 옆 등불
    const ls = h(18) < .5 ? -.86 : .86; const lp = at(box(.17, .28, .17), '#ffe2a0', ls, .14, 1.95); warmLights.push(X(lp[0]), base + 1.95, Z(lp[1]));
    // 생활 소품: 장작더미, 벤치, 삽과 썰매, 화분 나무, 스키, 우체통, 눈사람 — 문 앞과 통로는 비워 둠
    const room = W.Lg / 2 - .55, side = h(19) < .5 ? -1 : 1;
    const place = (sd, kind) => {
      const s0 = sd * (1.35 + h(20 + kind) * .5); if (Math.abs(s0) + .65 > room) return;
      if (kind === 0) { at(box(1.15, .78, .45), '#6b4a2e', s0, .3, .39); at(box(1.12, .74, .02), '#b48c5c', s0, .53, .39); at(box(1.17, .07, .47), snowC, s0, .3, .81); const p = [dx + W.ux * s0 + W.nx * .3, dy + W.uy * s0 + W.ny * .3]; addCol({ t: 'b', x: X(p[0]), z: Z(p[1]), hw: .6, hd: .25, cs: Math.cos(-ang + Math.PI / 2), sn: Math.sin(-ang + Math.PI / 2) }); }
      if (kind === 1) { at(box(1.3, .06, .4), '#7a5236', s0, .42, .45); at(box(1.3, .36, .05), '#7a5236', s0, .22, .72); for (const e of [-.55, .55]) at(box(.06, .45, .36), '#3a2a20', s0 + e, .42, .22); at(box(1.28, .05, .38), snowC, s0, .42, .5); }
      if (kind === 2) { at(box(.04, 1.15, .04), '#6b4a2e', s0, .14, .6, 0, .22); at(box(.36, .32, .03), '#2e6f9e', s0 - .12, .2, .17, 0, .22); at(box(.46, .95, .06), '#b3252b', s0 + sd * .55, .16, .5, -.22); }
      if (kind === 3) { at(GC('barrel', () => new THREE.CylinderGeometry(.3, .26, .5, 10)), '#7a5236', s0, .5, .25); at(GC('ptree', () => new THREE.ConeGeometry(.38, 1.15, 9)), '#2f4f40', s0, .5, 1.07); at(GC('ptree2', () => new THREE.ConeGeometry(.3, .5, 9)), snowC, s0, .5, 1.25); const p = [dx + W.ux * s0 + W.nx * .5, dy + W.uy * s0 + W.ny * .5]; for (let k = 0; k < 10; k++) { const a = k * 2.4, rr2 = .3 - k * .02; colorLights.push(X(p[0]) + Math.cos(a) * rr2, base + .6 + k * .08, Z(p[1]) + Math.sin(a) * rr2); } addCol({ t: 'c', x: X(p[0]), z: Z(p[1]), r: .35 }); }
      if (kind === 4) { for (const [e, cc] of [[0, '#c0392b'], [.16, '#2e6f9e']]) at(box(.09, 1.7, .03), cc, s0 + e, .12, .86, 0, .1); }
      if (kind === 5) { at(box(.06, 1.05, .06), '#3a2a20', s0, .9, .52); at(box(.26, .24, .42), h(27) < .5 ? '#c0392b' : '#2e4f3a', s0, .9, 1.12); at(box(.27, .05, .43), snowC, s0, .9, 1.26); }
      if (kind === 6) { const p = at(GC('sm1', () => new THREE.SphereGeometry(.36, 12, 9)), '#fbfdff', s0, 1.6, .33); at(GC('sm2', () => new THREE.SphereGeometry(.26, 12, 9)), '#fbfdff', s0, 1.6, .85); at(GC('sm3', () => new THREE.SphereGeometry(.18, 12, 9)), '#fbfdff', s0, 1.6, 1.24); at(GC('nose', () => new THREE.ConeGeometry(.035, .16, 6).rotateX(Math.PI / 2)), '#e07a3a', s0, 1.78, 1.24); at(GC('hat', () => new THREE.CylinderGeometry(.12, .13, .2, 10)), '#222', s0, 1.6, 1.42); addCol({ t: 'c', x: X(p[0]), z: Z(p[1]), r: .4 }); }
    };
    place(side, Math.floor(h(21) * 6)); if (h(22) < .55) place(-side, Math.floor(h(23) * 7));
    const k = Math.floor(X(b.x) / 200) + ',' + Math.floor(Z(b.y) / 200); if (!propTiles.has(k)) propTiles.set(k, []); propTiles.get(k).push(...parts);
    doors.push({ x: X(dx + W.nx * 1.15), z: Z(dy + W.ny * 1.15), y: base, ang, id, st: S.st, wall: wallC, shop, door: dc });
  }
  function finishProps() { for (const [, list] of propTiles) { const m = new THREE.Mesh(merge(list), vcMat); scene.add(m); } }

  // ---------- 화면 안내 ----------
  let toastT = 0;
  function toast(t, sec) { const e = $('toast'); e.textContent = t; e.classList.add('show'); toastT = sec || 3.2; }
  function say(t) { const e = $('say'); e.textContent = t; e.classList.add('show'); sayT = 4.5; }
  let sayT = 0;
  function note(title, body, edit) { $('noteH').textContent = title; $('noteBody').textContent = body || ''; const ta = $('noteText'); ta.style.display = edit ? 'block' : 'none'; if (edit) { try { ta.value = localStorage.getItem('snow.letter') || ''; } catch (e) {} } $('note').classList.add('open'); noteOpen = edit ? 'letter' : 'read'; }
  let noteOpen = null;
  $('noteOk').onclick = () => { if (noteOpen === 'letter') { try { localStorage.setItem('snow.letter', $('noteText').value); } catch (e) {} toast($('noteText').value.trim() ? '편지를 봉투에 넣었어요. 자정에 산타가 가져가요.' : '빈 종이를 다시 서랍에 넣었어요.'); } $('note').classList.remove('open'); noteOpen = null; };
  const fade = fn => { const f = $('fade'); f.style.opacity = 1; setTimeout(() => { fn(); setTimeout(() => f.style.opacity = 0, 120); }, 650); };

  // ---------- 집 안 ----------
  const plankTex = texCanvas(128, 128, (x, w, hh) => { const cols = ['#8a5a36', '#94633c', '#7e5231', '#9a6a40']; for (let i = 0; i < 8; i++) { x.fillStyle = cols[i % 4]; x.fillRect(0, i * 16, w, 16); x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(0, i * 16, w, 1.5); x.fillRect((i * 53) % w, i * 16, 1.5, 16); x.fillStyle = 'rgba(40,20,10,.14)'; for (let k = 0; k < 5; k++) x.fillRect((i * 31 + k * 23) % w, i * 16 + 3 + (k % 3) * 4, 14, 1); } });
  const iScene = new THREE.Scene(); iScene.background = C('#140d08');
  const iHemi = new THREE.HemisphereLight('#ffe6c8', '#5a4230', 1.25), iFire = new THREE.PointLight('#ff9a40', 9, 0, 1.4), iLamp = new THREE.PointLight('#ffd6a0', 5, 0, 1.6);
  iScene.add(iHemi, iFire, iLamp);
  const IN = { on: false, door: null, group: null, items: [], boxes: [], W: 7, D: 6, H: 2.75, pose: null, ward: null, fire: null, cat: null, gifts: {}, px: 0, pz: 0, face: Math.PI };
  let pmIn, sitGeo, standGeo, playerLook;
  const BOOKS = ['「눈의 마을 이야기」\n옛날 이 마을에는 해가 지는 저녁이 끝나지 않았대요. 사람들은 어둠이 무섭지 않도록 집집마다 등불을 하나씩 내걸었고, 그 불빛이 모여 지금의 마을이 되었답니다.', '「북극곰의 겨울」\n북극곰 아저씨는 해마다 첫눈이 오는 날 광장에 코코아 수레를 끌고 나와요. 컵을 받아 드는 사람마다 "올해도 따뜻하게"라고 말해 준대요.', '「산타의 장부」\n착한 일 목록 맨 끝에는 늘 같은 줄이 적혀 있어요. — 누군가에게 다정했던 하루도 선물이 된다.', '「별빛 언덕에서」\n유리 오두막에 누워 오로라를 올려다보면, 하늘이 천천히 숨을 쉬는 것처럼 보여요. 그 숨을 따라 쉬다 보면 어느새 잠이 들어요.'];
  const GIFTS = ['나무 기차', '털장갑', '오르골', '생강빵 쿠키', '유리 눈송이 장식', '작은 북극곰 인형', '빨간 목도리', '별 모양 등불'];
  function buildRoom(d) {
    if (IN.group) { iScene.remove(IN.group); IN.group.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
    let s2 = d.id * 7919 + 13; const r = () => { s2 |= 0; s2 = s2 + 0x6D2B79F5 | 0; let t = Math.imul(s2 ^ s2 >>> 15, 1 | s2); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const pk = a => a[Math.floor(r() * a.length)];
    const W = 6.4 + r() * 1.6, D = 5.6 + r() * 1.2, H = 2.75, g = new THREE.Group(); iScene.add(g); Object.assign(IN, { group: g, W, D, H, items: [], boxes: [], ward: null, pose: null });
    const logWalls = d.st === 3 || (d.st === 1 && r() < .35);
    const wallC = logWalls ? pk(['#8a5a3a', '#7a4e32', '#94643e']) : pk(['#efe3cc', '#e6d4b8', '#d9e2d0', '#efd8d0', '#dde3ee', '#f2e8d8']), woodC = pk(['#6b4226', '#7a5236', '#5a3825']), trimC = logWalls ? '#4a3020' : '#7a5236';
    const P = [], B = (w, h, dp, x, y, z, col, ry) => P.push([new THREE.BoxGeometry(w, h, dp), col, M4(x, y, z, ry || 0)]), Cy = (rt, rb, h, x, y, z, col, seg) => P.push([new THREE.CylinderGeometry(rt, rb, h, seg || 12), col, M4(x, y, z)]);
    // 방: 바닥, 벽, 징두리, 천장, 들보
    const tx = plankTex.clone(); tx.repeat.set(W / 1.6, D / 1.6); tx.needsUpdate = true; const fl = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: tx })); g.add(fl);
    B(W + .4, H, .2, 0, H / 2, -D / 2 - .1, wallC); B(W + .4, H, .2, 0, H / 2, D / 2 + .1, wallC); B(.2, H, D, -W / 2 - .1, H / 2, 0, wallC); B(.2, H, D, W / 2 + .1, H / 2, 0, wallC);
    if (logWalls) for (let y = .2; y < H; y += .3) { B(W, .04, .02, 0, y, -D / 2 + .01, '#5a3a24'); B(.02, .04, D, -W / 2 + .01, y, 0, '#5a3a24'); B(.02, .04, D, W / 2 - .01, y, 0, '#5a3a24'); B(W, .04, .02, 0, y, D / 2 - .01, '#5a3a24'); }
    else { const wc = C(wallC).multiplyScalar(.82); B(W, .9, .03, 0, .45, -D / 2 + .015, wc); B(.03, .9, D, -W / 2 + .015, .45, 0, wc); B(.03, .9, D, W / 2 - .015, .45, 0, wc); B(W, .9, .03, 0, .45, D / 2 - .015, wc); B(W, .05, .05, 0, .92, -D / 2 + .03, trimC); B(.05, .05, D, -W / 2 + .03, .92, 0, trimC); B(.05, .05, D, W / 2 - .03, .92, 0, trimC); }
    B(W, .1, D, 0, H + .05, 0, logWalls ? '#6b4a30' : '#efe6d6'); for (let x = -W / 2 + .8; x < W / 2; x += 1.4) B(.18, .2, D, x, H - .1, 0, '#5a3a24');
    // 창문 (뒷벽): 바깥은 눈 내리는 밤
    const wx = W * .12; B(1.4, 1.3, .1, wx, 1.55, -D / 2 + .05, '#f1ece2'); B(1.5, .08, .25, wx, .88, -D / 2 + .1, '#f1ece2'); const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.1), new THREE.MeshBasicMaterial({ color: '#2a4272' })); pane.position.set(wx, 1.55, -D / 2 + .11); g.add(pane);
    for (let k = 0; k < 26; k++) { const dot = new THREE.Mesh(GC('flake', () => new THREE.CircleGeometry(.015, 5)), new THREE.MeshBasicMaterial({ color: '#ffffff' })); dot.position.set(wx - .55 + r() * 1.1, 1.05 + r() * 1.0, -D / 2 + .115); g.add(dot); }
    B(.05, 1.1, .06, wx, 1.55, -D / 2 + .13, '#f1ece2'); B(1.2, .05, .06, wx, 1.55, -D / 2 + .13, '#f1ece2'); const curC = pk(['#a83a32', '#3e6a4a', '#d9b56a', '#2e4f7a']); B(.38, 1.75, .05, wx - .82, 1.45, -D / 2 + .16, curC); B(.38, 1.75, .05, wx + .82, 1.45, -D / 2 + .16, curC); for (let k = 0; k < 8; k++) { const lt = new THREE.Mesh(GC('bulb', () => new THREE.SphereGeometry(.03, 6, 5)), new THREE.MeshBasicMaterial({ color: ['#ffd27a', '#ff7a6a', '#7fd0ff', '#9fe0b8'][k % 4] })); lt.position.set(wx - .7 + k * .2, 2.27 - Math.abs(Math.sin(k * .8)) * .05, -D / 2 + .16); g.add(lt); }
    // 나가는 문 (앞벽)
    B(1.3, 2.3, .06, 0, 1.15, D / 2 - .03, trimC); B(1.04, 2.1, .08, 0, 1.05, D / 2 - .05, d.door); P.push([new THREE.SphereGeometry(.045, 8, 6), '#d4b24a', M4(.38, 1.0, D / 2 - .11)]); B(1.0, .02, .6, 0, .01, D / 2 - .45, '#8a3a2e');
    IN.items.push({ x: 0, z: D / 2 - .65, r: 1.0, label: '밖으로 나가기', fn: exitHouse });
    // 벽난로 (왼쪽 벽): 불, 장작, 양말
    const fz = -D * .08; B(.75, 1.35, 1.9, -W / 2 + .37, .675, fz, '#8a8076'); B(.06, .72, 1.0, -W / 2 + .76, .42, fz, '#160d08'); B(.95, .1, 2.15, -W / 2 + .47, 1.4, fz, '#5a3a24'); B(.62, H - 1.45, 1.4, -W / 2 + .31, 1.45 + (H - 1.45) / 2, fz, '#8a8076'); B(.5, .08, 1.3, -W / 2 + .6, .02, fz, '#6e6a66');
    for (const z of [-.6, 0, .6]) { B(.04, .32, .14, -W / 2 + .97, 1.18, fz + z, '#c0392b'); B(.04, .08, .15, -W / 2 + .97, 1.32, fz + z, '#ffffff'); }
    P.push([new THREE.CylinderGeometry(.06, .06, .6, 6).rotateX(Math.PI / 2), '#5a3825', M4(-W / 2 + .5, .1, fz)]); P.push([new THREE.CylinderGeometry(.06, .06, .55, 6).rotateX(Math.PI / 2).rotateY(.5), '#5a3825', M4(-W / 2 + .52, .18, fz)]);
    const fire = new THREE.Group(); fire.position.set(-W / 2 + .52, .15, fz); g.add(fire); for (const [s, c, o] of [[1, '#ff7a1a', 0], [.7, '#ffb347', .07], [.4, '#fff1a0', .1]]) { const f = new THREE.Mesh(GC('flame', () => new THREE.ConeGeometry(.16, .5, 8).translate(0, .25, 0)), new THREE.MeshBasicMaterial({ color: c })); f.scale.setScalar(s); f.position.x = o; fire.add(f); } IN.fire = fire;
    iFire.position.set(-W / 2 + 1.0, .7, fz);
    IN.boxes.push({ x: -W / 2 + .45, z: fz, hw: .5, hd: 1.0 }); IN.items.push({ x: -W / 2 + 1.35, z: fz, r: .9, label: '불 쬐기', fn: () => { toast('손끝까지 따뜻해졌어요. 장작이 탁, 탁 타올라요.'); } });
    // 흔들의자 (벽난로 앞)
    const rkx = -W / 2 + 1.75, rkz = fz + 1.05; const rock = new THREE.Group(); rock.position.set(rkx, 0, rkz); rock.rotation.y = -Math.PI / 2; g.add(rock); rock.add(new THREE.Mesh(merge([[new THREE.BoxGeometry(.55, .06, .5).translate(0, .45, 0), woodC], [new THREE.BoxGeometry(.55, .7, .05).translate(0, .82, -.24), woodC], [new THREE.BoxGeometry(.06, .06, .9).translate(-.26, .05, 0), woodC], [new THREE.BoxGeometry(.06, .06, .9).translate(.26, .05, 0), woodC], [new THREE.BoxGeometry(.05, .4, .05).translate(-.26, .25, .18), woodC], [new THREE.BoxGeometry(.05, .4, .05).translate(.26, .25, .18), woodC], [new THREE.BoxGeometry(.05, .4, .05).translate(-.26, .25, -.18), woodC], [new THREE.BoxGeometry(.05, .4, .05).translate(.26, .25, -.18), woodC], [new THREE.BoxGeometry(.5, .08, .46).translate(0, .5, .02), '#a83a32']]), vcMat));
    IN.boxes.push({ x: rkx, z: rkz, hw: .32, hd: .32 }); IN.items.push({ x: rkx + .2, z: rkz + .65, r: .8, label: '흔들의자에 앉기', fn: () => sitAt(rkx, rkz, -Math.PI / 2, rock) });
    // 침대 (오른쪽 뒤)
    const bx = W / 2 - .85, bz = -D / 2 + 1.2, blC = pk(['#a83a32', '#3e6a4a', '#2e4f7a', '#d9b56a', '#7a4a8a']);
    B(1.5, .38, 2.1, bx, .19, bz, woodC); B(1.42, .18, 2.0, bx, .47, bz, '#f4efe6'); B(1.46, .09, 1.3, bx, .6, bz + .32, blC); for (let k = 0; k < 4; k++) B(1.47, .1, .06, bx, .6, bz - .15 + k * .32, C(blC).multiplyScalar(.75)); B(.95, .13, .42, bx, .63, bz - .74, '#ffffff'); B(1.55, 1.05, .1, bx, .52, bz - 1.07, woodC); B(1.55, .6, .08, bx, .3, bz + 1.06, woodC);
    B(.45, .52, .42, bx - 1.05, .26, bz - .78, woodC); Cy(.06, .09, .3, bx - 1.05, .67, bz - .78, '#d9c89a'); Cy(.16, .22, .2, bx - 1.05, .9, bz - .78, '#f2e0b8', 14); iLamp.position.set(bx - 1.05, 1.0, bz - .78);
    IN.boxes.push({ x: bx, z: bz, hw: .8, hd: 1.1 }, { x: bx - 1.05, z: bz - .78, hw: .25, hd: .23 }); IN.items.push({ x: bx - 1.15, z: bz + .45, r: .9, label: '침대에 눕기', fn: () => lieDown(bx, bz) });
    // 옷장 (오른쪽 벽 앞쪽): 문이 열리고 옷을 갈아입을 수 있음
    const wzc = D * .18, wxc = W / 2 - .33; B(.62, 2.05, 1.32, wxc, 1.025, wzc, woodC); B(.66, .08, 1.38, wxc, 2.09, wzc, C(woodC).multiplyScalar(.8));
    const ward = { open: 0, target: 0, doors: [] }; for (const s of [-1, 1]) { const pv = new THREE.Group(); pv.position.set(W / 2 - .66, 1.0, wzc + s * .64); g.add(pv); const dm = new THREE.Mesh(merge([[new THREE.BoxGeometry(.04, 1.88, .63).translate(0, 0, -s * .315), C(woodC).multiplyScalar(1.12)], [new THREE.BoxGeometry(.03, 1.4, .4).translate(-.02, 0, -s * .315), C(woodC).multiplyScalar(.9)], [new THREE.SphereGeometry(.03, 8, 6).translate(-.04, 0, -s * .56), '#d4b24a']]), vcMat); pv.add(dm); ward.doors.push({ pv, s }); }
    const clothes = new THREE.Group(); g.add(clothes); clothes.visible = false; COATS2.slice(0, 6).forEach((c, k) => { const m = new THREE.Mesh(merge([[new THREE.BoxGeometry(.06, .9, .4).translate(0, -.45, 0), c], [new THREE.TorusGeometry(.06, .01, 4, 8, Math.PI).translate(0, .02, 0), '#bbb']]), vcMat); m.position.set(W / 2 - .7, 1.85, wzc - .5 + k * .2); clothes.add(m); }); ward.clothes = clothes; IN.ward = ward;
    IN.boxes.push({ x: wxc, z: wzc, hw: .36, hd: .7 }); IN.items.push({ x: wxc - 1.0, z: wzc, r: .9, label: () => ward.target ? '옷 갈아입기' : '옷장 열기', fn: () => { if (!ward.target) { ward.target = 1; toast('옷장 문을 열었어요. 코트가 가지런히 걸려 있어요.'); } else changeClothes(); } });
    // 책상과 의자 (뒷벽 왼쪽), 책장 (왼쪽 벽 앞쪽)
    const dkx = -W * .22, dkz = -D / 2 + .42; B(1.3, .06, .66, dkx, .76, dkz, woodC); for (const [ex, ez] of [[-.6, -.28], [.6, -.28], [-.6, .28], [.6, .28]]) B(.06, .73, .06, dkx + ex, .365, dkz + ez, woodC); B(.42, .16, .6, dkx + .38, .66, dkz, C(woodC).multiplyScalar(.85)); B(.3, .01, .4, dkx - .15, .795, dkz + .05, '#fbf7ee'); Cy(.04, .04, .08, dkx + .22, .83, dkz - .12, '#2a2a40', 8); P.push([new THREE.CylinderGeometry(.008, .008, .2, 4).rotateZ(.5), '#f4f1ea', M4(dkx + .26, .9, dkz - .12)]);
    const chx = dkx, chz = dkz + .72, chair = new THREE.Group(); chair.position.set(chx, 0, chz); g.add(chair); chair.add(new THREE.Mesh(merge([[new THREE.BoxGeometry(.48, .06, .46).translate(0, .46, 0), woodC], [new THREE.BoxGeometry(.48, .55, .05).translate(0, .76, .22), woodC], ...[[-.2, -.2], [.2, -.2], [-.2, .2], [.2, .2]].map(([a, b2]) => [new THREE.BoxGeometry(.05, .46, .05).translate(a, .23, b2), woodC])]), vcMat));
    IN.boxes.push({ x: dkx, z: dkz, hw: .68, hd: .36 }, { x: chx, z: chz, hw: .26, hd: .26 });
    IN.items.push({ x: dkx + 1.0, z: dkz + .75, r: .85, label: '편지 쓰기', fn: () => note('산타에게 쓰는 편지', '하고 싶은 말을 적어 보세요. 자정이 되면 산타가 가져가요.', true) });
    IN.items.push({ x: chx, z: chz + .62, r: .7, label: '의자에 앉기', fn: () => sitAt(chx, chz, Math.PI, chair) });
    const bkx = -W / 2 + .2, bkz = D / 2 - 1.15; B(.38, 1.95, 1.1, bkx, .975, bkz, woodC); for (let s = 0; s < 4; s++) { B(.36, .04, 1.06, bkx + .02, .35 + s * .45, bkz, C(woodC).multiplyScalar(.8)); let z = bkz - .5; while (z < bkz + .48) { const w = .04 + r() * .05, hh = .26 + r() * .12; B(.26, hh, w, bkx + .05, .37 + s * .45 + hh / 2, z + w / 2, pk(['#a83a32', '#2e4f7a', '#3e6a4a', '#d9b56a', '#5a3a6a', '#e8e0d0'])); z += w + .006; } }
    IN.boxes.push({ x: bkx, z: bkz, hw: .22, hd: .58 }); IN.items.push({ x: bkx + .95, z: bkz, r: .8, label: '책 읽기', fn: () => { const t = BOOKS[Math.floor(Math.random() * BOOKS.length)]; const [h1, ...rest] = t.split('\n'); note(h1, rest.join('\n')); } });
    // 작은 트리와 선물 (앞쪽 오른쪽 구석)
    const tx2 = W / 2 - .75, tz2 = D / 2 - .8; for (let k = 0; k < 4; k++) P.push([new THREE.ConeGeometry(.62 - k * .13, .55, 12), '#2f5a44', M4(tx2, .55 + k * .38, tz2)]); P.push([new THREE.CylinderGeometry(.08, .1, .3, 6), '#5a3825', M4(tx2, .15, tz2)]); for (let k = 0; k < 36; k++) { const a = k * 1.9, t = k / 36, rr2 = (1 - t) * .55 + .05; const lt = new THREE.Mesh(GC('bulb', () => new THREE.SphereGeometry(.03, 6, 5)), new THREE.MeshBasicMaterial({ color: ['#ffd27a', '#ff7a6a', '#7fd0ff', '#9fe0b8', '#fff1c4'][k % 5] })); lt.position.set(tx2 + Math.cos(a) * rr2, .45 + t * 1.6, tz2 + Math.sin(a) * rr2); g.add(lt); }
    const star = new THREE.Mesh(GC('istar', () => new THREE.OctahedronGeometry(.1)), new THREE.MeshBasicMaterial({ color: '#ffe08a' })); star.position.set(tx2, 2.15, tz2); g.add(star);
    const opened = IN.gifts[d.id]; if (!opened) for (const [gx, gz, c] of [[-.45, .1, '#c0392b'], [-.2, -.42, '#2e6f9e'], [.1, -.5, '#e6b422']]) { B(.3, .24, .3, tx2 + gx, .12, tz2 + gz, c); B(.31, .25, .05, tx2 + gx, .12, tz2 + gz, '#f4f1ea'); }
    IN.boxes.push({ x: tx2, z: tz2, hw: .55, hd: .55 }); IN.items.push({ x: tx2 - .95, z: tz2 - .3, r: .85, label: () => IN.gifts[d.id] ? '트리 구경하기' : '선물 열기', fn: () => { if (IN.gifts[d.id]) { toast('트리 꼭대기 별이 반짝여요.'); return; } const gname = GIFTS[d.id % GIFTS.length]; IN.gifts[d.id] = gname; try { localStorage.setItem('snow.gifts', JSON.stringify(IN.gifts)); } catch (e) {} toast('선물을 열었어요: ' + gname + '!'); buildRoom(d); } });
    // 러그, 고양이, 액자
    P.push([new THREE.CylinderGeometry(1.1, 1.1, .02, 32).scale(1.3, 1, 1), pk(['#8a2a2a', '#2e4a6a', '#6a5a2a', '#4a2a4a']), M4(-.2, .012, .35)]); P.push([new THREE.CylinderGeometry(.9, .9, .021, 32).scale(1.3, 1, 1), '#e8dcc4', M4(-.2, .013, .35)]);
    const cat = new THREE.Group(); cat.position.set(.3, 0, .7); cat.rotation.y = r() * 6; g.add(cat); const catC = pk(['#e08a3a', '#3a3a3a', '#d9d4cc', '#8a7a6a']); cat.add(new THREE.Mesh(merge([[new THREE.SphereGeometry(.2, 12, 9).scale(1.4, .75, 1), catC], [new THREE.SphereGeometry(.12, 10, 8).translate(.28, .08, 0), catC], [new THREE.ConeGeometry(.04, .08, 4).translate(.3, .2, .06), catC], [new THREE.ConeGeometry(.04, .08, 4).translate(.3, .2, -.06), catC], [new THREE.SphereGeometry(.015, 6, 5).translate(.39, .1, .04), '#1a1a1a'], [new THREE.SphereGeometry(.015, 6, 5).translate(.39, .1, -.04), '#1a1a1a']]), vcMat)); cat.children[0].position.y = .13; const tail = new THREE.Mesh(new THREE.CapsuleGeometry(.03, .3, 3, 6).rotateZ(1.2).translate(-.38, .14, 0), new THREE.MeshLambertMaterial({ color: catC })); cat.add(tail); IN.cat = { g: cat, tail, purr: 0 };
    IN.items.push({ x: .3, z: .7, r: .9, label: '고양이 쓰다듬기', fn: () => { IN.cat.purr = 4; toast('고양이가 눈을 가늘게 뜨고 골골골 소리를 내요.'); } });
    B(.8, .6, .04, 0, 1.75, D / 2 - .03, '#5a3a24'); B(.68, .48, .02, 0, 1.75, D / 2 - .05, pk(['#3a5a8a', '#8a5a3a', '#4a6a4a']));
    g.add(new THREE.Mesh(merge(P), vcMat));
  }
  function playerGeos() { standGeo = merge(personParts(playerLook).concat([[new THREE.BoxGeometry(.34, .42, .16).translate(0, 1.18, -.25), '#a0522d']])); sitGeo = merge(personParts(playerLook, 'sit')); pm.geometry = standGeo; if (pmIn) pmIn.geometry = standGeo; }
  function changeClothes() { const i = (COATS2.indexOf(playerLook.coat) + 1) % COATS2.length; playerLook.coat = COATS2[i]; playerLook.scarf = KNIT[(KNIT.indexOf(playerLook.scarf) + 1) % KNIT.length]; playerGeos(); toast('새 코트로 갈아입었어요.'); try { localStorage.setItem('snow.look', JSON.stringify(playerLook)); } catch (e) {} }
  function sitAt(x, z, rot, seat) { IN.pose = { kind: 'sit', seat }; pmIn.geometry = sitGeo; pmIn.position.set(x, 0, z); pmIn.rotation.set(0, rot, 0); toast('앉았어요. 움직이면 일어나요.', 2); }
  function lieDown(bx, bz) { IN.pose = { kind: 'bed' }; pmIn.geometry = standGeo; pmIn.position.set(bx, .66, bz + .95); pmIn.rotation.set(-Math.PI / 2, 0, 0); toast('이불 속은 포근해요… 잠들었어요.', 2.5); setTimeout(() => { if (IN.pose && IN.pose.kind === 'bed') fade(() => { gameT += CYCLE * .18; toast('푹 잤어요. 창밖에 눈이 더 쌓였어요.'); }); }, 2600); }
  function standUp() { if (!IN.pose) return; const was = IN.pose; IN.pose = null; pmIn.geometry = standGeo; pmIn.rotation.set(0, IN.face, 0); if (was.kind === 'bed') { IN.px = pmIn.position.x - 1.15; IN.pz = pmIn.position.z - .5; } else { IN.px = pmIn.position.x + Math.sin(pmIn.rotation.y) * .7; IN.pz = pmIn.position.z + Math.cos(pmIn.rotation.y) * .7; } }
  function enterHouse(d) {
    fade(() => { IN.on = true; IN.door = d; buildRoom(d); IN.px = 0; IN.pz = IN.D / 2 - 1.1; IN.face = Math.PI; if (!pmIn) { pmIn = new THREE.Mesh(pm.geometry, vcMat); iScene.add(pmIn); } pmIn.geometry = standGeo; cam.yaw = 0; cam.pitch = .25; scene.fog.density = 0; $('where').textContent = d.shop ? '가게 안' : '이웃집 안'; toast(d.shop ? '딸랑, 문에 단 종이 울려요.' : '따뜻한 공기가 얼굴에 닿아요.', 2.5); if (A && A.setInside) try { A.setInside(true); } catch (e) {} });
  }
  function exitHouse() { const d = IN.door; fade(() => { IN.on = false; IN.pose = null; player.x = d.x + Math.sin(d.ang) * .6; player.z = d.z + Math.cos(d.ang) * .6; player.y = floorAt(player.x + 1200, player.z + 800); player.face = d.ang; cam.yaw = d.ang + Math.PI; if (A && A.setInside) try { A.setInside(false); } catch (e) {} }); }
  function updateInside(dt, mx, mz, len) {
    const W = IN.W, D = IN.D;
    if (IN.pose && len > .3) standUp();
    if (!IN.pose && len > .1) { const sp = 2.4 * Math.min(1, len), s = Math.sin(cam.yaw), c = Math.cos(cam.yaw), dx = (mx * c + mz * s) / Math.max(1, len), dz = (-mx * s + mz * c) / Math.max(1, len); let nx = IN.px + dx * sp * dt, nz = IN.pz + dz * sp * dt; nx = Math.max(-W / 2 + .3, Math.min(W / 2 - .3, nx)); nz = Math.max(-D / 2 + .3, Math.min(D / 2 - .3, nz)); for (const b of IN.boxes) { const ox = b.hw + .28 - Math.abs(nx - b.x), oz = b.hd + .28 - Math.abs(nz - b.z); if (ox > 0 && oz > 0) { if (ox < oz) nx += Math.sign(nx - b.x || 1) * ox; else nz += Math.sign(nz - b.z || 1) * oz; } } IN.px = nx; IN.pz = nz; IN.face = Math.atan2(dx, dz); }
    if (!IN.pose) { pmIn.position.set(IN.px, 0, IN.pz); pmIn.rotation.set(0, IN.face + (len > .1 ? Math.sin(gameT * 9) * .03 : 0), 0); }
    else if (IN.pose.kind === 'sit' && IN.pose.seat && IN.pose.seat.children.length && IN.pose.seat.rotation) { if (IN.pose.seat !== IN.group) { const rk = Math.sin(gameT * 1.6) * .05; IN.pose.seat.rotation.x = rk; } }
    // 카메라: 방 안에 머물도록
    const tx = pmIn.position.x, tz = pmIn.position.z, ty = IN.pose && IN.pose.kind === 'bed' ? .9 : IN.pose ? 1.15 : 1.45, cd = Math.min(cam.dist, 2.8), p2 = Math.max(.05, cam.pitch);
    let cx = tx + Math.sin(cam.yaw) * Math.cos(p2) * cd, cz = tz + Math.cos(cam.yaw) * Math.cos(p2) * cd, cy = ty + .2 + Math.sin(p2) * cd;
    cx = Math.max(-W / 2 + .15, Math.min(W / 2 - .15, cx)); cz = Math.max(-D / 2 + .15, Math.min(D / 2 - .15, cz)); cy = Math.max(.4, Math.min(IN.H - .15, cy));
    camera.position.set(cx, cy, cz); camera.lookAt(tx, ty, tz);
    // 움직이는 것들
    if (IN.fire) IN.fire.children.forEach((f, i) => { f.scale.y = (1 - i * .3) * (.85 + Math.sin(gameT * (9 + i * 3)) * .12 + Math.sin(gameT * 13.7 + i) * .08); }); iFire.intensity = 8 + Math.sin(gameT * 11) * 1.2 + Math.sin(gameT * 7.3) * .8;
    const w = IN.ward; if (w) { w.open += (w.target - w.open) * Math.min(1, dt * 4); w.doors.forEach(o => o.pv.rotation.y = o.s * w.open * 1.75); w.clothes.visible = w.open > .2; if (w.target && Math.hypot(IN.px - (W / 2 - .33), IN.pz - D * .18) > 2.6) w.target = 0; }
    if (IN.cat) { IN.cat.purr = Math.max(0, IN.cat.purr - dt); IN.cat.tail.rotation.y = Math.sin(gameT * (IN.cat.purr > 0 ? 6 : 1.2)) * .5; IN.cat.g.children[0].scale.y = 1 + Math.sin(gameT * 2) * .03; }
  }

  // ---------- 놀이기구 탑승 ----------
  let ride = null, ferris = null, coaster = null, maze = null;
  function startRide(kind) { fade(() => { if (kind === 'ferris') { let best = 0, bd = 1e9; ferris.gond.forEach((m, k) => { const a = ferris.wheel.rotation.z + k / ferris.gond.length * Math.PI * 2, y = Math.sin(a); if (y < bd) { bd = y; best = k; } }); ride = { kind, k: best }; cam.yaw = Math.PI / 2; cam.pitch = .05; toast('대관람차에 탔어요. 천천히 꼭대기까지 올라가요. 화면을 끌어 둘러보세요.', 4); }
    else { ride = { kind }; coaster.riding = true; cam.yaw = 0; cam.pitch = 0; toast('안전바를 내렸어요. 꽉 잡으세요!', 3); } pm.visible = false; }); }
  function endRide() { const k = ride.kind; fade(() => { ride = null; pm.visible = true; if (coaster) { coaster.riding = false; coaster.cars[0].visible = true; } const p = k === 'ferris' ? ferris.exit : coaster.exit; player.x = p[0]; player.z = p[1]; player.y = floorAt(p[0] + 1200, p[1] + 800); cam.pitch = .22; }); }
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
  function updateRide(dt) {
    if (ride.kind === 'ferris') { const a = ferris.wheel.rotation.z + ride.k / ferris.gond.length * Math.PI * 2, gx = ferris.cx + Math.cos(a) * ferris.r, gy = ferris.hy + Math.sin(a) * ferris.r - 1.6, gz = ferris.cz; camera.position.set(gx, gy + .2, gz); const p2 = Math.max(-1.2, Math.min(1.2, cam.pitch)); camera.lookAt(gx - Math.sin(cam.yaw) * Math.cos(p2) * 5, gy + .2 - Math.sin(p2) * 5, gz - Math.cos(cam.yaw) * Math.cos(p2) * 5); $('poi').innerHTML = `대관람차<small>높이 ${Math.max(0, gy).toFixed(0)}m · E 또는 버튼으로 내리기</small>`; $('poi').style.opacity = 1; }
    else { const c = coaster, u = c.s / c.len, p = c.curve.getPointAt(u, tmpA), q = c.curve.getPointAt((u + 14 / c.len) % 1, tmpB); const up = 1.55; camera.position.set(p.x, p.y + up, p.z); const dy = Math.max(-.75, Math.min(.6, (q.y - p.y) / 14)); c.look = (c.look === undefined ? dy : c.look + (dy - c.look) * .12); camera.lookAt(p.x + (q.x - p.x), p.y + up + c.look * 14 + Math.sin(cam.pitch) * 3, p.z + (q.z - p.z)); camera.rotateY(-cam.yaw * .6); c.cars[0].visible = false; $('poi').innerHTML = `롤러코스터<small>시속 ${(c.v * 3.6).toFixed(0)}km · 높이 ${p.y.toFixed(0)}m</small>`; $('poi').style.opacity = 1; }
  }
  function buildFerrisBig(x, y) {
    const r = 40, cx = X(x), cz = Z(y), hy = r + 6.5, g = new THREE.Group(); g.position.set(cx, hy, cz); scene.add(g);
    const wheel = new THREE.Group(); g.add(wheel); const red = new THREE.MeshLambertMaterial({ color: '#c0392b' }), white = new THREE.MeshLambertMaterial({ color: '#e8e4dc' });
    for (const z of [-1.6, 1.6]) { const rim = new THREE.Mesh(new THREE.TorusGeometry(r, .45, 8, 96), red); rim.position.z = z; wheel.add(rim); const rim2 = new THREE.Mesh(new THREE.TorusGeometry(r * .62, .3, 6, 72), red); rim2.position.z = z; wheel.add(rim2); }
    const sp = []; for (let k = 0; k < 32; k++) { const a = k / 32 * Math.PI * 2; for (const z of [-1.6, 1.6]) sp.push([new THREE.CylinderGeometry(.12, .12, r, 5).translate(0, r / 2, z).applyMatrix4(new THREE.Matrix4().makeRotationZ(a)), '#d6d6d6']); sp.push([new THREE.CylinderGeometry(.1, .1, 3.2, 5).rotateX(Math.PI / 2).translate(Math.cos(a + Math.PI / 2) * r, Math.sin(a + Math.PI / 2) * r, 0), '#d6d6d6']); } wheel.add(new THREE.Mesh(merge(sp), vcMat));
    wheel.add(new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 4.6, 24).rotateX(Math.PI / 2), white));
    const lp = []; for (let k = 0; k < 480; k++) { const a = k / 480 * Math.PI * 2; lp.push(Math.cos(a) * r, Math.sin(a) * r, 1.7); lp.push(Math.cos(a) * r, Math.sin(a) * r, -1.7); if (k % 2 === 0) lp.push(Math.cos(a) * r * .62, Math.sin(a) * r * .62, 1.7); } for (let k = 0; k < 32; k++) { const a = k / 32 * Math.PI * 2; for (let d = 3; d < r; d += 1.5) lp.push(Math.cos(a) * d, Math.sin(a) * d, 1.75); } wheel.add(lightPointsLocal(lp, ['#ff7a6a', '#ffd27a', '#7fd0ff', '#9fe0b8', '#ff9ad0'], 1.0));
    const gond = [], gcol = ['#ffd27a', '#e0645c', '#7fc8e8', '#9fe0b8', '#c9a0e8', '#f4f1ea'], NG = 32;
    for (let k = 0; k < NG; k++) { const m = new THREE.Mesh(merge([[new THREE.CylinderGeometry(1.5, 1.35, 2.3, 12).translate(0, -1.7, 0), gcol[k % 6]], [new THREE.CylinderGeometry(1.52, 1.52, .7, 12, 1, true).translate(0, -1.3, 0), '#ffe8b8'], [new THREE.ConeGeometry(1.6, .7, 12).translate(0, -.25, 0), '#f4f1ea'], [new THREE.CylinderGeometry(.06, .06, .9, 5).translate(0, .3, 0), '#999']]), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#3a2410' })); g.add(m); gond.push(m); }
    // A자 지지대 2쌍과 승강장
    for (const s of [-1, 1]) for (const q of [-1, 1]) { const len = Math.hypot(hy, r * .42), leg = new THREE.Mesh(new THREE.CylinderGeometry(.55, .8, len, 8), red); leg.position.set(cx + q * r * .21, hy / 2, cz + s * 3.4); leg.rotation.z = -q * Math.atan2(r * .42, hy); leg.rotation.x = s * .05; scene.add(leg); addCol({ t: 'c', x: cx + q * r * .42, z: cz + s * 3.6, r: 1.1 }); }
    const plat = new THREE.Mesh(merge([[new THREE.BoxGeometry(14, .8, 9).translate(0, .4, 0), '#6a5048'], [new THREE.BoxGeometry(14.2, .1, 9.2).translate(0, .85, 0), '#eef3f8'], [new THREE.BoxGeometry(5, 3, 3).translate(-4.5, 1.5, -3), '#c0392b'], [new THREE.BoxGeometry(5.4, .3, 3.4).translate(-4.5, 3.1, -3), '#eef3f8']]), vcMat); plat.position.set(cx, hgt(x, y), cz + 6.5); scene.add(plat);
    ferris = { g, wheel, gond, r, cx, cz, hy, exit: [cx, cz + 12], station: [cx, cz + 10] };
    anim.push((t, dt) => { wheel.rotation.z += dt * .035; gond.forEach((m, k) => { const a = wheel.rotation.z + k / NG * Math.PI * 2; m.position.set(Math.cos(a) * r, Math.sin(a) * r, 0); m.rotation.z = Math.sin(t * .8 + k) * .03; }); });
  }
  function buildCoasterBig(pts2) {
    // 높이: 승강장 → 체인 리프트 44m → 거의 수직 낙하 → 언덕 두 개 → 낮게 휘감는 나선 → 브레이크 구간
    const HP = u => { if (u < .03) return 3; if (u < .22) return 3 + (u - .03) / .19 * 41; if (u < .245) return 44 + Math.sin((u - .22) / .025 * Math.PI) * 1.5; if (u < .3) { const k = (u - .245) / .055; return 44 - 41 * (k * k * (3 - 2 * k)); } if (u < .42) return 3 + 23 * Math.sin((u - .3) / .12 * Math.PI); if (u < .52) return 3 + 15 * Math.sin((u - .42) / .1 * Math.PI); if (u < .82) return 5 + 3 * Math.sin((u - .52) / .3 * Math.PI * 4); return 5 - (u - .82) / .18 * 2; };
    const N = 360, cv = []; for (let i = 0; i < N; i++) { const t = i / N, a = t * Math.PI * 2, wob = (t > .52 && t < .82) ? 1 - Math.sin((t - .52) / .3 * Math.PI) * .45 : 1; const x = 1860 + Math.cos(a) * 62 * wob + Math.sin(a * 3) * 10, y = 1040 + Math.sin(a) * 42 * wob + Math.cos(a * 2) * 8; cv.push(new THREE.Vector3(X(x), HP(t) + hgt(x, y), Z(y))); }
    const curve = new THREE.CatmullRomCurve3(cv, true, 'centripetal'), len = curve.getLength();
    const frames = curve.computeFrenetFrames(600, true), railPts = [[], []];
    for (let i = 0; i <= 600; i++) { const u = i / 600, p = curve.getPointAt(u), tg = curve.getTangentAt(u), side = new THREE.Vector3(-tg.z, 0, tg.x).normalize(); railPts[0].push(p.clone().addScaledVector(side, .6)); railPts[1].push(p.clone().addScaledVector(side, -.6)); }
    const railMat = new THREE.MeshLambertMaterial({ color: '#c0392b' });
    for (const rp of railPts) scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rp, true), 900, .14, 6, true), railMat));
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 900, .22, 6, true), new THREE.MeshLambertMaterial({ color: '#7a2a24' })));
    const ties = [], sup = []; for (let i = 0; i < 520; i++) { const u = i / 520, p = curve.getPointAt(u), tg = curve.getTangentAt(u); ties.push([new THREE.BoxGeometry(1.5, .12, .28), '#5a5f6a', new THREE.Matrix4().compose(p.clone().setY(p.y - .1), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(tg.x, 0, tg.z).normalize()), new THREE.Vector3(1, 1, 1))]); }
    for (let i = 0; i < 150; i++) { const p = curve.getPointAt(i / 150), gy = hgt(p.x + 1200, p.z + 800), hh = p.y - gy - .2; if (hh < .5) continue; sup.push([new THREE.CylinderGeometry(.18, .25, hh, 6).translate(p.x, gy + hh / 2, p.z), '#9aa0aa']); if (hh > 12) for (let y = 6; y < hh; y += 6) sup.push([new THREE.BoxGeometry(.12, .12, 2.4).translate(p.x, gy + y, p.z), '#9aa0aa']); }
    scene.add(new THREE.Mesh(merge(ties), vcMat)); scene.add(new THREE.Mesh(merge(sup), vcMat));
    const lp = []; for (let i = 0; i < 900; i++) { const p = curve.getPointAt(i / 900); lp.push(p.x, p.y + .35, p.z); } lightPoints(lp, ['#ffd27a', '#ff7a6a', '#7fd0ff'], .55);
    const cars = []; for (let k = 0; k < 5; k++) { const m = new THREE.Mesh(sleighGeo(), vcMat); m.scale.set(.9, .9, 1.05); scene.add(m); cars.push(m); }
    const st = curve.getPointAt(.01); coaster = { curve, len, s: 0, v: 3, cars, riding: false, exit: [st.x + 6, st.z + 4], station: [st.x, st.z], wait: 0 };
    const plat = new THREE.Mesh(merge([[new THREE.BoxGeometry(16, .9, 6).translate(0, .45, 0), '#2e6f9e'], [new THREE.BoxGeometry(16, 3.6, .3).translate(0, 2.5, -3), '#e8e4dc'], [new THREE.BoxGeometry(16.6, .3, 6.6).translate(0, 4.4, 0), '#eef3f8']]), vcMat); const tg0 = curve.getTangentAt(.01); plat.position.set(st.x - tg0.z * 3.2, hgt(st.x + 1200, st.z + 800), st.z + tg0.x * 3.2); plat.rotation.y = Math.atan2(tg0.x, tg0.z) + Math.PI / 2; scene.add(plat);
    anim.push((t, dt) => {
      const c = coaster, u = c.s / c.len, y = c.curve.getPointAt(u, tmpA).y;
      if (u < .025 || u > .985) { if (c.wait > 0) { c.wait -= dt; c.v = 0; } else c.v = Math.max(2.5, c.v * .97); if (u > .985 && c.wait <= 0 && !c.parked) { c.wait = c.riding ? 1.5 : 6; c.parked = true; } }
      else { c.parked = false; if (u < .22) c.v = 4.5; else { const top = 47; c.v = Math.sqrt(Math.max(9, 4.5 * 4.5 + 2 * 9.81 * (top - y - hgt(1860, 1040)))) * .985; if (u > .9) c.v = Math.max(3, c.v * (1 - dt * 1.2)); } }
      c.s = (c.s + c.v * dt) % c.len;
      c.cars.forEach((m, k) => { const uu = ((c.s - k * 2.6) / c.len + 1) % 1, p = c.curve.getPointAt(uu, tmpA), q = c.curve.getPointAt((uu + .002) % 1, tmpB); m.position.copy(p).y += .35; m.lookAt(q.x, q.y + .35, q.z); m.rotateY(-Math.PI / 2); });
    });
  }
  // ---------- 생강빵 미로 ----------
  function buildMaze() {
    const x0 = 1512, y0 = 984, n = 13, cs = 4.4, Wd = n * cs; let sd = 99; const r = () => { sd |= 0; sd = sd + 0x6D2B79F5 | 0; let t = Math.imul(sd ^ sd >>> 15, 1 | sd); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const cen = (i, j) => i >= 5 && i <= 7 && j >= 5 && j <= 7;
    const E = Array.from({ length: n }, () => Array(n).fill(true)), S = Array.from({ length: n }, () => Array(n).fill(true)), vis = Array.from({ length: n }, () => Array(n).fill(false));
    for (let i = 5; i <= 7; i++) for (let j = 5; j <= 7; j++) { vis[i][j] = true; if (i < 7) E[i][j] = false; if (j < 7) S[i][j] = false; }
    const stack = [[6, 0]]; vis[6][0] = true;
    while (stack.length) { const [i, j] = stack[stack.length - 1], nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b2]) => [i + a, j + b2, a, b2]).filter(([a, b2]) => a >= 0 && b2 >= 0 && a < n && b2 < n && !vis[a][b2]); if (!nb.length) { stack.pop(); continue; } const [a, b2, da, db] = nb[Math.floor(r() * nb.length)]; if (da === 1) E[i][j] = false; if (da === -1) E[a][b2] = false; if (db === 1) S[i][j] = false; if (db === -1) S[a][b2] = false; vis[a][b2] = true; stack.push([a, b2]); }
    S[6][4] = false; // 가운데 마당으로 들어가는 입구 하나
    const parts = [], lights = [], H = 2.7, T = .8, wall = (px, py, lx, ly) => { const cx = (px + lx) / 2, cy = (py + ly) / 2, L = Math.hypot(lx - px, ly - py) + T, horiz = Math.abs(ly - py) < .01; const gy = hgt(cx, cy); parts.push([new THREE.BoxGeometry(horiz ? L : T, H, horiz ? T : L), '#2f5a3c', M4(X(cx), gy + H / 2, Z(cy))]); parts.push([new THREE.BoxGeometry(horiz ? L + .06 : T + .12, .16, horiz ? T + .12 : L + .06), '#eef3f8', M4(X(cx), gy + H + .06, Z(cy))]); for (let d = .3; d < L - .3; d += .55) { const k = d / L; if (Math.sin(cx * 3 + d * 7) > .2) lights.push(X(px + (lx - px) * k), gy + H + .2, Z(py + (ly - py) * k)); } addCol({ t: 'b', x: X(cx), z: Z(cy), hw: (horiz ? L : T) / 2, hd: (horiz ? T : L) / 2, cs: 1, sn: 0, y1: gy + H }); };
    for (let i = 0; i < n; i++) { if (i !== 6) wall(x0 + i * cs, y0, x0 + (i + 1) * cs, y0); wall(x0 + i * cs, y0 + Wd, x0 + (i + 1) * cs, y0 + Wd); }
    for (let j = 0; j < n; j++) { wall(x0, y0 + j * cs, x0, y0 + (j + 1) * cs); wall(x0 + Wd, y0 + j * cs, x0 + Wd, y0 + (j + 1) * cs); }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { if (i < n - 1 && E[i][j] && !(cen(i, j) && cen(i + 1, j))) wall(x0 + (i + 1) * cs, y0 + j * cs, x0 + (i + 1) * cs, y0 + (j + 1) * cs); if (j < n - 1 && S[i][j] && !(cen(i, j) && cen(i, j + 1))) wall(x0 + i * cs, y0 + (j + 1) * cs, x0 + (i + 1) * cs, y0 + (j + 1) * cs); }
    scene.add(new THREE.Mesh(merge(parts), vcMat)); lightPoints(lights, ['#ffd27a', '#fff1c4', '#ff7a6a'], .4);
    // 입구 아치와 막다른 길의 선물
    const ax = x0 + 6.5 * cs; const arch = new THREE.Mesh(merge([[new THREE.BoxGeometry(.5, 4, .5).translate(-2.4, 2, 0), '#c0392b'], [new THREE.BoxGeometry(.5, 4, .5).translate(2.4, 2, 0), '#c0392b'], [new THREE.BoxGeometry(5.4, .7, .6).translate(0, 4.2, 0), '#f4f1ea']]), vcMat); arch.position.set(X(ax), hgt(ax, y0), Z(y0)); scene.add(arch);
    const dead = []; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { if (cen(i, j)) continue; let open = 0; if (j > 0 && !S[i][j - 1]) open++; if (j < n - 1 && !S[i][j]) open++; if (i > 0 && !E[i - 1][j]) open++; if (i < n - 1 && !E[i][j]) open++; if (open === 1 && !(i === 6 && j === 0)) dead.push([i, j]); }
    const gifts = []; dead.sort(() => r() - .5).slice(0, 7).forEach(([i, j], k) => { const gx = x0 + (i + .5) * cs, gy = y0 + (j + .5) * cs, m = new THREE.Mesh(merge([[new THREE.BoxGeometry(.6, .5, .6).translate(0, .25, 0), ['#c0392b', '#2e6f9e', '#e6b422', '#3e7c5a'][k % 4]], [new THREE.BoxGeometry(.62, .52, .12).translate(0, .25, 0), '#f4f1ea'], [new THREE.BoxGeometry(.12, .52, .62).translate(0, .25, 0), '#f4f1ea']]), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#3a2a10' })); m.position.set(X(gx), hgt(gx, gy), Z(gy)); scene.add(m); gifts.push({ m, x: X(gx), z: Z(gy), got: false }); });
    maze = { x0: X(x0), z0: Z(y0), size: Wd, gifts, got: 0, t0: 0, inside: false, center: [X(x0 + 6.5 * cs), Z(y0 + 6.5 * cs)], done: false };
    anim.push(t => gifts.forEach((gf, k) => { if (!gf.got) { gf.m.rotation.y = t * .8 + k; gf.m.position.y = hgt(gf.x + 1200, gf.z + 800) + Math.abs(Math.sin(t * 2 + k)) * .15; } }));
  }
  function updateMaze(dt) {
    if (!maze) return; const inn = player.x > maze.x0 && player.x < maze.x0 + maze.size && player.z > maze.z0 && player.z < maze.z0 + maze.size;
    if (inn && !maze.inside) { maze.inside = true; maze.t0 = gameT; if (!maze.done) toast('생강빵 미로에 들어왔어요. 가운데 과자 집을 찾고, 막다른 길의 선물도 모아 보세요!', 4); }
    if (!inn && maze.inside) { maze.inside = false; $('poi').style.opacity = 0; }
    if (!inn) return;
    for (const gf of maze.gifts) if (!gf.got && Math.hypot(gf.x - player.x, gf.z - player.z) < 1.3) { gf.got = true; gf.m.visible = false; maze.got++; toast(`선물을 찾았어요! (${maze.got}/${maze.gifts.length})`, 2.5); }
    const el = gameT - maze.t0, mm = Math.floor(el / 60), ss = Math.floor(el % 60);
    if (!maze.done && Math.hypot(maze.center[0] - player.x, maze.center[1] - player.z) < 7) { maze.done = true; toast(`가운데 생강빵 집에 도착했어요! 기록 ${mm}분 ${ss}초 · 선물 ${maze.got}/${maze.gifts.length}`, 6); }
    $('poi').innerHTML = `생강빵 미로<small>${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')} · 선물 ${maze.got}/${maze.gifts.length}${maze.done ? ' · 도착!' : ''}</small>`; $('poi').style.opacity = 1;
  }

  // ---------- 상호작용: 가까운 것 하나를 골라 버튼에 띄움 ----------
  let act = null;
  function findAction() {
    if (noteOpen) return null;
    if (ride) return { label: '내리기', fn: endRide };
    if (IN.on) { if (IN.pose) return { label: '일어나기', fn: standUp }; let best = null, bd = 1e9; for (const it of IN.items) { const d = Math.hypot(it.x - IN.px, it.z - IN.pz); if (d < it.r + .35 && d < bd) { bd = d; best = it; } } return best ? { label: typeof best.label === 'function' ? best.label() : best.label, fn: best.fn } : null; }
    if (ferris && Math.hypot(ferris.station[0] - player.x, ferris.station[1] - player.z) < 7) return { label: '대관람차 타기', fn: () => startRide('ferris') };
    if (coaster && Math.hypot(coaster.station[0] - player.x, coaster.station[1] - player.z) < 7) return { label: '롤러코스터 타기', fn: () => startRide('coaster') };
    let bd = 1.7, bestD = null; for (const d of doors) { if (Math.abs(d.x - player.x) > 2 || Math.abs(d.z - player.z) > 2) continue; const dd = Math.hypot(d.x - player.x, d.z - player.z); if (dd < bd) { bd = dd; bestD = d; } }
    if (bestD) return { label: bestD.shop ? '가게에 들어가기' : '집에 들어가기', fn: () => enterHouse(bestD) };
    let bw = null, bwd = 2.3; for (const w of walkers) { if (w.lake || w.px === undefined) continue; const dx = X(w.px) - player.x, dz = Z(w.py) - player.z; if (Math.abs(dx) > 3 || Math.abs(dz) > 3) continue; const dd = Math.hypot(dx, dz); if (dd < bwd) { bwd = dd; bw = w; } }
    if (bw) return { label: '말 걸기', fn: () => { bw.pause = 5; const kid = bw.sc.y < .8, list = kid ? TALK_KID : TALK; say(list[(walkers.indexOf(bw) + Math.floor(gameT / 20)) % list.length]); } };
    return null;
  }
  function doAction() { if (act) act.fn(); }
  addEventListener('keydown', e => { if ((e.code === 'KeyE' || e.code === 'Enter') && !noteOpen && started) { e.preventDefault(); doAction(); } });
  $('act').onclick = () => doAction();

  // ---------- 시작 ----------
  let started = false, last = performance.now(), stepT = 0, whereT = 0;
  async function boot() {
    setLoad(.05, '땅을 고르는 중…'); await frame(); buildGround();
    setLoad(.2, '길을 까는 중…'); await frame(); buildRoads();
    setLoad(.35, '집 ' + O.buildings.length + '채를 짓는 중…'); await frame(); buildBuildings();
    setLoad(.55, '나무를 심는 중…'); await frame(); finishProps(); buildTrees(); buildLamps();
    setLoad(.7, '광장과 놀이공원을 세우는 중…'); await frame(); buildSpecials(); buildMaze();
    setLoad(.82, '주민들을 부르는 중…'); await frame(); buildPeople(); buildSleighs(); buildSnow(); buildPlayer();
    lightPoints(warmLights, ['#ffd27a', '#ffe2a8', '#ffc477'], .42); lightPoints(colorLights, ['#ff6a5a', '#ffd27a', '#7fd0ff', '#9fe0b8', '#fff1c4', '#ff9ad0'], .42);
    // 모닥불 빛
    for (const [x, y, z] of fireSpots) { const f = new THREE.Mesh(new THREE.ConeGeometry(.7, 1.6, 8), new THREE.MeshBasicMaterial({ color: '#ffb347' })); f.position.set(x, y + .8, z); scene.add(f); const gl = new THREE.Mesh(new THREE.PlaneGeometry(16, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowTex, color: '#ff9a4a', transparent: true, opacity: .45, depthWrite: false, blending: THREE.AdditiveBlending })); gl.position.set(x, y + .1, z); scene.add(gl); anim.push(t => { f.scale.y = .8 + Math.sin(t * 9) * .15 + Math.sin(t * 13) * .1; }); }
    setLoad(1, '준비 완료'); await frame();
    $('load').classList.add('done'); $('title').classList.add('open');
    renderer.compile(scene, camera); loop();
  }
  $('start').onclick = () => { $('title').classList.remove('open'); document.body.classList.add('play'); started = true; if (A) { try { A.init(); A.setMusic('iceland'); } catch (e) {} } if (MOBILE && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {}); };

  // ---------- 매 프레임 ----------
  const camTarget = new THREE.Vector3();
  function loop() {
    requestAnimationFrame(loop);
    const now = performance.now(), dt = Math.min(.05, (now - last) / 1000); last = now; gameT += dt;
    const p = (gameT / CYCLE + .02) % 1, S = skyState(p);
    // 하늘 색
    const top = C('#06102a').lerp(C('#14306a'), S.evening), hor = C('#16224a').lerp(C('#5a6fae'), S.evening); skyU.uTop.value.copy(top); skyU.uHor.value.copy(hor); skyU.uAur.value = S.aur; skyU.uTime.value = gameT;
    scene.fog.color.copy(hor).lerp(C('#0d1630'), .35); scene.fog.density = .0022 + S.heavy * .0022; hemi.intensity = 1.05 + S.evening * .55;
    const pScale = innerHeight * renderer.getPixelRatio() / (2 * Math.tan(camera.fov * Math.PI / 360)); lightMats.forEach(m => { m.uniforms.uTime.value = gameT; m.uniforms.uScale.value = pScale; });
    // 시계
    const hh = Math.floor(S.clockMin / 60) % 24, mm = Math.floor(S.clockMin % 60); $('clock').textContent = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    updateSleighs(S.clockMin < 12 * 60 ? S.clockMin + 24 * 60 : S.clockMin, dt);
    if (A && A.update && started) { try { A.update(dt, { sea: 0, river: 0, fall: 0, wind: .25 + S.heavy * .5, fire: 0, night: 0, land: 1, day: 0, cows: 0 }); if (A.ctx && A.ctx.state === 'suspended') A.ctx.resume(); } catch (e) {} }
    // 안내 표시
    if ((toastT -= dt) < 0) $('toast').classList.remove('show'); if ((sayT -= dt) < 0) $('say').classList.remove('show');
    if (started) { const a2 = findAction(); act = a2; const b = $('act'); if (a2) { b.textContent = (MOBILE ? '' : 'E · ') + a2.label; b.classList.add('show'); } else b.classList.remove('show'); }
    let mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), mz = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
    if (touchMove) { mx = touchMove.dx; mz = touchMove.dy; }
    if (noteOpen) { mx = 0; mz = 0; }
    const len = Math.hypot(mx, mz);
    if (started && IN.on) { updateInside(dt, mx, mz, len); anim.forEach(f => f(gameT, dt)); renderer.render(iScene, camera); return; }
    if (started && ride) { updateRide(dt); }
    // 플레이어 이동
    else if (started) {
      if (len > .1) { const sp = (keys.ShiftLeft || keys.ShiftRight || running ? 8.5 : 3.6) * Math.min(1, len), s = Math.sin(cam.yaw), c = Math.cos(cam.yaw), dx = (mx * c + mz * s) / Math.max(1, len), dz = (-mx * s + mz * c) / Math.max(1, len);
        const [nx, nz] = collide(player.x + dx * sp * dt, player.z + dz * sp * dt); player.x = nx; player.z = nz; player.face = Math.atan2(dx, dz); stepT += dt * sp; if (stepT > 1.6 && player.onGround) { stepT = 0; if (A && A.step) try { A.step('snow'); } catch (e) {} } }
      const gy = floorAt(player.x + 1200, player.z + 800); player.vy -= 14 * dt; player.y += player.vy * dt; if (player.y <= gy) { player.y = gy; player.vy = 0; player.onGround = true; }
      pm.position.set(player.x, player.y, player.z); pm.rotation.y = player.face + (len > .1 ? Math.sin(gameT * 9) * .03 : 0);
      camTarget.set(player.x, player.y + 1.5, player.z);
      // 카메라가 건물 속으로 들어가지 않게: 플레이어에서 카메라 쪽으로 가며 벽을 만나면 그 앞에서 멈춤
      let cd = cam.dist; { const dx = Math.sin(cam.yaw) * Math.cos(cam.pitch), dz = Math.cos(cam.yaw) * Math.cos(cam.pitch), dy = Math.sin(cam.pitch);
        for (let d = 1; d <= cam.dist; d += .5) { const x = player.x + dx * d, z = player.z + dz * d, y = player.y + 1.6 + dy * d; if (insideSolid(x, z, y)) { cd = Math.max(1.2, d - .6); break; } } }
      camDist += (cd - camDist) * Math.min(1, dt * (cd < camDist ? 12 : 3));
      let cx = player.x + Math.sin(cam.yaw) * Math.cos(cam.pitch) * camDist, cz = player.z + Math.cos(cam.yaw) * Math.cos(cam.pitch) * camDist, cy = player.y + 1.6 + Math.sin(cam.pitch) * camDist; cy = Math.max(cy, floorAt(cx + 1200, cz + 800) + .5);
      camera.position.set(cx, cy, cz); camera.lookAt(camTarget);
      if ((whereT -= dt) < 0) { whereT = 1; let best = null, bd = 140; for (const q of O.pois) { const d = Math.hypot(X(q.x) - player.x, Z(q.y) - player.z); if (d < bd) { bd = d; best = q.group; } } $('where').textContent = best || '눈의 마을'; }
      if ($('map').classList.contains('open')) drawMapNow();
      updateMaze(dt); if (!maze || !maze.inside) { if (!ride) $('poi').style.opacity = 0; }
    } else { const t = gameT * .03, P = L.PLAZA; camera.position.set(X(P[0]) + Math.sin(t) * 160, 70 + Math.sin(t * .7) * 10, Z(P[1]) + Math.cos(t) * 160); camera.lookAt(X(P[0]), 8, Z(P[1])); }
    if (!IN.on) updatePeople(gameT, dt);
    anim.forEach(f => f(gameT, dt));
    updateSnow(dt, camera.position.x, camera.position.y, camera.position.z, S.heavy);
    // 먼 나무 묶음 숨기기
    scene.fog.density = IN.on ? 0 : scene.fog.density;
    for (const t of treeTiles) t.im.visible = Math.hypot(t.x - camera.position.x, t.z - camera.position.z) < (MOBILE ? 520 : 760);
    renderer.render(scene, camera);
  }
  window.SNOW = { doors, IN, enterHouse, exitHouse, startRide, endRide, get ride() { return ride; }, get coaster() { return coaster; }, get ferris() { return ferris; }, get maze() { return maze; }, walkers, findAction: () => act, sleighs, player, cam, L, setT: t => { gameT = t * CYCLE; }, start: () => $('start').onclick(), renderer, scene, camera };
  boot();
})();
