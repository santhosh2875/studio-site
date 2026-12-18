// Work page: switch between the wall, the swipe feed and the list; the chips filter the feed and the list.
(() => {
  const B = document.body, params = new URLSearchParams(location.search);
  function setView(v) {
    B.classList.remove("view-wall", "view-feed", "view-list"); B.classList.add("view-" + v);
    document.querySelectorAll("[data-view]").forEach(b => b.classList.toggle("on", b.dataset.view === v));
    const u = new URL(location.href); v === "wall" ? u.searchParams.delete("view") : u.searchParams.set("view", v);
    history.replaceState(history.state, "", u);
  }
  function setBand(k) {
    document.querySelectorAll(".wbar [data-band]").forEach(c => c.classList.toggle("on", c.dataset.band === k));
    document.querySelectorAll(".fcard,.lrow").forEach(el => el.classList.toggle("dim", k !== "all" && el.dataset.band !== k));
    const u = new URL(location.href); k === "all" ? u.searchParams.delete("band") : u.searchParams.set("band", k); history.replaceState(history.state, "", u);
  }
  document.querySelectorAll("[data-view]").forEach(b => b.addEventListener("click", () => setView(b.dataset.view)));
  document.querySelectorAll(".wbar [data-band]").forEach(c => c.addEventListener("click", () => setBand(c.dataset.band)));
  setView(params.get("view") || "wall"); setBand(params.get("band") || "all");
})();
