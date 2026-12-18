// Case page: "Try it live" opens the real demo full screen over the page, with a clear Close.
(() => {
  const box = document.querySelector("[data-live-box]"); if (!box) return;
  const frame = box.querySelector("iframe");
  let opener = null;
  const open = url => {
    if (frame.src !== url) { box.classList.remove("ready"); frame.onload = () => box.classList.add("ready"); frame.src = url; }
    box.hidden = false; document.documentElement.style.overflow = "hidden";
    history.pushState({ live: 1 }, "", "#live"); box.querySelector(".live-x").focus();
  };
  const close = fromPop => {
    if (box.hidden) return;
    box.hidden = true; document.documentElement.style.overflow = "";
    if (!fromPop && history.state?.live) history.back();
    opener?.focus();
  };
  document.querySelectorAll("[data-live]").forEach(b => b.addEventListener("click", () => { opener = b; open(b.dataset.live); }));
  box.querySelector(".live-x").addEventListener("click", () => close());
  addEventListener("keydown", e => { if (e.key === "Escape") close(); });
  addEventListener("popstate", () => close(true));
  if (location.hash === "#live") history.replaceState(null, "", location.pathname);
})();
