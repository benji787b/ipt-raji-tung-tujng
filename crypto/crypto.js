(() => {
  const root = document.getElementById("crypto-chip");
  const $ = (selector) => root.querySelector(selector);
  const api = "https://api.coinpaprika.com/v1"; // Free-Plan: kein API-Key nötig
  const storageKey = "crypto_chip_trading_v1";

  const demo = [
    ["btc-bitcoin", "BTC", "Bitcoin", 89200, 2.14],
    ["eth-ethereum", "ETH", "Ethereum", 2340, -1.05],
    ["bnb-binance-coin", "BNB", "BNB", 558, 0.41],
    ["sol-solana", "SOL", "Solana", 172, 3.67],
    ["xrp-xrp", "XRP", "XRP", 2.18, -2.31],
    ["ada-cardano", "ADA", "Cardano", 0.69, 1.88],
    ["doge-dogecoin", "DOGE", "Dogecoin", 0.312, -3.14],
    ["avax-avalanche", "AVAX", "Avalanche", 27.4, 2.55],
    ["dot-polkadot", "DOT", "Polkadot", 4.82, -0.72],
    ["link-chainlink", "LINK", "Chainlink", 13.6, 1.23]
  ].map(([id, symbol, name, price, change]) => ({ id, symbol, name, price, change }));

  const chf = new Intl.NumberFormat("de-CH", { style: "currency", currency: "CHF" });
  const quantity = new Intl.NumberFormat("de-CH", { maximumFractionDigits: 8 });
  const money = (value) => chf.format(value);
  const amountInput = $("#crypto-amount");
  const refresh = $("[data-refresh]");
  const buy = $("[data-buy]");
  const sell = $("[data-sell]");

  let account = { balance: SharedBalance.get(), holdings: {} };
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved && saved.holdings && typeof saved.holdings === "object") {
      if (localStorage.getItem("guthaben") === null &&
          Number.isFinite(saved.balance) && saved.balance >= 0) {
        account.balance = saved.balance;
        SharedBalance.set(account.balance);
      }
      account.holdings = Object.fromEntries(Object.entries(saved.holdings).filter(
          ([, h]) => h && Number.isFinite(h.amount) && h.amount > 0 &&
            Number.isFinite(h.avgBuyPrice) && h.avgBuyPrice > 0
      ));
    }
  } catch {}

  let coins = demo;
  let selectedId = coins[0].id;
  let usingDemo = true;
  let chartRequest = 0;
  const selected = () => coins.find((coin) => coin.id === selectedId);
  const owned = () => Object.hasOwn(account.holdings, selectedId) ? account.holdings[selectedId] : null;
  const amount = () => amountInput.valueAsNumber;

  function message(text, success = false) {
    const el = $("[data-message]");
    el.textContent = text;
    el.className = success ? "positive" : "negative";
  }

  function renderAccount() {
    const coin = selected();
    const holding = owned();
    const totalPortfolio = Object.entries(account.holdings).reduce((sum, [id, h]) => {
      const price = coins.find((c) => c.id === id)?.price ?? h.avgBuyPrice;
      return sum + h.amount * price;
    }, 0);
    const qty = amount();
    const cost = qty * coin.price;
    const valid = Number.isFinite(qty) && qty > 0 && Number.isFinite(cost) && cost > 0;

    $("[data-balance]").textContent = money(account.balance);
    $("[data-portfolio]").textContent = money(totalPortfolio);
    $("[data-total]").textContent = money(account.balance + totalPortfolio);
    $("[data-holding]").textContent = `${quantity.format(holding?.amount ?? 0)} ${coin.symbol}`;

    const pnl = holding ? holding.amount * (coin.price - holding.avgBuyPrice) : 0;
    const pnlEl = $("[data-pnl]");
    pnlEl.textContent = money(pnl);
    pnlEl.className = pnl >= 0 ? "positive" : "negative";

    $("[data-cost]").textContent = valid ? `Geschätzter Betrag: ${money(cost)}` : "Geschätzter Betrag: –";
    buy.disabled = !valid || cost > account.balance;
    sell.disabled = !valid || !holding || qty > holding.amount;
  }

  window.addEventListener("sharedbalancechange", (event) => {
    account.balance = event.detail.balance;
    renderAccount();
  });

  function trade(isBuy) {
    const coin = selected();
    const qty = amount();
    const value = qty * coin.price;
    const holding = owned();
    if (!Number.isFinite(qty) || qty <= 0 || !Number.isFinite(value) || value <= 0) {
      return message("Bitte gib eine gültige Menge ein.");
    }
    if (isBuy) {
      if (value > account.balance) return message("Nicht genug CHF.");
      const previous = holding?.amount ?? 0;
      const next = previous + qty;
      account.holdings[coin.id] = {
        amount: next,
        avgBuyPrice: (previous * (holding?.avgBuyPrice ?? 0) + value) / next
      };
      account.balance -= value;
    } else {
      if (!holding || qty > holding.amount) return message("Nicht genug Coins.");
      holding.amount -= qty;
      if (holding.amount === 0) delete account.holdings[coin.id];
      account.balance += value;
    }

    let saved = true;
    try {
      SharedBalance.set(account.balance);
      localStorage.setItem(storageKey, JSON.stringify({ holdings: account.holdings }));
    } catch { saved = false; }
    amountInput.value = "";
    renderAccount();
    message(
      `${quantity.format(qty)} ${coin.symbol} ${isBuy ? "gekauft" : "verkauft"}.` +
      (saved ? "" : " Der Browser konnte den Stand nicht speichern."),
      saved
    );
  }

  function drawChart(prices, label) {
    const low = Math.min(...prices);
    const high = Math.max(...prices);
    const points = prices.map((price, i) => {
      const x = 4 + i * 632 / (prices.length - 1);
      const y = high === low ? 80 : 150 - (price - low) / (high - low) * 140;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    $("[data-line]").setAttribute("points", points.join(" "));
    $("[data-chart]").setAttribute("aria-label", `${selected().symbol}: ${label}`);
    $("[data-chart-note]").textContent = label;
  }

  function drawDemoChart(coin) {
    const start = coin.price / (1 + Math.max(-99, coin.change) / 100);
    const prices = Array.from({ length: 43 }, (_, i) => {
      const t = i / 42;
      return start + (coin.price - start) * t +
        Math.sin(t * Math.PI) * Math.sin(t * 30) * coin.price * 0.012;
    });
    drawChart(prices, "Simulierter Verlauf – keine historischen Marktdaten");
  }

  async function getJson(url) {
    const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  }

  async function loadChart() {
    const coin = selected();
    const request = ++chartRequest;
    if (usingDemo) return drawDemoChart(coin);

    $("[data-line]").setAttribute("points", "");
    $("[data-chart-note]").textContent = "Kursverlauf wird geladen …";
    try {
      // Historie gibt es im Free-Plan nur in USD/BTC -> auf den aktuellen CHF-Preis skaliert
      const start = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
      const data = await getJson(
        `${api}/tickers/${encodeURIComponent(coin.id)}/historical?start=${start}&interval=1d&limit=8&quote=usd`
      );
      const usd = data.map((t) => t.price).filter(Number.isFinite);
      if (usd.length < 2) throw new Error("Keine Chartdaten");
      const factor = coin.price / usd[usd.length - 1];
      if (request === chartRequest) drawChart(usd.map((p) => p * factor), "7 Tage · Tageswerte · Coinpaprika (in CHF umgerechnet)");
    } catch {
      if (request === chartRequest) drawDemoChart(coin);
    }
  }

  function updateSelection() {
    const coin = selected();
    $("[data-coin-name]").textContent = `${coin.name} (${coin.symbol})`;
    $("[data-price]").textContent = money(coin.price);
    const change = $("[data-change]");
    change.textContent = `${coin.change >= 0 ? "+" : ""}${coin.change.toFixed(2)} % / 24 h`;
    change.className = coin.change >= 0 ? "positive" : "negative";
    $("[data-amount-label]").textContent = `Menge (${coin.symbol})`;
    for (const button of $("[data-coins]").children) {
      button.setAttribute("aria-pressed", String(button.dataset.id === coin.id));
    }
    renderAccount();
    loadChart();
  }

  function renderCoins() {
    const list = $("[data-coins]");
    list.replaceChildren();
    for (const coin of coins) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "coin";
      button.dataset.id = coin.id;

      const name = document.createElement("span");
      const price = document.createElement("span");
      const change = document.createElement("span");
      name.textContent = `${coin.symbol} · ${coin.name}`;
      price.textContent = money(coin.price);
      change.textContent = `${coin.change >= 0 ? "+" : ""}${coin.change.toFixed(2)} %`;
      change.className = coin.change >= 0 ? "positive" : "negative";
      button.append(name, price, change);
      button.addEventListener("click", () => {
        selectedId = coin.id;
        amountInput.value = "";
        message("");
        updateSelection();
      });
      list.append(button);
    }
    updateSelection();
  }

  async function loadPrices() {
    if (refresh.disabled) return;
    refresh.disabled = true;
    $("[data-status]").textContent = usingDemo
      ? "Demokurse aktiv · Live-Kurse werden geladen …"
      : "Live-Kurse werden aktualisiert …";
    try {
      // Ein Aufruf für alle Coins; die Top 10 nach Rang werden ausgewählt
      const data = await getJson(`${api}/tickers?quotes=CHF`);
      const next = data
        .filter((c) => c.rank > 0 && Number.isFinite(c.quotes?.CHF?.price) && c.quotes.CHF.price > 0)
        .sort((a, b) => a.rank - b.rank)
        .slice(0, 10)
        .map((c) => ({
          id: c.id,
          symbol: c.symbol.toUpperCase(),
          name: c.name,
          price: c.quotes.CHF.price,
          change: Number.isFinite(c.quotes.CHF.percent_change_24h) ? c.quotes.CHF.percent_change_24h : 0
        }));
      if (!next.length) throw new Error("Keine Kurse");
      coins = next;
      if (!selected()) {
        selectedId = coins[0].id;
        amountInput.value = "";
      }
      usingDemo = false;
      renderCoins();
      $("[data-status]").textContent = `Coinpaprika · ${new Date().toLocaleTimeString("de-CH")}`;
    } catch {
      $("[data-status]").textContent = usingDemo
        ? "Coinpaprika nicht erreichbar · Demokurse aktiv"
        : "Aktualisierung fehlgeschlagen · Letzte Kurse werden angezeigt";
    } finally {
      refresh.disabled = false;
    }
  }

  amountInput.addEventListener("input", () => { message(""); renderAccount(); });
  refresh.addEventListener("click", loadPrices);
  buy.addEventListener("click", () => trade(true));
  sell.addEventListener("click", () => trade(false));

  renderCoins();
  loadPrices();
  setInterval(loadPrices, 300000); // alle 5 Min. (Free-Plan: 20'000 Calls/Monat)
})();