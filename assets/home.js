// Every page: header tone, how things arrive, numbers that count up, words that fill in, the steps line, the questions.
// Home page also: the service cards, the work rows, the compare switch and the Nimbus floor picker.
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const root = document.documentElement, B = document.body, cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const IO = "IntersectionObserver" in window;

  // ---------- headlines: wrap each word so it can slide up out of its own slot ----------
  $$("[data-split]").forEach(el => {
    let i = 0; el.setAttribute("aria-label", el.textContent.trim());
    const walk = node => [...node.childNodes].forEach(n => {
      if (n.nodeType === 1) return walk(n);
      if (n.nodeType !== 3) return;
      const f = document.createDocumentFragment();
      n.textContent.split(/(\s+)/).forEach(t => {
        if (!t) return; if (/^\s+$/.test(t)) return f.append(" ");
        const w = document.createElement("span"), s = document.createElement("span");
        w.className = "wd"; w.setAttribute("aria-hidden", "true"); s.textContent = t; s.style.setProperty("--i", i++); w.append(s); f.append(w);
      });
      n.replaceWith(f);
    });
    walk(el);
  });

  // ---------- arrive on scroll ----------
  $$(".sec-head,.roll-head,.foot2-top,.foot3-top,.faq-side,.try-top,.cmp-text,.phead .wrap,.sv-text,.price-grid,.plan>div").forEach(h => $$("[data-rv]", h).forEach((e, i) => e.style.setProperty("--d", 120 + i * 90 + "ms")));
  const rv = $$("[data-rv],[data-split],[data-wipe]");
  if (reduce || !IO) rv.forEach(e => e.classList.add("in"));
  else {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px", threshold: .08 });
    rv.forEach(e => io.observe(e));
  }

  // ---------- numbers count up when they come into view ----------
  if (!reduce && IO) $$("[data-count]").forEach(el => {
    const n = +el.textContent; if (!n) return;
    const io = new IntersectionObserver(es => {
      if (!es[0].isIntersecting) return; io.disconnect();
      const t0 = performance.now(), D = 1400;
      const step = now => { const p = cl((now - t0) / D); el.textContent = Math.round(n * (1 - Math.pow(1 - p, 4))); if (p < 1) requestAnimationFrame(step); };
      el.textContent = "0"; requestAnimationFrame(step);
    }, { threshold: .6 });
    io.observe(el);
  });

  // ---------- words that fill in as you scroll ----------
  const fills = $$("[data-fill]").map(p => {
    const words = p.textContent.trim().split(/\s+/);
    p.setAttribute("aria-label", p.textContent.trim());
    p.innerHTML = words.map(w => `<span class="w" aria-hidden="true">${w}</span>`).join(" ");
    return { p, w: $$(".w", p) };
  });

  // ---------- services: the cards move only while they are on screen ----------
  const cards = $("[data-cards]");
  if (cards) {
    if (IO) new IntersectionObserver(es => cards.classList.toggle("play", es[0].isIntersecting), { rootMargin: "60px" }).observe(cards);
    else cards.classList.add("play");
    // the box of projects leans towards the mouse
    const tilt = $(".cube-tilt", cards), box = tilt && tilt.closest(".sc");
    if (box && !reduce) {
      box.addEventListener("pointermove", e => {
        if (e.pointerType !== "mouse") return;
        const r = box.getBoundingClientRect();
        tilt.style.setProperty("--my", (((e.clientX - r.left) / r.width - .5) * 110).toFixed(1) + "deg");
        tilt.style.setProperty("--mx", (((e.clientY - r.top) / r.height - .5) * -26).toFixed(1) + "deg");
      });
      box.addEventListener("pointerleave", () => { tilt.style.removeProperty("--my"); tilt.style.removeProperty("--mx"); });
    }
  }

  // ---------- scroll work, once a frame ----------
  const tones = $$("body [data-tone]"), steps = $("[data-steps]"), stepLi = steps ? $$(".step-list li", steps) : [];
  const grows = $$("[data-grow]"), rolls = $(".roll .roll-rows"), pars = $$("[data-par]");
  let tick = false;
  function onScroll() {
    tick = false;
    const H = innerHeight;
    // header colour follows the section under it; the globe (opening, wall, footer) is always dark
    let tone = "dark";
    if (!B.classList.contains("in-world") && !B.classList.contains("world-summon"))
      for (const s of tones) { const r = s.getBoundingClientRect(); if (r.top <= 38 && r.bottom > 38) tone = s.dataset.tone; }   // sheets overlap: the later one is on top
    if (root.dataset.tone !== tone) root.dataset.tone = tone;
    for (const f of fills) {
      const r = f.p.getBoundingClientRect(); if (r.bottom < -40 || r.top > H + 40) continue;
      const p = reduce ? 1 : cl((H * .86 - r.top) / (H * .42 + r.height)), n = Math.round(p * f.w.length);
      f.w.forEach((w, i) => w.classList.toggle("on", i < n));
    }
    for (const g of grows) {           // grows to full size as it comes up the screen
      const r = g.getBoundingClientRect(); if (r.bottom < -100 || r.top > H + 100) continue;
      g.style.setProperty("--g", reduce ? 1 : (.84 + .16 * cl((H - r.top) / (H * .7))).toFixed(4));
    }
    for (const el of pars) {            // drifts a little against the scroll
      const r = el.parentElement.getBoundingClientRect(); if (r.bottom < -100 || r.top > H + 100) continue;
      el.style.setProperty("--py", reduce ? "0px" : (((r.top + r.height / 2) - H / 2) * -(+el.dataset.par)).toFixed(1) + "px");
    }
    if (rolls && !reduce) {            // the two rows slide against each other with the scroll
      const r = rolls.getBoundingClientRect();
      if (r.bottom > 0 && r.top < H) rolls.style.setProperty("--sx", (((r.top + r.height / 2) - H / 2) * .14).toFixed(1) + "px");
    }
    if (steps) {
      const r = steps.getBoundingClientRect();
      if (r.bottom > 0 && r.top < H) {
        const p = reduce ? 1 : cl((H * .82 - r.top) / (H * .5 + r.height * .5));
        steps.style.setProperty("--p", p.toFixed(4));
        stepLi.forEach((li, i) => li.classList.toggle("on", p >= i / stepLi.length - .001));
      }
    }
  }
  const ask = () => { if (!tick) { tick = true; requestAnimationFrame(onScroll); } };
  addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask); onScroll();
  new MutationObserver(ask).observe(B, { attributes: true, attributeFilter: ["class"] });

  // ---------- same building, two websites: drag the line on a big screen, tap to switch on a phone ----------
  const cmp = $("[data-cmp]");
  if (cmp) {
    const input = $("input", cmp), picks = $$("[data-cmp-to]"), says = $$(".cmp-say p"), tap = matchMedia("(max-width:900px)");
    let touched = false, down = false, x = 50, raf = 0;
    const set = v => {
      x = cl(v, 0, 100); cmp.style.setProperty("--x", x + "%"); input.value = x;
      const usual = x > 50;
      picks.forEach(b => { const on = (+b.dataset.cmpTo > 50) === usual; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
      says.forEach(q => q.classList.toggle("on", (q.dataset.k === "usual") === usual));
    };
    const go = (to, D = 900) => {
      cancelAnimationFrame(raf); if (reduce) return set(to);
      const from = x, t0 = performance.now();
      const step = now => { const k = cl((now - t0) / D); set(from + (to - from) * (1 - Math.pow(1 - k, 4))); if (k < 1) raf = requestAnimationFrame(step); };
      raf = requestAnimationFrame(step);
    };
    const side = usual => usual ? (tap.matches ? 100 : 86) : (tap.matches ? 0 : 14);
    const at = e => { const r = cmp.getBoundingClientRect(); return (e.clientX - r.left) / r.width * 100; };
    picks.forEach(b => b.addEventListener("click", () => { touched = true; go(side(+b.dataset.cmpTo > 50)); }));
    input.addEventListener("input", () => { touched = true; cancelAnimationFrame(raf); set(+input.value); });
    cmp.addEventListener("pointerdown", e => { if (tap.matches) return; down = true; touched = true; cancelAnimationFrame(raf); set(at(e)); });
    cmp.addEventListener("click", () => { if (tap.matches) { touched = true; go(side(x <= 50)); } });
    addEventListener("pointermove", e => { if (down) set(at(e)); });
    addEventListener("pointerup", () => { down = false; }); addEventListener("pointercancel", () => { down = false; });
    tap.addEventListener("change", () => { cancelAnimationFrame(raf); set(tap.matches ? (x > 50 ? 100 : 0) : 50); });
    set(tap.matches ? 100 : 50);
    if (!reduce && IO) {
      const io = new IntersectionObserver(es => {
        if (!es[0].isIntersecting) return; io.disconnect();
        if (tap.matches) return void setTimeout(() => { if (!touched) go(0, 1500); }, 1100);     // phone: show the usual one, then wipe to ours
        const t0 = performance.now(), D = 2400;
        const step = now => {            // the line sways once to show it moves
          if (touched) return; const k = cl((now - t0) / D); set(50 + Math.sin(k * Math.PI * 2) * 24 * (1 - k * .25));
          if (k < 1) requestAnimationFrame(step); else set(50);
        };
        setTimeout(() => requestAnimationFrame(step), 500);
      }, { threshold: .5 });
      io.observe(cmp);
    } else if (tap.matches) set(0);
  }

  // ---------- try it: pick a floor on the Nimbus tower ----------
  const st = $("[data-try]"), T = window.TRY;
  if (st && T) {
    const btns = $$(".try-floors button", st), strip = $(".try-strip", st), pills = $$(".try-strip button", st), tag = $(".try-tag", st), info = $(".try-info", st), imgs = $$(".try-room img", st);
    const sold = new Set(T.sold), held = new Set(T.held), LABEL = { free: "Available", held: "On hold", sold: "Sold" };
    let cur = 0, turn = 0;
    function show(f, user) {
      const z = T.zones.find(z => f >= z.from && f <= z.to); if (!z) return;
      const sky = z.id === "sky"; if (sky) f = 19; if (f === cur) return; cur = f;
      const b = btns.find(b => +b.dataset.f === f);
      btns.forEach(x => x.classList.toggle("on", x === b));
      tag.style.left = b.style.left; tag.style.top = `calc(${b.style.top} + ${b.style.height} / 2)`;
      tag.firstElementChild.textContent = sky ? "19\u201320" : f;
      const pill = pills.find(x => +x.dataset.f === f);
      pills.forEach(x => { x.classList.toggle("on", x === pill); x.setAttribute("aria-pressed", x === pill); });
      if (pill && strip.clientWidth) strip.scrollTo({ left: pill.offsetLeft - strip.clientWidth / 2 + pill.offsetWidth / 2, behavior: user && !reduce ? "smooth" : "auto" });
      $(".try-zone", st).textContent = z.name;
      $(".try-floor b", st).textContent = f;
      $(".try-high", st).textContent = Math.round(f * T.fh) + " m above the street";
      $(".try-homes", st).innerHTML = z.units.map(([id, beds, size]) => {
        const k = f + id, s = sold.has(k) ? "sold" : held.has(k) ? "held" : "free";
        return `<li class="${s}"><b>${k}</b><span>${beds} &middot; ${size} m&sup2;</span><i>${LABEL[s]}</i></li>`;
      }).join("");
      const room = z.rooms[(user ? ++turn : 0) % z.rooms.length];       // each new floor shows the next room
      imgs.forEach(i => i.classList.toggle("on", i.dataset.r === room));
      $(".try-roomname", st).textContent = T.roomNames[room];
      if (user) { st.classList.add("used"); info.classList.remove("swap"); void info.offsetWidth; info.classList.add("swap"); }
    }
    const pick = el => { if (el && el.dataset && el.dataset.f && el.closest(".try-floors,.try-strip")) show(+el.dataset.f, true); };
    st.addEventListener("pointerover", e => { if (e.pointerType === "mouse") pick(e.target); });
    st.addEventListener("click", e => pick(e.target));
    show(12, false);
    if (IO) {
      const io = new IntersectionObserver(es => {
        if (!es[0].isIntersecting) return; io.disconnect(); st.classList.add("seen");
        if (!reduce) [13, 14, 15, 14].forEach((f, i) => setTimeout(() => { if (!st.classList.contains("used")) show(f, false); }, 900 + i * 420));   // the light walks up a few floors, to show it is alive
      }, { threshold: .3 });
      io.observe(st);
    } else st.classList.add("seen");
  }

  // ---------- questions: one open at a time ----------
  const faq = $("[data-faq]");
  faq?.addEventListener("toggle", e => { if (e.target.open) $$("details[open]", faq).forEach(d => { if (d !== e.target) d.open = false; }); }, true);
})();
