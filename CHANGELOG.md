# Datenwidget V1.4.13 (20.12.2026)

Basis: V1.4.12 (Script-Hub-Fassung, bleibt unverändert daneben). Wunsch: Rückmeldung, wenn der Datenabruf nicht mehr funktioniert.

## Änderungen
- **iOS-Mitteilung bei Störung**, einmal pro Störung, Tippen öffnet direkt den Abruf bzw. die Anmeldung:
  - 1&1-Sitzung abgelaufen, Anmeldung fehlgeschlagen, fremdes Kundenkonto erkannt
  - seit 6 Std. kein erfolgreicher Abruf (Sollwert `STALE_MS`), z. B. bei wiederholten Netzwerkfehlern
- **Mitteilung „Datenabruf funktioniert wieder“** nach dem ersten Erfolg, mit aktuellem Wert.
- **Rote Warnzeile im Widget** („1&1-Sitzung abgelaufen · Letzter Abruf 19.12., 22:11“) statt der gelben Fehlerzeile.
- **Status im App-Menü**: ⚠️-Zeile je gestörter SIM.
- **Schalter je SIM**: SIM einrichten › „Mitteilungen bei Abrufproblemen: an/aus“ (Standard an).
- Gilt nur für automatisch abrufende Profile (1&1 mit Hintergrundabruf, PremiumSIM). ALDI TALK/Telekom/congstar sind manuell und lösen keine Meldung aus.
- Mitteilungen enthalten keine Rufnummer, keine Kundennummer, keine Zugangsdaten.

## Annahmen
- Scriptable darf Mitteilungen senden (iOS-Einstellungen › Scriptable › Mitteilungen). Die Erlaubnis fragt iOS beim ersten Senden aus der App ab, nicht aus dem Widget.
- Die 6-Std.-Meldung setzt voraus, dass iOS das Widget überhaupt ausführt. Läuft das Widget gar nicht, kann es auch nichts melden.

## Geprüft (lokal, Node 22 mit Scriptable-Mocks)
- `tests/verify-v1413.cjs`: Mitteilung bei Sitzungsablauf (genau einmal, mit Tipp-Link, ohne Rufnummer), keine Wiederholung bei Sperre, „funktioniert wieder“, 6-Std.-Grenze, Schalter aus, Status im Menü, plus alle früheren Prüfungen (außer GitHub-Updater, im Hub-Betrieb abgeschaltet). Ergebnis: PASS.

## Braucht einen iPhone-Test
- Kommt die Mitteilung aus dem Widget heraus an, und öffnet Tippen den Abruf?
- Script Hub: V1.4.13 im Kanal Beta hochladen, nach Test „Als stabil“.

## Rückweg
V1.4.12 liegt unverändert daneben; im Hub ältere Version „Als stabil“ setzen.

# Datenwidget V1.4.11 – Änderungsprotokoll

Basis: V1.4.10 (bleibt liegen). Anlass: Am Morgen meldete das Widget „Sitzung abgelaufen“.

- **Diagnose:** Jeder 1&1-Hintergrundabruf hält fest: Zeitpunkt, Widget oder App, Ergebnis, Ladezeit, Domain, Login-Feld ja/nein, Verbrauchstext ja/nein. Anzeige: SIM einrichten › „1&1-Sitzung: Status“. Keine Seiteninhalte, keine URL-Parameter, keine Cookies.
- **Login-Erkennung entschärft:** „Sitzung abgelaufen“ (mit Sperre) nur noch bei Passwortfeld oder Login-Domain. Bleibt die Seite auf control-center.1und1.de ohne Verbrauchstext (zu langsam), gilt das als Netzwerkfehler mit Wiederholung nach Backoff.
- Geprüft: `tests/verify-v1411.cjs` plus alle früheren Prüfungen. Ergebnis: PASS.
- iPhone-Test: Diagnosezeile nach dem nächsten Hintergrundabruf ablesen.

# Datenwidget V1.4.10 – Änderungsprotokoll

Basis: V1.4.9 (bleibt liegen).

- Update-Installation mit Auswahl: **„Ersetzen mit Sicherung“** überschreibt das laufende Skript (das Widget bleibt zugewiesen) und legt vorher „<Skriptname> (Sicherung V…)“ an. Die Sicherung wird geprüft, bevor ersetzt wird; eine vorhandene Sicherung wird nie überschrieben. Schlägt das Ersetzen fehl, wird die alte Fassung zurückgeschrieben.
- „Als Kopie installieren“ bleibt als zweite Möglichkeit.
- Hinweis: Wirkt ab V1.4.10. Der Updater in V1.4.8/V1.4.9 kennt nur die Kopie.
- Geprüft: `tests/verify-v1410.cjs` (Ersetzen, zweite Sicherung, Kopie, falsche Prüfsumme schreibt nichts) plus alle früheren Prüfungen. Ergebnis: PASS.
- iPhone-Test: Ersetzen im iCloud-Ordner von Scriptable, danach Neustart des Skripts.

# Datenwidget V1.4.9 – Änderungsprotokoll

Basis: V1.4.8 (bleibt unverändert liegen).

## Homescreen-Aktualisierung
- **Tippen aufs Widget aktualisiert direkt.** Bei gültiger 1&1-Sitzung kommt kein Login-Fenster, nur eine Meldung mit dem neuen Wert. Ein Login-Fenster öffnet sich nur, wenn die Sitzung fehlt oder abgelaufen ist.
- **1&1-Stand:** Die Zeitangabe „Stand: …“ von der 1&1-Verbrauchsseite wird übernommen. Das Widget zeigt „Stand 17.12., 17:24 · Abruf 21:48“ (im kleinen Dual-Widget nur den 1&1-Stand).
- **Hinweis nach jedem Abruf in der App:** Den Zeitpunkt, zu dem das Homescreen-Widget neu gezeichnet wird, bestimmt iOS. Sofort neu zeichnen: Widget gedrückt halten › „Widget bearbeiten“ › schließen.
- Grenze (iOS/Scriptable): Ein Skript kann iOS nicht zwingen, das Homescreen-Widget sofort neu zu zeichnen.

## Geprüft (lokal, Node 22 mit Scriptable-Mocks)
- `tests/verify-v149.cjs`: alle Prüfungen aus V1.4.7/V1.4.8 sowie 1&1-Stand (gültig, ungültiges Datum, zu alt), Tipp-URL, Abruf per Tippen ohne Login-Fenster, Hinweistext. Ergebnis: PASS.

## Braucht einen iPhone-Test
- Öffnet das Tippen aufs Widget Scriptable mit `action=refresh` und kommt danach die Meldung?
- Wird „Stand“ auf der echten 1&1-Seite erkannt?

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
