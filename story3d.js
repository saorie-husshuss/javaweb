/* ==========================================================================
   Torra — Story section 3D scenes (Three.js r128, everything built in code)
     1. #roasteryScene  grinder pouring ground coffee into a bowl, burlap sack
                        of beans, steel scoop, chalkboard sign, bean jar
     2. #pourScene      espresso poured over ice into a milk glass, with
                        marbling that swirls through the drink
   Each scene is a little diorama on a wood slab you can:
     - drag to spin (it settles back to the front after a moment)
     - Flip  (button or double-click): a full front flip
     - Twist (button): the objects wind round at different speeds
   Debug: ?st=4 freezes the animation at second 4, ?ry=0.8 turns the scene.
   ========================================================================== */
(() => {
  'use strict';

  const roMount = document.getElementById('roasteryScene');
  const poMount = document.getElementById('pourScene');
  if (!roMount && !poMount) return;
  if (typeof THREE === 'undefined') {
    [roMount, poMount].forEach((m) => m && m.classList.add('no-webgl'));
    return;
  }

  /* ---------------------------------------------------------------- helpers */
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const easeBack = (t) => {
    const c1 = 1.1, c2 = c1 * 1.525;
    return t < 0.5
      ? (Math.pow(2 * t, 2) * ((c2 + 1) * 2 * t - c2)) / 2
      : (Math.pow(2 * t - 2, 2) * ((c2 + 1) * (t * 2 - 2) + c2) + 2) / 2;
  };
  const rng = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const qs = new URLSearchParams(location.search);
  const num = (k) => { const v = parseFloat(qs.get(k)); return Number.isFinite(v) ? v : null; };
  const ST = num('st');
  const RY = num('ry') || 0;
  const RX = num('rx') || 0;

  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const V2 = (x, y) => new THREE.Vector2(x, y);

  function canvasTex(w, h, draw, opts = {}) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 8;
    if (opts.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(opts.repeat[0], opts.repeat[1]); }
    return t;
  }

  function softSprite(stops) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    stops.forEach(([o, col]) => rg.addColorStop(o, col));
    g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
  }

  /* ----------------------------------------------------------- procedural textures */
  function woodTexture(w, h, o) {
    const rnd = rng(o.seed || 3);
    return canvasTex(w, h, (g) => {
      const planks = o.planks || 4, ph = h / planks;
      for (let p = 0; p < planks; p++) {
        const sh = 0.8 + rnd() * 0.32;
        g.fillStyle = `rgb(${(o.base[0] * sh) | 0},${(o.base[1] * sh) | 0},${(o.base[2] * sh) | 0})`;
        g.fillRect(0, p * ph, w, ph);
        for (let i = 0; i < 80; i++) {
          const y0 = p * ph + rnd() * ph, amp = 1 + rnd() * 5, fr = 0.002 + rnd() * 0.006, p0 = rnd() * 6;
          g.beginPath();
          for (let x = 0; x <= w; x += 16) {
            const y = y0 + Math.sin(x * fr + p0) * amp + Math.sin(x * fr * 3.1 + p0 * 2) * amp * 0.3;
            if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
          }
          const sf = o.soft ? 0.55 : 1;
          g.strokeStyle = rnd() > 0.45 ? `rgba(30,12,4,${(0.05 + rnd() * 0.17) * sf})` : `rgba(235,175,115,${(0.03 + rnd() * 0.08) * sf})`;
          g.lineWidth = (0.6 + rnd() * 2.2) * (o.soft ? 1.8 : 1); g.stroke();
        }
        if (rnd() > 0.5) {
          const kx = rnd() * w, ky = p * ph + ph * (0.3 + rnd() * 0.4);
          for (let k = 0; k < 7; k++) {
            g.beginPath(); g.ellipse(kx, ky, 10 + k * 6, 4 + k * 2.2, 0, 0, TAU);
            g.strokeStyle = `rgba(30,12,4,${0.22 - k * 0.025})`; g.lineWidth = 1.6; g.stroke();
          }
        }
        g.fillStyle = 'rgba(15,6,2,.75)'; g.fillRect(0, (p + 1) * ph - 3, w, 3);
      }
    }, { repeat: o.repeat });
  }

  function burlapTexture() {
    const rnd = rng(9);
    return canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = '#a98a5a'; g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 5) {
        g.fillStyle = `rgba(${rnd() > 0.5 ? '70,48,22' : '235,205,150'},${0.1 + rnd() * 0.22})`;
        g.fillRect(x, 0, 2.4, h);
      }
      for (let y = 0; y < h; y += 5) {
        g.fillStyle = `rgba(${rnd() > 0.5 ? '70,48,22' : '235,205,150'},${0.1 + rnd() * 0.22})`;
        g.fillRect(0, y, w, 2.4);
      }
      for (let i = 0; i < 160; i++) { // thick uneven threads
        g.strokeStyle = `rgba(60,38,16,${0.1 + rnd() * 0.2})`; g.lineWidth = 2 + rnd() * 2;
        g.beginPath();
        if (rnd() > 0.5) { const x = rnd() * w; g.moveTo(x, 0); g.lineTo(x + rnd() * 6, h); }
        else { const y = rnd() * h; g.moveTo(0, y); g.lineTo(w, y + rnd() * 6); }
        g.stroke();
      }
    }, { repeat: [2, 2] });
  }

  function chalkTexture() {
    const rnd = rng(21);
    return canvasTex(512, 640, (g, w, h) => {
      g.fillStyle = '#121212'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) {
        g.fillStyle = `rgba(255,255,255,${0.012 + rnd() * 0.02})`;
        g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 30 + rnd() * 120, 8 + rnd() * 30, rnd() * 3, 0, TAU); g.fill();
      }
      g.textAlign = 'center'; g.textBaseline = 'middle';
      const lines = ['GOOD', 'COFFEE', 'GOOD', 'DAY'];
      lines.forEach((t, i) => {
        const y = 120 + i * 130;
        g.font = `600 ${i === 1 ? 104 : 118}px Georgia, "Times New Roman", serif`;
        g.fillStyle = 'rgba(232,222,200,.82)';
        g.fillText(t, w / 2, y);
        g.strokeStyle = 'rgba(20,20,20,.55)'; g.lineWidth = 1.2; g.strokeText(t, w / 2, y);
      });
    });
  }

  function dialTexture() {
    return canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = '#0a0a0b'; g.fillRect(0, 0, w, h);
      g.translate(w / 2, h / 2);
      g.strokeStyle = '#d8d8d8'; g.fillStyle = '#e6e6e6';
      for (let i = 0; i <= 40; i++) {
        const a = Math.PI * 0.75 + (i / 40) * Math.PI * 1.5;
        const long = i % 4 === 0;
        g.lineWidth = long ? 4 : 2;
        g.beginPath(); g.moveTo(Math.cos(a) * 212, Math.sin(a) * 212); g.lineTo(Math.cos(a) * (long ? 184 : 196), Math.sin(a) * (long ? 184 : 196)); g.stroke();
      }
      g.font = '600 38px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (let n = 0; n <= 10; n += 2) {
        const a = Math.PI * 0.75 + (n / 10) * Math.PI * 1.5;
        g.fillText(String(n), Math.cos(a) * 150, Math.sin(a) * 150);
      }
      g.fillStyle = '#1a1a1c'; g.beginPath(); g.arc(0, 0, 36, 0, TAU); g.fill();
      g.strokeStyle = '#555'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 36, 0, TAU); g.stroke();
    });
  }

  function speckleTexture(seed, base, lightA, darkA) {
    const rnd = rng(seed);
    return canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = base; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 9000; i++) {
        const l = rnd() > 0.5;
        g.fillStyle = l ? `rgba(190,120,70,${lightA * rnd()})` : `rgba(20,8,2,${darkA * rnd()})`;
        g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3);
      }
    }, { repeat: [2, 2] });
  }

  function stripesTexture() {
    return canvasTex(512, 512, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.translate(w / 2, h / 2); g.rotate(-0.55);
      [[-330, 70], [-190, 38], [-60, 96], [90, 44], [210, 80], [340, 40]].forEach(([x, bw]) => {
        const gr = g.createLinearGradient(x - bw, 0, x + bw, 0);
        gr.addColorStop(0, 'rgba(255,205,140,0)'); gr.addColorStop(0.5, 'rgba(255,214,150,.85)'); gr.addColorStop(1, 'rgba(255,205,140,0)');
        g.fillStyle = gr; g.fillRect(x - bw, -600, bw * 2, 1200);
      });
    });
  }

  /* -------------------------------------------------------------- environment painters */
  function roasteryEnv(g) {
    const bg = g.createLinearGradient(0, 0, 0, 512);
    bg.addColorStop(0, '#6b5a48'); bg.addColorStop(0.5, '#4b3624'); bg.addColorStop(1, '#120a05');
    g.fillStyle = bg; g.fillRect(0, 0, 1024, 512);
    const glow = (x, y, r, col, a) => {
      const rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, col); rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = a; g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalAlpha = 1;
    };
    g.fillStyle = '#fff1dc'; g.globalAlpha = 0.95; g.fillRect(640, 90, 230, 100); g.globalAlpha = 1;
    g.fillStyle = '#ffe3b8'; g.globalAlpha = 0.8; g.fillRect(80, 70, 70, 190); g.fillRect(330, 100, 50, 150); g.globalAlpha = 1;
    glow(760, 140, 260, '#ffd9a0', 0.8);
    glow(220, 180, 160, '#ffb05a', 0.7);
    glow(500, 320, 120, '#ff9a46', 0.5);
  }
  function pourEnv(g) {
    const bg = g.createLinearGradient(0, 0, 0, 512);
    bg.addColorStop(0, '#3a1209'); bg.addColorStop(0.5, '#5a2410'); bg.addColorStop(1, '#1a0a05');
    g.fillStyle = bg; g.fillRect(0, 0, 1024, 512);
    [[60, 70], [230, 40], [420, 90], [620, 55], [760, 100], [930, 45]].forEach(([x, w]) => {
      const gr = g.createLinearGradient(x - w, 0, x + w, 0);
      gr.addColorStop(0, 'rgba(255,225,170,0)'); gr.addColorStop(0.5, 'rgba(255,238,205,1)'); gr.addColorStop(1, 'rgba(255,225,170,0)');
      g.fillStyle = gr; g.fillRect(x - w, 40, w * 2, 330);
    });
    const warm = g.createRadialGradient(512, 400, 0, 512, 400, 360);
    warm.addColorStop(0, 'rgba(255,170,90,.55)'); warm.addColorStop(1, 'rgba(255,170,90,0)');
    g.fillStyle = warm; g.fillRect(0, 150, 1024, 362);
  }

  /* ------------------------------------------------------------------ the stage */
  function makeStage(mount, cfg) {
    const canvas = mount.querySelector('canvas');
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (e) { mount.classList.add('no-webgl'); return null; }

    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = cfg.exposure || 1.1;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(cfg.fov, 0.8, 0.1, 80);
    camera.position.set(...cfg.cam);
    const lookAt = V3(...cfg.look);
    camera.lookAt(lookAt);

    const envC = document.createElement('canvas'); envC.width = 1024; envC.height = 512;
    cfg.env(envC.getContext('2d'));
    const envTex = new THREE.CanvasTexture(envC);
    envTex.mapping = THREE.EquirectangularReflectionMapping; envTex.encoding = THREE.sRGBEncoding;
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromEquirectangular(envTex).texture;
    envTex.dispose(); pmrem.dispose();

    const rig = new THREE.Group();
    rig.rotation.order = 'YXZ';
    scene.add(rig);

    const S = {
      mount, canvas, renderer, scene, camera, rig, lookAt, loop: cfg.loop || 12,
      time: 0, clock: 0, tweens: [], twist: [], busy: false,
      st: { ry: 0, rx: 0, vy: 0, vx: 0, flip: 0, spin: 0, twist: 0, hop: 0, dragging: false, idle: 0, lx: 0, ly: 0 }
    };
    S.tween = (dur, apply, done, fn = ease) => S.tweens.push({ t: 0, dur, apply, done, fn });
    S.addTwist = (o, k) => S.twist.push({ o, k, b: o.rotation.y });

    // --- interaction
    const st = S.st;
    mount.addEventListener('pointerdown', (e) => {
      st.dragging = true; st.lx = e.clientX; st.ly = e.clientY; st.vy = 0; st.vx = 0; st.idle = 0;
      mount.setPointerCapture && mount.setPointerCapture(e.pointerId);
      mount.classList.add('touched', 'grabbing');
    });
    mount.addEventListener('pointermove', (e) => {
      if (!st.dragging) return;
      const dx = e.clientX - st.lx, dy = e.clientY - st.ly;
      st.lx = e.clientX; st.ly = e.clientY;
      st.ry += dx * 0.0105;
      st.rx = clamp(st.rx + dy * 0.0065, -0.55, 0.95);
      st.vy = lerp(st.vy, dx * 0.0105 * 60, 0.5);
      st.vx = lerp(st.vx, dy * 0.0065 * 60, 0.5);
    });
    const release = () => { st.dragging = false; st.idle = 0; mount.classList.remove('grabbing'); };
    mount.addEventListener('pointerup', release);
    mount.addEventListener('pointercancel', release);

    S.flip = () => {
      if (S.busy) return; S.busy = true; mount.classList.add('touched');
      S.tween(1.9, (e, u) => { st.flip = e * TAU; st.hop = Math.sin(Math.PI * u) * 0.8; },
        () => { st.flip = 0; st.hop = 0; S.busy = false; }, easeBack);
      cfg.onFlip && cfg.onFlip(S);
    };
    S.doTwist = () => {
      if (S.busy) return; S.busy = true; mount.classList.add('touched');
      S.tween(2.8, (e, u) => { st.twist = Math.sin(Math.PI * u); st.spin = e * TAU; st.hop = Math.sin(Math.PI * u) * 0.35; },
        () => { st.twist = 0; st.spin = 0; st.hop = 0; S.busy = false; });
      cfg.onTwist && cfg.onTwist(S);
    };
    mount.addEventListener('dblclick', S.flip);
    const card = mount.closest('.reveal-img') || mount.parentElement;
    card.querySelectorAll('[data-act]').forEach((b) => {
      b.addEventListener('click', (e) => { e.stopPropagation(); (b.dataset.act === 'flip' ? S.flip : S.doTwist)(); });
      b.addEventListener('pointerdown', (e) => e.stopPropagation());
    });

    // --- size
    const resize = () => {
      const w = mount.clientWidth, h = mount.clientHeight;
      if (!w || !h) return;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.updateProjectionMatrix();
      cfg.onResize && cfg.onResize(camera.aspect, S);
    };
    new ResizeObserver(resize).observe(mount);
    resize();
    return S;
  }

  function run(S, update) {
    let last = performance.now(), running = false, visible = true, first = true;
    const st = S.st;
    const frame = (now) => {
      if (!visible || document.hidden) { running = false; return; }
      requestAnimationFrame(frame);
      const dt = Math.min((now - last) / 1000, 0.05); last = now;
      S.clock += dt;
      S.time = ST !== null ? ST : (S.time + dt) % S.loop;

      for (let i = S.tweens.length - 1; i >= 0; i--) {
        const tw = S.tweens[i]; tw.t += dt;
        const u = clamp(tw.t / tw.dur, 0, 1);
        tw.apply(tw.fn(u), u);
        if (u >= 1) { S.tweens.splice(i, 1); tw.done && tw.done(); }
      }
      if (!st.dragging) {
        st.ry += st.vy * dt; st.vy *= Math.pow(0.03, dt);
        st.rx += st.vx * dt; st.vx *= Math.pow(0.03, dt);
        st.idle += dt;
        if (st.idle > 2.2 && !S.tweens.length) {          // settle back to the front
          const k = 1 - Math.exp(-dt * 1.6);
          st.ry += (Math.round(st.ry / TAU) * TAU - st.ry) * k;
          st.rx += (0 - st.rx) * k;
        }
      }
      update(S.time, dt);
      S.twist.forEach(({ o, k, b }) => { o.rotation.y = b + st.twist * 1.6 * k; });
      S.rig.rotation.set(
        st.rx + st.flip + RX + Math.sin(S.clock * 0.37) * 0.015,
        st.ry + st.spin + RY + Math.sin(S.clock * 0.5) * 0.07, 0);
      S.rig.position.y = st.hop;
      S.renderer.render(S.scene, S.camera);
      if (first) { first = false; S.mount.classList.add('is-ready'); }
    };
    const start = () => { if (running) return; running = true; last = performance.now(); requestAnimationFrame(frame); };
    new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) start(); }).observe(S.mount);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) start(); });
    start();
  }

  /* ---------------------------------------------------------- shared object builders */
  const steelMat = (o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: 0xdfe2e5, metalness: 1, roughness: 0.2, envMapIntensity: 1.5, side: THREE.DoubleSide }, o));

  function slab(w, d, tex, extra = {}) {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.4, d),
      new THREE.MeshStandardMaterial(Object.assign({ map: tex, bumpMap: tex, bumpScale: 0.22, roughness: 0.6, metalness: 0, envMapIntensity: 0.6 }, extra))
    );
    m.position.y = -0.2; m.receiveShadow = true; m.castShadow = true;
    return m;
  }

  function beanGeometry() {
    const g = new THREE.SphereGeometry(0.5, 22, 16);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i) * 0.2, y = p.getY(i) * 0.1, z = p.getZ(i) * 0.13;
      if (y > 0) y -= 0.034 * Math.exp(-(z * z) / (2 * 0.011 * 0.011)) * (1 - clamp(Math.pow(x / 0.1, 2), 0, 1));
      p.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals();
    return g;
  }
  const BEAN_GEO = beanGeometry();
  const BEAN_MAT = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0.04, envMapIntensity: 0.9 });

  function beans(parent, count, seed, place, scale = 1) {
    const rnd = rng(seed);
    const mesh = new THREE.InstancedMesh(BEAN_GEO, BEAN_MAT, count);
    mesh.castShadow = true; mesh.receiveShadow = true;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      place(i, p, e, rnd);
      s.setScalar(scale * (0.88 + rnd() * 0.26));
      q.setFromEuler(e); m.compose(p, q, s);
      mesh.setMatrixAt(i, m);
      c.setHSL(0.05 + rnd() * 0.02, 0.55 + rnd() * 0.15, 0.03 + rnd() * 0.04);
      mesh.setColorAt(i, c);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    parent.add(mesh);
    return mesh;
  }

  function capsule(r, len, mat) {
    const g = new THREE.Group();
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 14), mat);
    const a = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), mat); a.position.y = len / 2;
    const b = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), mat); b.position.y = -len / 2;
    g.add(cyl, a, b);
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    return g;
  }

  // pulls the front of a lathe rim into a pointed pouring spout
  function spoutify(geo, rimY, reach) {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const ang = Math.atan2(z, x);
      if (Math.abs(ang) < 0.62 && y > rimY - 0.34) {
        const f = Math.pow(Math.cos((ang / 0.62) * Math.PI / 2), 2);
        const h = clamp((y - (rimY - 0.34)) / 0.34, 0, 1);
        x += f * h * reach; z *= 1 - 0.5 * f * h; y += f * h * 0.03;
        p.setXYZ(i, x, y, z);
      }
    }
    geo.computeVertexNormals();
  }

  function buildBokeh(scene, list, tex) {
    return list.map(([x, y, z, s, o, hex], i) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: hex, transparent: true, opacity: o, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
      sp.position.set(x, y, z); sp.scale.set(s, s, 1); sp.userData = { s, o, i };
      scene.add(sp); return sp;
    });
  }
  function pulseBokeh(list, t) {
    list.forEach((b) => {
      const { s, o, i } = b.userData;
      const k = 1 + Math.sin(t * 0.5 + i) * 0.05;
      b.scale.set(s * k, s * k, 1);
      b.material.opacity = o * (0.85 + Math.sin(t * 0.7 + i * 2) * 0.15);
    });
  }

  /* ======================================================================
     SCENE 1 — the roastery
     ====================================================================== */
  function buildRoastery(mount) {
    const S = makeStage(mount, {
      fov: 36, cam: [0.5, 4.7, 9.6], look: [0.3, 1.75, 0.1], env: roasteryEnv, exposure: 0.95, loop: 12
    });
    if (!S) return;
    const { scene, rig } = S;
    const rnd = rng(5);

    // lights
    const key = new THREE.DirectionalLight(0xffd3a0, 2.1);
    key.position.set(4, 7.5, 5); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 0.5, far: 20 });
    key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03;
    scene.add(key);
    const warm = new THREE.PointLight(0xff9a50, 1.3, 10); warm.position.set(-0.6, 3.2, 3.2); scene.add(warm);
    const rim = new THREE.DirectionalLight(0x86a2c0, 0.7); rim.position.set(-5, 4, -5); scene.add(rim);
    scene.add(new THREE.HemisphereLight(0xffe2c0, 0x120a05, 0.35));

    // table slab
    const wood = woodTexture(1024, 1024, { base: [78, 46, 24], seed: 4, planks: 5, repeat: [1, 1] });
    rig.add(slab(5.8, 4.8, wood, { roughness: 0.62 }));

    // ---- bowl + dark plate (+ ground coffee mound)
    const bowlG = new THREE.Group(); bowlG.position.set(0.05, 0, 0.2); rig.add(bowlG);
    const plate = new THREE.Mesh(
      new THREE.LatheGeometry(new THREE.SplineCurve([V2(0, 0), V2(1.2, 0), V2(1.3, 0.04), V2(1.28, 0.1), V2(1.1, 0.12), V2(0, 0.12)]).getPoints(40), 64),
      new THREE.MeshStandardMaterial({ color: 0x17120f, roughness: 0.5, metalness: 0.2, envMapIntensity: 0.9, side: THREE.DoubleSide }));
    plate.castShadow = plate.receiveShadow = true; bowlG.add(plate);
    const bowl = new THREE.Mesh(
      new THREE.LatheGeometry(new THREE.SplineCurve([
        V2(0, 0.12), V2(0.5, 0.12), V2(0.72, 0.22), V2(0.88, 0.62), V2(0.94, 1.02), V2(0.96, 1.08), V2(0.91, 1.1), V2(0.85, 1.02),
        V2(0.8, 0.64), V2(0.62, 0.34), V2(0, 0.3)]).getPoints(90), 80),
      new THREE.MeshPhysicalMaterial({ color: 0x060607, roughness: 0.4, metalness: 0.12, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 0.8, side: THREE.DoubleSide }));
    bowl.castShadow = bowl.receiveShadow = true; bowlG.add(bowl);

    const moundTex = speckleTexture(31, '#4a2412', 0.5, 0.7);
    const moundGeo = new THREE.SphereGeometry(0.7, 56, 28, 0, TAU, 0, Math.PI / 2);
    (function lumpy() {
      const p = moundGeo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const n = Math.sin(x * 9 + z * 4) * 0.018 + Math.sin(z * 11 - x * 3) * 0.016 + Math.sin(x * 21 + z * 17) * 0.008;
        const k = 1 + n * (y > 0.02 ? 1 : 0);
        p.setXYZ(i, x * k, y * k, z * k);
      }
      moundGeo.computeVertexNormals();
    })();
    const mound = new THREE.Mesh(moundGeo, new THREE.MeshStandardMaterial({ map: moundTex, bumpMap: moundTex, bumpScale: 3, color: 0xffffff, roughness: 1, metalness: 0 }));
    mound.position.y = 0.3; mound.castShadow = mound.receiveShadow = true;
    bowlG.add(mound);

    // ---- grinder
    const grinder = new THREE.Group(); rig.add(grinder);
    const plastic = new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.5, metalness: 0.2, envMapIntensity: 0.55 });
    const B = V3(1.55, 0, -1.35);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.14, 2.9, 56), plastic);
    body.position.set(B.x, 1.45, B.z); body.castShadow = body.receiveShadow = true; grinder.add(body);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.13, 1.13, 0.32, 56), steelMat({ roughness: 0.16 }));
    ring.position.set(B.x, 3.05, B.z); ring.castShadow = true; grinder.add(ring);
    const hopper = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.06, 1.35, 56),
      new THREE.MeshPhysicalMaterial({ color: 0x040405, roughness: 0.25, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.14, envMapIntensity: 0.8 }));
    hopper.position.set(B.x, 3.87, B.z); hopper.castShadow = true; grinder.add(hopper);

    // chute (steel tube) pointing down-left over the bowl
    const MOUTH = V3(0.12, 2.25, 0.05);
    const D = V3(0.74, 0.5, -0.45).normalize();
    const CHUTE_LEN = 1.25;
    const chute = new THREE.Group();
    chute.position.copy(MOUTH).addScaledVector(D, CHUTE_LEN / 2);
    chute.quaternion.setFromUnitVectors(V3(0, 1, 0), D);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.25, CHUTE_LEN, 32, 1, true), steelMat({ roughness: 0.15 }));
    tube.castShadow = true; chute.add(tube);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.028, 10, 36), steelMat({ roughness: 0.12 }));
    lip.rotation.x = Math.PI / 2; lip.position.y = -CHUTE_LEN / 2; chute.add(lip);
    const fill = new THREE.Mesh(new THREE.CircleGeometry(0.245, 28), new THREE.MeshStandardMaterial({ color: 0x3a1b0b, roughness: 1, side: THREE.DoubleSide }));
    fill.rotation.x = Math.PI / 2; fill.position.y = -CHUTE_LEN / 2 + 0.07; chute.add(fill);
    grinder.add(chute);

    // dial on the front-right face
    const az = 0.52;
    const dialG = new THREE.Group();
    dialG.position.set(B.x + Math.sin(az) * 1.1, 1.3, B.z + Math.cos(az) * 1.1);
    dialG.lookAt(dialG.position.clone().add(V3(Math.sin(az), 0, Math.cos(az))));
    const dialTex = dialTexture();
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.14, 56),
      [new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.4, metalness: 0.4 }),
       new THREE.MeshStandardMaterial({ map: dialTex, roughness: 0.3, metalness: 0.2, envMapIntensity: 1.1 }),
       new THREE.MeshStandardMaterial({ color: 0x0b0b0c })]);
    dial.rotation.x = Math.PI / 2; dial.castShadow = true; dialG.add(dial);
    const dialRing = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.05, 16, 56), steelMat({ roughness: 0.18 }));
    dialRing.position.z = 0.05; dialG.add(dialRing);
    const tri = new THREE.Mesh(new THREE.ShapeGeometry((() => { const s = new THREE.Shape(); s.moveTo(-0.1, 0.07); s.lineTo(0.1, 0.07); s.lineTo(0, -0.07); s.closePath(); return s; })()),
      new THREE.MeshBasicMaterial({ color: 0xcfcfcf }));
    tri.position.set(-0.15, 0.95, 0.03); dialG.add(tri);
    grinder.add(dialG);

    // ---- ground coffee falling from the chute
    const N = 1100;
    const pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), col = new Float32Array(N * 3);
    const g0 = 2.7;
    const moundTop = (x, z, g) => {
      const dx = x - bowlG.position.x, dz = z - bowlG.position.z;
      const R = 0.7 * (0.55 + 0.45 * g);
      const r2 = (dx * dx + dz * dz) / (R * R);
      return 0.3 + (r2 < 1 ? 0.55 * (0.15 + 0.85 * g) * Math.sqrt(1 - r2) : 0);
    };
    function spawn(i, anywhere) {
      const a = rnd() * TAU, r = Math.sqrt(rnd()) * 0.2;
      const drop = anywhere ? rnd() * (MOUTH.y - 0.45) : 0;
      const spread = 1 + drop * 0.35;
      pos[i * 3] = MOUTH.x + Math.cos(a) * r * 0.55 * spread - drop * 0.02;
      pos[i * 3 + 1] = MOUTH.y - 0.04 - drop;
      pos[i * 3 + 2] = MOUTH.z + Math.sin(a) * r * 0.55 * spread + drop * 0.015;
      vel[i * 3] = (rnd() - 0.5) * 0.16 - 0.05;
      vel[i * 3 + 1] = -0.2 - rnd() * 0.3 - Math.sqrt(2 * g0 * drop) * 0.9;
      vel[i * 3 + 2] = (rnd() - 0.5) * 0.12 + 0.03;
      const lit = rnd() > 0.85;
      col[i * 3] = lit ? 0.62 : 0.3 + rnd() * 0.12;
      col[i * 3 + 1] = lit ? 0.36 : 0.15 + rnd() * 0.05;
      col[i * 3 + 2] = lit ? 0.2 : 0.07;
    }
    for (let i = 0; i < N; i++) spawn(i, true);
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    pGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const dot = softSprite([[0, 'rgba(255,255,255,1)'], [0.6, 'rgba(255,255,255,.85)'], [1, 'rgba(255,255,255,0)']]);
    const dust = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 0.05, map: dot, vertexColors: true, transparent: true, depthWrite: false, alphaTest: 0.02, sizeAttenuation: true }));
    dust.frustumCulled = false;
    rig.add(dust);

    // ---- burlap sack of beans (left)
    const sackG = new THREE.Group(); sackG.position.set(-1.95, 0.62, 0.45); sackG.rotation.set(0, -0.62, 0.1); rig.add(sackG);
    const sackGeo = new THREE.SphereGeometry(1, 48, 32, 0, TAU, 0.72, Math.PI - 0.72);
    sackGeo.rotateZ(-Math.PI / 2);
    sackGeo.scale(1.3, 0.78, 0.86);
    (function wrinkle() {
      const p = sackGeo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const w = 1 + Math.sin(x * 5 + y * 7) * 0.035 + Math.sin(z * 9 - x * 4) * 0.03 + Math.sin(y * 13 + z * 5) * 0.015;
        p.setXYZ(i, x, y * w, z * w);
      }
      sackGeo.computeVertexNormals();
    })();
    const burlap = burlapTexture();
    const sack = new THREE.Mesh(sackGeo, new THREE.MeshStandardMaterial({ map: burlap, bumpMap: burlap, bumpScale: 1.2, roughness: 1, side: THREE.DoubleSide }));
    sack.castShadow = sack.receiveShadow = true; sackG.add(sack);
    const mouthX = Math.cos(0.72) * 1.3;
    const roll = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.12, 14, 40), sack.material);
    roll.rotation.y = Math.PI / 2; roll.position.x = mouthX; roll.scale.set(1, 0.9, 1.05); roll.castShadow = true; sackG.add(roll);
    beans(sackG, 90, 61, (i, p, e, r) => {
      const a = r() * TAU, rr = Math.sqrt(r()) * 0.5;
      p.set(mouthX - 0.18 + r() * 0.5 + (1 - rr * 1.6) * 0.12, Math.cos(a) * rr * 0.82, Math.sin(a) * rr);
      e.set(r() * TAU, r() * TAU, r() * TAU);
    });
    // spill on the table
    const spill = new THREE.Group(); rig.add(spill);
    beans(spill, 190, 77, (i, p, e, r) => {
      const a = r() * TAU, rr = Math.pow(r(), 0.6) * 1.35;
      const cx = -1.0 + Math.cos(a) * rr * 1.15, cz = 1.55 + Math.sin(a) * rr * 0.8;
      const h = 0.07 + Math.max(0, 1 - rr / 1.3) * 0.2 * r() + r() * 0.03;
      p.set(cx, h, cz);
      e.set((r() - 0.5) * 0.7, r() * TAU, (r() - 0.5) * 0.7);
    });
    beans(rig, 7, 15, (i, p, e, r) => { p.set(0.9 + r() * 1.4, 0.07, 0.6 + r() * 1.0); e.set(0, r() * TAU, 0); });

    // ---- steel scoop of beans (front right)
    const scoopG = new THREE.Group(); scoopG.position.set(1.35, 0.48, 1.55); scoopG.rotation.set(0, 0.55, 0.1); rig.add(scoopG);
    const scoopMat = steelMat({ color: 0x8b8e92, roughness: 0.28 });
    const scoopBowl = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 20, 0, TAU, Math.PI / 2, Math.PI / 2), scoopMat);
    scoopBowl.scale.set(1.1, 0.5, 0.62); scoopBowl.castShadow = scoopBowl.receiveShadow = true; scoopG.add(scoopBowl);
    const scoopRim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 10, 56), scoopMat);
    scoopRim.rotation.x = Math.PI / 2; scoopRim.scale.set(1.1, 0.62, 1); scoopG.add(scoopRim);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.065, 1.3, 14), scoopMat);
    handle.rotation.z = -1.25; handle.position.set(1.65, 0.3, 0); handle.castShadow = true; scoopG.add(handle);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), scoopMat); knob.position.set(2.25, 0.5, 0); scoopG.add(knob);
    beans(scoopG, 50, 91, (i, p, e, r) => {
      const x = (r() * 2 - 1) * 0.92, z = (r() * 2 - 1) * 0.5;
      const edge = 1 - clamp((x * x) / (1.1 * 1.1) + (z * z) / (0.62 * 0.62), 0, 1);
      p.set(x, -0.04 + edge * 0.34 * (0.5 + r() * 0.6), z);
      e.set((r() - 0.5) * 0.9, r() * TAU, (r() - 0.5) * 0.9);
    });

    // ---- chalkboard sign (back left)
    const signG = new THREE.Group(); signG.position.set(-1.9, 0, -1.5); rig.add(signG);
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x4a2c16, roughness: 0.65 });
    const chalk = chalkTexture();
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.95, 0.1),
      [frameMat, frameMat, frameMat, frameMat, new THREE.MeshStandardMaterial({ map: chalk, roughness: 0.9, metalness: 0 }), frameMat]);
    board.position.y = 1.08; board.rotation.x = -0.1; board.castShadow = board.receiveShadow = true; signG.add(board);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.64, 2.08, 0.08), frameMat);
    frame.position.set(0, 1.08, -0.02); frame.rotation.x = -0.1; frame.castShadow = true; signG.add(frame);

    // ---- glass jar of beans + cork lid
    const jarG = new THREE.Group(); jarG.position.set(-0.2, 0, -1.6); rig.add(jarG);
    const jarGlass = new THREE.Mesh(
      new THREE.LatheGeometry(new THREE.SplineCurve([V2(0, 0.02), V2(0.38, 0.02), V2(0.44, 0.1), V2(0.46, 0.7), V2(0.42, 1.0), V2(0.3, 1.16), V2(0.28, 1.3), V2(0.28, 1.4)]).getPoints(40), 40),
      new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.2, roughness: 0.03, clearcoat: 1, envMapIntensity: 2, side: THREE.DoubleSide, depthWrite: false }));
    jarGlass.renderOrder = 3; jarG.add(jarGlass);
    const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.31, 0.3, 32), new THREE.MeshStandardMaterial({ color: 0xb98550, roughness: 0.85 }));
    cork.position.y = 1.5; cork.castShadow = true; jarG.add(cork);
    beans(jarG, 60, 41, (i, p, e, r) => {
      const a = r() * TAU, rr = Math.sqrt(r()) * 0.34;
      p.set(Math.cos(a) * rr, 0.14 + r() * 0.75, Math.sin(a) * rr);
      e.set(r() * TAU, r() * TAU, r() * TAU);
    }, 0.85);

    // ---- a sprig of green behind the sign
    const plantG = new THREE.Group(); plantG.position.set(-2.55, 2.35, -1.75); rig.add(plantG);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x2c6a1c, roughness: 0.7, emissive: 0x000000, side: THREE.DoubleSide });
    const stemCurve = new THREE.CatmullRomCurve3([V3(0, -0.4, 0), V3(0.15, 0, 0.1), V3(0.45, 0.35, 0.15), V3(0.85, 0.5, 0.1)]);
    plantG.add(new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 16, 0.025, 6, false), new THREE.MeshStandardMaterial({ color: 0x3f6b24, roughness: 0.7 })));
    for (let i = 0; i < 9; i++) {
      const t = i / 8, pt = stemCurve.getPoint(t);
      [-1, 1].forEach((side) => {
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), leafMat);
        leaf.scale.set(0.26 - t * 0.06, 0.035, 0.12);
        leaf.position.copy(pt).add(V3(side * 0.18, 0.04, side * 0.04));
        leaf.rotation.set(rnd() * 0.5, side * 0.6 + rnd() * 0.5, side * 0.45);
        leaf.castShadow = true; plantG.add(leaf);
      });
    }

    // ---- bokeh
    const bokehTex = softSprite([[0, 'rgba(255,205,125,.5)'], [0.78, 'rgba(255,190,100,.7)'], [0.92, 'rgba(255,228,175,.95)'], [1, 'rgba(255,200,120,0)']]);
    const bokeh = buildBokeh(scene, [
      [-3.2, 4.6, -5, 1.4, 0.45, 0xffa23e], [-1.6, 5.2, -5.5, 1.0, 0.35, 0xffcf8a], [0.4, 4.9, -5, 0.8, 0.3, 0xffa23e],
      [-3.8, 3.2, -5, 0.9, 0.3, 0xffb55a], [3.4, 5.4, -5.5, 1.1, 0.25, 0xffcf8a], [-0.8, 3.9, -5.5, 0.6, 0.25, 0xffa23e]
    ], bokehTex);

    // twist: objects wind round at different speeds
    S.addTwist(sackG, 1.1); S.addTwist(signG, -1.3); S.addTwist(scoopG, 1.8);
    S.addTwist(jarG, -1.0); S.addTwist(plantG, 2.0); S.addTwist(bowlG, 0.6);

    // ---- animation
    const mp = mound.position;
    run(S, (t, dt) => {
      const flowing = t > 0.2 && t < 10;
      const g = t < 10 ? clamp(t / 10, 0, 1) : clamp(1 - (t - 10) / 1.6, 0, 1);
      const gE = easeOut(g);
      mound.scale.set(0.55 + 0.45 * gE, 0.15 + 0.85 * gE, 0.55 + 0.45 * gE);
      mound.visible = gE > 0.02;

      const bx = bowlG.position.x, bz = bowlG.position.z;
      for (let i = 0; i < N; i++) {
        const k = i * 3;
        vel[k + 1] -= g0 * dt;
        vel[k] *= 0.995;
        pos[k] += vel[k] * dt; pos[k + 1] += vel[k + 1] * dt; pos[k + 2] += vel[k + 2] * dt;
        const floor = moundTop(pos[k], pos[k + 2], gE);
        if (pos[k + 1] < floor) {
          if (flowing) spawn(i, false);
          else { pos[k + 1] = -40; vel[k + 1] = 0; }
        }
      }
      pGeo.attributes.position.needsUpdate = true;
      pulseBokeh(bokeh, S.clock);
    });
  }

  /* ======================================================================
     SCENE 2 — the iced latte pour
     ====================================================================== */
  function buildPour(mount) {
    const S = makeStage(mount, {
      fov: 35, cam: [0.3, 3.6, 10.0], look: [0.5, 2.75, 0], env: pourEnv, exposure: 1.1, loop: 14,
      onTwist: (st) => { swirlBoost = 1; },
      onResize: (a, S) => {
        const wide = Math.max(0, a - 1);
        const shift = wide * 2.0;                       // slide the scene right, leaving room for the ESPRESSO text
        S.camera.position.set(0.3 - shift, 3.7, 10.0 + wide * 2.0);
        S.lookAt.set(0.5 - shift, 2.7, 0);
        S.camera.lookAt(S.lookAt);
      }
    });
    if (!S) return;
    const { scene, rig } = S;
    let swirlBoost = 0;
    const rnd = rng(8);

    // low warm sun from the left
    const sun = new THREE.DirectionalLight(0xffc27a, 3.2);
    sun.position.set(-6, 3.4, 3.4); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 0.5, far: 22 });
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 4;
    scene.add(sun);
    const back = new THREE.DirectionalLight(0xffe0bd, 1.7); back.position.set(5, 5.5, -3.5); scene.add(back);
    const fillL = new THREE.PointLight(0xff8a45, 1.0, 10); fillL.position.set(2.6, 2.4, 3.4); scene.add(fillL);
    scene.add(new THREE.HemisphereLight(0xffd7b0, 0x20080a, 0.3));

    // table slab + sunlit stripes
    const wood = woodTexture(1024, 1024, { base: [66, 33, 15], seed: 12, planks: 4, repeat: [1, 1], soft: true });
    rig.add(slab(5.4, 4.4, wood, { roughness: 0.5, envMapIntensity: 0.8, bumpScale: 0.04 }));
    const stripes = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 4.4),
      new THREE.MeshBasicMaterial({ map: stripesTexture(), transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false }));
    stripes.rotation.x = -Math.PI / 2; stripes.position.y = 0.004; rig.add(stripes);

    // ---- the glass
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff, transparent: true, opacity: 0.17, roughness: 0.02, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02,
      envMapIntensity: 2.6, side: THREE.DoubleSide, depthWrite: false
    });
    const glassG = new THREE.Group(); rig.add(glassG);
    const glass = new THREE.Mesh(
      new THREE.LatheGeometry(new THREE.SplineCurve([
        V2(0, 0.02), V2(0.7, 0.02), V2(0.77, 0.1), V2(0.85, 0.6), V2(0.9, 1.6), V2(0.92, 2.6), V2(0.91, 2.78), V2(0.87, 2.8),
        V2(0.85, 2.74), V2(0.83, 1.6), V2(0.76, 0.7), V2(0.62, 0.32), V2(0, 0.28)]).getPoints(120), 96), glassMat);
    glass.renderOrder = 4; glassG.add(glass);

    // marbled milk + espresso (shader)
    const LIQ_BOTTOM = 0.32, LIQ_TOP = 2.42;
    const liqU = { uT: { value: 0 }, uSwirl: { value: 1 }, uPour: { value: 0 }, uWash: { value: 0 }, uBottom: { value: LIQ_BOTTOM }, uTop: { value: LIQ_TOP } };
    const liquid = new THREE.Mesh(
      new THREE.LatheGeometry(new THREE.SplineCurve([
        V2(0, LIQ_BOTTOM), V2(0.5, LIQ_BOTTOM), V2(0.64, 0.55), V2(0.74, 0.9), V2(0.79, 1.6), V2(0.8, LIQ_TOP), V2(0.4, LIQ_TOP), V2(0, LIQ_TOP)]).getPoints(80), 96),
      new THREE.ShaderMaterial({
        uniforms: liqU,
        vertexShader: `
          varying vec3 vP; varying vec3 vN; varying vec3 vV;
          void main(){ vP = position; vN = normalize(normalMatrix * normal);
            vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `
          uniform float uT, uSwirl, uPour, uWash, uBottom, uTop;
          varying vec3 vP; varying vec3 vN; varying vec3 vV;
          float hash(vec3 p){ p = fract(p * 0.3183099 + .1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
          float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                       mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
          float fbm(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++){ s += a * noise(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= .5; } return s; }
          void main(){
            float yN = clamp((vP.y - uBottom) / (uTop - uBottom), 0., 1.);
            vec3 p = vec3(vP.x * 1.35, vP.y * 0.85, vP.z * 1.35);
            float t = uT * .11;
            vec3 q = vec3(fbm(p * 1.3 + vec3(0., t, 0.)), fbm(p * 1.3 + vec3(5.2, 1.3 - t, 2.8)), fbm(p * 1.3 + vec3(1.7, t * .7, 9.2)));
            float v = fbm(p * 1.7 + (2.2 + uSwirl * 2.4) * q);
            float front = mix(1.05, -0.05, uPour);
            float allowed = smoothstep(front - .2, front + .05, yN);
            float c = smoothstep(.34, .6, v + (yN - .5) * .8) * allowed;
            float core = smoothstep(.64, .86, v + (yN - .42) * .85) * allowed;
            vec3 milk = vec3(.97, .93, .86), caramel = vec3(.74, .43, .2), coffee = vec3(.13, .05, .03);
            vec3 col = mix(milk, caramel, c);
            col = mix(col, coffee, core);
            col = mix(col, milk * .98, uWash);
            vec3 N = normalize(vN), V = normalize(vV), L = normalize(vec3(-.55, .65, .6));
            float ndl = dot(N, L) * .5 + .5;
            float fres = pow(1. - max(dot(N, V), 0.), 2.4);
            col *= (.66 + .5 * ndl);
            col += fres * vec3(.40, .28, .18) * .5;
            col += pow(max(dot(reflect(-L, N), V), 0.), 36.) * .22;
            col = pow(col, vec3(2.2));
            gl_FragColor = vec4(col, 1.0);
            #include <tonemapping_fragment>
            #include <encodings_fragment>
          }`
      }));
    liquid.castShadow = true; liquid.renderOrder = 1; glassG.add(liquid);

    // ice cubes (rounded, slightly irregular)
    function iceGeo(size, r, seed) {
      const rr = rng(seed), a = size / 2 - r;
      const g = new THREE.BoxGeometry(size, size, size, 8, 8, 8);
      const p = g.attributes.position, v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) {
        v.set(p.getX(i), p.getY(i), p.getZ(i));
        const c = V3(clamp(v.x, -a, a), clamp(v.y, -a, a), clamp(v.z, -a, a));
        const n = v.clone().sub(c).normalize();
        v.copy(c).addScaledVector(n, r);
        v.multiplyScalar(1 + Math.sin(v.x * 7 + seed) * 0.03 + Math.sin(v.y * 9 + v.z * 5) * 0.025);
        p.setXYZ(i, v.x, v.y, v.z);
      }
      g.computeVertexNormals(); return g;
    }
    const iceMat = new THREE.MeshPhysicalMaterial({
      color: 0xe4f3ff, transparent: true, opacity: 0.42, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05,
      envMapIntensity: 2.2, side: THREE.DoubleSide, depthWrite: false
    });
    const iceG = new THREE.Group(); glassG.add(iceG);
    const ice = [
      [-0.32, 2.72, 0.12, 0.62], [0.34, 2.78, -0.2, 0.58], [0.02, 3.0, 0.3, 0.52], [-0.38, 2.0, -0.12, 0.6], [0.3, 2.22, 0.3, 0.55], [0.1, 1.7, -0.25, 0.5]
    ].map(([x, y, z, s], i) => {
      const m = new THREE.Mesh(iceGeo(s, 0.07, i + 3), iceMat);
      m.position.set(x, y, z); m.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
      m.renderOrder = 3; m.userData = { x, y, z, i }; iceG.add(m); return m;
    });

    // condensation droplets
    const dropGeo = new THREE.SphereGeometry(1, 10, 8);
    const dropMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, roughness: 0, clearcoat: 1, envMapIntensity: 3, depthWrite: false });
    const drops = new THREE.InstancedMesh(dropGeo, dropMat, 48);
    const dm = new THREE.Matrix4(), dq = new THREE.Quaternion(), dp = new THREE.Vector3(), ds = new THREE.Vector3();
    for (let i = 0; i < 48; i++) {
      const a = rnd() * TAU, y = 0.5 + rnd() * 2.0, rr = 0.8 + (y / 2.7) * 0.11 + 0.01;
      const s = 0.016 + Math.pow(rnd(), 2) * 0.035;
      dp.set(Math.cos(a) * rr, y, Math.sin(a) * rr);
      ds.set(s, s * 1.35, s);
      dq.setFromAxisAngle(V3(0, 1, 0), -a);
      dm.compose(dp, dq, ds); drops.setMatrixAt(i, dm);
    }
    drops.renderOrder = 5; glassG.add(drops);

    // ---- the little glass jug with the espresso + gloved hand
    const jugPivot = new THREE.Group(); rig.add(jugPivot);
    const jugBody = new THREE.Group(); jugPivot.add(jugBody);
    const JUG_RIM = 0.9;
    const jugOuter = new THREE.LatheGeometry(new THREE.SplineCurve([V2(0, 0), V2(0.34, 0), V2(0.41, 0.08), V2(0.47, 0.5), V2(0.5, 0.88), V2(0.51, 0.9), V2(0.48, 0.9), V2(0.46, 0.84)]).getPoints(50), 56);
    const jugInner = new THREE.LatheGeometry(new THREE.SplineCurve([V2(0.46, 0.84), V2(0.48, 0.5), V2(0.4, 0.14), V2(0.3, 0.07), V2(0, 0.07)]).getPoints(40), 56);
    spoutify(jugOuter, JUG_RIM, 0.3);
    const jugGlass = new THREE.Mesh(jugOuter, new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, roughness: 0.02, clearcoat: 1, envMapIntensity: 2.4, side: THREE.DoubleSide, depthWrite: false }));
    jugGlass.renderOrder = 6; jugGlass.castShadow = false;
    const jugCoffee = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.36, 0.52, 36),
      new THREE.MeshStandardMaterial({ color: 0x1a0903, roughness: 0.15, metalness: 0, emissive: 0x050201, envMapIntensity: 0.35 }));
    jugCoffee.position.set(0, 0.34, 0);
    const jugFoam = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, 0.05, 36), new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.7 }));
    jugFoam.position.set(0, 0.6, 0);
    const jugHandle = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.04, 12, 28, Math.PI), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, roughness: 0.02, clearcoat: 1, envMapIntensity: 2.4 }));
    jugHandle.rotation.z = Math.PI / 2; jugHandle.position.set(-0.5, 0.5, 0); jugHandle.renderOrder = 6;
    jugBody.add(jugCoffee, jugFoam, jugGlass, jugHandle);
    // black nitrile glove
    const gloveMat = new THREE.MeshStandardMaterial({ color: 0x060607, roughness: 0.55, metalness: 0.05, envMapIntensity: 0.9 });
    const hand = new THREE.Group(); hand.scale.setScalar(1.15); jugBody.add(hand);
    const palm = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), gloveMat);
    palm.scale.set(0.3, 0.26, 0.23); palm.position.set(-0.95, 0.82, -0.05); palm.castShadow = true; hand.add(palm);
    for (let i = 0; i < 4; i++) {
      const f = capsule(0.062, 0.34 + (i === 1 ? 0.04 : 0), gloveMat);
      f.rotation.x = Math.PI / 2; f.position.set(-0.74 - (i % 2) * 0.02, 0.28 + i * 0.145, 0.12);
      hand.add(f);
    }
    const thumb = capsule(0.07, 0.3, gloveMat); thumb.rotation.set(0.4, 0, 0.9); thumb.position.set(-0.7, 0.88, 0.2); hand.add(thumb);
    const wrist = capsule(0.16, 1.7, gloveMat);
    wrist.position.set(-1.35, 1.55, -0.1); wrist.rotation.z = 0.5; hand.add(wrist);
    const JUG_S = 1.3;
    jugBody.scale.setScalar(JUG_S);
    jugBody.position.set(-0.8 * JUG_S, -JUG_RIM * JUG_S, 0);      // spout tip at the pivot origin

    // milk/espresso stream
    const RS = 14, HS = 28;
    const streamGeo = new THREE.CylinderGeometry(1, 1, 1, RS, HS, true);
    const stream = new THREE.Mesh(streamGeo, new THREE.MeshPhysicalMaterial({ color: 0x2a0f05, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.6, emissive: 0x160703, side: THREE.DoubleSide }));
    stream.frustumCulled = false; stream.renderOrder = 2; scene.add(stream);
    const splash = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.065, 40), new THREE.MeshBasicMaterial({ color: 0xffe2b8, transparent: true, opacity: 0, depthWrite: false }));
    splash.rotation.x = -Math.PI / 2; splash.renderOrder = 7; rig.add(splash);

    function updateStream(sx, sy, sz, ix, iy, iz, w, time) {
      stream.visible = w > 0.03; if (!stream.visible) return;
      const pos = streamGeo.attributes.position, len = sy - iy;
      for (let j = 0; j <= HS; j++) {
        const t = j / HS;
        const cx = sx + (ix - sx) * Math.pow(t, 1.5) + Math.sin(t * 12 - time * 8) * 0.007 * t;
        const cz = sz + (iz - sz) * t;
        const cy = sy - t * len;
        const r = (0.034 * (1 - 0.3 * t) + Math.sin(t * 28 - time * 18) * 0.002) * w;
        for (let i = 0; i <= RS; i++) {
          const th = (i / RS) * TAU;
          pos.setXYZ(j * (RS + 1) + i, cx + r * Math.sin(th), cy, cz + r * Math.cos(th));
        }
      }
      pos.needsUpdate = true; streamGeo.computeVertexNormals();
    }
    stream.parent.remove(stream); rig.add(stream);   // lives in the rig so it turns with the scene

    // the soft bokeh behind
    const bokehTex = softSprite([[0, 'rgba(255,190,110,.45)'], [0.8, 'rgba(255,170,90,.55)'], [0.93, 'rgba(255,215,150,.85)'], [1, 'rgba(255,180,100,0)']]);
    const bokeh = buildBokeh(scene, [
      [-3.4, 4.2, -5, 1.2, 0.18, 0xff8a3a], [3.6, 2.8, -5, 1.0, 0.14, 0xffb060], [-2.8, 1.2, -5, 0.8, 0.12, 0xff9a4a]
    ], bokehTex);

    // twist: inner layers wind at different speeds
    S.addTwist(liquid, 1.3); S.addTwist(iceG, 2.4); S.addTwist(glassG, 0.4);

    // ---- animation timeline (14s loop)
    run(S, (t, dt) => {
      const enter = ease(clamp(t / 1.4, 0, 1));
      const exit = ease(clamp((t - 9.0) / 1.5, 0, 1));
      const width = clamp((t - 1.35) / 0.4, 0, 1) * (1 - clamp((t - 8.6) / 0.4, 0, 1));
      const pourP = t < 13.2 ? ease(clamp((t - 1.6) / 7.6, 0, 1)) : 0;
      const wash = t < 12.4 ? 0 : (t < 13.2 ? (t - 12.4) / 0.8 : 1 - clamp((t - 13.2) / 0.8, 0, 1));
      swirlBoost = Math.max(0, swirlBoost - dt * 0.35);

      const tilt = lerp(lerp(0.12, 0.98, enter), 0.1, exit);
      const wig = Math.sin(t * 7) * 0.025 * width;
      const px = 0.34 + wig + 2.3 * (1 - enter) + 2.4 * exit;
      const py = 3.7 + 1.5 * (1 - enter) + 1.9 * exit;
      jugPivot.position.set(px, py, 0.02);
      jugPivot.rotation.set(0, Math.PI, -tilt);

      const ix = 0.12 + wig, iy = 2.62, iz = 0.04;
      updateStream(px, py, 0.02, ix, iy, iz, width, S.clock);

      splash.position.set(ix, LIQ_TOP + 0.01, iz);
      const ph = (S.clock * 1.5) % 1;
      splash.scale.setScalar(0.5 + ph * 3.2);
      splash.material.opacity = (1 - ph) * 0.35 * width;
      splash.visible = width > 0.05;

      liqU.uT.value = S.clock;
      liqU.uPour.value = pourP;
      liqU.uWash.value = wash;
      liqU.uSwirl.value = 0.55 + width * 0.9 + swirlBoost * 3 + S.st.twist * 2.5;

      ice.forEach((m, i) => {
        const jost = width * (i < 3 ? 1 : 0.4);
        m.position.y = m.userData.y + Math.sin(S.clock * 0.9 + i * 1.7) * 0.014 + Math.sin(S.clock * 9 + i) * 0.012 * jost;
        m.position.x = m.userData.x + Math.sin(S.clock * 0.6 + i) * 0.01;
        m.rotation.x += dt * (0.05 + jost * 0.25) * (i % 2 ? 1 : -1);
        m.rotation.z += dt * (0.04 + jost * 0.2);
      });
      pulseBokeh(bokeh, S.clock);
    });
  }

  buildRoastery(roMount);
  buildPour(poMount);
})();