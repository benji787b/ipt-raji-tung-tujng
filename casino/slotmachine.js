// ===== Guthaben (gleicher LocalStorage-Key wie auf den anderen Seiten) =====
let guthaben = parseFloat(localStorage.getItem("guthaben"));
if (isNaN(guthaben)) guthaben = 1200;

const guthabenAnzeige = document.getElementById("guthabenAnzeige");
const reelsEl = document.getElementById("reels");
const lineOverlay = document.getElementById("lineOverlay");
const messageEl = document.getElementById("slotMessage");
const historyEl = document.getElementById("history");
const paytableEl = document.getElementById("paytable");
const betInput = document.getElementById("betInput");
const spinBtn = document.getElementById("spinBtn");
const quickBtns = document.querySelectorAll(".sm-quick-btn");

const runden = (x) => Math.round(x * 100) / 100;
const MAX_EINSATZ = 1000;

function guthabenAktualisieren() {
    if (guthabenAnzeige) guthabenAnzeige.textContent = guthaben.toFixed(2) + " CHF";
    localStorage.setItem("guthaben", guthaben);
}
guthabenAktualisieren();

// Optionaler Reset-Button in der Topbar (nur wenn er id="resetBtn" hat)
const resetBtn = document.getElementById("resetBtn");
if (resetBtn) {
    resetBtn.addEventListener("click", () => {
        guthaben = 1200;
        guthabenAktualisieren();
    });
}

// ===== Symbole: weight = Häufigkeit, mult = Auszahlung (x Einsatz) =====
// Gewichte so gewählt, dass die Auszahlungsquote bei ca. 95 % liegt.
// K und Q sind Füllsymbole ohne Gewinn.
const SYMBOLE = [
    { key: "diamond", weight: 1,  mult: 50 },
    { key: "seven",   weight: 2,  mult: 25 },
    { key: "crown",   weight: 3,  mult: 15 },
    { key: "bar",     weight: 5,  mult: 10 },
    { key: "chip",    weight: 8,  mult: 6 },
    { key: "ace",     weight: 11, mult: 4 },
    { key: "coin",    weight: 14, mult: 3 },
    { key: "king",    weight: 3,  mult: 0 },
    { key: "queen",   weight: 3,  mult: 0 }
];
const gesamtGewicht = SYMBOLE.reduce((summe, s) => summe + s.weight, 0);

function multVon(key) {
    return SYMBOLE.find(s => s.key === key).mult;
}

function zufallsSymbol() {
    let r = Math.random() * gesamtGewicht;
    for (const s of SYMBOLE) {
        r -= s.weight;
        if (r < 0) return s.key;
    }
    return SYMBOLE[SYMBOLE.length - 1].key;
}

function symbolHTML(key) {
    switch (key) {
        case "diamond": return `<span class="sm-sym sm-diamond">◆</span>`;
        case "seven":   return `<span class="sm-sym sm-seven">7</span>`;
        case "crown":   return `<span class="sm-sym sm-crown">♛</span>`;
        case "bar":     return `<span class="sm-sym sm-bar">BAR</span>`;
        case "chip":    return `<span class="sm-sym sm-chipsym"><i></i></span>`;
        case "ace":     return `<span class="sm-sym sm-letter">A</span>`;
        case "king":    return `<span class="sm-sym sm-letter sm-dim">K</span>`;
        case "queen":   return `<span class="sm-sym sm-letter sm-dim">Q</span>`;
        case "coin":    return `<span class="sm-sym sm-coin">C</span>`;
    }
}

// ===== Gewinnlinien: [Spalte, Zeile] =====
const LINIEN = [
    [[0, 0], [1, 0], [2, 0]], // oben
    [[0, 1], [1, 1], [2, 1]], // mitte
    [[0, 2], [1, 2], [2, 2]], // unten
    [[0, 0], [1, 1], [2, 2]], // Diagonale \
    [[0, 2], [1, 1], [2, 0]]  // Diagonale /
];

// ===== Walzen aufbauen: 3 Spalten x 3 Zeilen =====
const zellen = [[], [], []];   // zellen[spalte][zeile] = DOM-Element
const reelEls = [];
let grid = [[], [], []];       // grid[spalte][zeile] = Symbol-Key

for (let c = 0; c < 3; c++) {
    const reel = document.createElement("div");
    reel.className = "sm-reel";
    for (let r = 0; r < 3; r++) {
        const cell = document.createElement("div");
        cell.className = "sm-cell";
        reel.appendChild(cell);
        zellen[c][r] = cell;
        grid[c][r] = zufallsSymbol();
        cell.innerHTML = symbolHTML(grid[c][r]);
    }
    reelsEl.appendChild(reel);
    reelEls.push(reel);
}

function setzeZelle(c, r, key) {
    zellen[c][r].innerHTML = symbolHTML(key);
}

// ===== Auszahlungstabelle aus SYMBOLE erzeugen =====
function auszahlungstabelleBauen() {
    paytableEl.innerHTML = "";
    SYMBOLE.filter(s => s.mult > 0).forEach(s => {
        const row = document.createElement("div");
        row.className = "sm-pay-row" + (s.mult >= 25 ? " sm-top" : "");
        const farbe = s.mult >= 25 ? "gold" : s.mult >= 10 ? "green" : "white";
        row.innerHTML = `
            <div class="sm-pay-syms">${symbolHTML(s.key).repeat(3)}</div>
            <span class="sm-pay-mult sm-m-${farbe}">${s.mult}×</span>
        `;
        paytableEl.appendChild(row);
    });
    const foot = document.createElement("div");
    foot.className = "sm-pay-foot";
    foot.innerHTML = `<span>2 gleiche · mittlere Linie</span><span>0.5×</span>`;
    paytableEl.appendChild(foot);
}
auszahlungstabelleBauen();

// ===== Anzeige-Helfer =====
function nachricht(text, klasse) {
    messageEl.className = "sm-msg " + (klasse || "");
    messageEl.textContent = text;
}

const historie = [];
function historieRendern() {
    historyEl.innerHTML = "";
    if (historie.length === 0) {
        historyEl.innerHTML = `<span class="sm-chip">–</span>`;
        return;
    }
    historie.forEach(netto => {
        const chip = document.createElement("span");
        const klasse = netto > 0 ? "pos" : netto < 0 ? "neg" : "";
        const zeichen = netto > 0 ? "+" : netto < 0 ? "−" : "±";
        chip.className = "sm-chip " + klasse;
        chip.textContent = zeichen + Math.abs(netto).toFixed(2);
        historyEl.appendChild(chip);
    });
}
historieRendern();

function gewinnMarkierungenLoeschen() {
    zellen.flat().forEach(z => z.classList.remove("sm-win"));
    lineOverlay.innerHTML = "";
}

function linienZeichnen(linien) {
    linien.forEach(linie => {
        const pl = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
        pl.setAttribute("points", linie.map(([c, r]) => `${c + 0.5},${r + 0.5}`).join(" "));
        lineOverlay.appendChild(pl);
    });
}

function sperren(an) {
    spinBtn.disabled = an;
    betInput.disabled = an;
    quickBtns.forEach(b => b.disabled = an);
}

// ===== Schnellwahl-Buttons =====
function schnellwahlMarkieren() {
    quickBtns.forEach(b => {
        b.classList.toggle("active", parseFloat(betInput.value) === parseFloat(b.dataset.wert));
    });
}
quickBtns.forEach(btn => {
    btn.addEventListener("click", () => {
        betInput.value = btn.dataset.wert;
        schnellwahlMarkieren();
    });
});
betInput.addEventListener("input", schnellwahlMarkieren);
betInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") spinStarten();
});
schnellwahlMarkieren();

// ===== Spin =====
let dreht = false;
const STOPP_ZEITEN = [1000, 1500, 2000]; // ms, Walzen stoppen nacheinander

function spinStarten() {
    if (dreht) return;

    const einsatz = runden(parseFloat(betInput.value));
    if (isNaN(einsatz) || einsatz <= 0) {
        nachricht("Bitte einen gültigen Einsatz eingeben.", "");
        return;
    }
    if (einsatz > MAX_EINSATZ) {
        nachricht(`Maximaler Einsatz: ${MAX_EINSATZ} CHF.`, "sm-lose");
        return;
    }
    if (einsatz > guthaben) {
        nachricht("Nicht genug Guthaben.", "sm-lose");
        return;
    }

    dreht = true;
    sperren(true);

    // Einsatz sofort abziehen
    guthaben = runden(guthaben - einsatz);
    guthabenAktualisieren();
    gewinnMarkierungenLoeschen();
    nachricht("Walzen drehen …", "");

    // Ergebnis steht von Anfang an fest, die Animation ist nur die Show
    const neu = [[], [], []];
    for (let c = 0; c < 3; c++) {
        for (let r = 0; r < 3; r++) neu[c][r] = zufallsSymbol();
    }

    let gestoppt = 0;
    reelEls.forEach((reel, c) => {
        reel.classList.remove("sm-landed");
        reel.classList.add("sm-spinning");

        // Während der Drehung zufällige Symbole durchblitzen lassen
        const timer = setInterval(() => {
            for (let r = 0; r < 3; r++) setzeZelle(c, r, zufallsSymbol());
        }, 80);

        setTimeout(() => {
            clearInterval(timer);
            for (let r = 0; r < 3; r++) setzeZelle(c, r, neu[c][r]);
            reel.classList.remove("sm-spinning");
            reel.classList.add("sm-landed");

            gestoppt++;
            if (gestoppt === 3) {
                grid = neu;
                auswerten(einsatz);
            }
        }, STOPP_ZEITEN[c]);
    });
}
spinBtn.addEventListener("click", spinStarten);

// ===== Auswertung =====
function auswerten(einsatz) {
    let gewinn = 0;
    const gewinnZellen = new Set();
    const gewinnLinien = [];

    LINIEN.forEach((linie, i) => {
        const [a, b, d] = linie.map(([c, r]) => grid[c][r]);

        if (a === b && b === d) {
            // 3 gleiche: zahlt nach Tabelle (K und Q zahlen 0)
            const mult = multVon(a);
            if (mult > 0) {
                gewinn += mult * einsatz;
                gewinnLinien.push(linie);
                linie.forEach(([c, r]) => gewinnZellen.add(c + "," + r));
            }
        } else if (i === 1) {
            // Mittlere Linie: genau 2 gleiche zahlen 0.5x
            let paar = null;
            if (a === b) paar = [0, 1];
            else if (b === d) paar = [1, 2];
            else if (a === d) paar = [0, 2];
            if (paar) {
                gewinn += 0.5 * einsatz;
                paar.forEach(p => gewinnZellen.add(linie[p][0] + "," + linie[p][1]));
            }
        }
    });

    gewinn = runden(gewinn);
    guthaben = runden(guthaben + gewinn);
    guthabenAktualisieren();

    // Markierungen
    gewinnZellen.forEach(key => {
        const [c, r] = key.split(",").map(Number);
        zellen[c][r].classList.add("sm-win");
    });
    linienZeichnen(gewinnLinien);

    // Nachricht
    const linienText = gewinnLinien.length > 0
        ? ` · ${gewinnLinien.length} Linie${gewinnLinien.length > 1 ? "n" : ""}`
        : "";
    if (gewinn >= einsatz * 10) {
        nachricht(`Grosser Gewinn! +${gewinn.toFixed(2)} CHF${linienText}`, "sm-winmsg");
    } else if (gewinn >= einsatz) {
        nachricht(`Gewinn! +${gewinn.toFixed(2)} CHF${linienText}`, "sm-winmsg");
    } else if (gewinn > 0) {
        nachricht(`Zwei gleiche: ${gewinn.toFixed(2)} CHF zurück`, "sm-partial");
    } else {
        nachricht("Kein Gewinn. Nochmal?", "sm-lose");
    }

    // Verlauf (Netto = Gewinn minus Einsatz)
    historie.unshift(runden(gewinn - einsatz));
    if (historie.length > 8) historie.pop();
    historieRendern();

    dreht = false;
    sperren(false);
}