// lmnop.games/store/: the store for every game, in the page. ?game=<id> opens on one game's items.
(function () {
  document.getElementById("year").textContent = new Date().getFullYear();
  const host = document.getElementById("store");
  if (!host || !window.LMNOP || !window.LMNOP.store) { if (host) host.textContent = "The store couldn\u2019t load. Try reloading the page."; return; }
  window.LMNOP.store.mount(host, { title: "> Item select" });
})();
