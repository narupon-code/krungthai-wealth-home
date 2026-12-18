/* Krungthai Wealth — Home: scroll-driven parallax (vanilla, no deps) */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const range = (v, a, b) => clamp((v - a) / (b - a));
  const ease = t => 1 - Math.pow(1 - t, 3);

  /* ---- split statement into words (Thai-aware) ---- */
  const seg = 'Segmenter' in Intl ? new Intl.Segmenter('th', { granularity: 'word' }) : null;
  const words = [];
  $$('[data-words]').forEach(el => {
    const text = el.textContent.trim();
    const parts = seg ? [...seg.segment(text)].map(s => s.segment) : text.split(/(\s+)/);
    el.textContent = '';
    parts.forEach(p => {
      if (!p.trim()) { el.append(p); return; }
      const w = document.createElement('span');
      w.className = 'w'; w.textContent = p;
      el.append(w); words.push(w);
    });
    el.setAttribute('aria-label', text);
  });

  /* ---- reveal on enter ---- */
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { rootMargin: '0px 0px -10% 0px' });
  $$('.reveal').forEach(el => io.observe(el));
  const privilege = $('#privilege'), privBg = privilege && $('.privilege__bg', privilege);
  if (privilege) {
    const privIO = new IntersectionObserver(([e]) => {
      const full = Math.min(0.92, (innerHeight * 0.92) / e.boundingClientRect.height);
      if (e.intersectionRatio >= full) { privilege.classList.add('in'); privIO.disconnect(); }
    }, { threshold: [0, 0.25, 0.5, 0.6, 0.7, 0.8, 0.85, 0.92, 1] });
    privIO.observe(privilege);
  }

  /* ---- elements ---- */
  const nav = $('#nav');
  const rail = $$('.rail i');
  const railEl = $('.rail');
  const railSections = $$('[data-rail]');
  const heroBg = $('[data-hero-bg]');
  const heroLogo = $('.hero__logo');
  const [line1, line2] = $$('.hero__title span');
  const brandItems = $$('.hero__brands li');
  // scroll windows in viewport units
  const heroSteps = [
    { el: line1, a: 0.35, b: 0.75, depth: true },
    { el: line2, a: 0.7, b: 1.1, depth: true },
    { el: $('.hero__sub'), a: 1.05, b: 1.4, depth: true },
    { el: brandItems[0], a: 1.4, b: 1.7 },
    { el: brandItems[1], a: 1.55, b: 1.8, sep: true },
    { el: brandItems[2], a: 1.6, b: 1.9 },
    { el: brandItems[3], a: 1.75, b: 2.0, sep: true },
    { el: brandItems[4], a: 1.8, b: 2.1 },
  ];
  let logoOffset = 0;
  // distance that puts the logo at the viewport centre before it settles
  const measureLogo = () => {
    const prev = heroLogo.style.transform;
    heroLogo.style.transform = 'none';
    const r = heroLogo.getBoundingClientRect();
    const h = $('.hero').getBoundingClientRect();
    logoOffset = h.height / 2 - (r.top - h.top + r.height / 2);
    heroLogo.style.transform = prev;
  };
  measureLogo();
  const heroScroll = $('[data-hero-scroll]');
  const heroShade = $('[data-hero-shade]');
  const heroVideo = $('.hero__video');
  if (heroVideo) {
    if (reduce) { heroVideo.removeAttribute('autoplay'); heroVideo.pause(); }
    // pause the video once the hero is fully covered, resume when back
    new IntersectionObserver(([e]) => { if (reduce) return; e.isIntersecting ? heroVideo.play().catch(() => {}) : heroVideo.pause(); }).observe($('.hero'));
  }
  const journey = $('.journey');
  const jImg = $('[data-journey-img]');
  const statement = $('[data-statement]');
  const track = $('[data-track]');
  const jSticky = $('.journey__sticky');
  // vertical strips (uneven widths) that each grow from their centre, staggered
  const STRIPS = [
    [0.00, 0.13, 0.18], [0.13, 0.27, 0.00], [0.27, 0.36, 0.30], [0.36, 0.55, 0.08],
    [0.55, 0.62, 0.38], [0.62, 0.79, 0.14], [0.79, 0.88, 0.26], [0.88, 1.00, 0.04],
  ]; // [start, end, delay] as fractions of width / progress
  // each strip is a window: scaleX(k) on the strip, scaleX(1/k) on a full-width copy of the background inside,
  // so only transforms change per frame (no clip-path / mask repaint)
  const wipe = document.createElement('div');
  wipe.className = 'jwipe'; wipe.setAttribute('aria-hidden', 'true');
  const wipeImgs = [jImg];
  const strips = STRIPS.map(([x0, x1, d]) => {
    const w = x1 - x0;
    const el = document.createElement('div');
    el.className = 'jwipe__s';
    el.style.left = `${x0 * 100}%`; el.style.width = `${w * 100}%`;
    const inner = document.createElement('div');
    inner.className = 'jwipe__in';
    inner.style.left = `${(-x0 / w) * 100}%`; inner.style.width = `${100 / w}%`;
    inner.style.transformOrigin = `${((x0 + x1) / 2) * 100}% 50%`;
    const img = $('.journey__img', jSticky).cloneNode(true);
    img.querySelector('img').removeAttribute('data-journey-img');
    wipeImgs.push(img.querySelector('img'));
    inner.append(img, $('.journey__fade', jSticky).cloneNode(true));
    el.append(inner); wipe.append(el);
    return { el, inner, w, d, k: -1 };
  });
  jSticky.prepend(wipe);
  let wiping = null;
  const setWipe = t => {
    const on = t < 1;
    if (on !== wiping) { wiping = on; jSticky.classList.toggle('is-wiping', on); }
    if (!on) return;
    strips.forEach(st => {
      const k = ease(range(t, st.d, st.d + 0.62));
      if (k === st.k) return;
      st.k = k;
      if (k <= 0.001) { st.el.style.visibility = 'hidden'; return; }
      st.el.style.visibility = '';
      const sx = k + 1 / (st.w * vw); // +1px so neighbours never leave a hairline seam
      st.el.style.transform = `scaleX(${sx})`;
      st.inner.style.transform = `scaleX(${1 / sx})`;
    });
  };
  const goals = $$('.goal', track);
  /* goal cards: 3D tilt + pointer light on hover (mouse/trackpad only) */
  if (!reduce && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    goals.forEach(g => {
      const card = g.querySelector('.goal__card');
      const glare = document.createElement('span');
      glare.className = 'goal__glare'; glare.setAttribute('aria-hidden', 'true');
      card.querySelector('.goal__img').after(glare);
      let raf = 0, ev = null;
      const apply = () => {
        raf = 0; if (!ev) return;
        const r = g.getBoundingClientRect();
        const x = Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width));
        const y = Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height));
        const st = g.style;
        st.setProperty('--ry', `${((x - 0.5) * 10).toFixed(2)}deg`);
        st.setProperty('--rx', `${((0.5 - y) * 8).toFixed(2)}deg`);
        st.setProperty('--px', ((x - 0.5) * 2).toFixed(3));
        st.setProperty('--py', ((y - 0.5) * 2).toFixed(3));
        st.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
        st.setProperty('--my', `${(y * 100).toFixed(1)}%`);
        const cr = card.getBoundingClientRect(); // glare lives in the photo, which is inset from the frame
        st.setProperty('--gx', `${(ev.clientX - cr.left).toFixed(0)}px`);
        st.setProperty('--gy', `${(ev.clientY - cr.top).toFixed(0)}px`);
      };
      g.addEventListener('pointerenter', () => g.classList.add('is-tilt'));
      g.addEventListener('pointermove', e => { ev = e; if (!raf) raf = requestAnimationFrame(apply); });
      g.addEventListener('pointerleave', () => {
        ev = null; g.classList.remove('is-tilt');
        ['--rx', '--ry', '--px', '--py'].forEach(k => g.style.removeProperty(k));
      });
    });
  }
  const floats = $$('.float');
  const para = $$('[data-speed]').filter(el => !floats.includes(el)); // floats have their own emerge motion
  const opener = $('.tiers__opener');
  const compass = $('.tiers__compass');
  const stagePin = $('.stage-pin');
  const scene = $('[data-scene]');
  const sceneIn = $('.stage__inner');
  const float3 = $('.float--3');
  const tcardEl = $('[data-tcard]');
  const stageEl = $('[data-stage]');
  const mqStage = matchMedia('(min-width: 961px)');
  let stageStyled = false;
  // desktop: the pinned stage steps through the tiers by scroll. q = viewports scrolled into the pin
  const TIER_AT = [0, 1.75, 2.55]; // Iconic card is up by q 1.25; Precious+ at 1.75; Private Banking at 2.55; pin ends at 3.2
  let desiredTier = 0, syncTier = null;
  const openerTitle = $('.tiers__title');
  // opener intro, in order: compass rises in -> title -> the 3 photos one by one (top-left, right, bottom)
  const FLOAT_AT = [[0.1, 0.35], [0, 0.25], [0.2, 0.45]]; // per .float--1/2/3, in s units (see frame)
  let compIn = 1, titleIn = 1; const floatIn = [1, 1, 1];

  let vh = innerHeight, vw = innerWidth, lastY = scrollY, ticking = false;

  function frame() {
    ticking = false;
    const y = scrollY;


    /* hero: pinned. logo alone -> lines one by one -> 3 tier logos -> hold -> journey covers */
    if (y < vh * 3.6) {
      const u = y / vh; // scroll measured in viewports
      const lt = reduce ? 1 : ease(range(u, 0, 0.55));
      heroLogo.style.transform = `translate3d(0, ${logoOffset * (1 - lt)}px, 0) scale(${1.4 - 0.4 * lt})`;
      heroSteps.forEach(({ el, a, b, sep, depth }) => {
        const t = reduce ? 1 : ease(range(u, a, b));
        el.style.opacity = String(sep ? t * 0.5 : t);
        if (!sep) {
          // text lines travel forward from deep behind the frame; tier logos still rise
          el.style.transform = depth ? `scale(${1 - 0.55 * (1 - t)})` : `translate3d(0, ${36 * (1 - t)}px, 0)`;
          el.style.filter = t < 1 ? `blur(${6 * (1 - t)}px)` : '';
        }
      });
      const cover = range(u, 2.3, 3.3);
      if (!reduce) heroBg.style.transform = `scale(${1 + 0.1 * range(u, 0, 2.3) + 0.05 * cover})`;
      heroScroll.style.opacity = String(1 - range(u, 0, 0.3));
      heroShade.style.opacity = String(0.7 * cover);
    }

    /* journey (pinned statement → horizontal goal cards) */
    const r = journey.getBoundingClientRect();
    const jy = -r.top;
    // strip-mask reveal over the pinned hero (first 100vh of the journey)
    const mt = reduce ? (jy > 0 ? 1 : 0) : range(jy, 0, vh);
    setWipe(mt);
    const p = (jy - vh) / (r.height - 2 * vh); // 0 when the story starts, 1 when it ends

    words.forEach((w, i) => {
      const at = -0.06 + (i / words.length) * 0.2;
      w.classList.toggle('on', reduce || p > at);
    });
    const sOut = ease(range(p, 0.24, 0.34));
    statement.style.opacity = String((1 - sOut) * range(mt, 0.8, 1));
    statement.style.transform = `translate3d(0, ${-60 * sOut}px, 0)`;
    statement.style.visibility = sOut >= 1 ? 'hidden' : '';

    const pan = range(p, -0.15, 0.55);
    const imgT = `translate3d(-50%, ${-8.2 - 45.7 * pan}%, 0)`;
    if (wiping) wipeImgs.forEach(im => { im.style.transform = imgT; }); else jImg.style.transform = imgT;

    const last = goals[goals.length - 1];
    const startX = vw * (1359 / 1440);
    const endX = vw / 2 - (last.offsetLeft + last.offsetWidth / 2);
    const t = range(p, 0.34, 0.97);
    track.style.transform = `translate3d(${startX + (endX - startX) * t}px, -50%, 0)`;
    track.style.opacity = String(range(p, 0.2, 0.34));

    /* tiers opener: compass rises in first, then the title, then the 3 photos drift out of the compass one by one */
    const or = opener.getBoundingClientRect();
    if (or.bottom > -vh && or.top < vh * 2) {
      const d = or.top + or.height / 2 - vh / 2; // same offset the generic parallax uses
      const s = reduce ? 1 : (vh / 2 - d) / vh; // 0 = opener centre at the bottom edge, 0.5 = stage pin starts
      compIn = ease(range(s, -0.35, -0.1)); // all done by ~0.5, where the stage pin takes over
      titleIn = ease(range(s, -0.15, 0.1));
      compass.style.opacity = String(compIn);
      compass.style.filter = compIn < 1 ? `blur(${10 * (1 - compIn)}px)` : '';
      openerTitle.style.opacity = String(titleIn);
      openerTitle.style.transform = `translate3d(0, ${40 * (1 - titleIn)}px, 0)`;
      openerTitle.style.filter = titleIn < 1 ? `blur(${6 * (1 - titleIn)}px)` : '';
      // compass centre (layout position + its own parallax), in opener coordinates
      const cx = compass.offsetLeft + compass.offsetWidth / 2;
      const cy = compass.offsetTop + compass.offsetHeight / 2 + (reduce ? 0 : d * parseFloat(compass.dataset.speed));
      floats.forEach((el, i) => {
        const e = floatIn[i] = ease(range(s, FLOAT_AT[i][0], FLOAT_AT[i][1]));
        const py = reduce ? 0 : d * parseFloat(el.dataset.speed);
        const dx = cx - (el.offsetLeft + el.offsetWidth / 2);
        const dy = cy - (el.offsetTop + el.offsetHeight / 2 + py);
        el.style.transform = `translate3d(${dx * (1 - e)}px, ${py + dy * (1 - e)}px, 0) scale(${0.25 + 0.75 * e})`;
        el.style.opacity = String(range(e, 0, 0.6));
        el.style.filter = e < 1 ? `blur(${8 * (1 - e)}px)` : '';
      });
    }

    /* tiers stage (desktop): lounge photo grows from its spot to fill the screen, then the Iconic card fades up */
    if (mqStage.matches) {
      const pr = stagePin.getBoundingClientRect();
      if (pr.top < vh && pr.bottom > 0) {
        stageStyled = true;
        const q = -pr.top / vh; // 0 = pin starts (photo still visible above), in viewports
        const g = reduce ? 1 : ease(range(q, 0.05, 0.9));
        const started = reduce || q > 0.05;
        scene.style.visibility = started ? 'visible' : 'hidden';
        float3.style.visibility = started ? 'hidden' : '';
        // the opener (title, compass, other photos) dissolves as the scene grows, so the photo's soft top edge reads cleanly
        const keep = String(1 - range(g, 0, 0.5));
        compass.style.opacity = String(keep * compIn);
        openerTitle.style.opacity = String(keep * titleIn);
        floats[0].style.opacity = String(keep * range(floatIn[0], 0, 0.6));
        floats[1].style.opacity = String(keep * range(floatIn[1], 0, 0.6));
        if (started) {
          const f = float3.getBoundingClientRect(); // live rect: the scene takes over exactly where the photo is
          const sx = (f.width + (vw - f.width) * g) / vw;
          const sy = (f.height + (vh - f.height) * g) / vh;
          const k = Math.max(sx, sy); // content scales uniformly (cover), the box clips the rest
          scene.style.transform = `translate3d(${f.left * (1 - g)}px, ${f.top * (1 - g)}px, 0) scale(${sx}, ${sy})`;
          sceneIn.style.transform = `scale(${k / sx}, ${k / sy})`;
        }
        const c = reduce ? 1 : ease(range(q, 0.85, 1.25));
        tcardEl.style.opacity = String(c);
        tcardEl.style.transform = `translate3d(0, ${60 * (1 - c)}px, 0)`;
        stageEl.style.pointerEvents = c > 0.5 ? '' : 'none';
        desiredTier = q >= TIER_AT[2] ? 2 : q >= TIER_AT[1] ? 1 : 0;
        if (syncTier) syncTier();
      } else if (pr.top >= vh) { // jumped back above the pin: opener fully visible again
        compass.style.opacity = String(compIn); openerTitle.style.opacity = String(titleIn);
        scene.style.visibility = ''; float3.style.visibility = '';
      }
    } else if (stageStyled) { // left desktop layout: drop the inline motion styles
      stageStyled = false;
      [compass, openerTitle, floats[0], floats[1]].forEach(el => { el.style.opacity = ''; });
      [scene, sceneIn, tcardEl, float3, stageEl].forEach(el => { el.style.transform = el.style.visibility = el.style.opacity = el.style.pointerEvents = ''; });
    }

    /* generic parallax: offset relative to viewport centre */
    if (!reduce) {
      para.forEach(el => {
        const host = el.parentElement.getBoundingClientRect();
        if (host.bottom < -vh || host.top > vh * 2) return;
        const d = (host.top + host.height / 2 - vh / 2);
        const s = parseFloat(el.dataset.speed);
        const rot = el.dataset.rotate ? ` rotate(${(-d / vh) * parseFloat(el.dataset.rotate)}deg)` : '';
        // the compass also rises and grows into place during the opener intro
        const intro = el === compass ? ` translate3d(0, ${90 * (1 - compIn)}px, 0) scale(${0.8 + 0.2 * compIn})` : '';
        el.style.transform = `translate3d(0, ${d * s}px, 0)${intro}${rot}`;
      });
    }

    /* privileges: the sky settles from a slow push-in to the full picture by the time the section is fully on screen */
    if (privBg && !reduce) {
      const b = privilege.getBoundingClientRect();
      if (b.bottom > 0 && b.top < vh) {
        const z = ease(range(vh - b.top, 0, Math.min(b.height, vh)));
        privBg.style.transform = `scale(${1.16 - 0.16 * z})`;
      }
    }

    /* progress rail */
    let active = 0;
    railSections.forEach((s, i) => {
      const b = s.getBoundingClientRect();
      if (b.top <= vh * 0.5 && b.bottom > vh * 0.5) active = i;
    });
    rail.forEach((el, i) => el.classList.toggle('on', i === active));
    railEl.classList.toggle('on-paper', railSections[active]?.id === 'insights');
  }

  const req = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
  let smoothing = false; // while the smooth-scroll loop runs it drives frame() itself
  addEventListener('scroll', () => { if (!smoothing) req(); }, { passive: true });

  /* ---- smooth scroll: wheel / trackpad eased toward a target (touch, keys, scrollbar stay native) ---- */
  if (!reduce && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const RATE = 7; // higher = snappier; ~0.6s to settle a wheel notch
    let target = scrollY, cur = scrollY, written = scrollY, lastT = 0;
    const maxY = () => document.documentElement.scrollHeight - innerHeight;
    const tick = now => {
      // someone else moved the page (scrollbar drag, keyboard, find-in-page): hand control back
      if (Math.abs(scrollY - written) > 2) { smoothing = false; target = cur = scrollY; req(); return; }
      const dt = Math.min(64, now - lastT); lastT = now;
      cur += (target - cur) * (1 - Math.exp(-RATE * dt / 1000));
      if (Math.abs(target - cur) < 0.5) cur = target;
      scrollTo(0, cur); written = scrollY;
      frame();
      if (cur !== target) requestAnimationFrame(tick); else smoothing = false;
    };
    const go = y => {
      if (!smoothing) { cur = written = scrollY; lastT = performance.now(); smoothing = true; requestAnimationFrame(tick); }
      target = clamp(y, 0, maxY());
    };
    addEventListener('wheel', e => {
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; // pinch-zoom / sideways swipes stay native
      e.preventDefault();
      const d = e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? innerHeight : 1);
      go((smoothing ? target : scrollY) + d);
    }, { passive: false });
    // in-page links glide too; a target inside the pinned journey maps to where the goal cards are in view
    document.addEventListener('click', e => {
      const a = e.target.closest('a[href^="#"]');
      if (!a || a.classList.contains('skip') || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const id = a.getAttribute('href').slice(1);
      const el = id && document.getElementById(id);
      if (!el) return;
      e.preventDefault();
      const jr = journey.getBoundingClientRect();
      const y = el === journey ? jr.top + scrollY + vh // statement fully revealed
        : journey.contains(el) ? jr.top + scrollY + vh + 0.5 * (jr.height - 2 * vh)
        : el.getBoundingClientRect().top + scrollY;
      go(y);
      history.replaceState(null, '', `#${id}`);
    });
  }
  addEventListener('resize', () => { vh = innerHeight; vw = innerWidth; strips.forEach(st => { st.k = -1; }); measureLogo(); req(); });
  if (document.fonts) document.fonts.ready.then(() => { measureLogo(); req(); });
  frame();

  /* ---- helper: interest options behave as a radio group ---- */
  const opts = $$('.option');
  const select = (o, focus) => {
    opts.forEach(x => { const on = x === o; x.classList.toggle('is-selected', on); x.setAttribute('aria-checked', on); x.tabIndex = on ? 0 : -1; });
    if (focus) o.focus();
  };
  opts.forEach((o, i) => {
    o.tabIndex = o.classList.contains('is-selected') ? 0 : -1;
    o.addEventListener('click', () => select(o));
    o.addEventListener('keydown', e => {
      const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (k) { e.preventDefault(); select(opts[(i + k + opts.length) % opts.length], true); }
    });
  });

  /* ---- tiers stage: click cycles Iconic → Precious+ → Private Banking ---- */
  const TIERS = [
    { name: 'Iconic', card: 'tier-card-iconic', logo: 'logo-iconic', amt: '2–10', p1: 'ที่ปรึกษาช่วยเริ่มต้นจัดพอร์ตและลดหย่อนภาษี', p2: 'เอกสิทธิ์ห้องอาหาร ท่องเที่ยว และส่วนลดการศึกษา' },
    { name: 'Precious+', card: 'tier-card-precious', logo: 'logo-precious', amt: '10+', p1: 'ที่ปรึกษาส่วนตัว (RM) ดูแลครบทั้งพอร์ตและครอบครัว', p2: 'สิทธิ์ Wealth Lounge, Airport Lounge และ Global Education' },
    { name: 'Private Banking', card: 'tier-card-pb', logo: 'logo-pb', amt: '50+', p1: 'Private Banker & ทีม CIO วางแผนเฉพาะบุคคลและมรดก', p2: 'บริการ Global Concierge 24 ชม. และเอกสิทธิ์ขั้นสูงสุด' },
  ];
  const stage = $('[data-stage]');
  const tcard = $('[data-tcard]');
  const live = $('#stage-live');
  let tier = 0, busy = false;
  // warm the cache so swaps are instant
  TIERS.forEach(t => { new Image().src = `assets/img/${t.card}.webp`; new Image().src = `assets/img/${t.logo}.webp`; });

  function setTier(n) {
    if (busy) return; busy = true;
    tier = n; const t = TIERS[n];
    stage.dataset.tier = n;
    $$('.stage__room img, .stage__people img', stage).forEach(img => {
      const i = [...img.parentElement.children].indexOf(img);
      img.classList.toggle('is-on', i === n);
    });
    $$('.tcard__dots i', tcard).forEach((d, i) => d.classList.toggle('on', i === n));
    tcard.classList.add('is-swapping');
    setTimeout(() => {
      const q = k => tcard.querySelector(`[data-t="${k}"]`);
      q('card').src = `assets/img/${t.card}.webp`; q('card').alt = `บัตร Krungthai ${t.name}`;
      q('logo').src = `assets/img/${t.logo}.webp`; q('logo').alt = `Krungthai ${t.name}`;
      q('amt').textContent = t.amt; q('p1').textContent = t.p1; q('p2').textContent = t.p2;
      q('more').textContent = `ดูรายละเอียด ${t.name}`;
      tcard.classList.remove('is-swapping');
      live.textContent = `ระดับ ${t.name}`;
      busy = false;
      syncTier(); // scroll may have moved on during the swap
    }, 350);
  }
  // desktop: scroll position owns the tier; catch up whenever a swap is free
  syncTier = () => { if (mqStage.matches && !busy && desiredTier !== tier) setTier(desiredTier); };
  // click / keys: on desktop move the scroll to that tier (past the last one = continue down); elsewhere swap in place
  const stageGo = n => {
    if (!mqStage.matches) { setTier((n + TIERS.length) % TIERS.length); return; }
    const top = stagePin.getBoundingClientRect().top + scrollY;
    const y = n >= TIERS.length ? top + stagePin.offsetHeight - vh + 2
      : top + (n === 0 ? 1.3 : TIER_AT[Math.max(0, n)] + 0.35) * vh;
    scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
  };
  stage.addEventListener('click', () => stageGo(tier + 1));
  stage.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); stageGo(tier + 1); }
    if (e.key === 'ArrowRight') stageGo(tier + 1);
    if (e.key === 'ArrowLeft') stageGo(Math.max(0, tier - 1));
  });
})();
