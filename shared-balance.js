(() => {
  const storageKey = "guthaben";
  const defaultBalance = 1200;
  const formatter = new Intl.NumberFormat("de-CH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  function get() {
    const stored = localStorage.getItem(storageKey);
    if (stored === null) return defaultBalance;

    const balance = Number(stored);
    return Number.isFinite(balance) && balance >= 0 ? balance : defaultBalance;
  }

  function render(balance) {
    const formatted = `${formatter.format(balance)} CHF`;
    document.querySelectorAll("#guthabenAnzeige, [data-shared-balance]").forEach((element) => {
      element.textContent = formatted;
    });
  }

  function set(balance) {
    if (!Number.isFinite(balance) || balance < 0) {
      throw new RangeError("Guthaben muss eine endliche, nicht negative Zahl sein.");
    }

    localStorage.setItem(storageKey, String(balance));
    render(balance);
    window.dispatchEvent(new CustomEvent("sharedbalancechange", { detail: { balance } }));
  }

  window.SharedBalance = Object.freeze({ get, set });
  render(get());

  window.addEventListener("storage", (event) => {
    if (event.key === storageKey || event.key === null) render(get());
  });
})();
