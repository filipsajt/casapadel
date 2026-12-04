/* ==========================================================================
   La Casa de Padel — interactions & motion
   GSAP + ScrollTrigger + Lenis (smooth scroll on desktop, native on touch)
   Everything degrades gracefully: no JS / no CDN / reduced motion → static site.
   ========================================================================== */
(() => {
  "use strict";

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hasGSAP = typeof window.gsap !== "undefined" && typeof window.ScrollTrigger !== "undefined";
  const root = document.documentElement;

  /* ---------- Small, motion-independent features ---------- */

  // Year
  $$("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));

  // Which price applies right now (Belgrade time)
  (function priceNow() {
    const label = $("[data-now-label]");
    if (!label) return;
    let hour;
    try {
      hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Europe/Belgrade" }).format(new Date()));
    } catch (e) {
      hour = new Date().getHours();
    }
    const isDay = hour < 17;
    label.textContent = isDay ? "dnevni termin · 2.500 RSD" : "večernji termin · 2.800 RSD";
    const card = $(`[data-rate="${isDay ? "day" : "night"}"]`);
    if (card) card.classList.add("is-now");
  })();

  // Dartboard sectors (20 segments, brand colours)
  (function dartboard() {
    const g = $("[data-db-sectors]");
    if (!g) return;
    const cx = 100, cy = 100, NS = "http://www.w3.org/2000/svg";
    const rings = [
      { r0: 0, r1: 92, a: "#0d111c", b: "#efe9da" },
      { r0: 56, r1: 64, a: "#1b46c9", b: "#d4f24a" },
      { r0: 84, r1: 92, a: "#1b46c9", b: "#d4f24a" },
    ];
    const pt = (r, deg) => {
      const a = ((deg - 90) * Math.PI) / 180;
      return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    };
    rings.forEach((ring) => {
      for (let i = 0; i < 20; i++) {
        const s = i * 18 - 9, e = s + 18;
        const [x1, y1] = pt(ring.r1, s), [x2, y2] = pt(ring.r1, e);
        const [x3, y3] = pt(ring.r0, e), [x4, y4] = pt(ring.r0, s);
        const d = ring.r0 === 0
          ? `M${cx},${cy} L${x1},${y1} A${ring.r1},${ring.r1} 0 0 1 ${x2},${y2} Z`
          : `M${x4},${y4} L${x1},${y1} A${ring.r1},${ring.r1} 0 0 1 ${x2},${y2} L${x3},${y3} A${ring.r0},${ring.r0} 0 0 0 ${x4},${y4} Z`;
        const p = document.createElementNS(NS, "path");
        p.setAttribute("d", d);
        p.setAttribute("fill", i % 2 ? ring.a : ring.b);
        if (ring.r0 === 0) p.setAttribute("fill-opacity", i % 2 ? "1" : ".9");
        g.appendChild(p);
      }
    });
    // Wire ring lines
    [64, 56, 92, 84, 14].forEach((r) => {
      const c = document.createElementNS(NS, "circle");
      c.setAttribute("cx", cx); c.setAttribute("cy", cy); c.setAttribute("r", r);
      c.setAttribute("fill", "none"); c.setAttribute("stroke", "#c8a66b"); c.setAttribute("stroke-width", ".6"); c.setAttribute("stroke-opacity", ".6");
      g.appendChild(c);
    });
  })();


  /* ---------- Nav + mobile menu + sticky CTA ---------- */
  const nav = $("[data-nav]");
  const burger = $("[data-burger]");
  const mmenu = $("[data-mmenu]");
  const mcta = $("[data-mcta]");
  let lenis = null;

  /* ---------- Phone links on desktop ----------
     tel: links dial on phones. On a computer there is usually nothing to dial with,
     so instead we take the visitor to the big phone number in Kontakt and highlight it;
     clicking that number copies it to the clipboard. */
  const canDial = window.matchMedia("(hover: none), (pointer: coarse)").matches;
  const PHONE = "066 709 2021";
  let toastTimer;
  function toast(msg) {
    let el = $(".toast");
    if (!el) {
      el = document.createElement("div");
      el.className = "toast";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("is-on"), 2800);
  }
  async function copyPhone() {
    try {
      await navigator.clipboard.writeText(PHONE);
      toast("Broj " + PHONE + " je kopiran");
    } catch (e) {
      toast("Pozovi nas: " + PHONE);
    }
  }
  if (!canDial) {
    const phoneCard = $(".contact__phone");
    $$('a[href^="tel:"]').forEach((a) => {
      a.addEventListener("click", (e) => {
        e.preventDefault();
        if (mmenu && mmenu.classList.contains("is-open")) setMenu(false);
        if (a === phoneCard || !phoneCard) { copyPhone(); return; }
        const done = () => {
          phoneCard.classList.remove("is-flash");
          void phoneCard.offsetWidth; // restart animation
          phoneCard.classList.add("is-flash");
          toast("Pozovi " + PHONE + " (klikni na broj da ga kopiraš)");
        };
        const y = phoneCard.getBoundingClientRect().top + window.scrollY - window.innerHeight / 2 + phoneCard.offsetHeight / 2;
        if (lenis) lenis.scrollTo(y, { duration: 1.6, onComplete: done });
        else { window.scrollTo({ top: y, behavior: "smooth" }); setTimeout(done, 900); }
      });
    });
  }

  function setMenu(open) {
    burger.setAttribute("aria-expanded", String(open));
    burger.setAttribute("aria-label", open ? "Zatvori meni" : "Otvori meni");
    mmenu.classList.toggle("is-open", open);
    mmenu.setAttribute("aria-hidden", String(!open));
    document.body.classList.toggle("is-locked", open);
    if (lenis) open ? lenis.stop() : lenis.start();
    if (mcta) mcta.classList.toggle("is-menu", open);
    if (open) nav.classList.remove("is-hidden");
  }
  if (burger && mmenu) {
    burger.addEventListener("click", () => setMenu(burger.getAttribute("aria-expanded") !== "true"));
    $$("a", mmenu).forEach((a) => a.addEventListener("click", () => setMenu(false)));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && mmenu.classList.contains("is-open")) { setMenu(false); burger.focus(); } });
  }

  // Scroll state for nav & sticky CTA (works with or without Lenis)
  let lastY = window.scrollY;
  function onScroll() {
    const y = window.scrollY;
    const heroH = window.innerHeight * 0.85;
    nav.classList.toggle("is-scrolled", y > 40);
    const menuOpen = mmenu && mmenu.classList.contains("is-open");
    if (!menuOpen) nav.classList.toggle("is-hidden", y > heroH && y > lastY + 2);
    if (y < lastY - 2) nav.classList.remove("is-hidden");
    if (mcta) {
      const contact = $("#kontakt");
      const nearContact = contact && contact.getBoundingClientRect().top < window.innerHeight * 0.9;
      mcta.classList.toggle("is-visible", y > heroH * 0.7 && !nearContact && !menuOpen);
    }
    lastY = y;
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // Active nav link
  if ("IntersectionObserver" in window) {
    const links = $$(".nav__links a");
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        links.forEach((l) => l.classList.toggle("is-active", l.getAttribute("href") === "#" + en.target.id));
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    ["tereni", "cene", "kafic", "rodjendani", "kontakt"].forEach((id) => { const s = document.getElementById(id); if (s) io.observe(s); });
  }

  /* ---------- Bail out to static if no GSAP or reduced motion ---------- */
  if (!hasGSAP || reduced) {
    root.classList.add("is-loaded");
    return;
  }

  const { gsap, ScrollTrigger } = window;
  gsap.registerPlugin(ScrollTrigger);
  gsap.defaults({ ease: "expo.out", duration: 1.1 });

  /* ---------- Smooth scroll ---------- */
  if (typeof window.Lenis !== "undefined") {
    lenis = new window.Lenis({ duration: 1.15, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    lenis.stop(); // until intro finishes
  }

  // Anchor links → smooth scroll
  $$('a[href^="#"]').forEach((a) => {
    a.addEventListener("click", (e) => {
      const id = a.getAttribute("href");
      if (id.length < 2) return;
      const target = id === "#top" ? 0 : $(id);
      if (target === null || !lenis) return; // without Lenis, CSS smooth-scroll handles it
      e.preventDefault();
      lenis.scrollTo(target, { offset: 0, duration: 1.6 });
      if (target !== 0) history.replaceState(null, "", id);
    });
  });

  /* ---------- Text helpers ---------- */
  // Split a heading by <br> into masked lines
  function splitLines(el) {
    const parts = el.innerHTML.split(/<br\s*\/?>/i);
    el.innerHTML = parts.map((p) => `<span class="line"><span class="line__in">${p.trim()}</span></span>`).join("");
    return $$(".line__in", el);
  }
  // Wrap words (text nodes only) in spans, leaving inline elements intact
  function splitWords(el) {
    const out = [];
    Array.from(el.childNodes).forEach((node) => {
      if (node.nodeType === 3) {
        const frag = document.createDocumentFragment();
        node.textContent.split(/(\s+)/).forEach((chunk) => {
          if (!chunk) return;
          if (/^\s+$/.test(chunk)) { frag.appendChild(document.createTextNode(" ")); return; }
          const s = document.createElement("span");
          s.className = "w"; s.textContent = chunk; frag.appendChild(s); out.push(s);
        });
        node.replaceWith(frag);
      } else if (node.nodeType === 1) {
        out.push(node);
      }
    });
    return out;
  }

  /* ---------- Intro (loader → hero) ---------- */
  const heroLines = $$("[data-hero-line]");
  const heroFades = $$("[data-hero-fade]");
  const ball = $("[data-ball]");
  const heroMedia = $("[data-hero-media]");

  gsap.set(heroLines, { yPercent: 115 });
  gsap.set(heroFades, { y: 28, autoAlpha: 0 });
  gsap.set(heroMedia, { scale: 1.22 });
  gsap.set(ball, { y: () => -window.innerHeight, autoAlpha: 1 });
  gsap.set(".wordmark--loader .wordmark__top > span", { yPercent: 110 });
  gsap.set(".wordmark--loader .wordmark__script", { autoAlpha: 0, y: 10 });

  let seen = false;
  try { seen = sessionStorage.getItem("lcdp-intro") === "1"; sessionStorage.setItem("lcdp-intro", "1"); } catch (e) {}

  const heroImg = $(".hero__media img");
  const ready = Promise.race([
    Promise.all([
      document.fonts ? document.fonts.ready : Promise.resolve(),
      heroImg && heroImg.decode ? heroImg.decode().catch(() => {}) : Promise.resolve(),
    ]),
    new Promise((r) => setTimeout(r, 2400)),
  ]);

  const intro = gsap.timeline({ paused: true });
  const speed = seen ? 0.55 : 1;
  intro
    .to(".wordmark--loader .wordmark__top > span", { yPercent: 0, duration: 0.9 * speed, stagger: 0.08 })
    .to(".wordmark--loader .wordmark__script", { autoAlpha: 1, y: 0, duration: 0.8 * speed }, "<0.3")
    .to(".loader__bar span", { scaleX: 1, duration: 0.9 * speed, ease: "power2.inOut" }, "<")
    .addLabel("open")
    .to(".loader__inner", { autoAlpha: 0, y: -20, duration: 0.5, ease: "power2.in" }, "open")
    .to(".loader__panel--a", { yPercent: -101, duration: 1.1, ease: "expo.inOut" }, "open+=0.25")
    .to(".loader__panel--b", { yPercent: 101, duration: 1.1, ease: "expo.inOut" }, "<")
    .to(heroMedia, { scale: 1, duration: 2.2, ease: "expo.out" }, "open+=0.45")
    .to(heroLines, { yPercent: 0, duration: 1.3, stagger: 0.12 }, "open+=0.65")
    .to(heroFades, { y: 0, autoAlpha: 1, duration: 1.1, stagger: 0.1 }, "open+=0.95")
    .to(ball, { y: 0, duration: 1.25, ease: "bounce.out" }, "open+=0.9")
    .from(ball, { rotate: -220, duration: 1.6, ease: "power3.out" }, "<")
    .add(() => {
      root.classList.add("is-loaded");
      if (lenis) lenis.start();
      ScrollTrigger.refresh();
      // idle float
      gsap.to(ball.firstElementChild, { y: -10, duration: 1.8, ease: "sine.inOut", yoyo: true, repeat: -1 });
    }, "open+=1.4");

  ready.then(() => intro.play());

  /* ---------- Hero scroll parallax ---------- */
  gsap.timeline({
    scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true },
  })
    .to(heroMedia, { yPercent: 16, ease: "none" }, 0)
    .to(".hero__title", { yPercent: -18, ease: "none" }, 0)
    .to(".hero__bottom", { y: -40, autoAlpha: 0.2, ease: "none" }, 0)
    .to(ball, { y: window.innerHeight * 0.45, rotate: 260, ease: "none" }, 0);

  /* ---------- Marquee: infinite + reacts to scroll velocity ---------- */
  const mq = $("[data-marquee]");
  if (mq) {
    const loop = gsap.to(mq, { xPercent: -50, duration: 26, ease: "none", repeat: -1 });
    let dir = 1;
    ScrollTrigger.create({
      trigger: ".marquee", start: "top bottom", end: "bottom top",
      onUpdate: (self) => {
        const v = self.getVelocity();
        if (v !== 0) dir = v > 0 ? 1 : -1;
        const boost = Math.min(Math.abs(v) / 300, 5);
        gsap.to(loop, { timeScale: dir * (1 + boost), duration: 0.3, overwrite: true });
        gsap.to(loop, { timeScale: dir, duration: 1.2, delay: 0.3, overwrite: false });
      },
    });
  }

  /* ---------- Intro statement: words light up while scrolling ---------- */
  const introText = $("[data-words]");
  if (introText) {
    const words = splitWords(introText);
    const plain = words.filter((w) => w.classList.contains("w"));
    const pills = words.filter((w) => w.classList.contains("pill-img"));
    gsap.set(plain, { opacity: 0.14 });
    gsap.set(pills, { scale: 0, transformOrigin: "50% 50%" });
    const tl = gsap.timeline({
      scrollTrigger: { trigger: introText, start: "top 80%", end: "bottom 45%", scrub: 0.6 },
    });
    words.forEach((w, i) => {
      if (w.classList.contains("pill-img")) tl.to(w, { scale: 1, duration: 0.6, ease: "back.out(2)" }, i * 0.08);
      else tl.to(w, { opacity: 1, duration: 0.3, ease: "none" }, i * 0.08);
    });
  }

  /* ---------- Split headings ---------- */
  $$("[data-split]").forEach((h) => {
    const lines = splitLines(h);
    gsap.from(lines, {
      yPercent: 115, duration: 1.2, stagger: 0.1,
      scrollTrigger: { trigger: h, start: "top 85%" },
    });
  });

  /* ---------- Generic reveal ---------- */
  gsap.set("[data-reveal]", { y: 48, autoAlpha: 0 });
  ScrollTrigger.batch("[data-reveal]", {
    start: "top 88%",
    onEnter: (els) => gsap.to(els, { y: 0, autoAlpha: 1, duration: 1.1, stagger: 0.1, overwrite: true }),
  });

  /* ---------- Count up ---------- */
  $$("[data-count]").forEach((el) => {
    const end = Number(el.dataset.count);
    const obj = { v: 0 };
    gsap.to(obj, {
      v: end, duration: 1.6, ease: "power2.out",
      scrollTrigger: { trigger: el, start: "top 90%" },
      onUpdate: () => (el.textContent = Math.round(obj.v)),
    });
  });

  /* ---------- Image parallax inside cards ---------- */
  $$("[data-parallax]").forEach((img) => {
    gsap.fromTo(img, { yPercent: -6 }, {
      yPercent: 6, ease: "none",
      scrollTrigger: { trigger: img.closest("[data-parallax-wrap]") || img, start: "top bottom", end: "bottom top", scrub: true },
    });
  });
  $$(".bday__photo img, .contact__photo img, .intro__shot img").forEach((img) => {
    gsap.fromTo(img, { scale: 1.15 }, {
      scale: 1, ease: "none",
      scrollTrigger: { trigger: img.parentElement, start: "top bottom", end: "bottom 40%", scrub: true },
    });
  });

  /* ---------- Price counters ---------- */
  $$("[data-price]").forEach((el) => {
    const end = Number(el.dataset.price);
    const obj = { v: end - 600 };
    const fmt = (n) => Math.round(n).toLocaleString("de-DE");
    el.textContent = fmt(obj.v);
    gsap.to(obj, {
      v: end, duration: 1.4, ease: "power3.out",
      scrollTrigger: { trigger: el, start: "top 90%" },
      onUpdate: () => (el.textContent = fmt(obj.v)),
    });
  });

  /* ---------- Café: horizontal scroll on desktop, swipe on mobile ---------- */
  const mm = gsap.matchMedia();
  const cafe = $("[data-hscroll]");
  const track = $("[data-hscroll-track]");
  const dart = $("[data-dart]");

  mm.add("(min-width: 1024px)", () => {
    cafe.classList.add("hs-on");
    const dist = () => Math.max(0, track.scrollWidth - window.innerWidth);
    const tween = gsap.to(track, {
      x: () => -dist(), ease: "none",
      scrollTrigger: {
        trigger: cafe, pin: "[data-hscroll-pin]", start: "top top", end: () => "+=" + dist(),
        scrub: 0.8, invalidateOnRefresh: true, anticipatePin: 1,
        onUpdate: (self) => gsap.set("[data-hscroll-bar]", { scaleX: self.progress }),
      },
    });
    // inner image drift tied to the horizontal movement
    $$(".cafe__item img", track).forEach((img) => {
      gsap.fromTo(img, { xPercent: -6 }, {
        xPercent: 6, ease: "none",
        scrollTrigger: { trigger: img.parentElement, containerAnimation: tween, start: "left right", end: "right left", scrub: true },
      });
    });
    if (dart) {
      gsap.from(dart, {
        x: 260, y: -180, autoAlpha: 0, duration: 0.9, ease: "expo.out",
        scrollTrigger: { trigger: ".cafe__darts", containerAnimation: tween, start: "left 70%" },
      });
    }
    return () => cafe.classList.remove("hs-on");
  });

  mm.add("(max-width: 1023px)", () => {
    gsap.from(".cafe__intro > *", {
      y: 30, autoAlpha: 0, stagger: 0.1, duration: 1,
      scrollTrigger: { trigger: cafe, start: "top 75%" },
    });
    if (dart) {
      // horizontal swipe: animate the dart when its card becomes visible inside the scroller
      const card = $(".cafe__darts");
      gsap.set(dart, { x: 200, y: -140, autoAlpha: 0 });
      const io = new IntersectionObserver((en) => {
        if (en[0].isIntersecting) { gsap.to(dart, { x: 0, y: 0, autoAlpha: 1, duration: 0.9, ease: "expo.out" }); io.disconnect(); }
      }, { root: track, threshold: 0.6 });
      io.observe(card);
      return () => io.disconnect();
    }
  });

  /* ---------- Contact headline ---------- */
  gsap.from("[data-contact-line]", {
    yPercent: 115, duration: 1.3, stagger: 0.12,
    scrollTrigger: { trigger: ".contact__title", start: "top 80%" },
  });
  gsap.from(".contact__phone", {
    y: 60, autoAlpha: 0, duration: 1.2,
    scrollTrigger: { trigger: ".contact__phone", start: "top 90%" },
  });

  /* ---------- Footer wordmark ---------- */
  gsap.from(".footer__mark-top", {
    yPercent: 40, autoAlpha: 0, letterSpacing: "0.3em", duration: 1.6,
    scrollTrigger: { trigger: ".footer__mark", start: "top 92%" },
  });
  gsap.from(".footer__mark-script", {
    autoAlpha: 0, y: 30, duration: 1.4, delay: 0.25,
    scrollTrigger: { trigger: ".footer__mark", start: "top 92%" },
  });

  /* ---------- Refresh once all images are in ---------- */
  window.addEventListener("load", () => ScrollTrigger.refresh());
})();
