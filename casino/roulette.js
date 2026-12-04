// ===== Guthaben =====
let guthaben = parseFloat(localStorage.getItem("guthaben")) || 1200;

const guthabenAnzeige = document.getElementById("guthabenAnzeige");
const spinBtn = document.getElementById("spinBtn");
const ergebnisBox = document.getElementById("ergebnisBox");
const einsatzInput = document.getElementById("einsatz");
const zahlInput = document.getElementById("zahlInput");
const wheelInner = document.getElementById("wheelInner");

function guthabenAktualisieren() {
    guthabenAnzeige.textContent = guthaben.toFixed(2) + " CHF";
    localStorage.setItem("guthaben", guthaben);
}
guthabenAktualisieren();

// ===== Echte Reihenfolge auf einem europäischen Roulette-Rad =====
const wheelOrder = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const roteZahlen = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
const segAnzahl = wheelOrder.length; // 37
const segWinkel = 360 / segAnzahl;

function farbeVonZahl(zahl) {
    if (zahl === 0) return "gruen";
    return roteZahlen.includes(zahl) ? "rot" : "schwarz";
}

function kolonneVonZahl(zahl) {
    if (zahl === 0) return null;
    const rest = zahl % 3;
    if (rest === 1) return "1";
    if (rest === 2) return "2";
    return "3";
}

function wetteBeschreibung(wette) {
    switch (wette.typ) {
        case "farbe": return wette.wert === "rot" ? "Rot" : "Schwarz";
        case "paritaet": return wette.wert === "gerade" ? "Gerade" : "Ungerade";
        case "bereich": return wette.wert === "niedrig" ? "1–18" : "19–36";
        case "kolonne": return "Kolonne " + wette.wert;
        case "zahl": return "Zahl " + wette.wert;
    }
}

// ===== Rad zeichnen (Segmente + Zahlen) =====
function radAufbauen() {
    const gradientTeile = [];
    wheelOrder.forEach((zahl, i) => {
        const farbe = farbeVonZahl(zahl);
        const hex = farbe === "rot" ? "#ef4444" : farbe === "schwarz" ? "#1a1a2e" : "#22c55e";
        const start = (i * segWinkel).toFixed(3);
        const ende = ((i + 1) * segWinkel).toFixed(3);
        gradientTeile.push(`${hex} ${start}deg ${ende}deg`);
    });
    wheelInner.style.background = `conic-gradient(${gradientTeile.join(", ")})`;

    wheelOrder.forEach((zahl, i) => {
        const mitteWinkel = i * segWinkel + segWinkel / 2;
        const label = document.createElement("div");
        label.className = "pocket-label";
        label.style.transform = `rotate(${mitteWinkel}deg)`;
        label.innerHTML = `<span>${zahl}</span>`;
        wheelInner.appendChild(label);
    });
}
radAufbauen();

// ===== Wett-Auswahl =====
let aktuelleWette = null;

const zahlBtn = document.querySelector(".zahl-btn");
const betButtons = document.querySelectorAll(".bet-btn:not(.zahl-btn)");

betButtons.forEach(btn => {
    btn.addEventListener("click", () => {
        betButtons.forEach(b => b.classList.remove("active"));
        zahlBtn.classList.remove("active");
        btn.classList.add("active");
        aktuelleWette = { typ: btn.dataset.typ, wert: btn.dataset.wert };
    });
});

zahlBtn.addEventListener("click", () => {
    const zahl = parseInt(zahlInput.value);
    if (isNaN(zahl) || zahl < 0 || zahl > 36) {
        ergebnisBox.innerHTML = `<p class="ergebnis-platzhalter">Bitte eine gültige Zahl (0-36) eingeben.</p>`;
        return;
    }
    betButtons.forEach(b => b.classList.remove("active"));
    zahlBtn.classList.add("active");
    aktuelleWette = { typ: "zahl", wert: zahl };
});

// ===== Spin-Logik =====
let bisherigeRotation = 0;

spinBtn.addEventListener("click", () => {
    const einsatz = parseFloat(einsatzInput.value);

    if (!aktuelleWette) {
        ergebnisBox.innerHTML = `<p class="ergebnis-platzhalter">Bitte zuerst eine Wette auswählen.</p>`;
        return;
    }
    if (isNaN(einsatz) || einsatz <= 0) {
        ergebnisBox.innerHTML = `<p class="ergebnis-platzhalter">Bitte einen gültigen Einsatz eingeben.</p>`;
        return;
    }
    if (einsatz > guthaben) {
        ergebnisBox.innerHTML = `<p class="ergebnis-platzhalter">Nicht genug Guthaben.</p>`;
        return;
    }

    guthaben -= einsatz;
    guthabenAktualisieren();

    // Gewinnzahl ziehen
    const ergebnis = Math.floor(Math.random() * 37);
    const farbe = farbeVonZahl(ergebnis);

    // Wo sitzt diese Zahl auf dem Rad?
    const index = wheelOrder.indexOf(ergebnis);
    const segMitte = index * segWinkel + segWinkel / 2;

    // Kleiner Versatz innerhalb des Segments (wirkt natürlicher)
    const jitter = (Math.random() - 0.5) * (segWinkel * 0.6);

    // Rad so drehen, dass das Segment am Ende oben beim Pfeil liegt
    const aktuellerWinkel = bisherigeRotation % 360;
    const zielWinkel = (360 - (segMitte + jitter) + 360) % 360;
    let differenz = zielWinkel - aktuellerWinkel;
    if (differenz < 0) differenz += 360;

    const zielRotation = bisherigeRotation + 6 * 360 + differenz;

    wheelInner.style.transform = `rotate(${zielRotation}deg)`;
    bisherigeRotation = zielRotation;

    spinBtn.disabled = true;

    setTimeout(() => {
        auswertung(ergebnis, farbe, einsatz);
        spinBtn.disabled = false;
    }, 4000);
});

// ===== Auswertung =====
function auswertung(zahl, farbe, einsatz) {
    let gewonnen = false;
    let auszahlung = 0;

    switch (aktuelleWette.typ) {
        case "farbe":
            if (aktuelleWette.wert === farbe) {
                gewonnen = true;
                auszahlung = einsatz * 2;
            }
            break;

        case "paritaet":
            if (zahl !== 0) {
                const istGerade = zahl % 2 === 0;
                if ((aktuelleWette.wert === "gerade" && istGerade) ||
                    (aktuelleWette.wert === "ungerade" && !istGerade)) {
                    gewonnen = true;
                    auszahlung = einsatz * 2;
                }
            }
            break;

        case "bereich":
            if (aktuelleWette.wert === "niedrig" && zahl >= 1 && zahl <= 18) {
                gewonnen = true;
                auszahlung = einsatz * 2;
            } else if (aktuelleWette.wert === "hoch" && zahl >= 19 && zahl <= 36) {
                gewonnen = true;
                auszahlung = einsatz * 2;
            }
            break;

        case "kolonne":
            if (kolonneVonZahl(zahl) === aktuelleWette.wert) {
                gewonnen = true;
                auszahlung = einsatz * 3;
            }
            break;

        case "zahl":
            if (zahl === aktuelleWette.wert) {
                gewonnen = true;
                auszahlung = einsatz * 36;
            }
            break;
    }

    const wetteText = wetteBeschreibung(aktuelleWette);

    if (gewonnen) {
        const gewinn = auszahlung - einsatz;
        guthaben += auszahlung;
        ergebnisBox.innerHTML = `
            <p class="ergebnis-zahl">Gezogen: ${zahl} (${farbe.toUpperCase()})</p>
            <p class="ergebnis-wette">Deine Wette: ${wetteText} · Einsatz: ${einsatz.toFixed(2)} CHF</p>
            <p class="ergebnis-betrag gewonnen">+${gewinn.toFixed(2)} CHF</p>
        `;
    } else {
        ergebnisBox.innerHTML = `
            <p class="ergebnis-zahl">Gezogen: ${zahl} (${farbe.toUpperCase()})</p>
            <p class="ergebnis-wette">Deine Wette: ${wetteText} · Einsatz: ${einsatz.toFixed(2)} CHF</p>
            <p class="ergebnis-betrag verloren">-${einsatz.toFixed(2)} CHF</p>
        `;
    }

    guthabenAktualisieren();
}