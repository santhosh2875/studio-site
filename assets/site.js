// Shared bits: header state, play clips only while they are on screen, the 3-question planner.
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const onScroll = () => document.body.classList.toggle("scrolled", scrollY > 12);
  addEventListener("scroll", onScroll, { passive: true }); onScroll();

  // clips: play when visible, pause when not (saves battery on phones)
  const vids = document.querySelectorAll("video.inview");
  if (vids.length && "IntersectionObserver" in window) {
    const io = new IntersectionObserver(es => es.forEach(e => {
      const v = e.target;
      if (e.isIntersecting && !reduce) { v.preload = "auto"; v.play().catch(() => {}); } else v.pause();
    }), { threshold: .35 });
    vids.forEach(v => io.observe(v));
  }

  // clip covers: fetched only when the clip comes near the screen, so a page does not pay for clips nobody reaches
  const covers = document.querySelectorAll("video[data-poster]");
  if (covers.length) {
    const set = v => { v.poster = v.dataset.poster; v.removeAttribute("data-poster"); };
    if ("IntersectionObserver" in window) {
      const po = new IntersectionObserver((es, o) => es.forEach(e => { if (e.isIntersecting) { set(e.target); o.unobserve(e.target); } }), { rootMargin: "500px" });
      covers.forEach(v => po.observe(v));
    } else covers.forEach(set);
  }

  // planner: three taps -> one prefilled message
  document.querySelectorAll("[data-quiz]").forEach(form => {
    const steps = [...form.querySelectorAll(".q-step")], done = form.querySelector(".q-done");
    const answers = [];
    const show = i => steps.forEach((s, k) => s.hidden = k !== i);
    form.addEventListener("click", e => {
      const b = e.target.closest(".q-opts .chip"); if (!b) return;
      const i = steps.indexOf(b.closest(".q-step")); answers[i] = b.dataset.a;
      b.parentNode.querySelectorAll(".chip").forEach(c => c.classList.toggle("on", c === b));
      if (i < steps.length - 1) setTimeout(() => show(i + 1), 180);
      else setTimeout(finish, 180);
    });
    function finish() {
      steps.forEach(s => s.hidden = true); done.hidden = false;
      const text = "Hi, I'd like to start a project.\n" + steps.map((st, k) => `- ${st.dataset.k || "Q" + (k + 1)}: ${answers[k]}`).join("\n");
      form.querySelector(".q-sum").textContent = answers.join(" \u00b7 ");
      const send = form.querySelector(".q-send"), S = window.STUDIO || {};
      if (S.wa) send.href = `https://wa.me/${S.wa}?text=${encodeURIComponent(text)}`;
      else {
        send.href = S.msg;
        send.onclick = () => { navigator.clipboard?.writeText(text).then(() => form.querySelector(".q-note").hidden = false).catch(() => {}); };
      }
    }
    form.querySelector(".q-restart").addEventListener("click", () => {
      answers.length = 0; done.hidden = true; form.querySelectorAll(".chip.on").forEach(c => c.classList.remove("on"));
      form.querySelector(".q-note").hidden = true; show(0);
    });
  });
})();

// Page change: leaving, a light panel with the name comes down from the top with a slanted edge (0.9 s);
// arriving, the new page rises up from the bottom under the same slanted edge.
(() => {
  const WIPE = 900, el = document.querySelector(".wipe"); if (!el) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const eio = t => t >= 1 ? 1 : t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const edge = k => { const H = innerHeight, sl = H * .22 * (1 - k) * (1 - k), yl = (1 - k) * (H + sl * 1.2) - sl * .2; return { H, yl, yr: yl + sl }; };
  // arriving
  if (document.documentElement.classList.contains("wipe-in") && !reduce) {
    const t0 = performance.now();
    const step = now => {
      const k = eio((now - t0) / WIPE), { H, yl, yr } = edge(k);
      // the light part is what is still above the rising edge of the new page
      el.style.clipPath = k >= 1 ? "inset(0 0 100% 0)" : `polygon(0 0,100% 0,100% ${yr.toFixed(1)}px,0 ${(yl - 2).toFixed(1)}px)`;
      if (yl < 76) document.documentElement.classList.remove("wipe-hdr");
      if (k < 1) requestAnimationFrame(step); else document.documentElement.classList.remove("wipe-in");
    };
    requestAnimationFrame(step);
  } else document.documentElement.classList.remove("wipe-in", "wipe-hdr");
  // leaving
  let leaving = false;
  const go = url => {
    if (leaving) return; leaving = true;
    if (reduce) { location.href = url; return; }
    try { sessionStorage.setItem("wipe", "1"); } catch (e) {}
    const t0 = performance.now(); let gone = false; const nav = () => { if (!gone) { gone = true; location.href = url; } };
    el.classList.add("on");
    const step = now => {
      if (!leaving) return;
      const k = eio(Math.max(0, now - t0) / WIPE), { H, yl, yr } = edge(k);
      el.style.clipPath = k >= 1 ? "none" : `polygon(0 0,100% 0,100% ${(H - yl + 2).toFixed(1)}px,0 ${(H - yr).toFixed(1)}px)`;
      if (H - yr > 30) document.documentElement.classList.add("wipe-hdr");
      if (k < 1) requestAnimationFrame(step); else nav();
    };
    requestAnimationFrame(step); setTimeout(nav, WIPE + 400);
  };
  window.studioGo = go;
  document.addEventListener("click", e => {
    const a = e.target.closest?.("a[href]");
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === "_blank" || a.hasAttribute("download") || (a.hasAttribute("data-showroom") && window.world)) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || /\.(pdf|jpg|png|mp4|zip)$/i.test(url.pathname)) return;
    if (url.pathname === location.pathname && url.search === location.search) return;   // same page (hash links)
    e.preventDefault(); go(url.href);
  });
  addEventListener("pageshow", e => { if (e.persisted) { leaving = false; el.classList.remove("on"); el.style.clipPath = ""; document.documentElement.classList.remove("wipe-hdr"); } });
})();

// Pages that end with the globe but do not start with it: load the globe late (when the ending is near, when a Showroom
// link is about to be used, or once the page is idle), so it costs nothing while the page opens.
(() => {
  const host = document.querySelector("[data-world][data-lazy]"); if (!host) return;
  let asked = false;
  const load = () => { if (asked) return; asked = true; const s = document.createElement("script"); s.src = host.dataset.lazy; document.head.append(s); };
  const foot = document.querySelector("[data-globe-foot]");
  if (foot && "IntersectionObserver" in window) new IntersectionObserver((es, io) => { if (es.some(e => e.isIntersecting)) { io.disconnect(); load(); } }, { rootMargin: "200% 0px" }).observe(foot);
  else load();
  const near = e => { if (e.target.closest?.("[data-showroom]")) load(); };
  document.addEventListener("pointerover", near, { passive: true }); document.addEventListener("touchstart", near, { passive: true });
  // on a big screen with no data saving, fetch it once the page is idle, so the Showroom opens at once
  addEventListener("load", () => { if (innerWidth > 900 && !navigator.connection?.saveData) setTimeout(load, 2500); });
  // a Showroom link clicked before the globe is ready: wait for it, then open the wall the usual way
  document.addEventListener("click", e => {
    const a = e.target.closest?.("[data-showroom]"); if (!a || window.world || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault(); load(); const t0 = performance.now();
    const wait = () => {
      const w = window.world, late = performance.now() - t0 > 6000;
      if (w) { if (w.mode !== "intro" || w.enter() || late) return; setTimeout(wait, 150); }
      else if (late) location.href = a.href; else setTimeout(wait, 120);
    };
    wait();
  }, true);
})();

// "Back to top" in the footer
document.addEventListener("click", e => {
  if (!e.target.closest?.("[data-top]")) return;
  e.preventDefault(); scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
});
