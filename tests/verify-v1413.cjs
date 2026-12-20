const fs = require('fs');
const assert = require('assert/strict');
const src = fs.readFileSync(require('path').join(__dirname, '..', 'datenwidget-1.4.13.js'), 'utf8');
const AsyncFunction = Object.getPrototypeOf(async function(){}).constructor;
new AsyncFunction(src); // Scriptable permits top-level await.
const files = new Map(), keys = new Map(), cloudFiles = new Map();
const manager = map => ({ documentsDirectory: () => '/docs', joinPath: (a,b) => a+'/'+b,
  fileExists: p => map.has(p), createDirectory(){}, downloadFileFromiCloud: async()=>{},
  readString(p){ if (!map.has(p)) throw Error('missing'); return map.get(p); },
  writeString: (p,s)=>map.set(p,s), remove:p=>map.delete(p), move(a,b){if(!map.has(a))throw Error('missing');map.set(b,map.get(a));map.delete(a);} });
let requests = 0;
class Request { constructor(url){ this.url=url; requests++; this.response={statusCode:200}; }
  async loadJSON(){return {usedVolume:2e9,initialVolume:10e9};} }
class Color { static white(){return new Color();} }
class Size {constructor(width,height){Object.assign(this,{width,height});}}
class Rect {constructor(x,y,width,height){Object.assign(this,{x,y,width,height});}}
let centered = false, rects=[];
class DrawContext {
  setStrokeColor(){} setLineWidth(){} strokeEllipse(){} setFillColor(){} fillEllipse(){}
  setTextAlignedCenter(){centered=true;} setFont(){} setTextColor(){}
  drawTextInRect(t,r){assert(centered);rects.push(r);} getImage(){return {};}
}
class Stack {
  constructor(){this.children=[];} addStack(){const s=new Stack();this.children.push(s);return s;}
  layoutHorizontally(){} layoutVertically(){} centerAlignContent(){} addSpacer(){}
  addImage(){return {};} addText(){return {centerAlignText(){}};} setPadding(){}
}
const env={FileManager:{local:()=>manager(files),iCloud:()=>manager(cloudFiles)},
  Keychain:{contains:k=>keys.has(k),get:k=>keys.get(k),set:(k,v)=>keys.set(k,v),remove:k=>keys.delete(k)},
  Color,Size,Rect,DrawContext,ListWidget:Stack,Font:{systemFont:()=>({})},
  config:{runsInWidget:true},args:{},Script:{name:()=> 'Test'},Request,
  Alert:class {constructor(){ if(!env.allowAlert) throw Error('Widget opened Alert'); this.actions=[]; alerts.push(this);} addAction(a){this.actions.push(a);} addCancelAction(){} async presentAlert(){return 0;} async presentSheet(){return env.sheetChoice||0;}},
  WebView:class {constructor(){ if(!env.webPage) throw Error('Widget opened WebView'); webViews++; this.loaded=null; }
    async loadURL(u){this.loaded=u;} async evaluateJavaScript(js,cb){ assert(cb===true); return JSON.stringify(env.webPage); }
    present(){throw Error('Widget presented WebView');}},
  Notification:class { async schedule(){ notes.push({title:this.title,body:this.body,openURL:this.openURL}); } }, module:{filename:'/docs/Datenwidget.js'}};
let webViews=0; const alerts=[]; const notes=[];
const body=src.slice(0,src.lastIndexOf('try { await main(); }'))+`
return {loadSettings,migrate,loadCache,saveCache,state,refresh,widget,ringImage,extract1und1,extractPremium,
 setSettings:s=>settings=s,selectedSIMs,key,successKey,failureKey,extractAldi,recordFailure,
 automaticAttemptAllowed,safeError,accountFingerprint,providers:PROVIDERS,AppError,
 assertWebOrigin,verifyAccountBinding,accountKey,sessionKey,loadSession,sanitizeSessionUrl,sanitizeUpdateUrl,
 diagKey,alertKey,health,healthText,statusLines,sha256,compareVersions,checkForUpdate,getSettings:()=>settings,loadFailure,providerStand,standText,tapRefresh,installUpdate};`;
(async()=>{
 const api=await new AsyncFunction(...Object.keys(env),body)(...Object.values(env));
 const old={usedGB:2.55,totalGB:10,updated:Date.now()-600000,providerId:'premiumsim'};
 keys.set('datenwidget_provider','premiumsim');
 keys.set('datenwidget_premiumsim_username','old-user');keys.set('datenwidget_premiumsim_password','old-pass');
 cloudFiles.set('/docs/DatenWidget/premiumsim_cache.json',JSON.stringify(old));
 const s=api.loadSettings();api.setSettings(s);await api.migrate();
 assert.equal(s.sim1.providerId,'premiumsim');assert.equal(api.loadCache(1,'premiumsim').updated,old.updated);
 assert.equal(keys.get(api.key(1,'premiumsim','username')),'old-user');
 assert.equal(keys.has(api.key(2,'premiumsim','username')),false);
 assert.equal(keys.has('datenwidget_premiumsim_username'),false);
 assert.equal(keys.has('datenwidget_premiumsim_password'),false);assert(cloudFiles.size===1);
 assert.equal(keys.get(api.successKey(1,'premiumsim')),String(old.updated));
 keys.set(api.key(1,'premiumsim','username'),'new-user');await api.migrate();
 assert.equal(keys.get(api.key(1,'premiumsim','username')),'new-user');
 keys.set('datenwidget_premiumsim_username','stale');keys.set('datenwidget_premiumsim_password','stale');
 await api.migrate();assert.equal(keys.has('datenwidget_premiumsim_password'),false);
 assert.equal(api.loadCache(2,'premiumsim'),null);
 s.sim1.providerId='simde';s.sim2.providerId='congstar';
 api.providers.simde.implemented=true;api.providers.simde.background=true;
 const fresh=api.saveCache(1,'simde',{usedGB:1,totalGB:10});
 requests=0;let st=await api.state(1);assert.equal(requests,0);assert.equal(st.error,'');
 // Exactly five minutes is due.
 files.set('/docs/DatenWidget147/sim1_simde_cache.json',JSON.stringify({...fresh,updated:Date.now()-300000}));
 st=await api.state(1);assert.equal(requests,1);assert.equal(st.data.usedGB,2);
 st=await api.state(2);assert(st.error);assert.equal(requests,1);assert.equal(st.data,null);
 const success=keys.get(api.successKey(1,'simde'));
 Request.prototype.loadJSON=async()=>{throw Error('offline');};
 st=await api.state(1,true);assert.equal(st.data.usedGB,2);assert(st.error);
 assert.equal(keys.get(api.successKey(1,'simde')),success);
 s.sim1.providerId='1und1';st=await api.state(1,true);assert(st.error);
 s.sim1.providerId='premiumsim';keys.delete(api.key(1,'premiumsim','password'));
 st=await api.state(1,true);assert(st.error);assert.equal(st.data.usedGB,2.55);
 api.providers.simde.implemented=false;s.sim1.providerId='simde';st=await api.state(1,true);assert(st.error);
 assert.deepEqual(api.extract1und1('Verbraucht: 2,55 GB Datenvolumen Ihres Tarifs: 10 GB'),{usedGB:2.55,totalGB:10});
 assert.deepEqual(api.extractPremium('<div id="main"><div class="e-data_usage_graph-info-numbers"><span class="font-weight-bold">255 MB</span><span class="l-txt-small">von 10 GB</span>'),{usedGB:.255,totalGB:10});
 assert.deepEqual(api.extractAldi('Verbleibendes Datenvolumen: 4,5 GB Gesamt: 10 GB'),{usedGB:5.5,totalGB:10});
 assert.deepEqual(api.extractAldi('4,5 GB von 10 GB verbleibend'),{usedGB:5.5,totalGB:10});
 assert.deepEqual(api.extractAldi('Verbraucht 5,5 GB Datenvolumen: 10 GB'),{usedGB:5.5,totalGB:10});
 s.sim1.providerId='alditalk';st=await api.state(1,true);assert(st.error);
 // Atomic cache fallback: a corrupted main file falls back to the single backup.
 api.saveCache(1,'alditalk',{usedGB:1,totalGB:10});
 api.saveCache(1,'alditalk',{usedGB:2,totalGB:10});
 files.set('/docs/DatenWidget147/sim1_alditalk_cache.json','{broken');
 assert.equal(api.loadCache(1,'alditalk').usedGB,1);
 // Backoff never exposes raw errors and auth failures block automatic retries.
 api.recordFailure(1,'premiumsim',new api.AppError('AUTH_FAILED','secret-token'));
 assert.equal(api.automaticAttemptAllowed(1,'premiumsim'),false);
 assert.equal(api.safeError(new Error('secret-token')).includes('secret-token'),false);
 assert.equal(api.accountFingerprint('Mobilfunknummer: 0176 12345678'),'phone:017612345678');
 await api.assertWebOrigin({evaluateJavaScript:async()=> 'https://control-center.1und1.de'},'1und1');
 await assert.rejects(()=>api.assertWebOrigin({evaluateJavaScript:async()=> 'https://evil.example'},'1und1'),/Unerwartete/);
 keys.set(api.accountKey(1,'1und1'),'phone:017612345678');
 await assert.rejects(()=>api.verifyAccountBinding(1,'1und1','Rufnummer: 0176 99999999'),/Abweichendes/);
 for(const family of ['small','medium']) for(const count of [1,2]) {
   rects=[];const states=Array.from({length:count},(_,i)=>({sim:i+1,id:'telekom',data:fresh,error:''}));
   const w=api.widget(states,family);assert(w.refreshAfterDate instanceof Date);
   for(const r of rects) assert.equal(r.x+r.width/2,100);
 }
 env.args.widgetParameter='sim2';assert.deepEqual(api.selectedSIMs(),[2]);

 // ---- V1.4.8: 1&1-Hintergrundabruf über gespeicherte Sitzung ----
 const crypto=require('crypto');
 for (const t of ['', 'abc', 'Datenwidget äöü € 🙂', 'x'.repeat(1000), src.slice(0,5000)])
   assert.equal(api.sha256(t), crypto.createHash('sha256').update(t,'utf8').digest('hex'));
 assert.equal(api.compareVersions('1.4.10','1.4.9'),1);assert.equal(api.compareVersions('1.4.13','1.4.13'),0);
 assert.equal(api.sanitizeUpdateUrl('https://nas.example/widget/datenwidget.json'),'https://nas.example/widget/datenwidget.json');
 for (const bad of ['http://nas.example/a.json','https://user:pw@nas.example/a.json','https://nas.example/a.json?token=1','javascript:alert(1)'])
   assert.equal(api.sanitizeUpdateUrl(bad),null);
 assert.equal(api.sanitizeSessionUrl('https://control-center.1und1.de/usage?sid=SECRET#/data','1und1'),'https://control-center.1und1.de/usage#/data');
 assert.equal(api.sanitizeSessionUrl('https://access.1und1.de/login','1und1'),null);
 assert.equal(api.sanitizeSessionUrl('https://control-center.1und1.de.evil.example/x','1und1'),null);
 const S=api.getSettings(); S.mode='single'; S.sim1.providerId='1und1'; S.sim1.sessionRefresh=true;
 for (const k of [api.failureKey(1,'1und1'),api.accountKey(1,'1und1')]) keys.delete(k);
 files.delete('/docs/DatenWidget147/sim1_1und1_cache.json');
 // Ohne Sitzung: kein WebView, verständlicher Hinweis.
 webViews=0; env.webPage={origin:'https://control-center.1und1.de',href:'https://control-center.1und1.de/x',text:'',pw:false};
 st=await api.state(1,true); assert(st.error.includes('Einmal in Scriptable anmelden')); assert.equal(webViews,0);
 // Mit Sitzung und passender Kontokennung: Abruf ohne Passwort, Sitzung wird fortgeschrieben.
 keys.set(api.sessionKey(1,'1und1'),JSON.stringify({url:'https://control-center.1und1.de/usage',established:Date.now()-86400000,lastValid:Date.now()-86400000}));
 keys.set(api.accountKey(1,'1und1'),'phone:017612345678');
 keys.delete(api.key(1,'1und1','password'));
 env.webPage={origin:'https://control-center.1und1.de',href:'https://control-center.1und1.de/usage?sid=SECRET',text:'Rufnummer: 0176 12345678 Verbraucht: 3,5 GB Datenvolumen Ihres Tarifs: 20 GB',pw:false};
 st=await api.state(1,true); assert.equal(st.error,''); assert.equal(st.data.usedGB,3.5); assert.equal(webViews,1);
 const sess=api.loadSession(1,'1und1'); assert(sess.lastValid>Date.now()-5000); assert(!keys.get(api.sessionKey(1,'1und1')).includes('SECRET'));
 for (const [k,v] of keys) assert(!String(v).includes('SECRET'), 'Token in Keychain: '+k);
 // Cache 10 Min. alt: im Widget noch kein neuer 1&1-Abruf (30-Min.-Grenze).
 const c1=JSON.parse(files.get('/docs/DatenWidget147/sim1_1und1_cache.json'));
 files.set('/docs/DatenWidget147/sim1_1und1_cache.json',JSON.stringify({...c1,updated:Date.now()-600000}));
 webViews=0; st=await api.state(1); assert.equal(webViews,0); assert.equal(st.error,'');
 // Fremdes Konto: sperrt, keine Speicherung.
 env.webPage={...env.webPage,text:'Rufnummer: 0176 99999999 Verbraucht: 9 GB Datenvolumen Ihres Tarifs: 20 GB'};
 st=await api.state(1,true); assert(st.error.includes('Kundenkonto')); assert.equal(st.data.usedGB,3.5);
 assert.equal(api.loadFailure(1,'1und1').blocked,true); api.recordFailure; keys.delete(api.failureKey(1,'1und1'));
 // Abgelaufene Sitzung (Login-Seite): Sperre, Hinweis, danach kein weiterer Versuch.
 env.webPage={origin:'https://access.1und1.de',href:'https://access.1und1.de/login',text:'Login',pw:true};
 st=await api.state(1,true); assert(st.error.includes('abgelaufen'));
 files.set('/docs/DatenWidget147/sim1_1und1_cache.json',JSON.stringify({...c1,updated:Date.now()-3600000}));
 webViews=0; st=await api.state(1); assert.equal(webViews,0); assert(st.error.includes('abgelaufen'));
 // Hintergrundabruf ausgeschaltet.
 keys.delete(api.failureKey(1,'1und1')); S.sim1.sessionRefresh=false;
 st=await api.state(1,true); assert(st.error.includes('ausgeschaltet'));
 // Fremde Domain.
 S.sim1.sessionRefresh=true; env.webPage={origin:'https://evil.example',href:'https://evil.example/',text:'Verbraucht: 1 GB',pw:false};
 st=await api.state(1,true); assert(st.error.includes('Anmeldedomain'));
 // ---- V1.4.8: Skript-Updates ----
 S.update.url='https://nas.example/widget/datenwidget.json'; S.update.lastCheck=0;
 // V1.4.12+: Script Hub verteilt Updates, eigener Updater liefert nie ein Update.
 requests=0; assert.equal(await api.checkForUpdate(true),null); assert.equal(requests,0);
 const w2=api.widget([{sim:1,id:'1und1',data:fresh,error:''}],'small','1.4.9'); assert(w2.refreshAfterDate instanceof Date);
 // Bestehende V1.4.7-Einstellungen bleiben lesbar.
 keys.set('datenwidget_v147_settings',JSON.stringify({mode:'dual',sim1:{providerId:'1und1',label:'Privat'},sim2:{providerId:'premiumsim',label:'Arbeit'}}));
 const L=api.loadSettings(); assert.equal(L.mode,'dual'); assert.equal(L.sim1.label,'Privat'); assert.equal(L.sim1.sessionRefresh,true); assert.equal(L.update.url,null);

 // ---- V1.4.9 ----
 const pad=n=>String(n).padStart(2,'0'); const t0=new Date(Date.now()-2*86400000); t0.setSeconds(0,0);
 const standStr=`Stand: ${pad(t0.getDate())}.${pad(t0.getMonth()+1)}.${t0.getFullYear()}, ${pad(t0.getHours())}:${pad(t0.getMinutes())} Uhr`;
 assert.equal(api.providerStand(standStr),t0.getTime());
 assert.equal(api.providerStand('Stand: 31.02.2026, 10:00 Uhr'),null);
 assert.equal(api.providerStand('Stand: 01.01.2020, 10:00 Uhr'),null);
 const ex=api.extract1und1(standStr+' Verfügbar: 10 GB Verbraucht: 10,14 GB Datenvolumen Ihres Tarifs 10 GB');
 assert.equal(ex.usedGB,10.14); assert.equal(ex.sourceTime,t0.getTime());
 assert(api.standText({updated:Date.now(),sourceTime:t0.getTime()}).includes('Abruf'));
 // Widget-Tipp-URL startet direkten Abruf.
 const wt=api.widget([{sim:1,id:'1und1',data:fresh,error:''}],'medium'); assert(wt.url.includes('action=refresh&sims=1'));
 // Tippen in der App: gültige Sitzung -> kein sichtbares Login-Fenster, Hinweis zum Neuzeichnen.
 env.config.runsInWidget=false; env.allowAlert=true; alerts.length=0;
 S.mode='single'; S.sim1.providerId='1und1'; S.sim1.sessionRefresh=true; keys.delete(api.failureKey(1,'1und1'));
 keys.set(api.sessionKey(1,'1und1'),JSON.stringify({url:'https://control-center.1und1.de/usage',established:Date.now()-3600000,lastValid:Date.now()-3600000}));
 env.webPage={origin:'https://control-center.1und1.de',href:'https://control-center.1und1.de/usage',text:'Rufnummer: 0176 12345678 '+standStr+' Verbraucht: 10,14 GB Datenvolumen Ihres Tarifs: 10 GB',pw:false};
 webViews=0; await api.tapRefresh('1');
 assert.equal(webViews,1); assert.equal(alerts.length,1); assert(alerts[0].message.includes('10,14 GB')); assert(alerts[0].message.includes('Widget bearbeiten'));
 assert.equal(api.loadCache(1,'1und1').sourceTime,t0.getTime());
 env.config.runsInWidget=true; env.allowAlert=false;

 // V1.4.10-Installer: im Hub-Betrieb nicht über das Menü erreichbar (siehe V1.4.12).
 // ---- V1.4.11: Diagnose und entschärfte Login-Erkennung ----
 S.mode='single'; S.sim1.providerId='1und1'; S.sim1.sessionRefresh=true; keys.delete(api.failureKey(1,'1und1'));
 keys.set(api.sessionKey(1,'1und1'),JSON.stringify({url:'https://control-center.1und1.de/usage',established:Date.now()-3600000,lastValid:Date.now()-3600000}));
 // Langsame Seite mit "Login" im Kopf, aber auf Datendomain: kein "abgelaufen", keine Sperre.
 env.webPage={origin:'https://control-center.1und1.de',href:'https://control-center.1und1.de/usage?sid=SECRET',text:'Login Hilfe Menü',pw:false};
 st=await api.state(1,true); assert(!st.error.includes('abgelaufen')); assert.equal(api.loadFailure(1,'1und1').blocked,false);
 let dg=JSON.parse(keys.get(api.diagKey(1,'1und1'))); assert.equal(dg.result,'NETWORK'); assert.equal(dg.ctx,'Widget'); assert.equal(dg.usage,false);
 assert(!keys.get(api.diagKey(1,'1und1')).includes('SECRET') && !keys.get(api.diagKey(1,'1und1')).includes('Login'));
 // Echter Login: abgelaufen, Diagnose hält Domain und Login-Feld fest.
 keys.delete(api.failureKey(1,'1und1'));
 env.webPage={origin:'https://access.1und1.de',href:'https://access.1und1.de/login',text:'Login',pw:true};
 st=await api.state(1,true); assert(st.error.includes('abgelaufen'));
 dg=JSON.parse(keys.get(api.diagKey(1,'1und1'))); assert.equal(dg.result,'SESSION_EXPIRED'); assert.equal(dg.pw,true); assert.equal(dg.origin,'https://access.1und1.de');
 // Erfolg wird ebenfalls protokolliert.
 keys.delete(api.failureKey(1,'1und1'));
 env.webPage={origin:'https://control-center.1und1.de',href:'https://control-center.1und1.de/usage',text:'Rufnummer: 0176 12345678 Verbraucht: 4 GB Datenvolumen Ihres Tarifs: 10 GB',pw:false};
 st=await api.state(1,true); assert.equal(st.error,''); assert.equal(JSON.parse(keys.get(api.diagKey(1,'1und1'))).result,'OK');

 // ---- V1.4.13: Rückmeldung bei gestörtem Abruf ----
 S.mode='single'; S.sim1.providerId='1und1'; S.sim1.sessionRefresh=true; S.sim1.notify=true;
 for (const k of [api.failureKey(1,'1und1'),api.alertKey(1,'1und1')]) keys.delete(k);
 keys.set(api.sessionKey(1,'1und1'),JSON.stringify({url:'https://control-center.1und1.de/usage',established:Date.now()-3600000,lastValid:Date.now()-3600000}));
 const okPage={origin:'https://control-center.1und1.de',href:'https://control-center.1und1.de/usage',text:'Rufnummer: 0176 12345678 Verbraucht: 4 GB Datenvolumen Ihres Tarifs: 10 GB',pw:false};
 env.webPage=okPage; notes.length=0; st=await api.state(1,true); assert.equal(st.problem,null); assert.equal(notes.length,0);
 // Sitzung abgelaufen -> genau eine Mitteilung mit Tipp-Link, rote Zeile im Widget.
 env.webPage={origin:'https://access.1und1.de',href:'https://access.1und1.de/login',text:'Login',pw:true};
 st=await api.state(1,true); assert.equal(st.problem.code,'SESSION_EXPIRED'); assert.equal(notes.length,1);
 assert(notes[0].title.includes('gestört')); assert(notes[0].openURL.includes('action=refresh&sims=1'));
 assert(!JSON.stringify(notes).includes('0176')); // keine Rufnummer in Mitteilungen
 st=await api.state(1); assert.equal(notes.length,1); // gesperrt: keine Wiederholung der Mitteilung
 assert(api.statusLines().includes('Sitzung abgelaufen'));
 const wp=api.widget([st],'medium'); assert(wp.refreshAfterDate instanceof Date);
 // Wieder erfolgreich -> eine Mitteilung "funktioniert wieder", Status leer.
 keys.delete(api.failureKey(1,'1und1')); env.webPage=okPage;
 st=await api.state(1,true); assert.equal(st.problem,null); assert.equal(notes.length,2); assert(notes[1].title.includes('funktioniert wieder'));
 assert.equal(keys.has(api.alertKey(1,'1und1')),false); assert.equal(api.statusLines(),'');
 // 6 Std. ohne Erfolg (z. B. Netzwerkfehler) -> STALE-Mitteilung.
 const cc=JSON.parse(files.get('/docs/DatenWidget147/sim1_1und1_cache.json'));
 files.set('/docs/DatenWidget147/sim1_1und1_cache.json',JSON.stringify({...cc,updated:Date.now()-7*3600000}));
 env.webPage={origin:'https://control-center.1und1.de',href:'https://control-center.1und1.de/usage',text:'',pw:false};
 st=await api.state(1,true); assert.equal(st.problem.code,'STALE'); assert.equal(notes.length,3);
 // Mitteilungen aus: Zustand wird trotzdem gemerkt, aber nichts gesendet.
 keys.delete(api.failureKey(1,'1und1')); keys.delete(api.alertKey(1,'1und1')); S.sim1.notify=false;
 st=await api.state(1,true); assert.equal(st.problem.code,'STALE'); assert.equal(notes.length,3);
 // Hintergrundabruf aus: 1&1 ist dann manuell, keine Störungsmeldung.
 S.sim1.notify=true; S.sim1.sessionRefresh=false; assert.equal(api.health(1,'1und1',null),null);
 S.sim1.sessionRefresh=true;
 console.log('PASS V1.4.13: Mitteilung bei Sitzungsablauf (einmal, mit Tipp-Link, ohne Rufnummer), „funktioniert wieder“, 6-Std.-Grenze, Schalter aus, Status im Menü.');
 console.log('PASS V1.4.11: Diagnose ohne Inhalte/Tokens, langsame Seite ≠ abgelaufen, echter Login = abgelaufen, Erfolg protokolliert.');
 console.log('PASS V1.4.9: 1&1-Stand, Tipp-URL, Abruf per Tippen ohne Login-Fenster, Hinweis zum Neuzeichnen.');
 console.log('PASS V1.4.8: SHA-256, URL-Prüfung, 1&1-Sitzung (ohne Sitzung, gültig, 30 Min., fremdes Konto, abgelaufen, aus, fremde Domain), keine Tokens in Keychain, Update-Prüfung, Einstellungsmigration.');
 console.log('PASS: syntax, legacy migration, SIM isolation, five-minute boundary, cache fallback, timestamps, no widget dialogs, adapters, centered text, small/medium layout construction.');
})().catch(e=>{console.error(e);process.exitCode=1;});
