# Datenwidget V1.4.8 – Änderungsprotokoll

Basis: `1und1 Widget-V1.4.7.js` (unverändert). Einstellungen, Caches (`DatenWidget147`) und Keychain-Einträge werden weiterverwendet.

## Neu: 1&1-Hintergrundabruf über gespeicherte Sitzung
- Einmal in der App „SIM aktualisieren“ ausführen und im Fenster anmelden. Danach liest das Widget die Verbrauchsseite unsichtbar im WebView, ohne Passworteingabe.
- Die Sitzungscookies verwaltet iOS im WebView-Speicher von Scriptable. Sie sind HttpOnly und für Skripte nicht lesbar, deshalb liegen sie **nicht** in der Keychain. In der Keychain stehen nur: Verbrauchsseiten-URL (Query wird entfernt), Zeitpunkte, Kontokennung.
- Das Widget gibt nie Zugangsdaten ein. Zeigt 1&1 eine Login-Seite, wird „Sitzung abgelaufen“ angezeigt und der Hintergrundabruf bis zur nächsten Anmeldung in der App gesperrt.
- Kontobindung ohne Dialog: Abweichende oder unbestätigte Kennung → Sperre, keine Speicherung. Seite ohne Kennung ist nur erlaubt, wenn kein zweites SIM-Profil 1&1 nutzt.
- Abruf höchstens alle 30 Minuten (Sollwert, `SESSION_MIN_MS`). WebView-Zeitbudget im Widget 12 s (`WEB_BUDGET_MS`).
- In der App: Ist die Sitzung gültig, öffnet sich direkt die Verbrauchsseite. Zugangsdaten werden nur bei sichtbarem Login-Formular eingetragen.
- Neues Menü: SIM einrichten › „1&1-Sitzung: Status und Hintergrundabruf“ (Status, ein/aus, Sitzung vergessen).

## Neu: Skript-Updates vom eigenen Server
- Hauptmenü › „Skript-Updates“: HTTPS-Adresse eines Manifests festlegen, prüfen, installieren.
- Manifest: `{"version":"1.4.9","file":"datenwidget-1.4.9.js","sha256":"…"}`; erzeugen mit `make-manifest.cjs`. Skriptdatei im selben Ordner auf demselben Host.
- Prüfungen: nur https, keine Zugangsdaten/Query in der Adresse, keine Weiterleitungen, Dateiname ohne Pfad, SHA-256 (in reinem JS), Kopfzeile und passende `VERSION`.
- Widget prüft höchstens einmal täglich und zeigt nur „Update V… in App installieren“. Installation nur in der App nach Bestätigung, als neue Datei „1und1 Widget-V…js“ neben der laufenden Fassung. Danach im Widget das neue Skript auswählen.
- Annahme: Die Update-Adresse ist ohne Login erreichbar (z. B. Synology Web Station oder öffentliches Repo). Private Repos mit Token werden bewusst nicht unterstützt.

## Kleinere Korrekturen
- Ungültige Zugangsdaten-Eingaben im 1&1-Ablauf werden wieder gemeldet statt verschluckt.
- Cache-Hinweis im Widget nennt das tatsächliche Intervall (5 bzw. 30 Min.).

## Geprüft (lokal, Node 22 mit Scriptable-Mocks)
- `verify-v148.cjs`: alle V1.4.7-Prüfungen plus Sitzungsfälle (keine Sitzung, gültig, 30-Min.-Grenze, fremdes Konto, abgelaufen, ausgeschaltet, fremde Domain), keine Tokens in der Keychain, SHA-256 gegen Node-Crypto, URL-Filter, Update-Prüfung, Übernahme der V1.4.7-Einstellungen. Ergebnis: PASS.

## Braucht einen echten iPhone-Test
1. Läuft der unsichtbare WebView im Widget (Speicher- und Zeitlimit)?
2. Wie lange hält die 1&1-Sitzung? (Status-Menü zeigt „angemeldet seit“ und „zuletzt gültig“.)
3. Erkennt `extract1und1` den Text der Verbrauchsseite, und steht dort eine Ruf- oder Vertragsnummer?
4. Login-Erkennung bei abgelaufener Sitzung (Weiterleitung auf access.1und1.de).
5. Update-Installation in iCloud- und lokalem Scriptable-Ordner.
