const KEY = "cc_v1"; // gleicher Key wie Casino-Seiten -> geteiltes Guthaben
const state = Object.assign({ cash: 1200, hold: {} }, JSON.parse(localStorage.getItem(KEY) || "{}"));
const COINS = [
    { id: "btc-bitcoin",     name: "Bitcoin",  sym: "BTC", icon: "₿", color: "#f7931a" },
    { id: "eth-ethereum", name: "Ethereum", sym: "ETH", icon: "Ξ", color: "#627eea" },
    { id: "bnb-binance-coin", name: "BNB",      sym: "BNB", icon: "B", color: "#f3ba2f" },
    { id: "sol-solana", name: "Solana",   sym: "SOL", icon: "S", color: "#14f195" }
];
// Fallback-Preise, falls die API nicht erreichbar ist
const prices = { "btc-bitcoin": 62976, "eth-ethereum": 2400, "bnb-binance-coin": 580, "sol-solana": 140 };
const rate = {}; // CHF pro USD (für den Chart, History gibt es nur in USD/BTC)
const API = "https://api.coinpaprika.com/v1"; // Free-Plan: kein API-Key nötig
let current = null;
let live = false;

const $ = id => document.getElementById(id);
const chf = n => n.toLocaleString("de-CH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function save() {
    localStorage.setItem(KEY, JSON.stringify(state));
    $("guthabenAnzeige").textContent = chf(state.cash) + " CHF";
}

function portfolioValue() {
    return COINS.reduce((sum, c) => sum + (state.hold[c.id] ? state.hold[c.id].qty * prices[c.id] : 0), 0);
}

// ---------- Back to top ----------
$("backtotop").addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

// ---------- Coin-Buttons ----------
function renderButtons() {
    $("coinButtons").innerHTML = COINS.map(c =>
        `<button class="Bitcoin-button ${current === c ? "active" : ""}" data-id="${c.id}">${c.name}</button>`
    ).join("");
    document.querySelectorAll(".Bitcoin-button").forEach(b =>
        b.addEventListener("click", () => selectCoin(COINS.find(c => c.id === b.dataset.id)))
    );
}

function selectCoin(coin) {
    current = coin;
    renderButtons();
    renderPreis();
    renderWidget();
    drawChart();
}

function renderPreis() {
    $("kursPreis").textContent = current ? `${current.name}: ${chf(prices[current.id])} CHF` : "";
}

// ---------- Kauf-Widget ----------
function renderWidget() {
    const c = current;
    const h = state.hold[c.id] || { qty: 0, cost: 0 };
    const value = h.qty * prices[c.id];
    const pl = value - h.cost;
    const oldAmount = $("amount") ? $("amount").value : "0.001";

    document.querySelector(".kauf-section").innerHTML = `
        <div class="widget-header">
            <span class="coin-icon" style="background:${c.color}">${c.icon}</span>
            <span class="coin-price">${chf(prices[c.id])}</span>
        </div>

        <label class="betrag-label">BETRAG (${c.sym})</label>
        <input type="number" id="amount" class="betrag-input" min="0" step="any" value="${oldAmount}">
        <div class="konto-row"><span>Kosten</span><span id="kosten"></span></div>

        <div class="widget-buttons">
            <button class="kaufen-btn" id="buyBtn">KAUFEN</button>
            <button class="verkaufen-btn" id="sellBtn">VERKAUFEN</button>
        </div>
        <p class="msg" id="msg"></p>

        <div class="konto-block">
            <h4>KONTO STAND</h4>
            <div class="konto-row"><span>Cash</span><span>${chf(state.cash)} CHF</span></div>
            <div class="konto-row"><span>Portfolio</span><span>${chf(portfolioValue())} CHF</span></div>
            <div class="konto-row total"><span>Gesamt</span><span>${chf(state.cash + portfolioValue())} CHF</span></div>
        </div>

        <div class="konto-block">
            <h4>DEIN ${c.sym}</h4>
            <div class="konto-row"><span>Menge</span><span>${h.qty.toFixed(6)}</span></div>
            <div class="konto-row"><span>Wert</span><span>${chf(value)} CHF</span></div>
            <div class="konto-row"><span>P&amp;L</span><span class="${pl < 0 ? "negative" : "positive"}">${chf(pl)} CHF</span></div>
        </div>
    `;

    const updateKosten = () => $("kosten").textContent = chf((+$("amount").value || 0) * prices[c.id]) + " CHF";
    updateKosten();
    $("amount").addEventListener("input", updateKosten);
    $("buyBtn").addEventListener("click", buy);
    $("sellBtn").addEventListener("click", sell);
}

function msg(text) { if ($("msg")) $("msg").textContent = text; }

function buy() {
    const qty = +$("amount").value;
    const cost = qty * prices[current.id];
    if (!(qty > 0)) return msg("Bitte eine gültige Menge eingeben.");
    if (cost > state.cash) return msg("Nicht genug Guthaben.");
    const h = state.hold[current.id] || { qty: 0, cost: 0 };
    state.cash -= cost;
    state.hold[current.id] = { qty: h.qty + qty, cost: h.cost + cost };
    save();
    renderWidget();
    msg(`${qty} ${current.sym} gekauft.`);
}

function sell() {
    const qty = +$("amount").value;
    const h = state.hold[current.id] || { qty: 0, cost: 0 };
    if (!(qty > 0)) return msg("Bitte eine gültige Menge eingeben.");
    if (qty > h.qty + 1e-12) return msg(`Du besitzt nur ${h.qty.toFixed(6)} ${current.sym}.`);
    state.cash += qty * prices[current.id];
    state.hold[current.id] = { qty: h.qty - qty, cost: h.cost * (1 - qty / h.qty) };
    save();
    renderWidget();
    msg(`${qty} ${current.sym} verkauft.`);
}

// ---------- Chart (7 Tage) ----------
async function drawChart() {
    const cv = $("chart"), ctx = cv.getContext("2d");
    ctx.clearRect(0, 0, cv.width, cv.height);
    const coin = current;
    try {
        const start = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
        const r = await fetch(`${API}/tickers/${coin.id}/historical?start=${start}&interval=1d&limit=8&quote=usd`);
        if (!r.ok) throw new Error(r.status);
        const k = rate[coin.id] || 1; // USD -> CHF
        const p = (await r.json()).map(t => t.price * k);
        if (coin !== current) return; // inzwischen anderer Coin gewählt
        const mn = Math.min(...p), mx = Math.max(...p);
        ctx.strokeStyle = coin.color; ctx.lineWidth = 2; ctx.beginPath();
        p.forEach((v, i) => {
            const x = 10 + i / (p.length - 1) * (cv.width - 20);
            const y = cv.height - 30 - (v - mn) / (mx - mn || 1) * (cv.height - 60);
            i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        });
        ctx.stroke();
        ctx.fillStyle = "#ffd700"; ctx.font = "14px sans-serif";
        ctx.fillText(`7 Tage: ${chf(mn)} – ${chf(mx)} CHF`, 12, cv.height - 8);
    } catch (e) {
        ctx.fillStyle = "#ffd700"; ctx.font = "16px sans-serif";
        ctx.fillText("Chart nicht verfügbar (API nicht erreichbar)", 20, 40);
    }
}

// ---------- Live-Preise (Coinpaprika) ----------
async function loadPrices() {
    try {
        const res = await Promise.all(COINS.map(c =>
            fetch(`${API}/tickers/${c.id}?quotes=CHF,USD`).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
        ));
        res.forEach((d, i) => {
            prices[COINS[i].id] = d.quotes.CHF.price;
            rate[COINS[i].id] = d.quotes.CHF.price / d.quotes.USD.price;
        });
        live = true;
    } catch (e) { live = false; }
    $("status").textContent = live ? "Live-Kurse (Coinpaprika), Update alle 5 Min." : "DEMO-Kurse (API nicht erreichbar)";
    renderPreis();
    if (current) {
        const keep = $("amount") ? $("amount").value : null;
        renderWidget();
        if (keep) { $("amount").value = keep; $("amount").dispatchEvent(new Event("input")); }
    }
}

save();
renderButtons();
loadPrices();
setInterval(loadPrices, 300000); // Free-Plan: 20'000 Calls/Monat