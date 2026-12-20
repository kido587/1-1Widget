// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: pink; icon-glyph: broadcast-tower;
// share-sheet-inputs: plain-text;

// Datenwidget V1.4.13. Basis: V1.4.12.
// Neu in V1.4.13: Rückmeldung, wenn der automatische Abruf nicht mehr funktioniert:
//   iOS-Mitteilung (einmal pro Störung) bei abgelaufener Sitzung, Anmeldefehler,
//   fremdem Konto oder wenn seit 6 Std. kein Abruf gelang; Mitteilung „funktioniert
//   wieder“; rote Warnzeile im Widget; Status im App-Menü; Schalter je SIM.
// Aus V1.4.12:
// Neu in V1.4.12: Verteilung über den Dornseif Script Hub (scripts.dornseif-solutions.de).
//   Der eigene Updater (Manifest/GitHub) ist abgeschaltet: keine Update-Prüfung im Widget,
//   Menü „Skript-Updates“ zeigt nur noch einen Hinweis. Abruflogik unverändert.
// Aus V1.4.11:
// Neu in V1.4.11: Diagnose des letzten 1&1-Hintergrundabrufs (ohne Seiteninhalt/Cookies),
//   „Sitzung abgelaufen“ nur noch bei echtem Login-Formular bzw. Login-Domain;
//   langsame Seite zählt als Netzwerkfehler mit Wiederholung.
// Aus V1.4.10:
// Neu in V1.4.10: Update wahlweise „Ersetzen mit Sicherung“ (Widget bleibt zugewiesen,
//   alte Fassung als Sicherungsdatei) oder wie bisher als Kopie.
// Aus V1.4.9:
// Neu in V1.4.9: Tippen aufs Widget aktualisiert direkt (bei gültiger 1&1-Sitzung
//   ohne Login-Fenster), 1&1-Stand von der Verbrauchsseite wird angezeigt,
//   Hinweis zum sofortigen Neuzeichnen des Homescreen-Widgets.
// Aus V1.4.8:
// Neu: 1&1-Hintergrundabruf über die gespeicherte WebView-Sitzung.
//   Einmal in der App interaktiv anmelden; danach liest das Widget die
//   Verbrauchsseite ohne Passworteingabe, bis 1&1 die Sitzung beendet.
//   Das Widget gibt niemals Zugangsdaten ein. Abgelaufene Sitzung = Sperre
//   bis zur nächsten Anmeldung in der App.
//   Die Sitzungscookies verwaltet iOS im WebView-Speicher von Scriptable
//   (HttpOnly, für Skripte nicht lesbar). In der Keychain liegen nur
//   Verbrauchsseiten-URL (ohne Query), Zeitstempel und Kontokennung.
// Widget-Parameter: single, dual, sim1 oder sim2 (optional).
// Der äußere weiße Ring zeigt den Kalendermonat, nicht den Tarifzeitraum.
// iOS bestimmt den tatsächlichen Refresh; 5 Minuten sind keine Garantie.
// ALDI TALK bleibt interaktiv. sim.de/winSIM/simon mobile: kein Adapter.
// Telekom/congstar: nur aktive Datenverbindung; keine SIM-Erkennung möglich.
// Einstellungen, Caches und Keychain-Einträge von V1.4.7 werden weiterverwendet.

const VERSION = "1.4.13", CACHE_MS = 5 * 60000, CACHE_SCHEMA = 2;
// 1&1-Hintergrundabruf höchstens alle 30 Minuten (schont Portal und Sitzung).
const SESSION_MIN_MS = 30 * 60000, WEB_BUDGET_MS = 12000;
const STARTED = Date.now();
// Abruf per Tippen aufs Widget: 1&1 zuerst still über die gespeicherte Sitzung.
let quietRefresh = false;
const REDRAW_HINT = "Der Homescreen zeigt den neuen Wert, sobald iOS das Widget neu zeichnet. Sofort geht es so: Widget gedrückt halten › „Widget bearbeiten“ › schließen.";
const SETTINGS_KEY = "datenwidget_v147_settings";
const PROVIDERS = {
  "1und1": { name: "1&1", portal: "https://control-center.1und1.de", origins: ["https://control-center.1und1.de", "https://access.1und1.de"], dataOrigin: "https://control-center.1und1.de", credentials: true, implemented: true, background: false, sessionBackground: true },
  premiumsim: { name: "PremiumSIM", portal: "https://service.premiumsim.de", credentials: true, implemented: true, background: true },
  simde: { name: "sim.de", portal: "https://service.sim.de", credentials: true, implemented: false, background: false },
  winsim: { name: "winSIM", portal: "https://service.winsim.de", credentials: true, implemented: false, background: false },
  simonmobile: { name: "simon mobile", portal: null, credentials: true, implemented: false, background: false },
  alditalk: { name: "ALDI TALK", portal: "https://www.alditalk-kundenbetreuung.de/", origins: ["https://www.alditalk-kundenbetreuung.de", "https://login.alditalk-kundenbetreuung.de", "https://www.alditalk-kundenportal.de"], credentials: true, implemented: true, background: false },
  // Diese API identifiziert die SIM nicht. Daher ausschließlich manueller Abruf.
  telekom: { name: "Telekom", portal: "https://pass.telekom.de", credentials: false, implemented: true, background: false },
  congstar: { name: "congstar", portal: "https://pass.telekom.de", credentials: false, implemented: true, background: false }
};
const API = "https://pass.telekom.de/api/service/generic/v1/status";
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 13_5_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/13.1.1 Mobile/15E148 Safari/604.1";
const PSUA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:120.0) Gecko/20100101 Firefox/120.0";
const fm = FileManager.local();
const folder = fm.joinPath(fm.documentsDirectory(), "DatenWidget147");
if (!fm.fileExists(folder)) fm.createDirectory(folder, true);
const BG = new Color("242424"), WHITE = Color.white();
const GREY = new Color("555555"), MUTED = new Color("b5b5b5");
const GREEN = new Color("35c875"), YELLOW = new Color("f2c94c"), RED = new Color("eb5757");
const clamp = n => Math.max(0, Math.min(1, n));
const netProvider = id => id === "telekom" || id === "congstar";
const key = (sim, id, type) => `datenwidget_sim${sim}_${id}_${type}`;
const path = (sim, id) => fm.joinPath(folder, `sim${sim}_${id}_cache.json`);
const tempPath = (sim, id) => path(sim, id) + ".tmp";
const backupPath = (sim, id) => path(sim, id) + ".backup";
const successKey = (sim, id) => key(sim, id, "last_success");
const failureKey = (sim, id) => key(sim, id, "failure_state");
const accountKey = (sim, id) => key(sim, id, "account_fingerprint");
const sessionKey = (sim, id) => key(sim, id, "session");
const diagKey = (sim, id) => key(sim, id, "session_diag");
const alertKey = (sim, id) => key(sim, id, "alert_state");
// Sollwert: Ohne erfolgreichen Abruf seit 6 Std. gilt der automatische Abruf als gestört.
const STALE_MS = 6 * 3600000;
const readKey = k => Keychain.contains(k) ? Keychain.get(k) : null;
let settings;

class AppError extends Error {
  constructor(code, message) { super(message); this.name = "AppError"; this.code = code; }
}
function safeError(error) {
  const known = {
    AUTH_FAILED: "Anmeldung fehlgeschlagen. Automatische Abrufe sind bis zur manuellen Prüfung pausiert.",
    NETWORK: "Netzwerk nicht erreichbar. Gespeicherte Daten bleiben erhalten.",
    PARSE_FAILED: "Die Anbieterseite hat ein unbekanntes Format.",
    ORIGIN_BLOCKED: "Unerwartete Anmeldedomain blockiert.",
    ACCOUNT_MISMATCH: "Das geöffnete Kundenkonto gehört nicht zum gespeicherten SIM-Profil.",
    BACKOFF: "Automatischer Abruf ist nach einem Fehler vorübergehend pausiert.",
    CONFIG: "SIM-Profil ist nicht vollständig eingerichtet.",
    MANUAL_REQUIRED: "Dieser Anbieter muss in der Scriptable-App aktualisiert werden.",
    CANCELLED: "Vorgang abgebrochen.",
    NOT_IMPLEMENTED: "Für diesen Anbieter ist noch kein Adapter implementiert.",
    SESSION_EXPIRED: "1&1-Sitzung abgelaufen. Bitte in Scriptable neu anmelden.",
    SESSION_MISSING: "1&1: Einmal in Scriptable anmelden, dann aktualisiert das Widget selbst.",
    SESSION_OFF: "1&1-Hintergrundabruf ist ausgeschaltet. In App aktualisieren.",
    UPDATE_CONFIG: "Update-Adresse fehlt oder ist ungültig (nur https, ohne Zugangsdaten).",
    UPDATE_FAILED: "Update nicht möglich: Server, Manifest oder Prüfsumme passen nicht."
  };
  return error instanceof AppError ? (known[error.code] || "Abruf fehlgeschlagen.") : "Abruf fehlgeschlagen. Bitte später erneut versuchen.";
}
function cleanLabel(value, fallback) {
  const result = String(value || "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 24);
  return result || fallback;
}

function loadSettings() {
  let s = {};
  const raw = readKey(SETTINGS_KEY);
  if (raw) {
    try { s = JSON.parse(raw); if (!s || typeof s !== "object") throw new Error(); }
    catch (_) { throw new AppError("CONFIG", "Einstellungen beschädigt."); }
  }
  s.mode = s.mode === "dual" ? "dual" : "single";
  for (const sim of [1, 2]) {
    const p = s[`sim${sim}`] || {};
    s[`sim${sim}`] = { providerId: PROVIDERS[p.providerId] ? p.providerId : null,
      label: cleanLabel(p.label, `SIM ${sim}`),
      // Neu in V1.4.8; fehlt in älteren Einstellungen und ist dann eingeschaltet.
      sessionRefresh: p.sessionRefresh !== false,
      // Neu in V1.4.13: Mitteilungen bei Abrufproblemen (Standard: an).
      notify: p.notify !== false };
  }
  if (!s.sim1.providerId && PROVIDERS[readKey("datenwidget_provider")])
    s.sim1.providerId = readKey("datenwidget_provider");
  // Neu in V1.4.8: Skript-Updates vom eigenen Server (optional).
  s.update = { url: sanitizeUpdateUrl(s.update && s.update.url),
    lastCheck: s.update && Number.isFinite(s.update.lastCheck) ? s.update.lastCheck : 0,
    available: s.update && validVersion(s.update.available) ? s.update.available : null };
  // Alte, nicht verifizierbare Daten-SIM-Zuordnung bewusst verwerfen.
  delete s.networkSIM;
  return s;
}
// ---- Skript-Updates vom eigenen Server ----
// Manifest (JSON) unter HTTPS, z. B. {"version":"1.4.9","file":"datenwidget-1.4.9.js","sha256":"<64 hex>"}.
// Die Skriptdatei muss auf demselben Host liegen. Keine Zugangsdaten/Tokens in der URL.
const UPDATE_CHECK_MS = 24 * 3600000;
const HUB_MANAGED = true;
function validVersion(v) { return typeof v === "string" && /^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(v); }
function compareVersions(a, b) {
  const x = a.split(".").map(Number), y = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1;
  return 0;
}
function sanitizeUpdateUrl(raw) {
  const v = String(raw || "").trim();
  // Nur https, kein Benutzer:Passwort, keine Query (dort landen oft Tokens), kein Fragment.
  if (!/^https:\/\/[A-Za-z0-9.-]+(?::\d{2,5})?\/[A-Za-z0-9/_.~%-]*$/.test(v) || v.length > 300) return null;
  return v;
}
function updateHost(url) { return String(url).match(/^https:\/\/([^/]+)/i)[1].toLowerCase(); }
function sha256(text) {
  // Reines JS (Scriptable bietet keine Hash-API). Eingabe wird als UTF-8 gehasht.
  const bytes = []; const enc = unescape(encodeURIComponent(text));
  for (let i = 0; i < enc.length; i++) bytes.push(enc.charCodeAt(i));
  const K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
  const H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
  const bitLen = bytes.length * 8;
  bytes.push(0x80); while (bytes.length % 64 !== 56) bytes.push(0);
  for (let i = 7; i >= 0; i--) bytes.push(i >= 4 ? 0 : (bitLen >>> (i * 8)) & 0xff);
  const r = (x, n) => (x >>> n) | (x << (32 - n)), W = new Array(64);
  for (let o = 0; o < bytes.length; o += 64) {
    for (let i = 0; i < 16; i++) W[i] = (bytes[o+4*i] << 24) | (bytes[o+4*i+1] << 16) | (bytes[o+4*i+2] << 8) | bytes[o+4*i+3];
    for (let i = 16; i < 64; i++) {
      const s0 = r(W[i-15], 7) ^ r(W[i-15], 18) ^ (W[i-15] >>> 3), s1 = r(W[i-2], 17) ^ r(W[i-2], 19) ^ (W[i-2] >>> 10);
      W[i] = (W[i-16] + s0 + W[i-7] + s1) | 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0;
      const t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
    H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
  }
  return H.map(x => (x >>> 0).toString(16).padStart(8, "0")).join("");
}
async function fetchManifest() {
  const url = settings.update.url;
  if (!url) throw new AppError("UPDATE_CONFIG", "Keine Update-Adresse.");
  const r = request(url, { Accept: "application/json", "Cache-Control": "no-cache" });
  r.onRedirect = () => null; // Keine Weiterleitung auf fremde Hosts.
  let m;
  try { m = await r.loadJSON(); } catch (_) { throw new AppError("UPDATE_FAILED", "Manifest nicht lesbar."); }
  if (r.response.statusCode !== 200 || !m || !validVersion(m.version) ||
      typeof m.file !== "string" || !/^[A-Za-z0-9._-]{1,80}\.js$/.test(m.file) ||
      typeof m.sha256 !== "string" || !/^[0-9a-f]{64}$/i.test(m.sha256))
    throw new AppError("UPDATE_FAILED", "Manifest ungültig.");
  return { version: m.version, file: m.file, sha256: m.sha256.toLowerCase(),
    fileUrl: url.replace(/[^/]*$/, "") + m.file };
}
// Im Widget: höchstens einmal täglich prüfen, nur merken, nie installieren.
async function checkForUpdate(force = false) {
  // V1.4.12: Updates kommen über den Script Hub; eigener Updater ist aus.
  if (HUB_MANAGED) { settings.update.available = null; return null; }
  if (!settings.update.url) return null;
  if (!force && Date.now() - settings.update.lastCheck < UPDATE_CHECK_MS) return settings.update.available;
  settings.update.lastCheck = Date.now();
  try {
    const m = await fetchManifest();
    settings.update.available = compareVersions(m.version, VERSION) > 0 ? m.version : null;
  } finally { saveSettings(); }
  return settings.update.available;
}
function scriptStore() {
  const file = typeof module !== "undefined" && module.filename ? module.filename : null;
  if (!file) throw new AppError("UPDATE_FAILED", "Skriptpfad unbekannt.");
  const cloud = FileManager.iCloud();
  const store = file.startsWith(cloud.documentsDirectory()) ? cloud : FileManager.local();
  return { store, file, dir: file.replace(/\/[^/]*$/, "") };
}
// Installation nur in der App, nach Bestätigung, als neue Skriptdatei neben der laufenden Fassung.
async function installUpdate() {
  const m = await fetchManifest();
  if (compareVersions(m.version, VERSION) <= 0) { await message("Kein Update", `V${VERSION} ist aktuell.`); return; }
  if (updateHost(m.fileUrl) !== updateHost(settings.update.url)) throw new AppError("UPDATE_FAILED", "Fremder Host.");
  const r = request(m.fileUrl, { Accept: "text/plain", "Cache-Control": "no-cache" });
  r.onRedirect = () => null;
  const code = await r.loadString();
  if (r.response.statusCode !== 200 || !code || code.length > 500000) throw new AppError("UPDATE_FAILED", "Download fehlgeschlagen.");
  if (sha256(code) !== m.sha256) throw new AppError("UPDATE_FAILED", "Prüfsumme stimmt nicht.");
  if (!code.startsWith("// Variables used by Scriptable.") || !code.includes(`const VERSION = "${m.version}"`))
    throw new AppError("UPDATE_FAILED", "Datei ist kein passendes Datenwidget.");
  const { store, dir, file } = scriptStore();
  const name = `1und1 Widget-V${m.version}`;
  const target = store.joinPath(dir, name + ".js");
  const ok = await choose(`Update V${m.version} installieren?`, ["Ersetzen mit Sicherung", "Als Kopie installieren"],
    `Ersetzen: „${Script.name()}“ wird überschrieben, das Widget bleibt zugewiesen. V${VERSION} bleibt als Sicherungsdatei liegen.\nKopie: neue Datei „${name}“, danach das Widget neu zuweisen.\nSHA-256 geprüft: …${m.sha256.slice(-8)}`);
  if (ok === 0) {
    // Erst Sicherung schreiben und prüfen, dann das laufende Skript ersetzen.
    const current = store.readString(file);
    let backup = store.joinPath(dir, `${Script.name()} (Sicherung V${VERSION}).js`);
    if (store.fileExists(backup)) backup = store.joinPath(dir, `${Script.name()} (Sicherung V${VERSION} ${Date.now()}).js`);
    store.writeString(backup, current);
    if (!store.fileExists(backup) || store.readString(backup) !== current) throw new AppError("UPDATE_FAILED", "Sicherung fehlgeschlagen.");
    store.writeString(file, code);
    if (store.readString(file) !== code) { store.writeString(file, current); throw new AppError("UPDATE_FAILED", "Ersetzen fehlgeschlagen."); }
    settings.update.available = null; saveSettings();
    await message("Update installiert", `„${Script.name()}“ ist jetzt V${m.version}. Sicherung: „${backup.split("/").pop().replace(/\.js$/, "")}“. Skript neu starten, damit die neue Fassung läuft.`);
    return;
  }
  if (ok !== 1) return;
  if (store.fileExists(target)) { await message("Bereits vorhanden", `„${name}“ liegt schon neben diesem Skript.`); return; }
  store.writeString(target, code);
  settings.update.available = null; saveSettings();
  await message("Update installiert", `„${name}“ wurde angelegt. Im Widget (lange drücken › Widget bearbeiten) das neue Skript wählen.`);
}
async function updateMenu() {
  if (HUB_MANAGED) {
    settings.update.available = null; saveSettings();
    await message("Skript-Updates", `V${VERSION}. Updates verteilt der Dornseif Script Hub automatisch beim Start der App (Installer/Script Hub im Heimnetz einrichten). Die frühere Update-Adresse wird nicht mehr verwendet.`);
    return;
  }
  const u = settings.update;
  const i = await choose("Skript-Updates", ["Jetzt nach Update suchen", "Update installieren", "Update-Adresse festlegen", "Update-Adresse entfernen"],
    `Adresse: ${u.url || "nicht festgelegt"}\nLetzte Prüfung: ${u.lastCheck ? stamp(u.lastCheck) : "nie"}\nVerfügbar: ${u.available ? "V" + u.available : "–"}`);
  if (i === 0) {
    const v = await checkForUpdate(true);
    await message("Update-Prüfung", v ? `V${v} ist verfügbar.` : `V${VERSION} ist aktuell.`);
  }
  if (i === 1) await installUpdate();
  if (i === 2) {
    const a = new Alert(); a.title = "Update-Adresse"; a.message = "HTTPS-Adresse der Manifest-Datei (JSON), ohne Zugangsdaten oder Token.";
    a.addTextField("https://…/datenwidget.json", u.url || ""); a.addAction("Speichern"); a.addCancelAction("Zurück");
    if (await a.presentAlert() === 0) {
      const v = sanitizeUpdateUrl(a.textFieldValue(0));
      if (!v) throw new AppError("UPDATE_CONFIG", "Ungültige Adresse.");
      u.url = v; u.lastCheck = 0; u.available = null; saveSettings();
    }
  }
  if (i === 3) { u.url = null; u.lastCheck = 0; u.available = null; saveSettings(); }
}
function saveSettings() { Keychain.set(SETTINGS_KEY, JSON.stringify(settings)); }
function validUsage(d) {
  return !!d &&
    typeof d.usedGB === "number" && Number.isFinite(d.usedGB) && d.usedGB >= 0 &&
    typeof d.totalGB === "number" && Number.isFinite(d.totalGB) && d.totalGB > 0 &&
    d.totalGB <= 100000 && d.usedGB <= d.totalGB * 2;
}
function validCache(d, sim, id) {
  return validUsage(d) && d.schema === CACHE_SCHEMA && d.sim === sim &&
    d.providerId === id && Number.isFinite(d.updated) && d.updated > 0 &&
    d.updated <= Date.now() + 5 * 60000;
}
function normalize(d, id) {
  return { ...d, providerId: id, percent: 100 * clamp(d.usedGB / d.totalGB),
    remainingGB: Math.max(0, d.totalGB - d.usedGB) };
}
function loadCache(sim, id) {
  for (const file of [path(sim, id), backupPath(sim, id), tempPath(sim, id)]) {
    try {
      if (!fm.fileExists(file)) continue;
      const d = JSON.parse(fm.readString(file));
      if (validCache(d, sim, id)) return normalize(d, id);
    } catch (_) {}
  }
  return null;
}
function commitCache(sim, id, record) {
  const target = path(sim, id), temporary = tempPath(sim, id), backup = backupPath(sim, id);
  if (!validCache(record, sim, id)) throw new AppError("PARSE_FAILED", "Ungültige Verbrauchswerte.");
  if (fm.fileExists(temporary)) fm.remove(temporary);
  fm.writeString(temporary, JSON.stringify(record));
  const check = JSON.parse(fm.readString(temporary));
  if (!validCache(check, sim, id)) throw new AppError("PARSE_FAILED", "Cache-Prüfung fehlgeschlagen.");
  if (fm.fileExists(backup)) fm.remove(backup);
  if (fm.fileExists(target)) fm.move(target, backup);
  try { fm.move(temporary, target); }
  catch (error) {
    if (!fm.fileExists(target) && fm.fileExists(backup)) fm.move(backup, target);
    throw error;
  }
}
function saveCache(sim, id, data) {
  const d = normalize({ ...data, schema: CACHE_SCHEMA, updated: Date.now(), version: VERSION, sim, providerId: id }, id);
  commitCache(sim, id, d);
  // Cache enthält ebenfalls den Erfolgszeitpunkt; kein Fortschreiben bei Fehlern.
  Keychain.set(successKey(sim, id), String(d.updated));
  return d;
}
function clearCache(sim, id) {
  for (const file of [path(sim, id), tempPath(sim, id), backupPath(sim, id)])
    if (fm.fileExists(file)) fm.remove(file);
  for (const k of [successKey(sim, id), failureKey(sim, id), accountKey(sim, id), sessionKey(sim, id)])
    if (Keychain.contains(k)) Keychain.remove(k);
}
function loadFailure(sim, id) {
  try { return JSON.parse(readKey(failureKey(sim, id)) || "null"); } catch (_) { return null; }
}
function clearFailure(sim, id) {
  if (Keychain.contains(failureKey(sim, id))) Keychain.remove(failureKey(sim, id));
}
function recordFailure(sim, id, error) {
  const previous = loadFailure(sim, id) || {}, code = error instanceof AppError ? error.code : "NETWORK";
  if (!["AUTH_FAILED", "NETWORK", "PARSE_FAILED", "SESSION_EXPIRED", "ACCOUNT_MISMATCH"].includes(code)) return;
  const count = Math.min(10, Number(previous.count || 0) + 1);
  // Abgelaufene Sitzung oder fremdes Konto: keine Wiederholung ohne Anmeldung in der App.
  const blocked = ["AUTH_FAILED", "SESSION_EXPIRED", "ACCOUNT_MISMATCH"].includes(code);
  const delay = code === "PARSE_FAILED" ? 30 * 60000 : Math.min(60 * 60000, CACHE_MS * Math.pow(2, count - 1));
  Keychain.set(failureKey(sim, id), JSON.stringify({ code, count, blocked, nextAttempt: Date.now() + delay }));
}
function automaticAttemptAllowed(sim, id) {
  const f = loadFailure(sim, id);
  return !f || (!f.blocked && Number(f.nextAttempt || 0) <= Date.now());
}
function blockedError(sim, id) {
  const f = loadFailure(sim, id);
  return f && f.blocked && f.code === "SESSION_EXPIRED" ? new AppError("SESSION_EXPIRED", "Sitzung abgelaufen.") : new AppError("BACKOFF", "Pausiert.");
}

// ---- 1&1-Sitzung (nur Metadaten, keine Cookies, keine Zugangsdaten) ----
function sanitizeSessionUrl(raw, id) {
  const m = String(raw || "").match(/^(https:\/\/[^/?#]+)(\/[^?#]*)?(?:\?[^#]*)?(#.*)?$/i);
  if (!m || m[1].toLowerCase() !== PROVIDERS[id].dataOrigin) return null;
  const pathPart = (m[2] || "/").replace(/[^A-Za-z0-9/_.~%-]/g, "");
  // Nur reine SPA-Routen im Fragment übernehmen; Query und Tokens werden verworfen.
  const hash = m[3] && /^#\/?[A-Za-z0-9/_.~-]{0,120}$/.test(m[3]) ? m[3] : "";
  return PROVIDERS[id].dataOrigin + pathPart + hash;
}
function loadSession(sim, id) {
  try {
    const s = JSON.parse(readKey(sessionKey(sim, id)) || "null");
    if (!s || typeof s !== "object") return null;
    const url = sanitizeSessionUrl(s.url, id);
    if (!url || !Number.isFinite(s.established) || s.established <= 0) return null;
    return { url, established: s.established, lastValid: Number.isFinite(s.lastValid) ? s.lastValid : s.established };
  } catch (_) { return null; }
}
function storeSession(sim, id, url, previous) {
  const clean = sanitizeSessionUrl(url, id) || (previous && previous.url) || PROVIDERS[id].dataOrigin + "/";
  const now = Date.now();
  const s = { url: clean, established: previous && previous.established ? previous.established : now, lastValid: now };
  Keychain.set(sessionKey(sim, id), JSON.stringify(s));
  return s;
}
function forgetSession(sim, id) {
  if (Keychain.contains(sessionKey(sim, id))) Keychain.remove(sessionKey(sim, id));
}
// Abgelaufen nur bei eindeutigem Login: Passwortfeld oder Login-Domain.
// Seite ohne Verbrauchstext auf der Datendomain = zu langsam/unbekannt (keine Sperre).
function looksLikeLogin(origin, text, hasPassword) {
  if (hasPassword) return true;
  return origin !== PROVIDERS["1und1"].dataOrigin;
}
// Nur Metadaten, keine Seiteninhalte, keine URL-Parameter, keine Cookies.
function saveDiag(sim, id, d) {
  try {
    Keychain.set(diagKey(sim, id), JSON.stringify({ t: Date.now(), ctx: config.runsInWidget ? "Widget" : "App",
      ms: Math.round(d.ms || 0), origin: String(d.origin || "").replace(/[^a-z0-9.:/-]/gi, "").slice(0, 60),
      pw: !!d.pw, usage: !!d.usage, chars: Math.min(999999, Number(d.chars) || 0), result: String(d.result || "").slice(0, 24) }));
  } catch (_) {}
}
function loadDiag(sim, id) { try { return JSON.parse(readKey(diagKey(sim, id)) || "null"); } catch (_) { return null; } }
// Wartet im Seitenkontext auf den Verbrauchstext (SPA lädt nach) – ohne Interaktion.
const READ_PAGE_JS = (ms) => `(() => {
  const started = Date.now();
  const tick = () => {
    const t = document.body ? document.body.innerText : "";
    const pw = !!document.querySelector('input[type="password"]');
    if (/Verbraucht/i.test(t) || pw || Date.now() - started > ${Math.max(500, Math.floor(ms))})
      completion(JSON.stringify({ origin: location.origin, href: location.href, text: t.slice(0, 20000), pw }));
    else setTimeout(tick, 400);
  };
  tick();
})()`;
async function readOneAndOnePage(web, budgetMs) {
  const raw = await web.evaluateJavaScript(READ_PAGE_JS(budgetMs), true);
  let page;
  try { page = JSON.parse(String(raw || "")); } catch (_) { throw new AppError("PARSE_FAILED", "1&1: Seite nicht lesbar."); }
  return { origin: String(page.origin || "").toLowerCase(), href: String(page.href || ""), text: String(page.text || ""), pw: !!page.pw };
}
// Hintergrundabruf: kein Alert, keine Passworteingabe, nur gespeicherte Sitzung.
async function oneAndOneBackground(sim) {
  const id = "1und1", profile = settings[`sim${sim}`];
  if (!profile.sessionRefresh) throw new AppError("SESSION_OFF", "Ausgeschaltet.");
  const session = loadSession(sim, id);
  if (!session) throw new AppError("SESSION_MISSING", "Keine Sitzung.");
  const left = config.runsInWidget ? WEB_BUDGET_MS - (Date.now() - STARTED) : 20000;
  if (left < 3000) throw new AppError("NETWORK", "Zeitbudget erreicht.");
  const t0 = Date.now(), diag = { ms: 0, origin: "", pw: false, usage: false, chars: 0, result: "" };
  try {
    const web = new WebView();
    await web.loadURL(session.url);
    const page = await readOneAndOnePage(web, Math.min(8000, left - 1500));
    Object.assign(diag, { origin: page.origin, pw: page.pw, usage: /Verbraucht/i.test(page.text), chars: page.text.length });
    const data = backgroundEvaluate(sim, id, page, session);
    diag.result = "OK";
    return data;
  } catch (e) {
    diag.result = e instanceof AppError ? e.code : "FEHLER";
    throw e;
  } finally { diag.ms = Date.now() - t0; saveDiag(sim, id, diag); }
}
function backgroundEvaluate(sim, id, page, session) {
  if (!PROVIDERS[id].origins.includes(page.origin)) throw new AppError("ORIGIN_BLOCKED", "Unerwartete Domain.");
  if (looksLikeLogin(page.origin, page.text, page.pw)) throw new AppError("SESSION_EXPIRED", "Login verlangt.");
  if (!/Verbraucht/i.test(page.text)) throw new AppError("NETWORK", "1&1: Verbrauchsseite nicht rechtzeitig geladen.");
  const fingerprint = accountFingerprint(page.text), stored = readKey(accountKey(sim, id));
  // Kontobindung ohne Dialog: Abweichung oder neue, unbestätigte Kennung sperrt.
  if (fingerprint && fingerprint !== stored) throw new AppError("ACCOUNT_MISMATCH", "Abweichendes oder unbestätigtes Kundenkonto.");
  // Seite ohne Kennung: nur eindeutig, wenn kein zweites SIM-Profil 1&1 nutzt
  // (die WebView-Sitzung ist für beide Profile dieselbe).
  const other = settings[`sim${sim === 1 ? 2 : 1}`];
  if (!fingerprint && (stored || (settings.mode === "dual" && other.providerId === id)))
    throw new AppError("ACCOUNT_MISMATCH", "Konto nicht eindeutig erkennbar.");
  const data = extract1und1(page.text);
  storeSession(sim, id, page.href, session);
  return data;
}
async function migrate() {
  for (const id of Object.keys(PROVIDERS)) {
    const marker = `datenwidget_v147_migrated_${id}`;
    const legacyUserKey = `datenwidget_${id}_username`;
    const legacyPassKey = `datenwidget_${id}_password`;
    // Sicherheitsbereinigung läuft auch bei bereits abgeschlossener Migration.
    if (readKey(marker)) {
      if (readKey(key(1, id, "username")) && readKey(key(1, id, "password"))) {
        if (Keychain.contains(legacyUserKey)) Keychain.remove(legacyUserKey);
        if (Keychain.contains(legacyPassKey)) Keychain.remove(legacyPassKey);
      }
      continue;
    }
    // Paarweise kopieren: keine Vermischung mit neu eingegebenen Zugangsdaten.
    if (!readKey(key(1, id, "username")) && !readKey(key(1, id, "password"))) {
      for (const t of ["username", "password"]) {
        const old = readKey(`datenwidget_${id}_${t}`);
        if (old !== null) Keychain.set(key(1, id, t), old);
      }
    }
    // Nach verifizierter Paarmigration keine zweite Passwortkopie behalten.
    if (readKey(key(1, id, "username")) && readKey(key(1, id, "password"))) {
      if (Keychain.contains(legacyUserKey)) Keychain.remove(legacyUserKey);
      if (Keychain.contains(legacyPassKey)) Keychain.remove(legacyPassKey);
    }
    // Alte iCloud-Caches aller Anbieter bleiben erhalten und werden SIM 1 zugeordnet.
    try {
      const cloud = FileManager.iCloud();
      const oldPath = cloud.joinPath(cloud.joinPath(cloud.documentsDirectory(), "DatenWidget"), `${id}_cache.json`);
      if (cloud.fileExists(oldPath) && !fm.fileExists(path(1, id))) {
        await cloud.downloadFileFromiCloud(oldPath);
        const d = JSON.parse(cloud.readString(oldPath));
        if (!validUsage(d) || !Number.isFinite(d.updated) || d.updated <= 0) continue;
        const migrated = normalize({ ...d, schema: CACHE_SCHEMA, sim: 1, providerId: id, version: VERSION }, id);
        commitCache(1, id, migrated);
        Keychain.set(successKey(1, id), String(migrated.updated));
      }
      Keychain.set(marker, "1");
    } catch (_) { /* Bei iCloud-Fehler beim nächsten Aufruf erneut versuchen. */ }
  }
  saveSettings();
}
async function choose(title, items, message = "") {
  if (config.runsInWidget) throw new AppError("CONFIG", "Interaktion im Widget gesperrt.");
  const a = new Alert(); a.title = title; a.message = message;
  items.forEach(x => a.addAction(x)); a.addCancelAction("Zurück");
  return await a.presentSheet();
}
async function message(title, text) {
  if (config.runsInWidget) return;
  const a = new Alert(); a.title = title; a.message = text; a.addAction("OK"); await a.presentAlert();
}
async function credentials(sim, id, edit = false) {
  const u = key(sim, id, "username"), p = key(sim, id, "password");
  if (!edit && readKey(u) && readKey(p)) return { username: readKey(u), password: readKey(p) };
  if (config.runsInWidget) throw new AppError("MANUAL_REQUIRED", "Zugangsdaten in Scriptable eingeben.");
  const a = new Alert(); a.title = `SIM ${sim} · ${PROVIDERS[id].name}`;
  a.message = "Speicherung in der iOS-Keychain. Bei geändertem Konto wird der bisherige Cache archiviert.";
  a.addTextField(id === "alditalk" ? "Mobilfunknummer" : "Benutzername", readKey(u) || ""); a.addSecureTextField("Passwort", "");
  a.addAction("Speichern"); a.addCancelAction("Abbrechen");
  if (await a.presentAlert() < 0) throw new AppError("CANCELLED", "Abgebrochen.");
  let username = String(a.textFieldValue(0) || "").trim();
  const password = String(a.textFieldValue(1) || "");
  if (username.length < 3 || username.length > 128 || /[\u0000-\u001f\u007f]/.test(username))
    throw new AppError("CONFIG", "Ungültiger Benutzername.");
  if (id === "alditalk") {
    username = username.replace(/[\s()/.-]/g, "");
    if (!/^(?:\+49|0)\d{8,14}$/.test(username)) throw new AppError("CONFIG", "Ungültige Mobilfunknummer.");
  }
  if (!password || password.length > 512 || /[\r\n\u0000]/.test(password))
    throw new AppError("CONFIG", "Ungültiges Passwort.");
  const oldUsername = readKey(u), oldPassword = readKey(p);
  try { Keychain.set(u, username); Keychain.set(p, password); }
  catch (error) {
    if (oldUsername === null) { if (Keychain.contains(u)) Keychain.remove(u); } else Keychain.set(u, oldUsername);
    if (oldPassword === null) { if (Keychain.contains(p)) Keychain.remove(p); } else Keychain.set(p, oldPassword);
    throw new AppError("CONFIG", "Zugangsdaten konnten nicht gespeichert werden.");
  }
  clearCache(sim, id);
  return { username, password };
}
function number(v) {
  let s = String(v).trim().replace(/\s/g, "");
  if (s.includes(",") && s.includes(".")) s = s.lastIndexOf(",") > s.lastIndexOf(".")
    ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  else s = s.replace(",", ".");
  const n = Number(s); return s && Number.isFinite(n) ? n : NaN;
}
function quantity(text) {
  const m = String(text).match(/(\d[\d.,]*)\s*(GB|MB|KB|B)\b/i);
  if (!m) throw new AppError("PARSE_FAILED", "Datenmenge nicht erkannt.");
  return number(m[1]) / ({ GB: 1, MB: 1000, KB: 1e6, B: 1e9 }[m[2].toUpperCase()]);
}
function usage(usedGB, totalGB) {
  if (!Number.isFinite(usedGB) || !Number.isFinite(totalGB) || usedGB < 0 || totalGB <= 0 || usedGB > totalGB * 2)
    throw new AppError("PARSE_FAILED", "Verbrauchswerte fehlen oder sind unplausibel.");
  return { usedGB, totalGB };
}
function strip(html) { return html.replace(/<[^>]*>/g, " ").replace(/&nbsp;|&#160;/gi, " ").replace(/&amp;/gi, "&").replace(/\s+/g, " "); }
function extract1und1(text) {
  const s = text.replace(/\s+/g, " ");
  function near(re) { const m = re.exec(s); if (!m) throw new AppError("PARSE_FAILED", "1&1: Beschriftung nicht gefunden."); return quantity(s.slice(m.index + m[0].length, m.index + m[0].length + 180)); }
  const values = usage(near(/Verbraucht\s*:?\s*/i), near(/(?:Datenvolumen\s+Ihres\s+Tarifs|Inklusiv(?:es|volumen)?\s+Datenvolumen)\s*:?\s*/i));
  const sourceTime = providerStand(s);
  return sourceTime ? { ...values, sourceTime } : values;
}
// „Stand: 17.12.2026, 17:24 Uhr“ = Zeitpunkt, zu dem 1&1 den Verbrauch gemessen hat.
function providerStand(text) {
  const m = String(text).match(/Stand\s*:?\s*(\d{1,2})\.(\d{1,2})\.(\d{4}),?\s*(\d{1,2}):(\d{2})/i);
  if (!m) return null;
  const [d, mo, y, h, mi] = m.slice(1).map(Number);
  const t = new Date(y, mo - 1, d, h, mi).getTime();
  const date = new Date(t);
  if (date.getDate() !== d || date.getMonth() !== mo - 1 || h > 23 || mi > 59) return null;
  // Plausibel: nicht in der Zukunft, höchstens 62 Tage alt.
  return t <= Date.now() + 5 * 60000 && t >= Date.now() - 62 * 86400000 ? t : null;
}
function standText(d, short = false) {
  if (!d) return "Noch kein Abruf";
  if (!Number.isFinite(d.sourceTime)) return "Stand " + stamp(d.updated);
  const abruf = new Date(d.updated).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
  return short ? "Stand " + stamp(d.sourceTime) : "Stand " + stamp(d.sourceTime) + " · Abruf " + abruf;
}
function extractPremium(html) {
  const main = html.match(/id=["']main["'][\s\S]*$/i);
  const s = main ? main[0] : html;
  const graph = s.indexOf("e-data_usage_graph-info-numbers");
  const area = graph >= 0 ? s.slice(graph) : s;
  const u = area.match(/font-weight-bold[^>]*>([\s\S]*?)<\/span>/i);
  const t = area.match(/l-txt-small[^>]*>\s*(?:von\s*)?([\s\S]*?)<\/span>/i);
  if (!u || !t) throw new AppError("PARSE_FAILED", "PremiumSIM: Verbrauchsseite geändert oder Anmeldung fehlgeschlagen.");
  return usage(quantity(strip(u[1])), quantity(strip(t[1])));
}
function extractAldi(text) {
  const s = String(text).replace(/\u00a0/g, " ").replace(/\s+/g, " ");
  // Das Portal weist üblicherweise Restvolumen aus. Mehrere Formulierungen
  // werden unterstützt, damit kleine Textänderungen nicht sofort brechen.
  const totalPatterns = [
    /(?:Gesamtvolumen|gesamt|inklusive(?:s Datenvolumen)?)\s*:?\s*(\d[\d.,]*\s*(?:GB|MB|KB|B))/i
  ];
  const remainingPatterns = [
    /(?:verbleibend(?:es|en)?|verfügbar(?:es|en)?|noch)\s+(?:High-Speed-)?Datenvolumen\s*:?\s*(\d[\d.,]*\s*(?:GB|MB|KB|B))/i,
    /(?:verbleibend(?:es|en)?|verfügbar(?:es|en)?|noch|Restvolumen)\s*:?\s*(\d[\d.,]*\s*(?:GB|MB|KB|B))/i,
    /(\d[\d.,]*\s*(?:GB|MB|KB|B))\s*(?:verbleibend|verfügbar|übrig)/i
  ];
  const usedPatterns = [
    /(?:verbraucht(?:es|en)?|genutzt(?:es|en)?)\s*:?\s*(\d[\d.,]*\s*(?:GB|MB|KB|B))/i,
    /(\d[\d.,]*\s*(?:GB|MB|KB|B))\s*(?:verbraucht|genutzt)/i
  ];
  const find = patterns => {
    for (const re of patterns) { const m = s.match(re); if (m) return quantity(m[1]); }
    return NaN;
  };
  let totalGB = find(totalPatterns), remainingGB = find(remainingPatterns), usedGB = find(usedPatterns);
  // Häufige Kurzform im Portal: "x GB von y GB".
  const from = s.match(/(\d[\d.,]*\s*(?:GB|MB|KB|B))\s+von\s+(\d[\d.,]*\s*(?:GB|MB|KB|B))/i);
  if (from) { remainingGB = quantity(from[1]); totalGB = quantity(from[2]); }
  // Falls das Portal Verbrauch und Tarifvolumen in derselben Textgruppe nennt.
  const usedAndTotal = s.match(/(?:verbraucht(?:es|en)?|genutzt(?:es|en)?)\s*:?\s*(\d[\d.,]*\s*(?:GB|MB|KB|B))[\s\S]{0,100}?Datenvolumen\s*:?\s*(\d[\d.,]*\s*(?:GB|MB|KB|B))/i);
  if (usedAndTotal) { usedGB = quantity(usedAndTotal[1]); totalGB = quantity(usedAndTotal[2]); }
  if (!Number.isFinite(totalGB)) throw new AppError("PARSE_FAILED", "ALDI TALK: Gesamtvolumen wurde nicht erkannt.");
  if (!Number.isFinite(usedGB) && Number.isFinite(remainingGB)) usedGB = Math.max(0, totalGB - remainingGB);
  if (!Number.isFinite(usedGB)) throw new AppError("PARSE_FAILED", "ALDI TALK: Verbrauch oder Restvolumen wurde nicht erkannt.");
  return usage(usedGB, totalGB);
}
function request(url, headers = {}) {
  const remaining = 18000 - (Date.now() - STARTED);
  if (config.runsInWidget && remaining < 1000) throw new AppError("NETWORK", "Hintergrund-Zeitbudget erreicht.");
  const r = new Request(url);
  r.timeoutInterval = config.runsInWidget ? Math.min(6, remaining / 1000) : 15;
  r.headers = headers; return r;
}
async function premium(sim) {
  const c = await credentials(sim, "premiumsim"), base = PROVIDERS.premiumsim.portal;
  // Flüchtige Cookie-Jar mit Domain-/Pfadprüfung und Header-Injection-Schutz.
  const cookies = [{ name: "isCookieAllowed", value: "true", domain: "service.premiumsim.de", path: "/", secure: true }];
  const urlParts = url => {
    const m = String(url).match(/^https:\/\/([^/]+)(\/[^?#]*)?/i);
    if (!m) throw new AppError("NETWORK", "Unsichere URL.");
    return { host: m[1].toLowerCase(), path: m[2] || "/" };
  };
  const merge = (r, sourceUrl) => {
    const source = urlParts(sourceUrl);
    for (const c of (r.response.cookies || [])) {
      const name = String(c.name || ""), value = String(c.value || "");
      const domain = String(c.domain || source.host).replace(/^\./, "").toLowerCase();
      const cookiePath = String(c.path || "/");
      if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name) || /[;\r\n\u0000]/.test(value)) continue;
      if (!(source.host === domain || source.host.endsWith("." + domain))) continue;
      const existing = cookies.findIndex(x => x.name === name && x.domain === domain && x.path === cookiePath);
      const entry = { name, value, domain, path: cookiePath, secure: c.secure !== false };
      if (existing >= 0) cookies[existing] = entry; else cookies.push(entry);
    }
  };
  const headers = url => {
    const target = urlParts(url);
    const cookie = cookies.filter(c => (target.host === c.domain || target.host.endsWith("." + c.domain)) && target.path.startsWith(c.path))
      .map(c => c.name + "=" + c.value).join("; ");
    return { ...(cookie ? { Cookie: cookie } : {}), "User-Agent": PSUA, Accept: "text/html", Referer: base };
  };
  const start = request(base, headers(base)), html = await start.loadString(); merge(start, base);
  const token = html.match(/UserLoginType__token[\s\S]*?value=["']([^"']+)["']/i) ||
    html.match(/name=["']UserLoginType\[_token\]["'][^>]*value=["']([^"']+)["']/i);
  const sidCookie = cookies.find(c => c.name === "_SID");
  if (!sidCookie || !token) throw new AppError("PARSE_FAILED", "PremiumSIM: Session-ID oder Login-Token fehlt.");
  const loginUrl = base + "/public/login_check";
  const login = request(loginUrl, { ...headers(loginUrl), "Content-Type": "application/x-www-form-urlencoded", Origin: base });
  login.method = "POST";
  login.body = Object.entries({ _SID: sidCookie.value, "UserLoginType[alias]": c.username,
    "UserLoginType[password]": c.password, "UserLoginType[logindata]": "", "UserLoginType[_token]": token[1] })
    .map(([k, v]) => encodeURIComponent(k) + "=" + encodeURIComponent(v)).join("&");
  login.onRedirect = () => null;
  const result = await login.loadString(); merge(login, loginUrl);
  const status = login.response.statusCode, h = login.response.headers;
  const location = h.Location || h.location || "";
  if (status === 200 && /e-data_usage_graph/i.test(result)) return extractPremium(result);
  if (status !== 302 || !String(location).includes("/start")) throw new AppError("AUTH_FAILED", "PremiumSIM: Anmeldung fehlgeschlagen.");
  const dataUrl = base + "/mytariff/invoice/showGprsDataUsage";
  const data = request(dataUrl, headers(dataUrl));
  const page = await data.loadString();
  if (data.response.statusCode !== 200) throw new AppError("NETWORK", "PremiumSIM: Verbrauchsseite nicht erreichbar.");
  return extractPremium(page);
}
async function telekom() {
  const r = request(API, { "User-Agent": UA }), d = await r.loadJSON();
  if (r.response.statusCode !== 200 || !d || d.usedVolume == null || d.initialVolume == null)
    throw new AppError("NETWORK", "Telekom/congstar nicht erreichbar.");
  const values = usage(Number(d.usedVolume) / 1e9, Number(d.initialVolume) / 1e9);
  // GB wird für alle Adapter einheitlich dezimal dargestellt.
  const seconds = d.remainingSeconds == null ? NaN : Number(d.remainingSeconds);
  return { ...values, periodEnd: Number.isFinite(seconds) && seconds >= 0 ? Date.now() + seconds * 1000 : null };
}
async function assertWebOrigin(web, id) {
  const origin = String(await web.evaluateJavaScript("location.origin") || "").toLowerCase();
  if (!PROVIDERS[id].origins.includes(origin)) throw new AppError("ORIGIN_BLOCKED", "Unerwartete Domain: " + origin);
  return origin;
}
function accountFingerprint(text) {
  const s = String(text || "").replace(/\u00a0/g, " ").replace(/\s+/g, " ");
  const labeledPhone = s.match(/(?:Mobilfunknummer|Rufnummer|Handynummer)\s*:?\s*((?:\+49|0)[\d\s()/.-]{8,20})/i);
  if (labeledPhone) return "phone:" + labeledPhone[1].replace(/\D/g, "").replace(/^49/, "0");
  const contract = s.match(/(?:Kunden|Vertrags|Account)[-\s]?(?:nummer|Nr\.)\s*:?\s*([A-Z0-9-]{4,32})/i);
  return contract ? "account:" + contract[1].toUpperCase() : null;
}
function maskedFingerprint(value) {
  const raw = String(value || "").split(":").pop();
  return raw.length <= 4 ? "****" : "…" + raw.slice(-4);
}
async function verifyAccountBinding(sim, id, pageText) {
  const fingerprint = accountFingerprint(pageText), stored = readKey(accountKey(sim, id));
  if (stored && fingerprint && stored !== fingerprint) throw new AppError("ACCOUNT_MISMATCH", "Abweichendes Kundenkonto.");
  if (!fingerprint) {
    const confirmed = await choose("Konto nicht automatisch erkennbar", ["Daten diesem SIM-Profil zuordnen"], "Die Seite enthält keine eindeutig erkennbare Ruf- oder Vertragsnummer. Prüfe das geöffnete Konto sorgfältig.");
    if (confirmed !== 0) throw new AppError("ACCOUNT_MISMATCH", "Kontozuordnung nicht bestätigt.");
    return;
  }
  if (!stored) {
    const confirmed = await choose("Konto mit SIM-Profil verbinden", ["Kennung " + maskedFingerprint(fingerprint) + " bestätigen"], "Künftige Abrufe werden gegen diese Kontokennung geprüft.");
    if (confirmed !== 0) throw new AppError("ACCOUNT_MISMATCH", "Kontozuordnung nicht bestätigt.");
    Keychain.set(accountKey(sim, id), fingerprint);
  }
}
async function oneAndOne(sim) {
  if (config.runsInWidget) return await oneAndOneBackground(sim);
  if (quietRefresh) {
    try { return await oneAndOneBackground(sim); }
    catch (e) {
      // Nur bei fehlender/abgelaufener Sitzung zum Login-Fenster wechseln.
      if (!(e instanceof AppError) || !["SESSION_MISSING", "SESSION_EXPIRED", "SESSION_OFF"].includes(e.code)) throw e;
    }
  }
  const previous = loadSession(sim, "1und1"), web = new WebView();
  // Gültige Sitzung: Verbrauchsseite direkt öffnen, Passwort wird nicht benötigt.
  await web.loadURL(previous ? previous.url : PROVIDERS["1und1"].portal);
  await assertWebOrigin(web, "1und1");
  const hasPassword = await web.evaluateJavaScript("!!document.querySelector('input[type=\"password\"],input[type=\"email\"],input[name*=\"user\"],input[name*=\"login\"]')");
  // Zugangsdaten nur abfragen bzw. eintragen, wenn 1&1 tatsächlich ein Login-Formular zeigt.
  if (hasPassword) try {
    const c = await credentials(sim, "1und1");
    await web.evaluateJavaScript(`(() => {
      const u = document.querySelector('input[type="email"],input[name*="user"],input[name*="login"],input[id*="user"]');
      const p = document.querySelector('input[type="password"]');
      for (const [el, v] of [[u, ${JSON.stringify(c.username)}], [p, ${JSON.stringify(c.password)}]]) {
        if (el) { el.value = v; el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true})); }
      }
    })()`);
  } catch (e) { if (e instanceof AppError) throw e; }
  await message(`SIM ${sim} · 1&1`, "Prüfe das angemeldete Konto und den richtigen Vertrag. Bei SIM-Wechsel gegebenenfalls abmelden. Öffne die Verbrauchsübersicht und schließe dann das Fenster. Die Sitzung bleibt danach für den Hintergrundabruf im Widget gespeichert, bis 1&1 sie beendet. WebView-Sitzungen sind nicht pro SIM isoliert.");
  await web.present(true);
  const origin = await assertWebOrigin(web, "1und1");
  const pageText = await web.evaluateJavaScript("document.body ? document.body.innerText : ''");
  const href = await web.evaluateJavaScript("location.href");
  await verifyAccountBinding(sim, "1und1", pageText);
  const data = extract1und1(pageText);
  // Nur eine Seite mit Verbrauchsdaten auf der Datendomain wird als Sitzungsziel gemerkt.
  if (origin === PROVIDERS["1und1"].dataOrigin) storeSession(sim, "1und1", href, previous);
  return data;
}
async function aldiTalk(sim) {
  if (config.runsInWidget) throw new AppError("MANUAL_REQUIRED", "ALDI TALK: Anmeldung nur in der App möglich.");
  const c = await credentials(sim, "alditalk"), web = new WebView();
  await web.loadURL(PROVIDERS.alditalk.portal);
  await assertWebOrigin(web, "alditalk");
  try {
    await web.evaluateJavaScript(`(() => {
      const u = document.querySelector('input[type="tel"],input[type="email"],input[name*="phone" i],input[name*="mobile" i],input[name*="user" i],input[name*="login" i]');
      const p = document.querySelector('input[type="password"]');
      for (const [el, v] of [[u, ${JSON.stringify(c.username)}], [p, ${JSON.stringify(c.password)}]]) {
        if (el) { el.value = v; el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true})); }
      }
    })()`);
  } catch (_) {}
  await message(`SIM ${sim} · ALDI TALK`, "Melde dich bei Bedarf mit Handynummer und Passwort an. Öffne die Übersicht mit dem verbleibenden Datenvolumen und schließe anschließend das Browserfenster.");
  await web.present(true);
  await assertWebOrigin(web, "alditalk");
  const pageText = await web.evaluateJavaScript("document.body ? document.body.innerText : ''");
  if (!pageText) throw new AppError("PARSE_FAILED", "ALDI TALK: Die Portalseite konnte nicht ausgelesen werden.");
  await verifyAccountBinding(sim, "alditalk", pageText);
  return extractAldi(pageText);
}
async function refresh(sim) {
  const id = settings[`sim${sim}`].providerId, p = PROVIDERS[id];
  if (!p) throw new AppError("CONFIG", "SIM in Scriptable einrichten.");
  if (!p.implemented) throw new AppError("NOT_IMPLEMENTED", p.name + ": Adapter nicht implementiert.");
  if (!p.background && !p.sessionBackground && config.runsInWidget)
    throw new AppError("CONFIG", PROVIDERS[id].name + ": In App aktualisieren.");
  if (netProvider(id)) {
    const confirmed = await choose("Aktive Daten-SIM bestätigen", ["SIM " + sim + " ist jetzt für mobile Daten aktiv"], "WLAN und VPN ausschalten. Die API selbst übermittelt keine SIM-Identität; ohne Bestätigung werden keine Daten gespeichert.");
    if (confirmed !== 0) throw new AppError("CONFIG", "Daten-SIM nicht bestätigt.");
  }
  const d = id === "1und1" ? await oneAndOne(sim) :
    id === "alditalk" ? await aldiTalk(sim) :
    id === "premiumsim" ? await premium(sim) : await telekom();
  const saved = saveCache(sim, id, d); clearFailure(sim, id); return saved;
}
async function state(sim, force = false) {
  const id = settings[`sim${sim}`].providerId;
  let data = id ? loadCache(sim, id) : null, error = "";
  const maxAge = id && PROVIDERS[id] && PROVIDERS[id].sessionBackground && config.runsInWidget ? SESSION_MIN_MS : CACHE_MS;
  if (force || !data || Date.now() - data.updated >= maxAge || data.updated > Date.now()) {
    if (!force && id && !automaticAttemptAllowed(sim, id)) error = safeError(blockedError(sim, id));
    else {
      try { data = await refresh(sim); }
      catch (e) { if (id) recordFailure(sim, id, e); error = safeError(e); }
    }
  }
  let problem = null;
  // Mitteilungen dürfen den Abruf nie verhindern.
  if (id) { try { problem = await notifyHealth(sim, id, data); } catch (_) { problem = health(sim, id, data); } }
  return { sim, id, data, error, problem };
}
// ---- Rückmeldung bei gestörtem Abruf ----
function autoFetch(sim, id) {
  const p = PROVIDERS[id];
  if (!p || !p.implemented) return false;
  return p.background || (p.sessionBackground && settings[`sim${sim}`].sessionRefresh);
}
function health(sim, id, data) {
  if (!id || !autoFetch(sim, id)) return null;
  const f = loadFailure(sim, id);
  if (f && f.blocked) return { code: f.code, lastSuccess: data ? data.updated : null };
  if (!data || Date.now() - data.updated >= STALE_MS)
    return { code: "STALE", lastSuccess: data ? data.updated : null };
  return null;
}
function healthText(h) {
  const last = h.lastSuccess ? "Letzter Abruf " + stamp(h.lastSuccess) : "Noch kein erfolgreicher Abruf";
  const why = { SESSION_EXPIRED: "1&1-Sitzung abgelaufen", AUTH_FAILED: "Anmeldung fehlgeschlagen",
    ACCOUNT_MISMATCH: "Fremdes Kundenkonto erkannt", STALE: "Abruf klappt nicht mehr" }[h.code] || "Abruf gestört";
  return why + " · " + last;
}
function refreshURL(sim) {
  return "scriptable:///run?scriptName=" + encodeURIComponent(Script.name()) + "&action=refresh&sims=" + sim;
}
async function notifyHealth(sim, id, data) {
  const profile = settings[`sim${sim}`], h = health(sim, id, data);
  let prev = null; try { prev = JSON.parse(readKey(alertKey(sim, id)) || "null"); } catch (_) {}
  if (h && (!prev || prev.code !== h.code)) {
    if (profile.notify) {
      const n = new Notification();
      n.title = `${profile.label} · ${PROVIDERS[id].name}: Datenabruf gestört`;
      n.body = healthText(h) + ". " + (h.code === "SESSION_EXPIRED" || h.code === "STALE"
        ? "Tippen, um neu abzurufen bzw. dich anzumelden." : "Bitte in Scriptable prüfen.");
      n.openURL = refreshURL(sim); n.threadIdentifier = "datenwidget-" + sim;
      await n.schedule();
    }
    Keychain.set(alertKey(sim, id), JSON.stringify({ code: h.code, sentAt: Date.now() }));
  } else if (!h && prev) {
    if (profile.notify) {
      const n = new Notification();
      n.title = `${profile.label} · ${PROVIDERS[id].name}: Datenabruf funktioniert wieder`;
      n.body = data ? `${fmt(data.usedGB)} von ${fmt(data.totalGB)} · ${standText(data)}` : "";
      n.threadIdentifier = "datenwidget-" + sim;
      await n.schedule();
    }
    Keychain.remove(alertKey(sim, id));
  }
  return h;
}
function selectedSIMs() {
  const p = String(args.widgetParameter || "").trim().toLowerCase();
  if (p === "sim2") return [2];
  if (p === "sim1" || p === "single") return [1];
  return (p === "dual" || (!p && settings.mode === "dual")) ? [1, 2] : [1];
}
function fmt(n) { return n.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " GB"; }
function stamp(t) { return new Date(t).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }); }
function ring(ctx, x, y, r, progress, color, width) {
  ctx.setStrokeColor(GREY); ctx.setLineWidth(width); ctx.strokeEllipse(new Rect(x-r, y-r, r*2, r*2));
  ctx.setFillColor(color);
  // Zwei-Grad-Schritte genügen bei 62–96 Punkten und halbieren Zeichenarbeit.
  const steps = Math.ceil(180 * clamp(progress));
  for (let i = 0; i < steps; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 90;
    ctx.fillEllipse(new Rect(x + r*Math.cos(a)-width/2, y + r*Math.sin(a)-width/2, width, width));
  }
}
function ringImage(d, size) {
  const ctx = new DrawContext(); ctx.size = new Size(size, size); ctx.opaque = false; ctx.respectScreenScale = true;
  const n = new Date(), start = new Date(n.getFullYear(), n.getMonth(), 1).getTime();
  const end = new Date(n.getFullYear(), n.getMonth()+1, 1).getTime();
  const color = !d || d.percent < 75 ? GREEN : d.percent < 90 ? YELLOW : RED;
  ring(ctx, size/2, size/2, size*.46, (Date.now()-start)/(end-start), WHITE, size*.014);
  ring(ctx, size/2, size/2, size*.36, d ? d.percent/100 : 0, color, size*.043);
  ctx.setTextAlignedCenter();
  // Symmetrische Rechtecke um die Ringmitte, alle drei Zeilen als zentrierter Block.
  function text(s, y, f, c) { ctx.setFont(Font.systemFont(f)); ctx.setTextColor(c); ctx.drawTextInRect(s, new Rect(size*.18, y, size*.64, size*.16)); }
  text(d ? fmt(d.usedGB) : "—", size*.32, size*.115, WHITE);
  text(d ? d.percent.toFixed(1).replace(".", ",") + " %" : "Keine Daten", size*.48, size*.085, color);
  text(d ? "von " + fmt(d.totalGB) : "In App einrichten", size*.61, size*.062, MUTED);
  return ctx.getImage();
}
function widget(states, family = "medium", update = null) {
  const w = new ListWidget(); w.backgroundColor = BG; w.setPadding(6, 6, 6, 6);
  // Tippen = direkt aktualisieren (nicht das Menü öffnen).
  w.url = "scriptable:///run?scriptName=" + encodeURIComponent(Script.name()) +
    "&action=refresh&sims=" + states.map(s => s.sim).join(",");
  const dual = states.length === 2, small = family === "small";
  // Bewusst innerhalb der kompakten iPhone-Widgetgrößen bleiben.
  const size = dual ? 62 : 96;
  w.addSpacer();
  for (const s of states) {
    const p = settings[`sim${s.sim}`], name = PROVIDERS[s.id] ? PROVIDERS[s.id].name : "Einrichten";
    const row = w.addStack(); row.layoutHorizontally(); row.centerAlignContent(); row.addSpacer();
    const image = row.addImage(ringImage(s.data, 200)); image.imageSize = new Size(size, size);
    if (dual) {
      row.addSpacer(small ? 3 : 12);
      const info = row.addStack(); info.layoutVertically(); info.size = new Size(small ? 65 : 178, 0);
      addText(info, p.label + " · " + name, small ? 8 : 11);
      addText(info, standText(s.data, small), small ? 7 : 9, MUTED);
      const age = PROVIDERS[s.id] && PROVIDERS[s.id].sessionBackground ? SESSION_MIN_MS : CACHE_MS;
      if (s.problem) addText(info, healthText(s.problem), small ? 7 : 9, RED, 2);
      else addText(info, s.error || (s.data && Date.now()-s.data.updated >= age ? `Cache älter als ${age / 60000} Min.` : "Cache aktuell"), small ? 7 : 9, s.error ? YELLOW : MUTED, 2);
    }
    row.addSpacer();
    if (!dual) {
      addText(w, p.label + " · " + name, 9, WHITE, 1, true);
      addText(w, standText(s.data), 8, MUTED, 1, true);
      if (s.problem) addText(w, healthText(s.problem), 7, RED, 2, true);
      else if (s.error) addText(w, s.error, 7, YELLOW, 1, true);
    }
    if (dual && s === states[0]) w.addSpacer(3);
  }
  w.addSpacer();
  if (update) addText(w, `Update V${update} in App installieren`, 7, MUTED, 1, true);
  const now = Date.now();
  // Frische Caches zum Fälligkeitszeitpunkt, Fehler/alte Caches frühestens in 5 Min.
  const due = s => s.data.updated + (PROVIDERS[s.id] && PROVIDERS[s.id].sessionBackground ? SESSION_MIN_MS : CACHE_MS);
  w.refreshAfterDate = new Date(Math.min(...states.map(s => s.data && !s.error && due(s) > now ? due(s) : now + CACHE_MS)));
  return w;
}
function addText(container, value, size, color = WHITE, lines = 1, center = false) {
  const t = container.addText(value); t.font = Font.systemFont(size); t.textColor = color;
  t.lineLimit = lines; t.minimumScaleFactor = 0.7; if (center) t.centerAlignText(); return t;
}
async function configure(sim) {
  const profile = settings[`sim${sim}`];
  const c = await choose(`SIM ${sim}`, ["Anbieter wählen", "Bezeichnung ändern", "Zugangsdaten ändern", "Zugangsdaten löschen", "Telekom/congstar-Verbindung testen", "1&1-Sitzung: Status und Hintergrundabruf", `Mitteilungen bei Abrufproblemen: ${profile.notify ? "an" : "aus"}`]);
  if (c === 6) {
    profile.notify = !profile.notify; saveSettings();
    await message("Mitteilungen", profile.notify ? "Du bekommst eine Mitteilung, wenn der automatische Abruf nicht mehr funktioniert, und eine, wenn er wieder klappt. Scriptable muss Mitteilungen senden dürfen (iOS-Einstellungen › Scriptable › Mitteilungen)." : "Keine Mitteilungen mehr. Die rote Warnzeile im Widget bleibt.");
    return;
  }
  if (c === 5) { await sessionMenu(sim); saveSettings(); return; }
  if (c === 0) {
    const ids = Object.keys(PROVIDERS), i = await choose("Anbieter", ids.map(id => {
      const p = PROVIDERS[id];
      return p.name + (!p.implemented ? " · kein Adapter" : p.background ? " · automatisch" : " · nur in App");
    }));
    if (i >= 0) profile.providerId = ids[i];
  }
  if (c === 1) {
    const a = new Alert(); a.title = "Bezeichnung"; a.addTextField("SIM", profile.label); a.addAction("Speichern"); a.addCancelAction("Zurück");
    if (await a.presentAlert() === 0) profile.label = cleanLabel(a.textFieldValue(0), `SIM ${sim}`);
  }
  const id = profile.providerId;
  if (c === 2 || c === 3) {
    if (!id || !PROVIDERS[id].credentials) await message("Zugangsdaten", "Für diesen Anbieter werden keine Zugangsdaten benötigt. Zuerst Anbieter wählen.");
    else if (c === 2) await credentials(sim, id, true);
    else if (await choose("Zugangsdaten löschen?", ["Aus Keychain löschen"], "Nur dieses SIM-Profil. Historische Originaleinträge der alten Version bleiben als Migrationssicherung erhalten.") === 0) {
      for (const type of ["username", "password"]) {
        if (Keychain.contains(key(sim, id, type))) Keychain.remove(key(sim, id, type));
        const legacy = `datenwidget_${id}_${type}`;
        if (Keychain.contains(legacy)) Keychain.remove(legacy);
      }
      clearCache(sim, id);
      // Verhindert erneutes Importieren gelöschter Zugangsdaten.
      Keychain.set(`datenwidget_v147_migrated_${id}`, "1");
    }
  }
  if (c === 4) {
    if (!netProvider(id)) await message("Verbindungstest", "Zuerst Telekom oder congstar wählen.");
    else {
      await telekom();
      await message("API erreichbar", "Der Test bestätigt nur die aktuelle Datenverbindung. Es wird keine dauerhafte SIM-Zuordnung gespeichert.");
    }
  }
  saveSettings();
}
async function sessionMenu(sim) {
  const profile = settings[`sim${sim}`];
  if (profile.providerId !== "1und1") { await message("1&1-Sitzung", "Zuerst 1&1 als Anbieter wählen."); return; }
  const s = loadSession(sim, "1und1"), f = loadFailure(sim, "1und1");
  const status = !s ? "Keine gespeicherte Sitzung. Einmal „SIM aktualisieren“ ausführen und anmelden." :
    `Angemeldet seit ${stamp(s.established)}\nZuletzt gültig ${stamp(s.lastValid)}` +
    (f && f.code === "SESSION_EXPIRED" ? "\nStatus: abgelaufen, neu anmelden." : "");
  const dg = loadDiag(sim, "1und1");
  const diagText = dg ? `\nLetzter Hintergrundabruf (${dg.ctx}) ${stamp(dg.t)}: ${dg.result}, ${(dg.ms / 1000).toFixed(1)} s, ${dg.origin || "keine Domain"}, Login-Feld ${dg.pw ? "ja" : "nein"}, Verbrauchstext ${dg.usage ? "ja" : "nein"}` : "\nNoch kein Hintergrundabruf protokolliert.";
  const acc = readKey(accountKey(sim, "1und1"));
  const i = await choose("1&1-Sitzung", [
    profile.sessionRefresh ? "Hintergrundabruf ausschalten" : "Hintergrundabruf einschalten",
    "Sitzung vergessen"
  ], `${status}${diagText}\nKonto: ${acc ? maskedFingerprint(acc) : "nicht gebunden"}\nHintergrundabruf: ${profile.sessionRefresh ? "an" : "aus"} (höchstens alle ${SESSION_MIN_MS / 60000} Min.)`);
  if (i === 0) profile.sessionRefresh = !profile.sessionRefresh;
  if (i === 1) {
    forgetSession(sim, "1und1");
    await message("Sitzung vergessen", "Das Widget ruft 1&1 nicht mehr im Hintergrund ab. Um die Anmeldung auch bei 1&1 zu beenden, beim nächsten Abruf im Fenster abmelden.");
  }
}
function statusLines() {
  const lines = [];
  for (const sim of [1, 2]) {
    if (sim === 2 && settings.mode !== "dual") continue;
    const id = settings[`sim${sim}`].providerId;
    if (!id) continue;
    const h = health(sim, id, loadCache(sim, id));
    if (h) lines.push(`⚠️ ${settings[`sim${sim}`].label}: ${healthText(h)}`);
  }
  return lines.length ? lines.join("\n") + "\n" : "";
}
async function tapRefresh(rawSims) {
  const sims = [...new Set(String(rawSims || "").split(",").map(Number).filter(n => n === 1 || n === 2))];
  if (!sims.length) sims.push(...selectedSIMs());
  quietRefresh = true;
  const lines = [];
  try {
    for (const sim of sims) {
      const s = await state(sim, true);
      lines.push(`${settings[`sim${sim}`].label}: ` + (s.error ? s.error : `${fmt(s.data.usedGB)} von ${fmt(s.data.totalGB)} · ${standText(s.data)}`));
    }
  } finally { quietRefresh = false; }
  await message("Aktualisiert", lines.join("\n") + "\n\n" + REDRAW_HINT);
}
async function main() {
  settings = loadSettings(); await migrate();
  if (config.runsInWidget) {
    const states = []; for (const sim of selectedSIMs()) states.push(await state(sim));
    if (HUB_MANAGED) settings.update.available = null;
    let update = settings.update.available;
    // Update-Prüfung nur mit Restzeit, Fehler bleiben still (Daten haben Vorrang).
    if (Date.now() - STARTED < 15000) { try { update = await checkForUpdate(); } catch (_) {} }
    Script.setWidget(widget(states, config.widgetFamily, update)); return;
  }
  const q = args.queryParameters || {};
  if (q.action === "refresh") { await tapRefresh(q.sims); return; }
  while (true) {
    try {
      const c = await choose("Datenwidget V" + VERSION, ["Vorschau klein", "Vorschau mittel", "SIM 1 aktualisieren", "SIM 2 aktualisieren", "SIM 1 einrichten", "SIM 2 einrichten", "Einzel-/Dual-SIM umschalten", "Skript-Updates" + (settings.update.available ? ` (V${settings.update.available} verfügbar)` : "")],
        `Ansicht: ${settings.mode === "dual" ? "Dual-SIM" : "Einzel-SIM"}\n${statusLines()}1&1: nach Anmeldung in der App auch im Widget (gespeicherte Sitzung). ALDI TALK: Abruf in App. Telekom/congstar: aktive Daten-SIM zuordnen. iOS plant Widget-Abrufe selbst.`);
      if (c < 0) return;
      if (c < 2) {
        const states = []; for (const sim of selectedSIMs()) states.push(await state(sim));
        const w = widget(states, c === 0 ? "small" : "medium", settings.update.available);
        if (c === 0) await w.presentSmall(); else await w.presentMedium();
      } else if (c === 2 || c === 3) {
        const s = await state(c - 1, true);
        await message(s.error ? "Abruf fehlgeschlagen" : "Aktualisiert", s.error ? s.error + (s.data ? "\nLetzte erfolgreiche Daten bleiben erhalten." : "") : "SIM " + s.sim + " · " + standText(s.data) + "\n\n" + REDRAW_HINT);
      } else if (c === 4 || c === 5) await configure(c - 3);
      else if (c === 6) { settings.mode = settings.mode === "dual" ? "single" : "dual"; saveSettings(); }
      else if (c === 7) await updateMenu();
    } catch (e) { await message("Fehler", safeError(e)); }
  }
}
try { await main(); }
catch (e) {
  if (config.runsInWidget) {
    const w = new ListWidget(); w.backgroundColor = BG;
    addText(w, "Datenwidget: " + safeError(e), 10);
    w.refreshAfterDate = new Date(Date.now() + CACHE_MS); Script.setWidget(w);
  } else await message("Datenwidget", safeError(e));
}
Script.complete();
