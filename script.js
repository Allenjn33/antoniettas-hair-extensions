const yearEl = document.getElementById('year');
if (yearEl) yearEl.textContent = new Date().getFullYear();

document.body.classList.add('page-loaded');
// Ab jetzt steuert dieses Skript das Einblenden (.reveal). Ohne Skript blendet style.css nach 2,5 s alles ein.
document.documentElement.classList.add('js-on');

// ==========================================================================
// Leute aus der Werbung: Google hängt an jeden Anzeigenklick eine Kennung an die Adresse (gclid, gbraid, wbraid oder gad_source).
// Wir schauen nur, OB so eine Kennung da ist. Wir speichern sie nicht, geben sie nicht weiter und schicken sie ohne Einwilligung nirgendwohin.
// Beim Wechsel auf eine andere eigene Seite wandert nur „von=anzeige“ in der Adresse mit.
// Für diese Besucherinnen gibt es unten am Handy die Leiste „Anrufen, WhatsApp, Termin“ und weniger Ablenkung
// (kein Gutschein-Balken, kein Angebots-Fenster, keine Tour-Karte). Alle anderen sehen die Website wie immer.
// ==========================================================================
const LOKAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname); // Vorschau auf dem eigenen Rechner
const SHOP_ADRESSE = LOKAL ? 'http://localhost:3000' : 'https://shop.antonietta-hairextensions.de';
const adresse = new URLSearchParams(location.search);
const anzeigenklick = ['gclid', 'gbraid', 'wbraid', 'gad_source', 'gad_campaignid'].some((k) => adresse.has(k));
const ausAnzeige = anzeigenklick || adresse.get('von') === 'anzeige';
// Wer im Browser „Nicht verfolgen“ oder „Global Privacy Control“ eingestellt hat, wird nirgends mitgezählt
const nichtZaehlen = navigator.doNotTrack === '1' || window.doNotTrack === '1' || !!navigator.globalPrivacyControl;
window.ausAnzeige = ausAnzeige && !nichtZaehlen; // für das Buchungsfenster (werbung.js und /termin/)
const vonWerbung = ausAnzeige || /^\/extensions(\/|$)/.test(location.pathname);
const WHATSAPP_WERBUNG = 'https://wa.me/4917662839112?text=' + encodeURIComponent('Hallo Antonietta, ich komme über deine Google-Anzeige und interessiere mich für Extensions. Wann hast du einen Termin frei?');

// Wer auf eine Anzeige tippt, soll immer auf den Seiten für die Werbung landen, auch wenn Google noch eine alte Adresse benutzt
// (zum Beispiel bei Links, die Google selbst an die Anzeige hängt). Rechtstexte, Tour und Kurs sind ausgenommen.
const WERBESEITEN = { '/': '', '/preise/': 'preise/', '/weihnachten/': 'weihnachten/', '/neukundenrabatt/': 'neukunden/', '/best-friends/': 'best-friends/', '/mobiler-service/': 'mobil/', '/termin/': 'termin/', '/haarverlaengerung/': '' };
['mainz', 'wiesbaden', 'worms', 'alzey', 'bad-kreuznach', 'bingen', 'ingelheim', 'nieder-olm'].forEach((o) => { WERBESEITEN['/haarverlaengerung-' + o + '/'] = o + '/'; });
const werbeseite = anzeigenklick && !adresse.has('tour') ? WERBESEITEN[location.pathname.replace(/index\.html$/, '')] ?? (/^\/haarverlaengerung-/.test(location.pathname) ? '' : undefined) : undefined;
if (werbeseite !== undefined) location.replace('/extensions/' + werbeseite + location.search + location.hash);

// Eigene Zählung, ohne Cookies und ohne Google: Wie viele Leute kommen über Anzeigen, und wie viele rufen an, schreiben oder buchen?
// Gesendet wird nur „Anruf, Seite /extensions/“, gespeichert nur eine Summe pro Tag (keine IP-Adresse, keine Kennung, kein Profil).
// Buchungen zählt der Shop selbst.
function werbungZaehlen(art) {
  if (!ausAnzeige || nichtZaehlen || werbeseite !== undefined || navigator.webdriver) return;
  fetch(SHOP_ADRESSE + '/api/werbung', { method: 'POST', mode: 'no-cors', credentials: 'omit', referrerPolicy: 'origin', keepalive: true, headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ art, seite: location.pathname }) })
    .catch(() => { /* Zählen darf nie stören */ });
}
if (anzeigenklick) werbungZaehlen('besuch');
document.addEventListener('click', (e) => {
  const a = e.target.closest && e.target.closest('a[href]');
  if (!a) return;
  const art = a.href.startsWith('tel:') ? 'anruf' : a.href.includes('wa.me/') ? 'whatsapp' : a.href.startsWith('mailto:') ? 'email' : /\/gutschein$/.test(a.href) ? 'gutschein' : '';
  if (art) werbungZaehlen(art);
});

// Angebote nach Datum, damit nie ein abgelaufener Preis stehen bleibt: data-bis = letzter Tag, data-ab = erster Tag (Ortszeit Saulheim)
const HEUTE = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' }).format(new Date());
document.querySelectorAll('[data-bis]').forEach((el) => { if (HEUTE > el.dataset.bis) el.hidden = true; });
document.querySelectorAll('[data-ab]').forEach((el) => { if (HEUTE >= el.dataset.ab) el.hidden = false; });

if (vonWerbung) {
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || !ausAnzeige || a.host !== location.host || !/^https?:$/.test(a.protocol)) return;
    const ziel = new URL(a.href);
    if (ziel.pathname === location.pathname && a.getAttribute('href').includes('#')) return; // Sprung auf derselben Seite
    ziel.searchParams.set('von', 'anzeige');
    a.href = ziel.href;
  }, true);

  // WhatsApp-Links ohne eigenen Text: Antonietta sieht in der Nachricht sofort, dass die Kundin über Google kam
  document.querySelectorAll('a[href="https://wa.me/4917662839112"]').forEach((a) => { a.href = WHATSAPP_WERBUNG; });

  (function kontaktLeiste() {
    document.body.classList.add('mit-leiste');
    let leiste = document.querySelector('.kontakt-leiste');
    if (!leiste) {
      const beimBuchen = /^\/termin(\/|$)/.test(location.pathname); // die Seiten unter /extensions/ bringen ihre Leiste selbst mit
      // „Termin“ führt dahin, wo auch der Buchen-Knopf der Seite hinführt (Tour-Seite: Buchung auf derselben Seite)
      const buchen = document.querySelector('main a[href="#buchen"]') || document.querySelector('main a[href*="termin/"]');
      leiste = document.createElement('nav');
      leiste.className = 'kontakt-leiste';
      leiste.setAttribute('aria-label', beimBuchen ? 'Anrufen oder schreiben' : 'Anrufen, schreiben oder buchen');
      leiste.innerHTML = '<a class="kl-anruf" href="tel:+4917662839112"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2.1" aria-hidden="true"><path d="M4 5c0-.6.4-1 1-1h3l2 5-2 1.5a11 11 0 0 0 5.5 5.5L15 14l5 2v3c0 .6-.4 1-1 1A15 15 0 0 1 4 5Z" stroke-linecap="round" stroke-linejoin="round"/></svg>Anrufen</a>'
        + '<a class="kl-wa" target="_blank" rel="noopener" href="' + WHATSAPP_WERBUNG + '"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg>WhatsApp</a>'
        + (beimBuchen ? '' : '<a class="kl-termin"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 9.5h17M8 3v4M16 3v4" stroke-linecap="round"/></svg>Termin</a>');
      const termin = leiste.querySelector('.kl-termin');
      if (termin) termin.href = buchen ? buchen.getAttribute('href') : '/termin/#buchen';
      document.body.appendChild(leiste);
    }
    // Tastatur offen (Formular ausfüllen): Leiste kurz weg, damit sie keine Felder verdeckt
    const sicht = window.visualViewport;
    if (sicht) {
      let breite = sicht.width, hoch = sicht.height;
      sicht.addEventListener('resize', () => {
        if (Math.abs(sicht.width - breite) > 1) { breite = sicht.width; hoch = 0; } // gedreht oder gezoomt
        hoch = Math.max(hoch, sicht.height);
        const imFeld = /^(INPUT|TEXTAREA|SELECT|IFRAME)$/.test(document.activeElement ? document.activeElement.tagName : '');
        leiste.classList.toggle('weg', imFeld && hoch - sicht.height > 160);
      });
    }
  })();
}

// ==========================================================================
// Einwilligung (Cookie-Hinweis) und Google
// Ohne Zustimmung wird nichts von Google geladen. Man kann allem zustimmen, alles ablehnen oder einzeln auswählen:
//   statistik = Google Analytics, werbung = Google Ads (Erfolg der Anzeigen), karte = Google Maps
// Gespeichert wird die Entscheidung in „cookieConsent“ (accepted/declined) und bei einzelner Auswahl zusätzlich in „cookieZwecke“.
// Der Shop liest dieselben Cookies. „declined“ + „cookieZwecke=statistik“ heißt: abgelehnt bis auf die Statistik.
// ==========================================================================
const GA_MEASUREMENT_ID = 'G-C5ZKHMRC6G';
const GOOGLE_ADS_ID = 'AW-18436556217';
const SHARED_CONSENT_DOMAIN = 'antonietta-hairextensions.de';
const ZWECKE = [
  ['statistik', 'Statistik', 'Google Analytics: Wie wird die Website genutzt?'],
  ['werbung', 'Erfolg unserer Anzeigen', 'Google Ads: Führt eine Anzeige zu einem Anruf oder Termin?'],
  ['karte', 'Karte', 'Google Maps auf der Startseite anzeigen'],
];
const cookieLesen = (name) => (document.cookie.match(new RegExp('(?:^|; )' + name + '=([\\w.]*)')) || [])[1] || '';
const speicherLesen = (name) => { try { return localStorage.getItem(name) || ''; } catch (e) { return ''; } };
const speicherSetzen = (name, wert) => { try { if (wert) localStorage.setItem(name, wert); else localStorage.removeItem(name); } catch (e) { /* Speicher gesperrt: der Cookie reicht */ } };

// Aktuelle Entscheidung: null = noch keine, sonst Liste der erlaubten Zwecke (leer = alles abgelehnt)
function einwilligung() {
  const wahl = cookieLesen('cookieConsent') || speicherLesen('cookieConsent');
  if (wahl === 'accepted') return ZWECKE.map((z) => z[0]);
  if (wahl !== 'declined') return null;
  return (cookieLesen('cookieZwecke') || speicherLesen('cookieZwecke')).split('.').filter((z) => ZWECKE.some((x) => x[0] === z));
}
const erlaubt = (zweck) => (einwilligung() || []).includes(zweck);

function einwilligungSpeichern(liste) {
  const alle = liste.length === ZWECKE.length;
  const wahl = alle ? 'accepted' : 'declined', teile = alle ? '' : liste.join('.');
  const domain = location.hostname.endsWith(SHARED_CONSENT_DOMAIN) ? '; domain=.' + SHARED_CONSENT_DOMAIN : '';
  const ende = '; path=/; SameSite=Lax' + domain + (location.protocol === 'https:' ? '; Secure' : '');
  document.cookie = 'cookieConsent=' + wahl + '; max-age=31536000' + ende;
  document.cookie = 'cookieZwecke=' + teile + '; max-age=' + (teile ? 31536000 : 0) + ende;
  speicherSetzen('cookieConsent', wahl);
  speicherSetzen('cookieZwecke', teile);
}

function googleLaden() {
  if (LOKAL) return; // Vorschau auf dem eigenen Rechner: nie mitzählen
  const statistik = erlaubt('statistik'), werbung = erlaubt('werbung');
  const stand = { ad_storage: werbung ? 'granted' : 'denied', analytics_storage: statistik ? 'granted' : 'denied', ad_user_data: werbung ? 'granted' : 'denied', ad_personalization: 'denied' };
  if (window.gaLoaded) { if (window.gtag) window.gtag('consent', 'update', stand); }
  if (!statistik && !werbung) return;
  window['ga-disable-' + GA_MEASUREMENT_ID] = !statistik;
  window['ga-disable-' + GOOGLE_ADS_ID] = !werbung;
  if (!window.gaLoaded) {
    window.gaLoaded = {};
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + (statistik ? GA_MEASUREMENT_ID : GOOGLE_ADS_ID);
    document.head.appendChild(script);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() { window.dataLayer.push(arguments); };
    window.gtag('consent', 'default', stand);
    window.gtag('js', new Date());
  }
  if (statistik && !window.gaLoaded.statistik) { window.gaLoaded.statistik = true; window.gtag('config', GA_MEASUREMENT_ID, { anonymize_ip: true, allow_google_signals: false }); }
  if (werbung && !window.gaLoaded.werbung) { window.gaLoaded.werbung = true; window.gtag('config', GOOGLE_ADS_ID); }
}

// Widerruf: Google abschalten und die Cookies löschen (Analytics: _ga…, Ads: _gcl…, _gac…)
function googleEntfernen(zwecke) {
  const weg = [...(zwecke.includes('statistik') ? [] : ['_ga', '_gid', '_gat']), ...(zwecke.includes('werbung') ? [] : ['_gcl', '_gac'])];
  if (!zwecke.includes('statistik')) window['ga-disable-' + GA_MEASUREMENT_ID] = true;
  if (!zwecke.includes('werbung')) window['ga-disable-' + GOOGLE_ADS_ID] = true;
  const domains = ['', location.hostname, '.' + location.hostname.replace(/^www\./, ''), '.' + SHARED_CONSENT_DOMAIN];
  document.cookie.split(';').forEach((c) => {
    const name = c.split('=')[0].trim();
    if (!weg.some((w) => name.startsWith(w))) return;
    domains.forEach((d) => { document.cookie = name + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' + (d ? '; domain=' + d : ''); });
  });
}

// Google Ads Conversions. window.gtag gibt es nur nach "Akzeptieren", ohne Einwilligung wird also nichts gesendet.
// Aktion "Kontakt" in Google Ads: Klicks auf Anrufen, WhatsApp und E-Mail
const GOOGLE_ADS_CONVERSION = `${GOOGLE_ADS_ID}/cdbwCJOuoJUdELmLntdE`;
// Aktion "Termin vereinbaren" in Google Ads: nur eine abgeschlossene Online-Buchung (Meldung aus dem Buchungsfenster),
// nicht mehr Klicks auf „Termin buchen“-Links, sonst würde jeder Seitenaufruf der Buchung als Termin zählen.
const GOOGLE_ADS_CONVERSION_TERMIN = `${GOOGLE_ADS_ID}/RglCCJCuoJUdELmLntdE`;
function kontaktZaehlen(art) {
  if (!window.gtag) return;
  if (erlaubt('statistik')) window.gtag('event', 'kontakt_klick', { kontakt_art: art, send_to: GA_MEASUREMENT_ID }); // erscheint in Google Analytics
  if (erlaubt('werbung')) window.gtag('event', 'conversion', { send_to: GOOGLE_ADS_CONVERSION });
}
document.addEventListener('click', (e) => {
  const link = e.target.closest && e.target.closest('a[href^="tel:"], a[href*="wa.me/"], a[href^="mailto:"]');
  if (link) kontaktZaehlen(link.href.startsWith('tel:') ? 'anruf' : (link.href.includes('wa.me/') ? 'whatsapp' : 'email'));
});

// Abgeschlossene Buchung: Das Buchungsfenster (Shop) meldet sie per postMessage. Gezählt wird nur mit Einwilligung,
// pro Buchungs-ID einmal (transaction_id verhindert zusätzlich Doppelzählung in Google Ads).
window.addEventListener('message', (e) => {
  if (e.origin !== SHOP_ADRESSE || !e.data) return;
  if (e.data.type === 'antonietta-termin-kontakt') { kontaktZaehlen('whatsapp'); werbungZaehlen('whatsapp'); return; } // „Per WhatsApp buchen“ im Buchungsfenster
  if (e.data.type !== 'antonietta-termin-gebucht') return;
  const id = String(e.data.id || '').replace(/[^\w-]/g, '').slice(0, 64);
  if (!id || !window.gtag) return;
  try {
    if (sessionStorage.getItem('terminGezaehlt:' + id)) return;
    sessionStorage.setItem('terminGezaehlt:' + id, '1');
  } catch (err) { /* ohne sessionStorage trotzdem zählen, Google Ads entdoppelt über transaction_id */ }
  const behandlung = String(e.data.service || '').replace(/[^\w-]/g, '').slice(0, 40);
  if (erlaubt('statistik')) window.gtag('event', 'termin_gebucht', { behandlung, transaction_id: id, send_to: GA_MEASUREMENT_ID }); // Google Analytics
  if (erlaubt('werbung')) window.gtag('event', 'conversion', { send_to: GOOGLE_ADS_CONVERSION_TERMIN, transaction_id: id });
});

function loadMap() {
  const box = document.getElementById('mapEmbed');
  if (!box || box.querySelector('iframe')) return;
  const frame = document.createElement('iframe');
  frame.src = box.dataset.mapSrc;
  frame.width = '100%';
  frame.height = '320';
  frame.style.border = '0';
  frame.allowFullscreen = true;
  frame.referrerPolicy = 'strict-origin-when-cross-origin'; // nur die Domain, nicht die ganze Adresse (dort kann eine Klick-Kennung stehen)
  frame.title = 'Standort Antonietta Hair Extensions Studio auf Google Maps';
  box.replaceChildren(frame);
}
const mapLoadBtn = document.getElementById('mapLoad');
if (mapLoadBtn) mapLoadBtn.addEventListener('click', loadMap);

// Cookie-Hinweis: überall gleicher Text, „Ablehnen“ und „Akzeptieren“ gleich groß und gleich auffällig, dazu eine Auswahl im Einzelnen.
// Er steht auf jeder Seite schon im HTML und wird hier vervollständigt.
const cookieConsent = document.getElementById('cookieConsent');
const consentChoice = einwilligung();
// Entscheidung aus früheren Besuchen in beiden Speichern gleich halten (der Shop liest nur das Cookie)
if (consentChoice) einwilligungSpeichern(consentChoice);

function cookieHinweisZeigen(auswahlOffen) {
  if (!cookieConsent) return;
  const innen = cookieConsent.querySelector('.cookie-consent-inner');
  const jetzt = einwilligung() || [];
  cookieConsent.setAttribute('role', 'region');
  cookieConsent.setAttribute('aria-label', 'Cookie-Einstellungen');
  innen.innerHTML = '<div class="cookie-consent-text"><p>Dürfen wir Google Analytics (Statistik), Google Ads (Erfolg unserer Anzeigen) und Google Maps (Karte) nutzen? Dabei werden Cookies gesetzt und Daten an Google übertragen, auch in die USA. Deine Einwilligung ist freiwillig. Du kannst sie jederzeit unten auf jeder Seite unter „Cookie-Einstellungen“ widerrufen.</p>'
    + '<p class="cookie-links"><a href="/datenschutz/">Datenschutz</a><a href="/impressum/">Impressum</a><button type="button" id="cookieMehr" aria-expanded="false" aria-controls="cookieAuswahl">Einzeln auswählen</button></p>'
    + '<fieldset class="cookie-auswahl" id="cookieAuswahl" hidden><legend>Das darf Google nutzen:</legend>'
    + ZWECKE.map(([id, name, info]) => '<label><input type="checkbox" value="' + id + '"' + (jetzt.includes(id) ? ' checked' : '') + '><span><b>' + name + '</b>' + info + '</span></label>').join('')
    + '<button type="button" class="btn" id="cookieSpeichern">Auswahl speichern</button></fieldset></div>'
    + '<div class="cookie-consent-buttons"><button type="button" class="btn" id="cookieDecline">Ablehnen</button><button type="button" class="btn" id="cookieAccept">Akzeptieren</button></div>';
  const mehr = innen.querySelector('#cookieMehr'), auswahl = innen.querySelector('#cookieAuswahl');
  const aufklappen = (auf) => { auswahl.hidden = !auf; mehr.setAttribute('aria-expanded', String(auf)); };
  mehr.addEventListener('click', () => aufklappen(auswahl.hidden));
  if (auswahlOffen) aufklappen(true);
  innen.querySelector('#cookieDecline').addEventListener('click', () => entscheiden([]));
  innen.querySelector('#cookieAccept').addEventListener('click', () => entscheiden(ZWECKE.map((z) => z[0])));
  innen.querySelector('#cookieSpeichern').addEventListener('click', () => entscheiden([...auswahl.querySelectorAll('input:checked')].map((i) => i.value)));
  cookieConsent.classList.add('show');
}

function entscheiden(zwecke) {
  const vorher = einwilligung() || [];
  einwilligungSpeichern(zwecke);
  cookieConsent.classList.remove('show');
  if (vorher.some((z) => !zwecke.includes(z))) googleEntfernen(zwecke);
  googleLaden();
  if (zwecke.includes('karte')) loadMap();
  const alles = zwecke.length === ZWECKE.length;
  if (!alles) speicherSetzen('offerPopupShown', '');
  maybeShowOfferPopup(alles);
}

// Neukundenrabatt-Popup: erscheint nach der Cookie-Entscheidung. Nur bei Zustimmung wird gemerkt,
// wann es zuletzt gezeigt wurde (höchstens alle 14 Tage). Bei Ablehnung wird nichts gespeichert.
const offerPopup = document.getElementById('offerPopup');
const offerPopupClose = document.getElementById('offerPopupClose');
const offerPopupDismiss = document.getElementById('offerPopupDismiss');
const OFFER_POPUP_INTERVAL_DAYS = 14;

function maybeShowOfferPopup(persist) {
  if (!offerPopup || vonWerbung || HEUTE > '2026-12-31') return; // Das Neukundenangebot endet am 31.12.2026
  // Nur auf der Startseite: Landingpages (Weihnachten, Orte, Preise, Buchung) sollen nicht unterbrochen werden
  if (!/^\/(index\.html)?$/.test(location.pathname)) return;
  if (persist) {
    const lastShown = localStorage.getItem('offerPopupShown');
    const daysSince = lastShown ? (Date.now() - Number(lastShown)) / 86400000 : Infinity;
    if (daysSince < OFFER_POPUP_INTERVAL_DAYS) return;
  }
  setTimeout(() => {
    offerPopup.classList.add('show');
    if (persist) localStorage.setItem('offerPopupShown', String(Date.now()));
  }, 600);
}

function closeOfferPopup() {
  if (offerPopup) offerPopup.classList.remove('show');
}

if (offerPopupClose) offerPopupClose.addEventListener('click', closeOfferPopup);
if (offerPopupDismiss) offerPopupDismiss.addEventListener('click', closeOfferPopup);

if (!consentChoice) cookieHinweisZeigen(false);
else {
  googleLaden();
  if (consentChoice.includes('karte')) loadMap();
  if (consentChoice.length === ZWECKE.length) maybeShowOfferPopup(true);
  else speicherSetzen('offerPopupShown', '');
}

// „Cookie-Einstellungen“ im Seitenfuß: Hinweis wieder öffnen, die bisherige Auswahl ist angehakt
document.querySelectorAll('.cookie-settings-link').forEach((link) => {
  link.addEventListener('click', (e) => {
    e.preventDefault();
    cookieHinweisZeigen(true);
  });
});

// Hero-Haarsträhnen: fast gleichzeitig, nur minimale Unterschiede in Tempo/Start
const heroStrands = document.querySelectorAll('.hero-strand');
const baseDuration = 8.5 + Math.random() * 2;
heroStrands.forEach((strand, i) => {
  const randomDuration = (baseDuration + (Math.random() * 0.8 - 0.4)) + 's';
  const randomDelay = (Math.random() * 0.5) + 's';
  const suffix = i === 0 ? '' : '-' + (i + 1);
  strand.style.setProperty('--hero-line-duration' + suffix, randomDuration);
  strand.style.setProperty('--hero-line-delay' + suffix, randomDelay);
});

// Mobile Menü Toggle
const menuToggle = document.getElementById('menuToggle');
const nav = document.querySelector('.nav');
if (menuToggle && nav) {
  menuToggle.addEventListener('click', () => {
    menuToggle.classList.toggle('active');
    nav.classList.toggle('active');
    menuToggle.setAttribute('aria-expanded', menuToggle.classList.contains('active'));
  });
  nav.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => {
      menuToggle.classList.remove('active');
      nav.classList.remove('active');
      menuToggle.setAttribute('aria-expanded', 'false');
    });
  });
}

// Baustellen-Banner Schließen-Button
const constructionBanner = document.querySelector('.construction-banner');
if (constructionBanner) {
  const closeBtn = constructionBanner.querySelector('button');
  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      constructionBanner.style.display = 'none';
    });
  }
}

// Scroll-reveal animations
const revealEls = document.querySelectorAll('.reveal');
// Kam dieses Skript sehr spät (style.css hat dann schon alles eingeblendet), sofort alles zeigen statt neu auszublenden
if (performance.now() > 2400 || !('IntersectionObserver' in window)) {
  revealEls.forEach(el => el.classList.add('is-visible'));
} else {
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.15 });
  revealEls.forEach(el => revealObserver.observe(el));
}

// Header shrink + scroll progress bar
const header = document.getElementById('siteHeader');
const progressBar = document.getElementById('progressBar');
const heroBg = document.getElementById('heroBg');
const backToTop = document.getElementById('backToTop');
const leistungenSection = document.getElementById('leistungen');

window.addEventListener('scroll', () => {
  const y = window.scrollY;

  const darkThreshold = leistungenSection
    ? leistungenSection.offsetTop - header.offsetHeight
    : 80;
  if (header) header.classList.toggle('scrolled', y > darkThreshold);

  if (backToTop) {
    backToTop.classList.toggle('visible', y > 400);
  }

  if (progressBar) {
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const progress = docHeight > 0 ? (y / docHeight) * 100 : 0;
    progressBar.style.width = progress + '%';
  }

  if (heroBg) {
    heroBg.style.transform = `translateY(${y * 0.3}px)`;
  }
}, { passive: true });

if (backToTop) {
  backToTop.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}

// Sanft wandernder Scheinwerfer-Glow, verankert oben links, driftet leicht Richtung Mitte
const heroGlow = document.querySelector('.hero-glow');
if (heroGlow) {
  const baseLeft = 30;
  const baseTop = 20;
  const wanderGlow = () => {
    const left = baseLeft + (Math.random() * 20 - 8);
    const top = baseTop + (Math.random() * 16 - 6);
    const duration = 7 + Math.random() * 5;

    heroGlow.style.transitionDuration = `${duration}s`;
    heroGlow.style.left = `${left}%`;
    heroGlow.style.top = `${top}%`;

    setTimeout(wanderGlow, duration * 1000);
  };
  wanderGlow();
}

// Smooth anchor scrolling
document.querySelectorAll('a[href^="#"]').forEach(link => {
  link.addEventListener('click', (e) => {
    const href = link.getAttribute('href');
    if (href === '#') return;
    const target = document.querySelector(href);
    if (target) {
      e.preventDefault();
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
});

// Scroll-Spy: aktiven Nav-Link je nach sichtbarem Abschnitt markieren
const navLinks = document.querySelectorAll('.nav a[href^="#"]');
const spySections = Array.from(navLinks)
  .map(link => document.querySelector(link.getAttribute('href')))
  .filter(Boolean);

if (navLinks.length && spySections.length) {
  const spyObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        navLinks.forEach(link => {
          link.classList.toggle('active', link.getAttribute('href') === `#${entry.target.id}`);
        });
      }
    });
  }, { rootMargin: '-45% 0px -45% 0px' });

  spySections.forEach(section => spyObserver.observe(section));
}


// Vorher/Nachher-Slider
document.querySelectorAll('[data-ba]').forEach(root => {
  const slides = root.querySelectorAll('.ba-slide');
  const dots = root.querySelectorAll('.ba-dots button');
  let i = 0, timer = null;
  const show = n => {
    i = (n + slides.length) % slides.length;
    slides.forEach((s, k) => s.classList.toggle('is-active', k === i));
    dots.forEach((d, k) => d.classList.toggle('is-active', k === i));
  };
  const stop = () => { clearInterval(timer); timer = null; };
  const start = () => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    stop();
    timer = setInterval(() => show(i + 1), 4500);
  };
  root.querySelector('.ba-prev').addEventListener('click', () => { show(i - 1); start(); });
  root.querySelector('.ba-next').addEventListener('click', () => { show(i + 1); start(); });
  dots.forEach((d, k) => d.addEventListener('click', () => { show(k); start(); }));
  root.addEventListener('mouseenter', stop);
  root.addEventListener('mouseleave', start);
  let x0 = null;
  root.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; stop(); }, { passive: true });
  root.addEventListener('touchend', e => {
    if (x0 !== null) {
      const dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 40) show(i + (dx < 0 ? 1 : -1));
    }
    x0 = null; start();
  });
  start();
});

// Ablauf-Animation
const stepsObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('steps-visible');
      stepsObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.3 });
document.querySelectorAll('.steps').forEach(el => stepsObserver.observe(el));

// Länge anpassen (Pop-up)
const lengthPopup = document.getElementById('lengthPopup');
if (lengthPopup) {
  const hair = document.getElementById('lengthHair');
  const line = document.getElementById('lengthLine');
  const label = document.getElementById('lengthLabel');
  const text = document.getElementById('lengthText');
  const cta = document.getElementById('lengthCta');
  const opts = lengthPopup.querySelectorAll('[data-len]');
  const data = {
    50: { y: 202, t: 'Bis zur Brust: ein beliebter Mittelweg zwischen Länge und Alltagstauglichkeit.' },
    65: { y: 238, t: 'Bis zur Taille: maximale Länge für einen besonders dramatischen Look.' }
  };
  const setLen = len => {
    const d = data[len];
    hair.setAttribute('d', `M88 80 Q88 22 120 22 Q152 22 152 80 L164 ${d.y} Q120 ${d.y + 12} 76 ${d.y} Z`);
    line.setAttribute('y1', 22);
    line.setAttribute('y2', d.y);
    label.setAttribute('y', Math.round((22 + d.y) / 2 + 4));
    label.textContent = len + ' cm';
    text.textContent = d.t;
    opts.forEach(b => b.classList.toggle('is-active', b.dataset.len === String(len)));
    const msg = `Hallo, ich interessiere mich für Bonding Extensions in ${len} cm. Können wir einen Termin vereinbaren?`;
    cta.href = 'https://wa.me/4917662839112?text=' + encodeURIComponent(msg);
  };
  opts.forEach(b => b.addEventListener('click', () => setLen(b.dataset.len)));
  const closeLength = () => lengthPopup.classList.remove('show');
  document.querySelectorAll('[data-open-length]').forEach(b => b.addEventListener('click', () => { setLen(50); lengthPopup.classList.add('show'); }));
  document.getElementById('lengthClose').addEventListener('click', closeLength);
  lengthPopup.addEventListener('click', e => { if (e.target === lengthPopup) closeLength(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeLength(); });
}

// Saubere Adresse: "index.html" und ein einzelnes "#" aus der URL entfernen
(function cleanUrl() {
  const clean = location.pathname.replace(/index\.html$/, '') + location.search + location.hash;
  if (clean !== location.pathname + location.search + location.hash || location.href.endsWith('#')) history.replaceState(null, '', clean);
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href="#"]');
    if (a && a.classList.contains('cookie-settings-link')) {
      setTimeout(() => history.replaceState(null, '', location.pathname + location.search), 0);
    }
  });
})();

// Gutschein-Banner: per Klick schließen (ohne Speicherung), nach Weihnachten automatisch ausblenden
(function giftBanner() {
  const b = document.getElementById('giftBanner');
  if (!b) return;
  if (vonWerbung || Date.now() > new Date('2027-01-07T00:00:00').getTime()) { b.classList.add('hidden'); return; }
  const x = document.getElementById('giftBannerClose');
  if (x) x.addEventListener('click', () => b.classList.add('hidden'));
})();


// Link zum Shop: nur der Text gleitet nach rechts weg (in Pfeilrichtung), dann öffnet sich der Shop
document.querySelectorAll('.shop-link').forEach((a) => {
  a.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    e.preventDefault();
    a.classList.add('go');
    setTimeout(() => { window.location.href = a.href; }, 280);
  });
});


// Vorher-Nachher-Schieber: Regler zieht die Trennlinie, nach dem Einblenden wackelt er einmal kurz als Hinweis
document.querySelectorAll('[data-compare]').forEach((box) => {
  const range = box.querySelector('input[type=range]');
  if (!range) return;
  const set = (v) => box.style.setProperty('--pos', v + '%');
  range.addEventListener('input', () => { set(range.value); box.classList.add('is-touched'); });
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver((entries) => {
    if (!entries[0].isIntersecting) return;
    io.disconnect();
    let t0 = null;
    const step = (t) => {
      if (box.classList.contains('is-touched')) return;
      t0 = t0 || t; const p = (t - t0) / 1400;
      if (p >= 1) { set(50); return; }
      set(50 + Math.sin(p * Math.PI * 2) * 22 * (1 - p));
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, { threshold: 0.6 });
  io.observe(box);
});


// ==========================================================================
// Antonietta on Tour: kleine Karte unten auf allen Seiten und Teaser-Bereiche ([data-tour-teaser]).
// Stadt, Tag, freie Plätze und Preise kommen live vom Shop-Server (ohne Cookies). Ohne buchbare Tour erscheint nichts.
// Die Tour-Seite selbst (/tour/) hat ihr eigenes Skript und nutzt die Hilfen unter window.antoniettaTour.
// ==========================================================================
window.antoniettaTour = (function () {
  const SHOP = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? 'http://localhost:3000' : 'https://shop.antonietta-hairextensions.de';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const slug = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const datum = (d, o) => new Date(d + 'T12:00:00Z').toLocaleDateString('de-DE', Object.assign({ timeZone: 'UTC' }, o));
  const tagLang = (d) => datum(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const tagKurz = (d) => datum(d, { weekday: 'short', day: 'numeric', month: 'numeric' });
  const euro = (n) => Number(n).toLocaleString('de-DE') + ' €';
  const plaetze = (t) => (t.ausgebucht ? 'Alle Plätze vergeben' : t.frei === t.max ? 'Nur ' + t.max + ' Plätze!' : t.frei === 1 ? 'Nur noch 1 Platz frei!' : 'Nur noch ' + t.frei + ' Plätze frei!');
  // Punkte nur, wenn schon jemand gebucht hat: nie „4 von 4 frei“ zeigen, sonst sieht es leer aus
  const dots = (t) => (t.frei >= t.max ? '' : Array.from({ length: t.max }, (_, i) => '<i' + (i < t.max - t.frei ? ' class="weg"' : '') + '></i>').join(''));
  const link = (t) => '/tour/?stadt=' + encodeURIComponent(slug(t.stadt));
  const laden = (stadt) => fetch(SHOP + '/api/termine/tour' + (stadt ? '?stadt=' + encodeURIComponent(stadt) : ''), { credentials: 'omit' })
    .then((r) => r.json()).catch(() => null);
  const hilfen = { SHOP, esc, slug, tagLang, tagKurz, euro, plaetze, dots, link, laden };

  const teaser = document.querySelectorAll('[data-tour-teaser]');
  // Keine Karte auf der Tour-Seite, beim Buchen, auf den Rechtsseiten und für Leute aus der Werbung
  const ohneKarte = vonWerbung || /^\/(tour|tour-[^/]*|termin|terminbedingungen|datenschutz|impressum)(\/|$)/.test(location.pathname);
  if (ohneKarte && !teaser.length) return hilfen;

  laden().then((d) => {
    const liste = (d && Array.isArray(d.touren) ? d.touren : []).filter((t) => t && t.buchbar);
    if (!liste.length) return;
    const t = liste.find((x) => !x.ausgebucht) || liste[0];
    const p65 = t.preise && t.preise['65'], p50 = t.preise && t.preise['50'];

    teaser.forEach((box) => {
      box.innerHTML = '<div class="container"><a class="tt" href="' + link(t) + '">'
        + '<span class="tt-kicker"><i class="tour-punkt" aria-hidden="true"></i>Antonietta on Tour · ' + esc(t.stadt) + '</span>'
        + '<span class="tt-title">Hair Extensions <em>bei dir zu Hause</em></span>'
        + (t.motto ? '<span class="tt-motto">' + esc(t.motto) + '</span>' : '')
        + '<span class="tt-sub">' + esc(tagLang(t.tag)) + ' · ' + esc(t.gebiet) + '</span>'
        + '<span class="tt-plaetze">' + (dots(t) ? '<span class="tt-dots" aria-hidden="true">' + dots(t) + '</span>' : '') + '<b>' + esc(plaetze(t)) + '</b></span>'
        + '<span class="tt-preise">120 Strähnen Bonding Extensions aus Echthaar · 65 cm ' + euro(p65) + ' · 50 cm ' + euro(p50) + ' · Beratung inklusive</span>'
        + '<span class="btn">' + (t.ausgebucht ? 'Auf die Warteliste' : 'Jetzt Platz sichern') + '</span>'
        + '</a></div>';
      box.hidden = false;
    });
    if (ohneKarte) return;

    // Karte: Mit Cookie-Zustimmung merken wir uns das Schließen zwei Tage lang (lokaler Speicher).
    // Ohne Zustimmung speichern wir nichts und zeigen die Karte nur auf der ersten Seite des Besuchs (Einstieg von außen).
    const zuKey = 'tourKarteZu:' + t.id;
    let zustimmung = false;
    try { zustimmung = localStorage.getItem('cookieConsent') === 'accepted'; } catch (e) { /* ohne Speicher wie ohne Zustimmung */ }
    if (zustimmung) {
      try { const z = Number(localStorage.getItem(zuKey)); if (z && Date.now() - z < 2 * 864e5) return; } catch (e) { /* dann einfach zeigen */ }
    } else {
      let intern = false;
      try { intern = !!document.referrer && new URL(document.referrer).host === location.host; } catch (e) { /* unbekannt: zeigen */ }
      if (intern) return;
    }
    const el = document.createElement('aside');
    el.className = 'tour-karte';
    el.setAttribute('aria-label', 'Antonietta on Tour');
    el.innerHTML = '<a class="tk-link" href="' + link(t) + '">'
      + '<span class="tk-kicker"><i class="tour-punkt" aria-hidden="true"></i>Antonietta on Tour · ' + esc(t.stadt) + '</span>'
      + '<strong>Wir kommen zu dir nach Hause</strong>'
      + (t.motto ? '<span class="tk-motto">' + esc(t.motto) + '</span>' : '')
      + '<span class="tk-info">' + esc(tagKurz(t.tag)) + ' · <b>' + esc(plaetze(t)) + '</b></span>'
      + '<span class="tk-go">Jetzt ansehen <span aria-hidden="true">&rarr;</span></span></a>'
      + '<button type="button" class="tk-zu" aria-label="Hinweis schließen">&times;</button>';
    el.querySelector('.tk-zu').addEventListener('click', () => {
      el.classList.remove('show');
      document.body.classList.remove('tour-karte-an');
      if (zustimmung) try { localStorage.setItem(zuKey, String(Date.now())); } catch (e) { /* egal */ }
      setTimeout(() => el.remove(), 400);
    });
    document.body.appendChild(el);
    // Ein Teaser ist gerade zu sehen: Karte ausblenden, sonst steht das Gleiche doppelt da
    let teaserSichtbar = false;
    if (teaser.length && 'IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => {
        teaserSichtbar = es.some((x) => x.isIntersecting);
        if (el.dataset.bereit) el.classList.toggle('show', !teaserSichtbar);
      });
      teaser.forEach((b) => io.observe(b));
    }
    // Nicht gleich beim Laden und erst, wenn Cookie-Banner und Angebots-Popup weg sind
    const zeigen = () => {
      if (document.querySelector('.cookie-consent.show, #offerPopup.show')) { setTimeout(zeigen, 1500); return; }
      el.dataset.bereit = '1';
      document.body.classList.add('tour-karte-an');
      if (!teaserSichtbar) el.classList.add('show');
    };
    setTimeout(zeigen, 3500);
  });
  return hilfen;
})();
