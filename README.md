# Datenwidget (Scriptable)

iOS-Datenverbrauchswidget für Scriptable (1&1, PremiumSIM, ALDI TALK, Telekom, congstar).

## Dateien
- `datenwidget-1.4.11.js` – aktuelle Version (ältere Versionen bleiben liegen), in Scriptable als Skript anlegen.
- `datenwidget.json` – Update-Manifest (`version`, `file`, `sha256`), das das Skript prüft.
- `tools/make-manifest.cjs` – erzeugt das Manifest für eine neue Version.
- `tests/verify-v1411.cjs` – lokale Prüfung mit nachgebauten Scriptable-APIs (`node tests/verify-v1411.cjs`).
- `CHANGELOG.md` – Änderungen und offene iPhone-Tests.

## Neue Version veröffentlichen
1. `datenwidget-X.Y.Z.js` mit `const VERSION = "X.Y.Z"` anlegen, alte Version bleibt liegen.
2. `node tools/make-manifest.cjs datenwidget-X.Y.Z.js datenwidget-X.Y.Z.js > datenwidget.json`
3. Committen und pushen. Das Widget meldet das Update innerhalb eines Tages; installiert wird in der App nach Bestätigung, wahlweise „Ersetzen mit Sicherung“ oder als Kopie.

## Update-Adresse im Skript
`https://raw.githubusercontent.com/kido587/1-1widget/main/datenwidget.json`
Funktioniert nur, wenn das Repo öffentlich ist. Das Skript verwendet bewusst keine Tokens.

Keine Zugangsdaten, Tokens oder Kundendaten in dieses Repo committen.
