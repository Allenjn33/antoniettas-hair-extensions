const yearEl = document.getElementById('year');
if (yearEl) yearEl.textContent = new Date().getFullYear();

document.body.classList.add('page-loaded');
// Ab jetzt steuert dieses Skript das Einblenden (.reveal). Ohne Skript blendet style.css nach 2,5 s alles ein.
document.documentElement.classList.add('js-on');

// ==========================================================================
// Google Analytics + Cookie-Consent
// WICHTIG: Ersetze GA_MEASUREMENT_ID unten mit deiner echten GA4 Measurement-ID
// (Format "G-XXXXXXXXXX"), zu finden unter analytics.google.com in deiner Property.
// Analytics wird NUR geladen, wenn der Besucher im Cookie-Banner "Akzeptieren" klickt.
// ==========================================================================
const GA_MEASUREMENT_ID = 'G-C5ZKHMRC6G';
const GOOGLE_ADS_ID = 'AW-18436556217';

function loadGoogleAnalytics() {
  if (window.gaLoaded) return;
  window.gaLoaded = true;

  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;
  document.head.appendChild(script);

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = gtag;
  gtag('consent', 'default', { ad_storage: 'granted', analytics_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'denied' });
  gtag('js', new Date());
  gtag('config', GA_MEASUREMENT_ID, { anonymize_ip: true });
  gtag('config', GOOGLE_ADS_ID);
}

// Google Ads Conversions. window.gtag gibt es nur nach "Akzeptieren", ohne Einwilligung wird also nichts gesendet.
// Aktion "Kontakt" in Google Ads: Klicks auf Anrufen, WhatsApp und E-Mail
const GOOGLE_ADS_CONVERSION = `${GOOGLE_ADS_ID}/cdbwCJOuoJUdELmLntdE`;
// Aktion "Termin vereinbaren" in Google Ads: nur eine abgeschlossene Online-Buchung (Meldung aus dem Buchungsfenster),
// nicht mehr Klicks auf „Termin buchen“-Links, sonst würde jeder Seitenaufruf der Buchung als Termin zählen.
const GOOGLE_ADS_CONVERSION_TERMIN = `${GOOGLE_ADS_ID}/RglCCJCuoJUdELmLntdE`;
function trackingOn() { return window.gtag && localStorage.getItem('cookieConsent') === 'accepted'; }
document.addEventListener('click', (e) => {
  const link = e.target.closest && e.target.closest('a[href^="tel:"], a[href*="wa.me/"], a[href^="mailto:"]');
  if (!link || !trackingOn()) return;
  const art = link.href.startsWith('tel:') ? 'anruf' : (link.href.includes('wa.me/') ? 'whatsapp' : 'email');
  window.gtag('event', 'kontakt_klick', { kontakt_art: art }); // erscheint in Google Analytics
  window.gtag('event', 'conversion', { send_to: GOOGLE_ADS_CONVERSION });
});

// Abgeschlossene Buchung: Das Buchungsfenster (Shop) meldet sie per postMessage. Gezählt wird nur mit Einwilligung,
// pro Buchungs-ID einmal (transaction_id verhindert zusätzlich Doppelzählung in Google Ads).
const BOOKING_ORIGINS = ['https://shop.antonietta-hairextensions.de'];
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) BOOKING_ORIGINS.push('http://localhost:3000');
window.addEventListener('message', (e) => {
  if (!BOOKING_ORIGINS.includes(e.origin) || !e.data || e.data.type !== 'antonietta-termin-gebucht') return;
  const id = String(e.data.id || '').replace(/[^\w-]/g, '').slice(0, 64);
  if (!id || !trackingOn()) return;
  try {
    if (sessionStorage.getItem('terminGezaehlt:' + id)) return;
    sessionStorage.setItem('terminGezaehlt:' + id, '1');
  } catch (err) { /* ohne sessionStorage trotzdem zählen, Google Ads entdoppelt über transaction_id */ }
  const behandlung = String(e.data.service || '').replace(/[^\w-]/g, '').slice(0, 40);
  window.gtag('event', 'termin_gebucht', { behandlung, transaction_id: id }); // Google Analytics
  window.gtag('event', 'conversion', { send_to: GOOGLE_ADS_CONVERSION_TERMIN, transaction_id: id });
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
  frame.referrerPolicy = 'no-referrer-when-downgrade';
  frame.title = 'Standort Antonietta Hair Extensions Studio auf Google Maps';
  box.replaceChildren(frame);
}
const mapLoadBtn = document.getElementById('mapLoad');
if (mapLoadBtn) mapLoadBtn.addEventListener('click', loadMap);

const cookieConsent = document.getElementById('cookieConsent');
const cookieAccept = document.getElementById('cookieAccept');
const cookieDecline = document.getElementById('cookieDecline');
// Die Auswahl gilt auch für den Shop (shop.antonietta-hairextensions.de): zusätzlich zum lokalen Speicher
// wird sie in einem Cookie für die gesamte Domain abgelegt, damit der Shop nicht noch einmal fragt.
const SHARED_CONSENT_DOMAIN = 'antonietta-hairextensions.de';
function setSharedConsent(value) {
  if (!location.hostname.endsWith(SHARED_CONSENT_DOMAIN)) return;
  document.cookie = `cookieConsent=${value}; domain=.${SHARED_CONSENT_DOMAIN}; path=/; max-age=31536000; SameSite=Lax; Secure`;
}
function readSharedConsent() {
  const m = document.cookie.match(/(?:^|; )cookieConsent=(accepted|declined)/);
  return m ? m[1] : null;
}
if (!localStorage.getItem('cookieConsent') && readSharedConsent()) localStorage.setItem('cookieConsent', readSharedConsent());
else if (localStorage.getItem('cookieConsent') && !readSharedConsent()) setSharedConsent(localStorage.getItem('cookieConsent'));
const consentChoice = localStorage.getItem('cookieConsent');

// Neukundenrabatt-Popup: erscheint nach der Cookie-Entscheidung. Nur bei Zustimmung wird gemerkt,
// wann es zuletzt gezeigt wurde (höchstens alle 14 Tage). Bei Ablehnung wird nichts gespeichert.
const offerPopup = document.getElementById('offerPopup');
const offerPopupClose = document.getElementById('offerPopupClose');
const offerPopupDismiss = document.getElementById('offerPopupDismiss');
const OFFER_POPUP_INTERVAL_DAYS = 14;

function maybeShowOfferPopup(persist) {
  if (!offerPopup) return;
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

if (consentChoice === 'accepted') {
  loadGoogleAnalytics();
  loadMap();
  maybeShowOfferPopup(true);
} else if (!consentChoice && cookieConsent) {
  cookieConsent.classList.add('show');
} else if (consentChoice === 'declined') {
  localStorage.removeItem('offerPopupShown');
}

if (cookieAccept) {
  cookieAccept.addEventListener('click', () => {
    localStorage.setItem('cookieConsent', 'accepted');
    setSharedConsent('accepted');
    cookieConsent.classList.remove('show');
    loadGoogleAnalytics();
    loadMap();
    maybeShowOfferPopup(true);
  });
}

// Widerruf: GA deaktivieren und bereits gesetzte _ga-Cookies löschen
function revokeGoogleAnalytics() {
  window[`ga-disable-${GA_MEASUREMENT_ID}`] = true;
  window[`ga-disable-${GOOGLE_ADS_ID}`] = true;
  const domains = ['', location.hostname, '.' + location.hostname.replace(/^www\./, '')];
  document.cookie.split(';').forEach((c) => {
    const name = c.split('=')[0].trim();
    if (!name.startsWith('_ga')) return;
    domains.forEach((d) => {
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${d ? '; domain=' + d : ''}`;
    });
  });
}

if (cookieDecline) {
  cookieDecline.addEventListener('click', () => {
    const wasAccepted = localStorage.getItem('cookieConsent') === 'accepted';
    localStorage.setItem('cookieConsent', 'declined');
    setSharedConsent('declined');
    cookieConsent.classList.remove('show');
    if (wasAccepted) revokeGoogleAnalytics();
    localStorage.removeItem('offerPopupShown');
    maybeShowOfferPopup(false);
  });
}

// "Cookie-Einstellungen" im Footer: Banner erneut öffnen, um Einwilligung zu ändern
document.querySelectorAll('.cookie-settings-link').forEach((link) => {
  link.addEventListener('click', (e) => {
    e.preventDefault();
    if (cookieConsent) cookieConsent.classList.add('show');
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
  if (Date.now() > new Date('2027-01-07T00:00:00').getTime()) { b.classList.add('hidden'); return; }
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
  // Keine Karte auf der Tour-Seite, beim Buchen und auf den Rechtsseiten
  const ohneKarte = /^\/(tour|tour-[^/]*|termin|terminbedingungen|datenschutz|impressum)(\/|$)/.test(location.pathname);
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
