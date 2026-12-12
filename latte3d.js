/* ==========================================================================
   Torra — 3D latte pour
   Three.js (r128). No external image or model files needed: the cup, the
   steel pitcher, the milk stream, the latte art and the bokeh are all built
   in code. Tip: add  ?t=6  to the page address to freeze the animation at
   second 6 (the loop is 14 seconds long).
   ========================================================================== */
(() => {
  'use strict';

  const mount = document.getElementById('latte3d');
  if (!mount) return;
  const canvas = mount.querySelector('canvas');
  if (typeof THREE === 'undefined' || !canvas) { mount.classList.add('no-webgl'); return; }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (err) { mount.classList.add('no-webgl'); return; }

  /* ---------- helpers ---------- */
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tParam = new URLSearchParams(location.search).get('t');
  const tNum = tParam !== null && tParam !== '' ? parseFloat(tParam) : NaN;
  const FREEZE = Number.isFinite(tNum) ? clamp(tNum, 0, 13.99) : (reduce ? 11 : null);

  const ZOOM = clamp(parseFloat(new URLSearchParams(location.search).get('zoom')) || 1, 0.6, 3);   // ?zoom=1.6 shows the whole scene
  const LOOP = 14;          // seconds per pour
  const SURF_Y = 0.9;       // height of the coffee surface inside the cup
  const SURF_R = 0.868;     // radius of the coffee surface

  /* ---------- renderer / scene ---------- */
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x0b0604, 5.0, 9.5);
  const camera = new THREE.PerspectiveCamera(36, 0.8, 0.1, 60);
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  /* ---------- environment: warm café reflections for steel + ceramic ---------- */
  (function buildEnvironment() {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 512;
    const g = c.getContext('2d');
    const bg = g.createLinearGradient(0, 0, 0, 512);
    bg.addColorStop(0, '#8a8178'); bg.addColorStop(0.45, '#b7a28c'); bg.addColorStop(0.7, '#4a3a2c'); bg.addColorStop(1, '#14100c');
    g.fillStyle = bg; g.fillRect(0, 0, 1024, 512);

    const glow = (x, y, r, col, a) => {
      const rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, col); rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = a; g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalAlpha = 1;
    };
    const box = (x, y, w, h, col, a) => {
      g.globalAlpha = a; g.fillStyle = col;
      g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, 14) : g.rect(x, y, w, h); g.fill();
      g.globalAlpha = 1;
    };
    glow(700, 150, 260, '#ffd9a0', 0.9);     // big warm key
    box(600, 110, 210, 90, '#fff3df', 0.95);  // soft box
    box(120, 140, 120, 200, '#c5dbe6', 0.7);  // cool window (gives the cup its teal edge)
    box(380, 90, 80, 150, '#ffe2b8', 0.8);
    box(40, 60, 300, 40, '#fff6e8', 0.7);   // long strip light for steel highlights
    box(820, 70, 160, 120, '#ffe9c8', 0.8);
    glow(900, 260, 120, '#ffae55', 0.8);      // amber bokeh lamps
    glow(520, 300, 90, '#ff9d44', 0.6);
    glow(260, 330, 80, '#ffc97d', 0.55);

    const tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.encoding = THREE.sRGBEncoding;
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromEquirectangular(tex).texture;
    tex.dispose(); pmrem.dispose();
  })();

  /* ---------- lights ---------- */
  const key = new THREE.DirectionalLight(0xffe0b8, 2.3);
  key.position.set(3.2, 5.2, 2.4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -3.4, right: 3.4, top: 3.4, bottom: -3.4, near: 0.5, far: 14 });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  scene.add(key);

  const fill = new THREE.PointLight(0xff9a4a, 1.0, 9);
  fill.position.set(-2.6, 1.4, 2.2);
  scene.add(fill);
  scene.add(new THREE.HemisphereLight(0xffe9cf, 0x1a0e08, 0.35));

  /* ---------- drip tray (dark steel grate under the cup) ---------- */
  (function buildTray() {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#1f1b19'; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const cx = x * 32 + (y % 2 ? 16 : 0) + 16, cy = y * 32 + 16;
        g.fillStyle = '#050403'; g.beginPath(); g.arc(cx, cy, 10, 0, 7); g.fill();
        g.strokeStyle = 'rgba(255,225,180,.16)'; g.lineWidth = 2;
        g.beginPath(); g.arc(cx, cy, 11, 0.2, 2.6); g.stroke();
      }
    }
    const map = new THREE.CanvasTexture(c);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(24, 24);
    map.anisotropy = maxAniso;
    map.encoding = THREE.sRGBEncoding;
    const tray = new THREE.Mesh(
      new THREE.BoxGeometry(24, 0.1, 24),
      new THREE.MeshStandardMaterial({ map, metalness: 0.85, roughness: 0.46, envMapIntensity: 0.7 })
    );
    tray.position.y = -0.05;
    tray.receiveShadow = true;
    scene.add(tray);
  })();

  /* ---------- the cup ---------- */
  const ceramic = new THREE.MeshPhysicalMaterial({
    color: 0xf5f2ec, roughness: 0.17, metalness: 0,
    clearcoat: 1, clearcoatRoughness: 0.07, envMapIntensity: 1.15, side: THREE.DoubleSide
  });
  const V = (x, y) => new THREE.Vector2(x, y);
  const cupProfile = new THREE.SplineCurve([
    V(0, 0.04), V(0.38, 0.04), V(0.42, 0.0), V(0.5, 0.0), V(0.55, 0.05),
    V(0.63, 0.17), V(0.78, 0.4), V(0.92, 0.7), V(0.99, 0.92), V(1.0, 1.0),
    V(0.985, 1.045), V(0.95, 1.06), V(0.915, 1.04),
    V(0.9, 0.99), V(0.88, 0.93), V(0.8, 0.72), V(0.66, 0.42), V(0.5, 0.2), V(0.3, 0.12), V(0, 0.1)
  ]).getPoints(150);
  const cup = new THREE.Mesh(new THREE.LatheGeometry(cupProfile, 128), ceramic);
  cup.castShadow = true; cup.receiveShadow = true;
  scene.add(cup);

  const handlePath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.9, 0.86, 0), new THREE.Vector3(1.12, 0.9, 0), new THREE.Vector3(1.3, 0.72, 0),
    new THREE.Vector3(1.3, 0.46, 0), new THREE.Vector3(1.08, 0.28, 0), new THREE.Vector3(0.74, 0.2, 0)
  ]);
  const handle = new THREE.Mesh(new THREE.TubeGeometry(handlePath, 56, 0.078, 18, false), ceramic);
  handle.castShadow = true; handle.receiveShadow = true;
  const handleG = new THREE.Group();
  handleG.add(handle);
  handleG.rotation.y = -0.6;      // swing the handle toward the viewer, bottom-right like the photo
  scene.add(handleG);

  /* ---------- coffee surface + latte art (drawn live on a canvas) ---------- */
  const S = 768, K = S / 1024;
  const baseCanvas = document.createElement('canvas');
  const artCanvas = document.createElement('canvas');
  baseCanvas.width = baseCanvas.height = artCanvas.width = artCanvas.height = S;
  const art = artCanvas.getContext('2d');

  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  (function buildBase() {
    const g = baseCanvas.getContext('2d');
    g.save(); g.scale(K, K);
    const rg = g.createRadialGradient(470, 430, 10, 512, 512, 560);
    rg.addColorStop(0, '#dfa261'); rg.addColorStop(0.32, '#cb8644'); rg.addColorStop(0.64, '#a5622b');
    rg.addColorStop(0.88, '#6f3818'); rg.addColorStop(1, '#3f1d0d');
    g.fillStyle = rg; g.fillRect(0, 0, 1024, 1024);

    const inDisc = (x, y, r) => (x - 512) * (x - 512) + (y - 512) * (y - 512) < r * r;
    // soft crema mottling
    for (let i = 0; i < 2600; i++) {
      const x = rnd() * 1024, y = rnd() * 1024;
      if (!inDisc(x, y, 500)) continue;
      g.fillStyle = rnd() > 0.5 ? 'rgba(255,224,170,.022)' : 'rgba(88,40,12,.022)';
      g.beginPath(); g.arc(x, y, 30 + rnd() * 90, 0, 7); g.fill();
    }
    // fine grain
    for (let i = 0; i < 1400; i++) {
      const x = rnd() * 1024, y = rnd() * 1024;
      if (!inDisc(x, y, 505)) continue;
      g.fillStyle = rnd() > 0.5 ? 'rgba(255,230,190,.05)' : 'rgba(70,30,8,.05)';
      g.fillRect(x, y, 2, 2);
    }
    // cocoa speckles: heavier on the left and along the edges, like the reference
    for (let i = 0; i < 420; i++) {
      let x, y; const roll = rnd();
      if (roll < 0.5) { x = 70 + rnd() * 260; y = 250 + rnd() * 560; }
      else if (roll < 0.82) { const a = rnd() * 6.283, r = 395 + rnd() * 90; x = 512 + Math.cos(a) * r; y = 512 + Math.sin(a) * r; }
      else { x = rnd() * 1024; y = rnd() * 1024; }
      if (!inDisc(x, y, 490)) continue;
      const s = 1.4 + Math.pow(rnd(), 3) * 10;
      g.fillStyle = `rgba(${62 + rnd() * 30},${20 + rnd() * 12},8,${0.5 + rnd() * 0.45})`;
      g.beginPath(); g.ellipse(x, y, s, s * (0.6 + rnd() * 0.5), rnd() * 3.14, 0, 7); g.fill();
    }
    g.restore();
  })();

  const LAYERS = 9;
  const layerY = (k) => 712 - (k / (LAYERS - 1)) * 372;       // canvas y of each rosetta layer
  const layerIndexAt = (p) => clamp(p * (LAYERS + 0.6), 0, LAYERS - 1);

  // a wide feathered leaf: two curved lobes, a notch on top, a soft point below
  function leaf(g, cx, cy, w, h) {
    g.beginPath();
    g.moveTo(cx - w, cy + h * 0.55);
    g.bezierCurveTo(cx - w * 1.04, cy - h * 0.55, cx - w * 0.6, cy - h * 1.45, cx - w * 0.07, cy - h * 0.3);
    g.quadraticCurveTo(cx, cy - h * 0.05, cx + w * 0.07, cy - h * 0.3);
    g.bezierCurveTo(cx + w * 0.6, cy - h * 1.45, cx + w * 1.04, cy - h * 0.55, cx + w, cy + h * 0.55);
    g.bezierCurveTo(cx + w * 0.6, cy + h * 1.05, cx + w * 0.2, cy + h * 0.85, cx, cy + h * 1.15);
    g.bezierCurveTo(cx - w * 0.2, cy + h * 0.85, cx - w * 0.6, cy + h * 1.05, cx - w, cy + h * 0.55);
    g.closePath();
  }

  const layerCanvas = document.createElement('canvas');
  layerCanvas.width = layerCanvas.height = S;
  const lay = layerCanvas.getContext('2d');
  const softEdges = typeof lay.filter === 'string';           // canvas blur filter available?

  function drawArt(p, fade, stream, pull) {
    art.setTransform(1, 0, 0, 1, 0, 0);
    art.globalAlpha = 1; art.shadowBlur = 0;
    if (softEdges) art.filter = 'none';
    art.drawImage(baseCanvas, 0, 0);
    if (fade <= 0.001 || (p <= 0 && stream <= 0)) return;

    lay.setTransform(1, 0, 0, 1, 0, 0);
    lay.clearRect(0, 0, S, S);
    lay.save();
    lay.scale(K, K);
    lay.lineCap = 'round'; lay.lineJoin = 'round';
    if (!softEdges) { lay.shadowColor = 'rgba(255,236,200,.9)'; lay.shadowBlur = 14 * K; }

    // swirl ripples hugging the leaf
    for (let j = 0; j < 3; j++) {
      const sweep = clamp(p * 1.5 - j * 0.16, 0, 1);
      if (sweep <= 0) continue;
      const r = 300 + j * 30;
      lay.strokeStyle = `rgba(255,240,212,${0.46 - j * 0.12})`;
      lay.lineWidth = 11 - j * 2;
      lay.beginPath(); lay.arc(512, 535, r, Math.PI * 0.6, Math.PI * (0.6 + 0.72 * sweep)); lay.stroke();
      lay.beginPath(); lay.arc(512, 535, r, Math.PI * 0.4, Math.PI * (0.4 - 0.72 * sweep), true); lay.stroke();
    }

    // feathered layers: biggest at the front, smaller toward the stream
    for (let k = LAYERS - 1; k >= 0; k--) {
      const a = clamp(p * (LAYERS + 0.6) - k, 0, 1);
      if (a <= 0) continue;
      const t = k / (LAYERS - 1);
      const sc = 0.35 + 0.65 * easeOut(a);
      const prof = t < 0.28 ? lerp(140, 224, t / 0.28) : lerp(224, 66, Math.pow((t - 0.28) / 0.72, 0.8));
      const w = prof * (1 + Math.sin(k * 2.3) * 0.03) * sc;
      const h = lerp(66, 46, t) * sc;
      const cx = 512 + Math.sin(k * 1.9) * 4, cy = layerY(k);
      lay.globalAlpha = clamp(a * 1.6, 0, 1);

      lay.strokeStyle = 'rgba(128,68,28,.7)'; lay.lineWidth = 13;      // thin crema line between layers
      if (!softEdges) lay.shadowColor = 'rgba(120,62,24,.6)';
      leaf(lay, cx, cy, w, h); lay.stroke();

      const grad = lay.createLinearGradient(0, cy - h, 0, cy + h);
      grad.addColorStop(0, '#fffbf3'); grad.addColorStop(0.55, '#faecd3'); grad.addColorStop(1, '#f0d4a6');
      if (!softEdges) lay.shadowColor = 'rgba(255,238,205,.95)';
      lay.fillStyle = grad;
      leaf(lay, cx, cy, w * 0.97, h * 0.97); lay.fill();
    }

    // the pull-through stem, drawn once the pour ends
    if (pull > 0) {
      const y0 = layerY(LAYERS - 1) - 70, y1 = lerp(y0, layerY(0) + 90, pull);
      lay.globalAlpha = 0.85; lay.shadowBlur = 0;
      lay.strokeStyle = 'rgba(150,84,36,.8)'; lay.lineWidth = 7;
      lay.beginPath(); lay.moveTo(512, y0); lay.lineTo(512, y1); lay.stroke();
    }

    // creamy pool where the stream lands
    if (stream > 0.02) {
      const u = layerIndexAt(p), iy = layerY(u);
      const pool = lay.createRadialGradient(512, iy, 0, 512, iy, 100);
      pool.addColorStop(0, `rgba(255,247,230,${0.8 * stream})`);
      pool.addColorStop(1, 'rgba(255,240,215,0)');
      lay.globalAlpha = 1; lay.shadowBlur = 0;
      lay.fillStyle = pool; lay.beginPath(); lay.arc(512, iy, 100, 0, 7); lay.fill();
    }
    lay.restore();

    art.globalAlpha = fade;
    if (softEdges) art.filter = `blur(${(2.4 * K).toFixed(2)}px)`;
    art.drawImage(layerCanvas, 0, 0);
    if (softEdges) art.filter = 'none';
    art.globalAlpha = 1;
  }

  const surfaceTex = new THREE.CanvasTexture(artCanvas);
  surfaceTex.encoding = THREE.sRGBEncoding;
  surfaceTex.anisotropy = maxAniso;

  const surface = new THREE.Mesh(
    new THREE.CircleGeometry(SURF_R, 128),
    new THREE.MeshPhysicalMaterial({
      map: surfaceTex,
      roughness: 0.2, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.25
    })
  );
  surface.rotation.x = -Math.PI / 2;
  surface.position.y = SURF_Y;
  surface.receiveShadow = true;
  scene.add(surface);

  /* ---------- the steel pitcher ---------- */
  const steel = new THREE.MeshStandardMaterial({ color: 0xf3f5f7, metalness: 1, roughness: 0.14, envMapIntensity: 1.7, side: THREE.DoubleSide });
  const milkInside = new THREE.MeshStandardMaterial({ color: 0xc9894a, roughness: 0.5, emissive: 0x5a2f10, emissiveIntensity: 0.55, side: THREE.BackSide });

  const SPOUT_TIP = new THREE.Vector3();
  function spout(geo) {
    // pull the front of the rim into a pointed beak
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const ang = Math.atan2(z, x);
      if (Math.abs(ang) < 0.62 && y > 0.86) {
        const f = Math.pow(Math.cos((ang / 0.62) * Math.PI / 2), 2);
        const h = clamp((y - 0.86) / 0.34, 0, 1);
        x += f * h * 0.36;
        z *= 1 - 0.5 * f * h;
        y += f * h * 0.03;
        p.setXYZ(i, x, y, z);
      }
    }
    geo.computeVertexNormals();
  }
  const pitcherProfile = new THREE.SplineCurve([
    V(0, 0), V(0.42, 0), V(0.5, 0.04), V(0.6, 0.3), V(0.63, 0.55), V(0.59, 0.9), V(0.53, 1.15), V(0.535, 1.2),
    V(0.5, 1.2), V(0.49, 1.15)
  ]).getPoints(90);
  const innerProfile = new THREE.SplineCurve([
    V(0.49, 1.15), V(0.5, 1.19), V(0.47, 1.12), V(0.53, 0.88), V(0.57, 0.55), V(0.54, 0.3), V(0.45, 0.08), V(0, 0.06)
  ]).getPoints(60);

  const pOuter = new THREE.LatheGeometry(pitcherProfile, 96);
  const pInner = new THREE.LatheGeometry(innerProfile, 96);
  spout(pOuter); spout(pInner);
  SPOUT_TIP.set(0.89, 1.2, 0);

  const pitcherBody = new THREE.Group();
  const outerMesh = new THREE.Mesh(pOuter, steel);
  const innerMesh = new THREE.Mesh(pInner, milkInside);
  outerMesh.castShadow = true;
  const pHandle = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.045, 14, 40, Math.PI), steel);
  pHandle.position.set(-0.6, 0.7, 0); pHandle.rotation.z = Math.PI / 2; pHandle.castShadow = true;
  pitcherBody.add(outerMesh, innerMesh, pHandle);
  pitcherBody.position.copy(SPOUT_TIP).multiplyScalar(-1);   // so the spout tip is the pivot origin

  const pivot = new THREE.Group();
  pivot.add(pitcherBody);
  scene.add(pivot);

  /* ---------- the milk stream (wobbling tube rebuilt every frame) ---------- */
  const RS = 16, HS = 32;
  const streamGeo = new THREE.CylinderGeometry(1, 1, 1, RS, HS, true);
  const streamMat = new THREE.MeshPhysicalMaterial({
    color: 0xf7ead3, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05,
    emissive: 0x3a2412, emissiveIntensity: 0.45, envMapIntensity: 1.3, side: THREE.DoubleSide
  });
  const stream = new THREE.Mesh(streamGeo, streamMat);
  stream.frustumCulled = false;
  scene.add(stream);

  function updateStream(sx, sy, sz, ix, iz, width, time) {
    stream.visible = width > 0.03;
    if (!stream.visible) return;
    const pos = streamGeo.attributes.position;
    const len = sy - SURF_Y;
    for (let j = 0; j <= HS; j++) {
      const t = j / HS;
      const cx = sx + (ix - sx) * Math.pow(t, 1.6) + Math.sin(t * 11 - time * 7) * 0.011 * t;
      const cz = sz + (iz - sz) * Math.pow(t, 1.6);
      const cy = sy - t * len;
      const r = (0.052 * (1 - 0.38 * t) + Math.sin(t * 26 - time * 16) * 0.003) * width;
      for (let i = 0; i <= RS; i++) {
        const th = (i / RS) * Math.PI * 2;
        pos.setXYZ(j * (RS + 1) + i, cx + r * Math.sin(th), cy, cz + r * Math.cos(th));
      }
    }
    pos.needsUpdate = true;
    streamGeo.computeVertexNormals();
  }

  // ripples where the milk lands
  const rippleMat = new THREE.MeshBasicMaterial({ color: 0xfff0d6, transparent: true, depthWrite: false, opacity: 0 });
  const ripples = [0, 1].map(() => {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.04, 0.054, 56), rippleMat.clone());
    m.rotation.x = -Math.PI / 2; m.position.y = SURF_Y + 0.004;
    scene.add(m); return m;
  });

  // tiny splash droplets
  const dropGeo = new THREE.SphereGeometry(0.014, 8, 8);
  const dropMat = new THREE.MeshStandardMaterial({ color: 0xfff1da, roughness: 0.2, emissive: 0x3a2412, emissiveIntensity: 0.4 });
  const drops = Array.from({ length: 14 }, () => {
    const m = new THREE.Mesh(dropGeo, dropMat); scene.add(m);
    return { m, off: Math.random(), vx: (Math.random() - 0.5) * 0.95, vz: (Math.random() - 0.5) * 0.95, vy: 0.9 + Math.random() * 0.9, s: 0.6 + Math.random() };
  });

  /* ---------- bokeh lights + steam ---------- */
  function softSprite(stops) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    stops.forEach(([o, col]) => rg.addColorStop(o, col));
    g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
  }
  const bokehTex = softSprite([[0, 'rgba(255,205,125,.5)'], [0.78, 'rgba(255,190,100,.7)'], [0.92, 'rgba(255,228,175,.95)'], [1, 'rgba(255,200,120,0)']]);
  const steamTex = softSprite([[0, 'rgba(255,255,255,.55)'], [0.5, 'rgba(255,255,255,.18)'], [1, 'rgba(255,255,255,0)']]);

  const bokeh = [
    [1.7, 1.0, -2.6, 1.0, 0.7], [-1.9, 0.7, -2.8, 0.65, 0.4], [2.7, 0.35, -2.0, 0.5, 0.45], [0.1, 0.9, -3.4, 1.3, 0.32],
    [-2.9, 1.05, -3.4, 0.9, 0.34], [3.3, 1.0, -3.6, 1.1, 0.3], [-0.9, 0.5, -2.4, 0.45, 0.3], [1.0, 0.25, -2.2, 0.35, 0.35],
    [-3.2, 0.2, -2.2, 0.55, 0.28], [-1.2, 1.1, -3.8, 0.7, 0.3], [2.2, 1.15, -3.4, 0.5, 0.35], [-0.2, 0.15, -2.1, 0.3, 0.3]
  ].map(([x, y, z, s, o], i) => {
    const m = new THREE.SpriteMaterial({ map: bokehTex, color: i % 3 ? 0xffa23e : 0xffcf8a, transparent: true, opacity: o * 1.25, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
    const sp = new THREE.Sprite(m); sp.position.set(x, y, z); sp.scale.set(s, s, 1); sp.userData = { s, o, i };
    scene.add(sp); return sp;
  });

  const steam = Array.from({ length: 8 }, (_, i) => {
    const m = new THREE.SpriteMaterial({ map: steamTex, transparent: true, opacity: 0, depthWrite: false, fog: false });
    const sp = new THREE.Sprite(m); scene.add(sp);
    return { sp, off: i / 8, x: (Math.random() - 0.5) * 0.9, z: (Math.random() - 0.5) * 0.7, dx: (Math.random() - 0.5) * 0.5 };
  });

  /* ---------- camera + interaction ---------- */
  const view = { az: 0, el: 0.8, dragAz: 0, dragEl: 0, mx: 0, my: 0, dragging: false, lastX: 0, lastY: 0 };
  const target = new THREE.Vector3(0.1, 0.85, 0.05);

  mount.addEventListener('pointerdown', (e) => {
    view.dragging = true; view.lastX = e.clientX; view.lastY = e.clientY;
    mount.setPointerCapture && mount.setPointerCapture(e.pointerId);
    mount.classList.add('touched');
  });
  mount.addEventListener('pointermove', (e) => {
    const r = mount.getBoundingClientRect();
    view.mx = ((e.clientX - r.left) / r.width - 0.5) * 2;
    view.my = ((e.clientY - r.top) / r.height - 0.5) * 2;
    if (!view.dragging) return;
    view.dragAz = clamp(view.dragAz - (e.clientX - view.lastX) * 0.008, -1.3, 1.3);
    view.dragEl = clamp(view.dragEl + (e.clientY - view.lastY) * 0.004, -0.25, 0.3);
    view.lastX = e.clientX; view.lastY = e.clientY;
  });
  const release = () => { view.dragging = false; };
  mount.addEventListener('pointerup', release);
  mount.addEventListener('pointercancel', release);
  mount.addEventListener('pointerleave', () => { view.mx = 0; view.my = 0; });

  function placeCamera(now) {
    if (!view.dragging) { view.dragAz *= 0.985; view.dragEl *= 0.985; }
    const sc = clamp(window.scrollY / Math.max(window.innerHeight, 1), 0, 1.3);
    const azT = view.dragAz + view.mx * 0.14 + sc * 0.85 + Math.sin(now * 0.00045) * 0.05;
    const elT = 0.8 + view.dragEl - view.my * 0.05 - sc * 0.12;
    view.az += (azT - view.az) * 0.07;
    view.el += (elT - view.el) * 0.07;
    const R = (3.85 - sc * 0.2) * ZOOM;
    target.y = 0.85 - sc * 0.15;
    camera.position.set(
      target.x + R * Math.sin(view.az) * Math.cos(view.el),
      target.y + R * Math.sin(view.el),
      target.z + R * Math.cos(view.az) * Math.cos(view.el)
    );
    camera.lookAt(target);
  }

  /* ---------- the pour timeline ---------- */
  let lastKey = '';
  function update(T, now) {
    const enter = ease(clamp(T / 1.5, 0, 1));
    const exit = ease(clamp((T - 8.1) / 1.5, 0, 1));
    const pr = clamp((T - 1.4) / 6.6, 0, 1);                       // pour progress
    const width = clamp((T - 1.15) / 0.5, 0, 1) * (1 - clamp((T - 7.7) / 0.45, 0, 1));
    const fade = 1 - clamp((T - 12.6) / 1.2, 0, 1);
    const tilt = lerp(lerp(0.15, 0.98, enter), 0.2, exit);

    const u = layerIndexAt(pr);
    const iz = lerp(0.317, -0.28, u / (LAYERS - 1));
    const wig = Math.sin(T * 9.5) * 0.11 * width;
    const ix = 0.08 + wig * 0.7;

    const px = 0.3 + wig - 2.5 * (1 - enter) - 2.7 * exit;
    const py = 1.85 + 1.3 * (1 - enter) + 1.9 * exit;
    pivot.position.set(px, py, iz);
    pivot.rotation.set(0, 0.12, -tilt);

    updateStream(px, py, iz, ix, iz, width, now);

    ripples.forEach((r, k) => {
      const ph = (now * 1.6 + k * 0.5) % 1;
      r.position.x = ix; r.position.z = iz;
      r.scale.setScalar(0.4 + ph * 3.4);
      r.material.opacity = (1 - ph) * 0.5 * width;
      r.visible = width > 0.05;
    });

    drops.forEach((d) => {
      const tt = ((now * 1.15 + d.off) % 1) * 0.55;
      const y = SURF_Y + d.vy * tt - 4.2 * tt * tt;
      d.m.visible = width > 0.4 && y >= SURF_Y;
      d.m.position.set(ix + d.vx * tt, y, iz + d.vz * tt);
      d.m.scale.setScalar(d.s);
    });

    // redraw the art only when something changed
    const pull = clamp((T - 8.0) / 1.2, 0, 1);
    const k2 = `${Math.round(pr * 900)}|${Math.round(fade * 200)}|${Math.round(width * 20)}|${Math.round(pull * 60)}`;
    if (k2 !== lastKey) { lastKey = k2; drawArt(pr, fade, width, pull); surfaceTex.needsUpdate = true; }

    steam.forEach((s) => {
      const ph = (now * 0.16 + s.off) % 1;
      s.sp.position.set(s.x * 0.8 + s.dx * ph, SURF_Y + 0.08 + ph * 1.5, s.z * 0.8);
      const sz = 0.5 + ph * 1.5;
      s.sp.scale.set(sz, sz, 1);
      s.sp.material.opacity = Math.sin(ph * Math.PI) * 0.16;
    });
    bokeh.forEach((b) => {
      const { s, o, i } = b.userData;
      const br = 1 + Math.sin(now * 0.5 + i) * 0.06;
      b.scale.set(s * br, s * br, 1);
      b.material.opacity = o * (0.85 + Math.sin(now * 0.7 + i * 2) * 0.15);
    });
  }

  /* ---------- run ---------- */
  function resize() {
    const w = mount.clientWidth, h = mount.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(mount);
  resize();

  let T = FREEZE !== null ? FREEZE : 0;
  let visible = true, running = false, last = performance.now(), first = true;

  function frame(now) {
    if (!visible || document.hidden) { running = false; return; }
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (FREEZE === null) T = (T + dt) % LOOP;
    update(T, now / 1000);
    placeCamera(now);
    renderer.render(scene, camera);
    if (first) { first = false; mount.classList.add('is-ready'); }
  }
  function start() { if (running) return; running = true; last = performance.now(); requestAnimationFrame(frame); }

  new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) start(); }).observe(mount);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) start(); });
  start();
})();