(() => {
  gsap.registerPlugin(ScrollTrigger);

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ---------- IMAGES: try other extensions if .jpg is missing ---------- */
  const exts = ['jpg', 'jpeg', 'png', 'webp', 'avif'];
  $$('img[data-img]').forEach((img) => {
    let i = 0;
    img.addEventListener('error', () => {
      i++;
      if (i < exts.length) img.src = `images/${img.dataset.img}.${exts[i]}`;
      else img.remove(); // falls back to the gradient behind it
    });
  });

  /* ---------- SMOOTH SCROLL (Lenis <-> ScrollTrigger) ---------- */
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);

  const lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.95 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  lenis.stop(); // locked until the loader finishes

  $$('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const target = $(a.getAttribute('href'));
      if (!target) return;
      e.preventDefault();
      lenis.scrollTo(target, { duration: 1.6, easing: (t) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)) });
    });
  });

  /* ---------- NAV: hide on scroll down, show on up ---------- */
  const nav = $('.nav');
  lenis.on('scroll', ({ direction, scroll }) => {
    nav.classList.toggle('is-hidden', direction === 1 && scroll > 240);
    nav.classList.toggle('is-solid', scroll > 80);
  });

  /* ---------- MARQUEE: skews with scroll velocity ---------- */
  const skewTo = gsap.quickTo('.marquee', 'skewX', { duration: 0.5, ease: 'power3' });
  lenis.on('scroll', ({ velocity }) => skewTo(gsap.utils.clamp(-6, 6, velocity * -0.35)));

  /* ---------- BACKGROUND: mist drifts with scroll, light follows mouse ---------- */
  gsap.to('.bg__blob', {
    y: (i) => (i % 2 ? -1 : 1) * 240,
    ease: 'none',
    scrollTrigger: { trigger: document.body, start: 'top top', end: 'bottom bottom', scrub: 1.8 }
  });
  gsap.to('.bg__photo', {
    yPercent: -8, ease: 'none',
    scrollTrigger: { trigger: document.body, start: 'top top', end: 'bottom bottom', scrub: 1.5 }
  });
  if (finePointer) {
    const glow = $('.bg__glow');
    gsap.set(glow, { x: innerWidth / 2, y: innerHeight / 2 });
    const gx = gsap.quickTo(glow, 'x', { duration: 1.4, ease: 'power3' });
    const gy = gsap.quickTo(glow, 'y', { duration: 1.4, ease: 'power3' });
    window.addEventListener('mousemove', (e) => {
      glow.classList.add('is-on');
      gx(e.clientX); gy(e.clientY);
    });
  }

  /* ---------- INITIAL STATES ---------- */
  gsap.set('.hero__title .line > span', { yPercent: 112 });
  gsap.set('.hero__meta > *, .hero__sub, .hero__cta', { opacity: 0, y: 24 });
  gsap.set('.hero__art', { scale: 0.82, opacity: 0, rotate: -14 });
  gsap.set('.hero__bean', { opacity: 0, scale: 0.4 });
  gsap.set('.nav', { yPercent: -120 });

  /* ---------- LOADER ---------- */
  const countEl = $('.loader__count');
  const counter = { v: 0 };

  function heroIn() {
    gsap.timeline({ defaults: { ease: 'expo.out' } })
      .to('.nav', { yPercent: 0, duration: 1.2 }, 0)
      .to('.hero__title .line > span', { yPercent: 0, duration: 1.5, stagger: 0.12 }, 0)
      .to('.hero__art', { scale: 1, opacity: 1, rotate: 0, duration: 1.9 }, 0.1)
      .to('.hero__bean', { opacity: 1, scale: 1, duration: 1.2, stagger: 0.1 }, 0.5)
      .to('.hero__meta > *, .hero__sub, .hero__cta', { opacity: 1, y: 0, duration: 1, stagger: 0.08 }, 0.6);
    lenis.start();
  }

  gsap.timeline({ defaults: { ease: 'expo.out' } })
    .from('.loader__word span', { yPercent: 115, duration: 1.3, stagger: 0.08 }, 0)
    .from('.loader__top > *, .loader__bottom > *', { opacity: 0, y: 14, duration: 0.9, stagger: 0.06 }, 0.2)
    .to(counter, {
      v: 100, duration: 2.2, ease: 'power2.inOut',
      onUpdate: () => { countEl.textContent = String(Math.round(counter.v)).padStart(3, '0'); }
    }, 0)
    .to('.loader__bar', { scaleX: 1, duration: 2.2, ease: 'power2.inOut' }, 0)
    .to('.loader__word span', { yPercent: -115, duration: 0.8, stagger: 0.04, ease: 'expo.in' }, 2.5)
    .to('.loader', { yPercent: -100, duration: 1.1, ease: 'expo.inOut' }, 3.0)
    .add(heroIn, 3.5)
    .set('.loader', { display: 'none' });


  /* ---------- PARALLAX ([data-parallax]) ---------- */
  $$('[data-parallax]').forEach((el) => {
    const speed = parseFloat(el.dataset.parallax);
    gsap.to(el, {
      y: speed * -140, ease: 'none',
      scrollTrigger: { trigger: el.closest('section, header') || el, start: 'top bottom', end: 'bottom top', scrub: true }
    });
  });

  /* ---------- MASKED TITLE REVEALS ---------- */
  $$('.mask-title').forEach((t) => {
    gsap.from($$('.line > span', t), {
      yPercent: 115, duration: 1.4, stagger: 0.1, ease: 'expo.out',
      scrollTrigger: { trigger: t, start: 'top 85%' }
    });
  });

  /* ---------- FADE-UP ---------- */
  $$('.rv').forEach((el) => {
    gsap.from(el, {
      y: 50, opacity: 0, duration: 1.2, ease: 'expo.out',
      scrollTrigger: { trigger: el, start: 'top 90%' }
    });
  });

  /* ---------- STORY: word-by-word scroll reveal ---------- */
  const story = $('#storyText');
  story.innerHTML = story.textContent.trim().split(/\s+/).map((w) => `<span class="w">${w}</span>`).join(' ');
  gsap.fromTo($$('.w', story), { opacity: 0.14 }, {
    opacity: 1, stagger: 0.1, ease: 'none',
    scrollTrigger: { trigger: story, start: 'top 80%', end: 'bottom 55%', scrub: true }
  });

  /* ---------- IMAGE REVEALS (clip-path wipe + inner parallax) ---------- */
  $$('.reveal-img').forEach((box) => {
    const img = $('.ph', box);
    gsap.fromTo(box, { clipPath: 'inset(100% 0% 0% 0%)' }, {
      clipPath: 'inset(0% 0% 0% 0%)', duration: 1.5, ease: 'expo.inOut',
      scrollTrigger: { trigger: box, start: 'top 85%' }
    });
    const scn = $('.scene3d', box);                 // 3D cards: ease the scene in instead
    if (scn) {
      gsap.fromTo(scn, { scale: 1.2 }, { scale: 1, duration: 2, ease: 'expo.out', scrollTrigger: { trigger: box, start: 'top 85%' } });
    }
    if (!img) return;
    gsap.fromTo(img, { scale: 1.35 }, {
      scale: 1, duration: 2, ease: 'expo.out',
      scrollTrigger: { trigger: box, start: 'top 85%' }
    });
    gsap.fromTo(img, { yPercent: -5 }, {
      yPercent: 5, ease: 'none',
      scrollTrigger: { trigger: box, start: 'top bottom', end: 'bottom top', scrub: true }
    });
  });

  /* ---------- PICTURE POP-UP EFFECTS ---------- */
  // gallery photos pop up one after another as they enter the screen
  gsap.set('.g .ph', { opacity: 0, y: 110, scale: 0.8, rotate: (i) => (i % 2 ? 5 : -5) });
  ScrollTrigger.batch('.g .ph', {
    start: 'top 92%', once: true,
    onEnter: (items) => gsap.to(items, {
      opacity: 1, y: 0, scale: 1, rotate: 0,
      duration: 1.3, stagger: 0.14, ease: 'back.out(1.5)'
    })
  });

  // hover: lift, tilt in 3D toward the mouse, and zoom the photo inside
  if (finePointer) {
    $$('.g').forEach((fig) => {
      const ph = $('.ph', fig);
      const pic = $('img', ph);
      fig.addEventListener('mouseenter', () => {
        fig.classList.add('is-hot');
        if (pic) gsap.to(pic, { scale: 1.14, duration: 1.2, ease: 'expo.out' });
      });
      fig.addEventListener('mousemove', (e) => {
        const r = ph.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        gsap.to(ph, {
          y: -16, scale: 1.05, rotationY: x * 16, rotationX: y * -16,
          transformPerspective: 800, duration: 0.7, ease: 'power3.out', overwrite: 'auto'
        });
      });
      fig.addEventListener('mouseleave', () => {
        fig.classList.remove('is-hot');
        gsap.to(ph, { y: 0, scale: 1, rotationX: 0, rotationY: 0, duration: 1.2, ease: 'elastic.out(1, 0.6)', overwrite: 'auto' });
        if (pic) gsap.to(pic, { scale: 1, duration: 1.2, ease: 'expo.out' });
      });
    });
  }

  /* ---------- COUNTERS ---------- */
  $$('[data-count]').forEach((el) => {
    const end = parseFloat(el.dataset.count);
    const suffix = el.dataset.suffix || '';
    const o = { v: 0 };
    ScrollTrigger.create({
      trigger: el, start: 'top 90%', once: true,
      onEnter: () => gsap.to(o, {
        v: end, duration: 1.8, ease: 'power3.out',
        onUpdate: () => { el.textContent = Math.round(o.v) + suffix; }
      })
    });
  });

  /* ---------- PROCESS: pinned horizontal scroll (desktop) ---------- */
  const mm = gsap.matchMedia();
  mm.add('(min-width: 861px)', () => {
    const track = $('.process__track');
    const bar = $('.process__progress i');
    const dist = () => track.scrollWidth - window.innerWidth;
    gsap.to(track, {
      x: () => -dist(), ease: 'none',
      scrollTrigger: {
        trigger: '.process', start: 'top top', end: () => '+=' + dist(),
        pin: true, scrub: 1, invalidateOnRefresh: true, anticipatePin: 1,
        onUpdate: (self) => gsap.set(bar, { scaleX: self.progress })
      }
    });
  });

  /* ---------- FOOTER WORDMARK ---------- */
  gsap.from('.footer__word span', {
    yPercent: 110, duration: 1.4, stagger: 0.07, ease: 'expo.out',
    scrollTrigger: { trigger: '.footer__word', start: 'top 98%' }
  });

  /* ---------- PRODUCT PICKER ---------- */
  const roasts = {
    alba: {
      name: 'Alba', origin: 'Ethiopia · Guji', roast: 'Light roast', level: 2, price: 18, bag: '#c58a45',
      meta: 'Ethiopia · Guji · Washed · 2,100m',
      desc: 'Bright and floral. Think jasmine tea, ripe peach and a bergamot finish. Best as a filter or a gentle espresso.',
      notes: ['Jasmine', 'White peach', 'Bergamot']
    },
    brasa: {
      name: 'Brasa', origin: 'Colombia · Huila', roast: 'Medium roast', level: 3, price: 17, bag: '#6b3b22',
      meta: 'Colombia · Huila · Honey · 1,750m',
      desc: 'Round, sweet and easy. Caramel and toasted hazelnut with a cocoa finish. Our everyday cup, great with milk.',
      notes: ['Caramel', 'Hazelnut', 'Cacao']
    },
    noche: {
      name: 'Noche', origin: 'Sumatra · Gayo', roast: 'Dark roast', level: 5, price: 16, bag: '#24140d',
      meta: 'Sumatra · Gayo · Wet-hulled · 1,400m',
      desc: 'Deep and syrupy. Dark chocolate, molasses and a little cedar. Built for moka pots and strong espresso.',
      notes: ['Dark chocolate', 'Molasses', 'Cedar']
    }
  };

  const stage = $('#stage');
  const bag = $('#bag');
  const state = { key: 'alba', size: '250g', cart: 0 };

  const priceFor = () => Math.round(roasts[state.key].price * (state.size === '1kg' ? 3.6 : 1));
  const renderPrice = () => {
    $('#price').textContent = '$' + priceFor();
    $('#bagWeight').textContent = state.size;
  };

  function applyRoast(key) {
    const r = roasts[key];
    stage.style.setProperty('--bag', r.bag);
    $('#bagName').textContent = r.name;
    $('#bagOrigin').textContent = r.origin;
    $('#bagRoast').textContent = r.roast;
    $('#infoName').textContent = r.name;
    $('#infoOrigin').textContent = r.meta;
    $('#infoDesc').textContent = r.desc;
    $('#infoNotes').innerHTML = r.notes.map((n) => `<li>${n}</li>`).join('');
    $$('#meter i').forEach((d, i) => d.classList.toggle('on', i < r.level));
    renderPrice();
  }

  function setRoast(key, animate = true) {
    state.key = key;
    $$('.roast-btn').forEach((b) => b.classList.toggle('is-active', b.dataset.key === key));
    if (!animate) return applyRoast(key);

    gsap.timeline()
      .to(bag, { y: -40, rotate: -8, duration: 0.35, ease: 'power2.in' })
      .add(() => applyRoast(key))
      .to(bag, { y: 0, rotate: 0, duration: 1.2, ease: 'elastic.out(1, 0.5)' });
    gsap.fromTo('.swap', { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.8, stagger: 0.07, ease: 'expo.out', delay: 0.35 });
  }

  $$('.roast-btn').forEach((b) => b.addEventListener('click', () => b.dataset.key !== state.key && setRoast(b.dataset.key)));
  $$('.size-btn').forEach((b) => b.addEventListener('click', () => {
    state.size = b.dataset.size;
    $$('.size-btn').forEach((x) => x.classList.toggle('is-active', x === b));
    renderPrice();
    gsap.fromTo('#price', { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, ease: 'expo.out' });
  }));

  // 3D tilt on the bag
  if (finePointer) {
    stage.addEventListener('mousemove', (e) => {
      const r = stage.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      gsap.to(bag, { rotationY: x * 26, rotationX: y * -18, transformPerspective: 900, duration: 0.8, ease: 'power3.out' });
      gsap.to('.sb', { x: (i) => x * (i + 1) * -24, y: (i) => y * (i + 1) * -24, duration: 1, ease: 'power3.out' });
    });
    stage.addEventListener('mouseleave', () => {
      gsap.to(bag, { rotationY: 0, rotationX: 0, duration: 1.2, ease: 'elastic.out(1, .6)' });
      gsap.to('.sb', { x: 0, y: 0, duration: 1.2, ease: 'power3.out' });
    });
  }

  // Add to cart
  $('#addBtn').addEventListener('click', function () {
    state.cart++;
    $('#cartCount').textContent = state.cart;
    gsap.fromTo('#cartBtn', { scale: 1.18 }, { scale: 1, duration: 0.8, ease: 'elastic.out(1, .4)' });
    gsap.fromTo(bag, { y: 0 }, { y: -22, duration: 0.18, yoyo: true, repeat: 1, ease: 'power2.out' });
    this.textContent = 'Added ✓';
    setTimeout(() => (this.textContent = 'Add to cart'), 1400);
  });

  setRoast('alba', false);

  /* ---------- CURSOR + MAGNETIC ---------- */
  if (finePointer) {
    const c = $('.cursor');
    const label = $('span', c);
    const xTo = gsap.quickTo(c, 'x', { duration: 0.45, ease: 'power3' });
    const yTo = gsap.quickTo(c, 'y', { duration: 0.45, ease: 'power3' });
    window.addEventListener('mousemove', (e) => { xTo(e.clientX); yTo(e.clientY); });

    $$('a, button, [data-cursor]').forEach((el) => {
      el.addEventListener('mouseenter', () => {
        const txt = el.dataset.cursor;
        label.textContent = txt || '';
        c.classList.add(txt ? 'is-hover' : 'is-link', ...(txt ? ['is-label'] : []));
      });
      el.addEventListener('mouseleave', () => c.classList.remove('is-hover', 'is-label', 'is-link'));
    });

    $$('.mag').forEach((el) => {
      const mx = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'power3' });
      const my = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'power3' });
      el.addEventListener('mousemove', (e) => {
        const r = el.getBoundingClientRect();
        mx((e.clientX - (r.left + r.width / 2)) * 0.3);
        my((e.clientY - (r.top + r.height / 2)) * 0.3);
      });
      el.addEventListener('mouseleave', () => { mx(0); my(0); });
    });
  }

  /* ---------- REFRESH AFTER FONTS/IMAGES ---------- */
  document.fonts.ready.then(() => ScrollTrigger.refresh());
  window.addEventListener('load', () => ScrollTrigger.refresh());
})();