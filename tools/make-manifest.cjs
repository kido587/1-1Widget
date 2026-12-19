// Erzeugt das Update-Manifest für Datenwidget-Skript-Updates.
// Aufruf: node tools/make-manifest.cjs datenwidget-1.4.9.js datenwidget-1.4.9.js > datenwidget.json
// Danach Skriptdatei (unter dem zweiten Namen) und datenwidget.json in denselben HTTPS-Ordner legen.
const fs = require('fs'), crypto = require('crypto');
const [src, published] = process.argv.slice(2);
if (!src || !published || !/^[A-Za-z0-9._-]{1,80}\.js$/.test(published)) {
  console.error('Aufruf: node make-manifest.cjs <lokale Datei> <Dateiname auf dem Server, nur A-Z 0-9 . _ ->'); process.exit(1);
}
const code = fs.readFileSync(src, 'utf8');
const m = code.match(/const VERSION = "(\d{1,3}\.\d{1,3}\.\d{1,3})"/);
if (!m) { console.error('VERSION nicht gefunden.'); process.exit(1); }
process.stdout.write(JSON.stringify({ version: m[1], file: published,
  sha256: crypto.createHash('sha256').update(code, 'utf8').digest('hex') }, null, 2) + '\n');
