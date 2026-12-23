const SCHEMA = {
  // extra klantgegevens: e-mail, telefoon, adres, btw/kbo-nummer en losse notities
  Clients:  ['id', 'name', 'color', 'email', 'phone', 'address', 'vat', 'note'],
  // tariffId = standaardtarief van het project (leeg = geen)
  // nr = vast projectnummer (#42): blijft gelijk als de naam van project, afspraak of map verandert
  Projects: ['id', 'clientId', 'name', 'tariffId', 'nr'],
  // carpool = afspreekpunt: de km zijn dan thuis → afspreekpunt en terug; location blijft de werkplek (voor de dagvergoeding)
  Entries:  ['id', 'projectId', 'start', 'end', 'location', 'invoiced', 'km', 'carpool'],
  // entryId = de job (dagkaart) waar de onkost bij hoort; leeg = de eerste dagkaart van die dag en dat project
  Expenses: ['id', 'projectId', 'date', 'amount', 'description', 'receiptId', 'invoiced', 'entryId'],
  Notes:    ['key', 'note'],
  // qty = aantal stuks; serials = één serienummer per stuk, elk op een eigen regel in de cel
  // states = status per stuk, één regel per stuk: leeg (beschikbaar), 'herstelling' of 'verhuurd:<klant-id>'
  Materials: ['id', 'name', 'price', 'unit', 'note', 'qty', 'serials', 'states'],
  // name en price worden bij elke verhuur overgenomen, zodat een latere prijswijziging oude verhuur niet verandert
  Rentals:  ['id', 'projectId', 'date', 'materialId', 'name', 'price', 'qty', 'invoiced', 'entryId'],
  // dagvergoeding: enkel dagen die je zelf aanpaste. mode = be | abroad | no; rate leeg = standaardtarief
  Allowances: ['day', 'mode', 'country', 'rate', 'note', 'cat', 'paid'],  // paid: datum waarop de goedgekeurde maand uitbetaald is  // cat (buitenland): leeg = categorie 1, 2 = categorie 2, 1L/2L = plus overnachting
  // tarieven: kind = 'day' (dagprijs voor 'hours' uren, daarna 'ot' per overuur; een overuur telt vanaf 'grace' minuten) of 'fixed' (vaste prijs)
  // clientId leeg = voor alle klanten, anders enkel voor die klant. km = prijs per kilometer (heen en terug), leeg = geen
  // projectId = enkel voor dat project (clientId is dan de klant van het project).
  // kind 'total' = één prijs voor het hele project, gelijk verdeeld over de gewerkte dagen; kan enkel met een project
  Tariffs: ['id', 'name', 'kind', 'price', 'hours', 'ot', 'grace', 'color', 'clientId', 'km', 'projectId'],
  // tarief van één dagkaart (sleutel dag|project), als het afwijkt van het standaardtarief van het project. 'none' = geen tarief
  DayTariffs: ['key', 'tariffId']
};
const FOLDER = 'Work Tracker bonnetjes';

// De app zelf staat op GitHub Pages. Deze Google-link is enkel nog de achterkant (doPost) en toont geen gegevens.
// Bewust gewone tekst (ContentService) en GEEN HtmlService: een HtmlService-pagina laat iedereen met de link
// alle functies van dit script oproepen via google.script.run, zonder toegangscode. Gebruik hier dus nooit HtmlService.
function doGet() {
  return ContentService.createTextOutput('Roadbook draait nu als app op GitHub Pages. Deze link is enkel de koppeling met de Google Sheet.');
}

// ---------- API voor de app op GitHub Pages ----------
// De pagina stuurt {key, fn, args}. Enkel met de juiste toegangscode en enkel de functies hieronder.
// Hier staat alleen de SHA-256 van de toegangscode, niet de code zelf. Nieuwe code: vervang deze waarde en deploy opnieuw.
const API_KEY_SHA256_ = 'VERVANG_DOOR_SHA256_VAN_TOEGANGSCODE';
const API_ = { watchData: watchData_, watchStart: watchStart_, watchStop: watchStop_, newDeviceKey: newDeviceKey_, pfRoot: pfRoot_, pfFind: pfFind_, pfMake: pfMake_, pfList: pfList_, pfThumbs: pfThumbs_, pfLink: pfLink_, pfData: pfData_, pfUpLink: pfUpLink_, pfSet: pfSet_, saveIcs: saveIcs_, calToday: calToday_, calRange: calRange_, calLearn: calLearn_, saveSpots: saveSpots_, addClient: addClient_, addEntry: addEntry_, addExpense: addExpense_, addMaterial: addMaterial_, addProject: addProject_, addRentals: addRentals_, approveMonth: approveMonth_, dbxConnect: dbxConnect_, dbxFolders: dbxFolders_, dbxMkdir: dbxMkdir_, setPaid: setPaid_, dbxStart: dbxStart_, dbxUnlink: dbxUnlink_, deleteBeRate: deleteBeRate_, deleteClient: deleteClient_, deleteDvList: deleteDvList_, deleteExpense: deleteExpense_, deleteItems: deleteItems_, deleteMaterial: deleteMaterial_, deleteProject: deleteProject_, deleteTariff: deleteTariff_, exportDvPdf: exportDvPdf_, fillKm: fillKm_, getData: getData_, getReceipt: getReceipt_, kmFor: kmFor_, locCountries: locCountries_, makeDvPdf: makeDvPdf_, mergeCards: mergeCards_, moveClient: moveClient_, moveRunning: moveRunning_, placeFromCoords: placeFromCoords_, resetDemo: resetDemo_, saveAllowance: saveAllowance_, saveBeRate: saveBeRate_, saveDay: saveDay_, saveDbx: saveDbx_, saveDraft: saveDraft_, saveDvBank: saveDvBank_, saveDvList: saveDvList_, saveDvInfo: saveDvInfo_, saveHome: saveHome_, saveNote: saveNote_, saveRentalDay: saveRentalDay_, saveTariff: saveTariff_, setCardTariff: setCardTariff_, setDbxAuto: setDbxAuto_, setDemo: setDemo_, setDvAbroad: setDvAbroad_, setDvCap: setDvCap_, setInvoiced: setInvoiced_, setLocation: setLocation_, setRunningStart: setRunningStart_, startTimer: startTimer_, stopTimer: stopTimer_, updateClient: updateClient_, updateExpense: updateExpense_, updateMaterial: updateMaterial_, updateProject: updateProject_, pfMove: pfMove_ };
function doPost(e) {
  let out;
  try {
    const q = JSON.parse(e.postData.contents), args = Array.isArray(q.args) ? q.args : [];
    if (q.fn === 'googleLogin') out = { ok: true, r: googleLogin_(args[0], args[1], args[2]) };
    else if (typeof q.key != 'string' || !(sha256_(q.key) === API_KEY_SHA256_ || gSessOk_(q.key))) out = { ok: false, error: 'unauthorized' };
    else if (q.fn === 'googleLogout') out = { ok: true, r: gSessDrop_(q.key) };
    else if (!Object.prototype.hasOwnProperty.call(API_, q.fn)) out = { ok: false, error: 'Onbekende actie' };
    else out = { ok: true, r: API_[q.fn].apply(null, Array.isArray(q.args) ? q.args : []) };
  } catch (err) { out = { ok: false, error: String(err && err.message || err) }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}
// ---------- inloggen met Google ----------
// De app vraagt Google wie je bent en stuurt het bewijs (id-token) hierheen. Is dat het Google-account van de eigenaar
// van dit script, dan krijgt dat toestel een eigen sleutel. Hier staat enkel de SHA-256 van die sleutels, per toestel.
// De Client ID is geen geheim (ze staat ook in de app); ze zorgt dat enkel bewijzen voor Roadbook aanvaard worden.
const GOOGLE_CLIENT_ID_ = '392768077612-bk4eiq50o3mudujkaig2p0m2mn3uvua9.apps.googleusercontent.com';
const GSESS_ = 'gsess';
function googleLogin_(idToken, nonce, device) {
  if (!GOOGLE_CLIENT_ID_) throw new Error('Inloggen met Google is nog niet ingesteld');
  if (typeof idToken != 'string' || typeof nonce != 'string' || !nonce) throw new Error('Aanmelden is niet gelukt');
  const r = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken), { muteHttpExceptions: true });
  if (r.getResponseCode() != 200) throw new Error('Google kon je aanmelding niet bevestigen. Probeer opnieuw.');
  const t = JSON.parse(r.getContentText());
  if (t.aud !== GOOGLE_CLIENT_ID_ || !/^(https:\/\/)?accounts\.google\.com$/.test(t.iss || '') || String(t.email_verified) !== 'true'
    || t.nonce !== nonce || Number(t.exp) * 1000 < Date.now()) throw new Error('Google kon je aanmelding niet bevestigen. Probeer opnieuw.');
  const owner = ownerEmail_();
  if (!owner || String(t.email).toLowerCase() !== owner) throw new Error('Dit Google-account (' + t.email + ') heeft geen toegang tot deze Roadbook.');
  return { key: gSessAdd_(device), email: t.email };
}
// nieuwe sleutel voor een toestel (enkel de SHA-256 wordt bewaard)
function gSessAdd_(device) {
  const key = 'rb1.' + Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const sp = PropertiesService.getScriptProperties(), list = gSessList_(sp);
    list.push({ h: sha256_(key), d: String(device || '').slice(0, 40), c: new Date().toISOString() });
    sp.setProperty(GSESS_, JSON.stringify(list.slice(-25)));  // hoogstens 25 toestellen; het oudste valt af
  } finally { lock.releaseLock(); }
  return key;
}
// een gekoppeld toestel (de iPhone-app) vraagt een eigen sleutel voor een ander toestel (de Apple Watch)
function newDeviceKey_(device) { return { key: gSessAdd_(String(device || 'Apple Watch')) }; }

// ---------- Apple Watch ----------
// Klein overzicht voor de Watch: klanten en projecten (recentst gebruikt eerst) en de lopende timer. Geen bedragen of notities.
function watchData_() {
  const E = list_('Entries'), ms = v => { const t = v ? new Date(v).getTime() : 0; return isNaN(t) ? 0 : t; }, last = {};
  E.forEach(e => { const t = ms(e.start); if (t > (last[e.projectId] || 0)) last[e.projectId] = t; });
  const P = list_('Projects').map(p => ({ id: String(p.id), clientId: String(p.clientId), name: String(p.name || ''), nr: p.nr ? String(p.nr) : '', last: last[p.id] || 0 }));
  const lastC = {}; P.forEach(p => { if (p.last > (lastC[p.clientId] || 0)) lastC[p.clientId] = p.last; });
  const C = list_('Clients').map(c => ({ id: String(c.id), name: String(c.name || ''), color: String(c.color || ''), last: lastC[c.id] || 0 }));
  const byLast = (a, b) => (b.last - a.last) || a.name.localeCompare(b.name);
  const r = E.find(e => e.start && !e.end);
  return { clients: C.sort(byLast), projects: P.sort(byLast), running: r ? { projectId: String(r.projectId), start: new Date(r.start).toISOString() } : null, demo: demoOn_() };
}
function watchStart_(projectId) { startTimer_(String(projectId || '')); return watchData_(); }
function watchStop_() { stopTimer_(); return watchData_(); }
function ownerEmail_() {
  let m = '';
  try { m = DriveApp.getRootFolder().getOwner().getEmail(); } catch (e) {}
  if (!m) try { m = Session.getEffectiveUser().getEmail(); } catch (e) {}
  return String(m || '').toLowerCase();
}
function gSessList_(sp) { try { return JSON.parse((sp || PropertiesService.getScriptProperties()).getProperty(GSESS_) || '[]'); } catch (e) { return []; } }
function gSessOk_(key) { if (!/^rb1\./.test(key)) return false; const h = sha256_(key); return gSessList_().some(s => s.h === h); }
function gSessDrop_(key) {
  const sp = PropertiesService.getScriptProperties(), h = sha256_(key);
  sp.setProperty(GSESS_, JSON.stringify(gSessList_(sp).filter(s => s.h !== h)));
  return true;
}
function sha256_(s) { return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8).map(b => ((b + 256) % 256).toString(16).padStart(2, '0')).join(''); }
// App-icoon (flightcase) voor het tabblad. Google wil hiervoor een openbare link naar een afbeelding,
// dus het icoon staat één keer als 'Roadbook-icoon.png' in je Google Drive, zichtbaar voor wie de link heeft.
// Het is enkel dit icoontje: geen gegevens.
const ICON_PNG = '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';
function iconUrl_() {
  const p = props_(); let id = p.getProperty('iconId');
  try { if (id && DriveApp.getFileById(id).isTrashed()) id = null; } catch (e) { id = null; }
  if (!id) {
    const f = DriveApp.createFile(Utilities.newBlob(Utilities.base64Decode(ICON_PNG), 'image/png', 'Roadbook-icoon.png'));
    f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    id = f.getId(); p.setProperty('iconId', id);
  }
  return 'https://drive.google.com/uc?export=download&format=png&id=' + id;
}

// ---------- demomodus ----------
// Als de demomodus aanstaat, werkt de app in een aparte spreadsheet met verzonnen gegevens.
// De echte spreadsheet wordt dan niet gelezen of beschreven.
let ss__ = null;
// Instellingen: één keer per serververzoek alles in één keer lezen (in plaats van tientallen losse leesacties)
let P__ = null;
function props_() {
  if (P__) return P__;
  const up = PropertiesService.getUserProperties(), all = up.getProperties() || {};
  return P__ = {
    getProperty: k => Object.prototype.hasOwnProperty.call(all, k) ? all[k] : null,
    setProperty(k, v) { up.setProperty(k, v); all[k] = String(v); return P__; },
    deleteProperty(k) { up.deleteProperty(k); delete all[k]; return P__; }
  };
}
const demoOn_ = () => props_().getProperty('demo') == '1';

function ss_() {
  if (ss__) return ss__;
  if (!demoOn_()) return ss__ = SpreadsheetApp.getActive();
  const id = props_().getProperty('demoSheet');
  if (id) {
    try { if (!DriveApp.getFileById(id).isTrashed()) return ss__ = SpreadsheetApp.openById(id); } catch (e) {}
  }
  ss__ = SpreadsheetApp.create('Work Tracker – DEMO (verzonnen gegevens)');
  props_().setProperty('demoSheet', ss__.getId());
  seedDemo_(); T__ = {};
  return ss__;
}

function setDemo_(on) {
  return withLock_(() => {
    props_().setProperty('demo', on ? '1' : '0');
    ss__ = null; T__ = {}; SH__ = {};
    return getData_();
  });
}

// Demospreadsheet weggooien; bij het volgende gebruik komt er een verse
function resetDemo_() {
  return withLock_(() => {
    const id = props_().getProperty('demoSheet');
    if (id) { try { DriveApp.getFileById(id).setTrashed(true); } catch (e) {} }
    props_().deleteProperty('demoSheet'); props_().deleteProperty('draftDemo');
    ss__ = null; T__ = {}; SH__ = {};
    return getData_();
  });
}

function seedDemo_() {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = a => a[Math.floor(rnd() * a.length)];
  const C = [['c1', 'Studio Lemaire', '#378add'], ['c2', 'Bouwbedrijf Claes', '#d85a30'], ['c3', 'De Groene Tuin', '#1d9e75'],
             ['c4', 'Koffiebar Lof', '#d4537e'], ['c5', 'Verhuur Peeters', '#7f77dd']];
  const P = [['p1', 'c1', 'Nieuwe website'], ['p2', 'c1', 'Huisstijl'], ['p3', 'c2', 'Werfopvolging Leuven'], ['p4', 'c2', 'Offertes'],
             ['p5', 'c2', 'Veiligheidsplan'], ['p6', 'c3', 'Tuinontwerp'], ['p7', 'c3', 'Onderhoudscontract'], ['p8', 'c4', 'Inrichting zaak'],
             ['p9', 'c5', 'Boekhouding'], ['p10', 'c5', 'Webshop']];
  const LOC = { c1: ['Gent', 62], c2: ['Leuven', 18], c3: ['Mechelen', 34], c4: ['Antwerpen', 48], c5: ['Hasselt', 104] };
  const W = ['c1', 'c1', 'c2', 'c2', 'c2', 'c3', 'c4', 'c5'];  // sommige klanten komen vaker voor
  W.push(...W);
  // extra klanten (tot 50), zodat de klantenlijst er ook met veel klanten realistisch uitziet
  const ZAAK = ['Bakkerij', 'Garage', 'Brouwerij', 'Drukkerij', 'Schrijnwerkerij', 'Elektro', 'Café', 'Hotel', 'Kapsalon', 'Apotheek',
                'Slagerij', 'Atelier', 'Feestzaal', 'Sporthal', 'Theater', 'Brasserie', 'Fietsenwinkel', 'Bloemisterij', 'Notariaat', 'Dierenarts'];
  const NAAM = ['Janssens', 'Maes', 'Jacobs', 'Mertens', 'Willems', 'Goossens', 'Wouters', 'De Smet', 'Dubois', 'Lambert', 'Hermans', 'Michiels',
                'Vermeulen', 'Aerts', 'Pauwels', 'Van Damme', 'Verhoeven', 'Cools', 'Smets', 'Van den Broeck', 'Martens', 'Bogaert', 'Coppens', 'De Backer'];
  const STAD = [['Aalst', 30], ['Brugge', 196], ['Kortrijk', 180], ['Turnhout', 150], ['Lier', 90], ['Dendermonde', 40],
                ['Sint-Niklaas', 70], ['Ieper', 220], ['Tienen', 100], ['Genk', 160], ['Oostende', 230], ['Geel', 130],
                ['Lille', 230], ['Maastricht', 250]];
  const KLEUR = ['#378add', '#d85a30', '#1d9e75', '#d4537e', '#7f77dd', '#c08a1e', '#3b8f8f', '#8a5cc2', '#5d7a2e', '#b5482f', '#2f6db5', '#a0527a'];
  const PROJ = ['Onderhoud', 'Renovatie', 'Nieuwe website', 'Advies', 'Inrichting', 'Evenement', 'Herstelling'];
  for (let i = 0; C.length < 50; i++) {
    const id = 'c' + (C.length + 1);
    C.push([id, ZAAK[(i * 7) % ZAAK.length] + ' ' + NAAM[(i * 11) % NAAM.length], KLEUR[i % KLEUR.length]]);
    LOC[id] = STAD[i % STAD.length];
    for (let j = 0; j < 1 + (i % 3 == 0); j++) P.push(['p' + (P.length + 1), id, PROJ[(i + j * 3) % PROJ.length]]);
    if (i % 6 == 0) W.push(id);  // een deel van de extra klanten krijgt ook gewerkte uren
  }
  const M = [['m1', 'Ladder 3 m', 15, '', 'Inclusief stabilisatievoet', 2, 'LD-3M-0411\nLD-3M-0587', '\nverhuurd:c2'],
             ['m2', 'Steigerelement', 25, '', '2 kaders, 4 diagonalen, 1 werkvloer', 4, 'ST-2201\nST-2202\nST-2203\n', '\n\nherstelling\n'],
             ['m3', 'Boormachine', 12, '', 'Met koffer, 2 accu\'s en lader', 1, 'BM18-7Q93K2', ''],
             ['m4', 'Aanhangwagen', 40, '', 'Max. 750 kg, met spanbanden', 1, 'VIN WAG750X1234', ''],
             ['m5', 'Bouwlamp', 5, '', 'LED, met verlengkabel 10 m', 3, '', '']];  // elke rij evenveel kolommen (setValues)
  const tz = Session.getScriptTimeZone();
  const at = (d, h, m) => { const x = new Date(d); x.setHours(h, m, 0, 0); return x; };
  const E = [], X = [], N = [], R = [];
  let n = 0;
  for (let i = 80; i >= 1; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    if (d.getDay() == 0 || d.getDay() == 6 || rnd() < 0.15) continue;
    const inv = i > 30 || (i > 14 && rnd() < 0.5);
    const blocks = rnd() < 0.4 ? [[8 + Math.floor(rnd() * 2), 3 + Math.floor(rnd() * 2)], [13, 2 + Math.floor(rnd() * 3)]]
                               : [[8 + Math.floor(rnd() * 2), 6 + Math.floor(rnd() * 3)]];
    blocks.forEach(([h, dur]) => {
      const c = pick(W), p = pick(P.filter(x => x[1] == c))[0], m = pick([0, 15, 30]);
      const [loc, km] = LOC[c];
      // kolommen zoals in SCHEMA: id, projectId, start, end, location, invoiced, km
      E.push(['e' + (++n), p, at(d, h, m), at(d, h + dur, m + pick([0, 15, 30, 45])), loc, inv, rnd() < 0.8 ? km : '']);
      if (rnd() < 0.25) X.push(['x' + n, p, at(d, h + 1, 0), pick([4.5, 12, 18.6, 27.9, 45, 89.95]),
                                pick(['Parking', 'Materiaal', 'Lunch met klant', 'Treinticket', 'Drukwerk']), '', inv]);
      if (rnd() < 0.15) {
        const k = 1 + Math.floor(rnd() * 2);
        for (let j = 0; j < k; j++) { const m = M[(n + j) % M.length]; R.push(['r' + n + '_' + j, p, at(d, h, 0), m[0], m[1], m[2], 1 + Math.floor(rnd() * 3), inv]); }
      }
      if (rnd() < 0.1) N.push([Utilities.formatDate(d, tz, 'yyyy-MM-dd') + '|' + p,
                               pick(['Overleg met de klant, volgende stap afgesproken.', 'Plannen nagekeken en aangepast.', 'Eerste versie opgeleverd.'])]);
    });
  }
  // voorbeeldtarieven: standaardtarieven voor iedereen en een paar die enkel voor één klant gelden
  const T = [['t1', 'Standaard dag', 'day', 450, 10, 55, 20, '#e8590c', '', 0.35], ['t2', 'Halve dag', 'day', 275, 5, 55, 20, '#378add', '', 0.35],
             ['t3', 'Festival fixed', 'fixed', 800, '', '', '', '#7f77dd', '', ''],
             ['t5', 'Weekend dag', 'day', 550, 10, 65, 20, '#d4537e', '', 0.35], ['t6', 'Nachtshift', 'day', 600, 8, 75, 20, '#c08a1e', '', 0.35],
             ['t7', 'Opbouw / afbouw', 'fixed', 350, '', '', '', '#5f5e5a', '', 0.35],
             ['t4', 'Lemaire dagtarief', 'day', 500, 10, 60, 20, '#1d9e75', 'c1', 0.4], ['t13', 'Lemaire weekend', 'day', 600, 10, 70, 20, '#378add', 'c1', 0.4],
             ['t8', 'Claes werfdag', 'day', 480, 10, 60, 20, '#d85a30', 'c2', 0.3], ['t9', 'Claes halve dag', 'day', 260, 5, 60, 20, '#c08a1e', 'c2', 0.3],
             ['t10', 'Onderhoud vaste prijs', 'fixed', 300, '', '', '', '#1d9e75', 'c3', 0.25],
             ['t11', 'Koffiebar event', 'day', 520, 9, 65, 20, '#d4537e', 'c4', 0.35],
             ['t12', 'Peeters vaste prijs', 'fixed', 900, '', '', '', '#7f77dd', 'c5', '']];
  const DEF = { p1: 't4', p2: 't4', p3: 't8', p4: 't9', p5: 't8', p6: 't10', p7: 't10', p8: 't11', p9: 't12' };
  P.forEach((p, i) => p.push(DEF[p[0]] || (i % 3 == 0 ? 't1' : i % 7 == 1 ? 't2' : i % 11 == 4 ? 't5' : '')));  // elke rij evenveel kolommen (setValues)
  // voorbeeldgegevens voor de eerste klanten; de andere krijgen lege velden (elke rij evenveel kolommen)
  // verzonnen contactgegevens (voorbeeld.be, 0000-nummers), zodat ze nooit bij een echt bedrijf horen
  const INFO = { c1: ['studio@voorbeeld.be', "'09 000 00 01", 'Voorbeeldstraat 1\n9000 Gent', "'BE 0000.000.001", 'Contact: Lotte. Altijd een offerte vooraf.'],
                 c2: ['bouw@voorbeeld.be', "'016 00 00 02", 'Voorbeeldlaan 2\n3000 Leuven', "'BE 0000.000.002", 'Werfbezoek enkel met veiligheidsschoenen.'],
                 c3: ['tuin@voorbeeld.be', "'0470 00 00 03", 'Voorbeeldplein 3\n9100 Sint-Niklaas', '', ''],
                 c4: ['koffie@voorbeeld.be', '', 'Voorbeeldstraat 4\n2000 Antwerpen', "'BE 0000.000.004", 'Laden via de achteringang.'],
                 c5: ['', "'011 00 00 05", '', "'BE 0000.000.005", ''] };
  C.forEach(r => r.push(...(INFO[r[0]] || ['', '', '', '', ''])));
  const put = (name, rows) => { const s = sheet_(name); if (rows.length) s.getRange(2, 1, rows.length, rows[0].length).setValues(rows); };
  put('Tariffs', T); put('Clients', C); put('Projects', P); put('Entries', E); put('Expenses', X); put('Notes', N); put('Materials', M); put('Rentals', R);
  ss__.getSheets().filter(s => !(s.getName() in SCHEMA)).forEach(s => ss__.deleteSheet(s));
}

// ---------- hulpfuncties voor de tabbladen ----------
// Snelheid: elk tabblad wordt per serververzoek maar één keer gelezen (en opnieuw na een wijziging),
// en een gewijzigde rij gaat in één schrijfactie terug in plaats van cel per cel.
let T__ = {}, SH__ = {};
function sheet_(name) {
  if (SH__[name]) return SH__[name];
  const ss = ss_();
  let s = ss.getSheetByName(name);
  if (!s) { s = ss.insertSheet(name); s.appendRow(SCHEMA[name]); }
  return SH__[name] = s;
}

// Eén leesactie per tabblad: kopregel en gegevens samen. Ontbrekende kolommen (nieuwe velden) worden meteen bijgezet.
function table_(name) {
  if (T__[name]) return T__[name];
  const s = sheet_(name);
  const v = s.getDataRange().getValues();
  const head = v.shift().map(String);
  const filled = head.filter(String).length, missing = SCHEMA[name].filter(h => !head.includes(h));
  if (missing.length) {
    s.getRange(1, filled + 1, 1, missing.length).setValues([missing]);
    head.splice(filled, head.length - filled, ...missing);
  }
  while (head.length && head[head.length - 1] === '') head.pop();
  const rows = v.map((r, i) => ({ row: i + 2, raw: r, obj: obj_(head, r) }));
  return T__[name] = { s, head, rows };
}
// rij -> object; een ' vooraan (tekst forceren) valt weg, zoals Sheets dat ook doet bij het teruglezen
function obj_(head, r) {
  return Object.fromEntries(head.map((h, j) => { const v = r[j];
    return [h, v instanceof Date ? v.toISOString() : v === undefined ? '' : typeof v == 'string' && v[0] == "'" ? v.slice(1) : v]; }));
}
const list_ = name => table_(name).rows.map(r => Object.assign({}, r.obj));
const uid_ = () => Utilities.getUuid();
const text_ = (v, msg) => { const t = String(v || '').trim(); if (!t) throw new Error(msg); return t; };

function insert_(name, obj) {
  const t = table_(name), raw = t.head.map(h => (h in obj ? obj[h] : ''));
  t.s.appendRow(raw);
  // het geheugen bijwerken in plaats van het hele tabblad opnieuw te lezen
  t.rows.push({ row: (t.rows.length ? t.rows[t.rows.length - 1].row : 1) + 1, raw, obj: obj_(t.head, raw) });
}

// Tekst die Sheets bij het terugschrijven als getal of datum zou lezen (0475…, 2026-11, 0,5) krijgt een ' ervoor,
// zodat een ongewijzigde cel exact blijft wat hij was.
const keepText_ = v => typeof v == 'string' && v !== '' && /^[\s\d+\-.,/:']+$|^\d{4}-\d{2}/.test(v) && v[0] != "'" ? "'" + v : v;
function update_(name, keyField, keys, changes) {
  if (!keys || !keys.length) return;
  const t = table_(name);
  const cols = Object.keys(changes).map(k => [t.head.indexOf(k), changes[k]]).filter(([i]) => i >= 0);
  if (!cols.length) return;
  let hit = false;
  t.rows.forEach(r => {
    if (!keys.includes(r.obj[keyField])) return;
    const raw = t.head.map((h, j) => (j < r.raw.length ? r.raw[j] : ''));
    cols.forEach(([i, v]) => { raw[i] = v; });
    t.s.getRange(r.row, 1, 1, raw.length).setValues([raw.map((v, i) => cols.some(c => c[0] == i) ? v : keepText_(v))]);  // hele rij in één keer
    r.raw = raw; r.obj = obj_(t.head, raw);
  });
}

function delete_(name, keyField, keys) {
  if (!keys || !keys.length) return;
  const t = table_(name);
  const rows = t.rows.filter(r => keys.includes(r.obj[keyField])).map(r => r.row).sort((a, b) => b - a);
  rows.forEach(row => t.s.deleteRow(row));
  if (!rows.length) return;
  t.rows = t.rows.filter(r => !rows.includes(r.row));
  t.rows.forEach(r => { r.row -= rows.filter(x => x < r.row).length; });
}

// Voorkomt dat telefoon en computer tegelijk schrijven
function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  // eerst alles echt wegschrijven, dan pas het slot vrijgeven: anders leest een tweede verzoek nog de oude rijen
  try { return fn(); } finally { try { SpreadsheetApp.flush(); } finally { lock.releaseLock(); } }
}

// ---------- data ophalen ----------
// Demo: één keer per demospreadsheet voorbeeldbonnetjes (SVG) hangen aan de 3 recentste onkosten,
// zodat je kan zien hoe bekijken en downloaden eruitziet. Raakt de echte gegevens nooit.
function demoReceiptSvg_(x) {
  const e = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const d = Utilities.formatDate(new Date(x.date), Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm');
  const amt = '€ ' + Number(x.amount || 0).toFixed(2).replace('.', ',');
  const t = (y, s, extra) => `<text x="150" y="${y}" text-anchor="middle" ${extra || ''}>${e(s)}</text>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="420" font-family="Courier New, monospace" font-size="14">
    <rect width="300" height="420" fill="#fffdf6"/>
    ${t(40, 'DEMO-WINKEL', 'font-size="20" font-weight="bold"')}
    ${t(62, 'Voorbeeldstraat 1, 1000 Brussel')}
    ${t(80, 'BTW BE 0000.000.000')}
    <line x1="20" y1="100" x2="280" y2="100" stroke="#999" stroke-dasharray="4 3"/>
    <text x="20" y="130">${e(x.description || 'Onkost')}</text><text x="280" y="130" text-anchor="end">${e(amt)}</text>
    <line x1="20" y1="160" x2="280" y2="160" stroke="#999" stroke-dasharray="4 3"/>
    <text x="20" y="190" font-weight="bold" font-size="16">TOTAAL</text><text x="280" y="190" text-anchor="end" font-weight="bold" font-size="16">${e(amt)}</text>
    <text x="20" y="215">Betaald met kaart</text>
    ${t(260, d)}
    ${t(290, 'Bedankt en tot ziens!')}
    ${t(380, 'DEMO - geen echt bonnetje', 'fill="#b3261e" font-size="12"')}
  </svg>`;
  return Utilities.newBlob(svg, 'image/svg+xml', 'bonnetje_demo_' + x.id + '.svg');
}

function ensureDemoReceipts_() {
  if (!demoOn_()) return;
  const sheetId = ss_().getId();
  if (props_().getProperty('demoReceipts') == sheetId) return;
  props_().setProperty('demoReceipts', sheetId);
  list_('Expenses').filter(x => !x.receiptId)
    .sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 3)
    .forEach(x => update_('Expenses', 'id', [x.id], { receiptId: folder_().createFile(demoReceiptSvg_(x)).getId() }));
}

// Demo: verzonnen dagvergoedingen, zodat Dagvergoedingen en Archief er gevuld uitzien:
// oudere maanden goedgekeurd en uitbetaald, de laatste volle maand goedgekeurd (nog te betalen), de huidige maand open,
// met een paar dagen in het buitenland en een paar overnachtingen. Eén keer per demospreadsheet.
function ensureDemoAllowances_() {
  if (!demoOn_()) return;
  const sheetId = ss_().getId();
  if (props_().getProperty('demoAllow') == sheetId) return;
  props_().setProperty('demoAllow', sheetId);
  if (list_('Allowances').length) return;
  const tz = Session.getScriptTimeZone(), min = {};
  list_('Entries').forEach(e => {
    if (!e.start || !e.end) return;
    const a = new Date(e.start), b = new Date(e.end), d = Utilities.formatDate(a, tz, 'yyyy-MM-dd');
    min[d] = (min[d] || 0) + Math.max(0, (b - a) / 60000);
  });
  const days = Object.keys(min).filter(d => min[d] >= 360).sort(), cur = Utilities.formatDate(new Date(), tz, 'yyyy-MM');
  const months = [...new Set(days.map(d => d.slice(0, 7)))].filter(m => m < cur);
  if (!months.length) return;
  const inM = m => days.filter(d => d.startsWith(m)), rows = [];
  const iso = (m, add) => { const x = new Date(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 1 + add, 10, 0, 0); return x.toISOString(); };
  const day = (d, mode, country, cat, note) => rows.push({ day: "'" + d, mode, country: country || '', rate: '', note: note || '', cat: cat ? "'" + cat : '', paid: '' });
  const last = months[months.length - 1], prev = months[months.length - 2];
  // buitenland en overnachtingen
  const L1 = inM(last), L0 = prev ? inM(prev) : [], C = inM(cur);
  if (L1[1]) day(L1[1], 'abroad', 'Frankrijk', '1L', 'Beurs in Parijs');
  if (L1[2]) day(L1[2], 'abroad', 'Frankrijk', '', 'Beurs in Parijs');
  if (L1[4]) day(L1[4], 'auto', '', 'L', '');
  if (L1[5]) day(L1[5], 'auto', '', 'L', '');
  if (L0[3]) day(L0[3], 'abroad', 'Nederland', '', 'Opbouw in Rotterdam');
  if (L0[6]) day(L0[6], 'auto', '', 'L', '');
  if (C[0]) day(C[0], 'abroad', 'Duitsland', '1L', '');
  // goedgekeurde maanden: alles behalve de laatste is ook uitbetaald
  months.forEach(m => rows.push({ day: "'" + m, mode: 'approved', country: '', rate: '', note: iso(m, 2), cat: '', paid: m == last ? '' : "'" + iso(m, 6) }));
  rows.forEach(r => insert_('Allowances', r));
  delete T__['Allowances'];
}

// Alles wat de app nodig heeft, per onderdeel. part_ stuurt alleen de gewijzigde onderdelen terug (sneller opslaan).
const DATA_ = {
  clients: () => list_('Clients'),
  projects: () => list_('Projects'),
  entries: () => list_('Entries'),
  expenses: () => list_('Expenses'),
  notes: () => list_('Notes'),
  tariffs: () => list_('Tariffs'),
  dayTariffs: () => list_('DayTariffs'),
  materials: () => list_('Materials'),
  rentals: () => list_('Rentals'),
  allowances: () => list_('Allowances').map(a => Object.assign(a, { day: String(a.day).replace(/^'/, '') })),
  dvCap: () => props_().getProperty('dvCap') != '0',  // max. 16 dagen per maand in België (standaard aan)
  dvName: () => props_().getProperty('dvName') || '',
  dvAbroad: () => props_().getProperty('dvAbroad') || 'list',
  dvLists: () => dvLists_(),  // geüploade landenlijsten (buitenland), per ingangsdatum
  dvBeRates: () => dvBeRates_(),  // eigen tarieven België (dagvergoeding en overnachting), elk vanaf een datum
  dvPayee: () => props_().getProperty('dvPayee') || '',  // rekening waarop de dagvergoedingen gestort worden (voor de QR-code)
  dvIban: () => props_().getProperty('dvIban') || '',
  dvBic: () => props_().getProperty('dvBic') || '',  // buitenland: 'list' = landenlijst, 'flat' = algemeen forfait
  dvCompany: () => props_().getProperty('dvCompany') || '',
  dbxKey: () => props_().getProperty('dbxKey') || '',        // Dropbox: App key (geen geheim nodig, koppelen met PKCE)
  dbxFolder: () => props_().getProperty('dbxFolder') || '',  // map in Dropbox, {jaar} wordt het jaar van de maand
  dbxLinked: () => !!props_().getProperty('dbxRefresh'),
  dbxAuto: () => props_().getProperty('dbxAuto') != '0',    // na goedkeuren meteen naar Dropbox (standaard aan)
  dbxWho: () => props_().getProperty('dbxWho') || '',
  dbxDone: () => dbxDone_(),                                // per maand: wanneer en waarheen geëxporteerd
  home: () => props_().getProperty('home') || '',
  demo: () => demoOn_(),
  draft: () => draft_(),
  spots: () => spots_(),
  icsOn: () => demoOn_() || !!props_().getProperty('icsUrl'),
  calMap: () => calMap_(),
  pFolders: () => pFolders_(),
  pRoot: () => props_().getProperty('pRoot') || '',  // hoofdmap voor projectmappen; {jaar} en {maand} worden ingevuld
  since: () => props_().getProperty('timerReset') || ''
};
function getData_() {
  ensureDemoReceipts_(); try { ensureDemoAllowances_(); } catch (e) {}  // demo-dagvergoedingen mogen het laden nooit blokkeren
  try { nrFill_(); } catch (e) {}  // projectnummers voor bestaande projecten
  const r = Object.fromEntries(Object.keys(DATA_).map(k => [k, DATA_[k]()]));
  bootSave_(r);
  return r;
}
// Kleine kopie voor het openen: enkel wat het Timer-scherm nodig heeft (namen, projecten en jobs van de laatste 2 dagen).
// Geen bedragen, notities, adressen of contactgegevens. Lukt dit niet, dan werkt de app gewoon zonder.
function bootRead_() {
  const a = PropertiesService.getScriptProperties().getProperties(), n = Number(a.boot_n || 0);
  let s = ''; for (let i = 0; i < n; i++) s += a['boot_' + i] || '';
  return s;
}
function bootSave_(d) {
  try {
    if (demoOn_()) return;
    let o = {}; try { o = JSON.parse(bootRead_() || '{}'); } catch (e) {}
    if (!d.clients && !o.clients) return;
    const from = Date.now() - 2 * 864e5;
    if (d.clients) o.clients = d.clients.map(c => ({ id: c.id, name: c.name, color: c.color }));
    if (d.projects) o.projects = d.projects.map(p => ({ id: p.id, clientId: p.clientId, name: p.name }));
    if (d.entries) o.entries = d.entries.filter(e => !e.end || new Date(e.start) > from)
      .map(e => ({ id: e.id, projectId: e.projectId, start: e.start, end: e.end, km: e.km, invoiced: e.invoiced }));
    o.t = Date.now();
    const s = JSON.stringify(o), p = {}; let n = 0;
    for (let i = 0; i < s.length; i += 2500) p['boot_' + n++] = s.slice(i, i + 2500);
    p.boot_n = String(n);
    PropertiesService.getScriptProperties().setProperties(p);
  } catch (e) {}
}
function part_(...keys) {
  const r = partData_(...keys);
  if (['clients', 'projects', 'entries'].some(k => keys.includes(k))) bootSave_(r);
  return r;
}
function partData_(...keys) { return Object.assign({ __part: true }, Object.fromEntries(keys.map(k => [k, DATA_[k]()]))); }

// ---------- klanten en projecten ----------
// klantgegevens nakijken; telefoon en btw-nummer met een ' ervoor, zodat Sheets er geen getal van maakt (0 vooraan blijft staan)
function clientInfo_(i) {
  i = i || {};
  const t = (v, max) => String(v == null ? '' : v).trim().slice(0, max || 500);
  const email = t(i.email, 200);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Dit e-mailadres ziet er niet juist uit');
  const txt = v => v ? "'" + v : '';
  return { email, phone: txt(t(i.phone, 60)), address: t(i.address, 500), vat: txt(t(i.vat, 40)), note: t(i.note, 4000) };
}
function addClient_(name, info, color) {
  return withLock_(() => {
    const id = uid_();
    insert_('Clients', Object.assign({ id, name: text_(name, 'Geef een klantnaam in') }, info ? clientInfo_(info) : {},
      /^#[0-9a-f]{6}$/i.test(color || '') ? { color } : {}));
    return { data: part_('clients'), id };
  });
}

function updateClient_(id, name, color, info) {
  return withLock_(() => {
    update_('Clients', 'id', [id], Object.assign({ name: text_(name, 'Geef een klantnaam in'),
      color: /^#[0-9a-f]{6}$/i.test(color || '') ? color : '' }, info ? clientInfo_(info) : {}));
    return part_('clients');
  });
}

// ---------- verwijderen: een project (of klant) met alles wat eraan vasthangt ----------
function dropProjects_(pids) {
  if (!pids.length) return;
  const has = x => pids.includes(x.projectId);
  delete_('Entries', 'id', list_('Entries').filter(has).map(e => e.id));
  const xs = list_('Expenses').filter(has);
  xs.forEach(x => trashReceipt_(x.receiptId));  // foto's van bonnetjes gaan naar de prullenbak van Drive
  delete_('Expenses', 'id', xs.map(x => x.id));
  delete_('Rentals', 'id', list_('Rentals').filter(has).map(x => x.id));
  const onCard = k => pids.includes(String(k).split('|')[1]);
  delete_('Notes', 'key', list_('Notes').map(n => n.key).filter(onCard));
  delete_('DayTariffs', 'key', list_('DayTariffs').map(n => n.key).filter(onCard));
  delete_('Tariffs', 'projectId', pids);  // tarieven die enkel voor dit project gelden
  delete_('Projects', 'id', pids);
}
function deleteProject_(id) {
  return withLock_(() => { dropProjects_([id]); return getData_(); });
}
function deleteClient_(id) {
  return withLock_(() => {
    dropProjects_(list_('Projects').filter(p => p.clientId == id).map(p => p.id));
    delete_('Tariffs', 'clientId', [id]);
    delete_('Clients', 'id', [id]);
    return getData_();
  });
}

// klant verwijderen, maar alles wat eraan vasthangt eerst verhuizen.
// o = { to: id van een bestaande klant } of { name: naam van een nieuwe klant }, info = ook de contactgegevens overnemen.
// Jobs, onkosten, verhuur en notities hangen aan het project en verhuizen dus vanzelf mee.
// De oude klant gaat pas als allerlaatste weg: loopt er iets mis, dan is er niets verloren.
function moveClient_(id, o) {
  return withLock_(() => {
    const C = list_('Clients'), old = C.find(c => c.id == id);
    if (!old) throw new Error('Deze klant bestaat niet meer');
    let to;
    if (o.to) {
      to = C.find(c => c.id == o.to);
      if (!to) throw new Error('De gekozen klant bestaat niet meer');
      if (to.id == id) throw new Error('Kies een andere klant');
    } else {
      const name = text_(o.name, 'Geef een klantnaam in');
      if (C.some(c => c.id != id && String(c.name).trim().toLowerCase() == name.toLowerCase())) throw new Error('Er bestaat al een klant met deze naam');
      to = { id: uid_(), name };
    }
    // contactgegevens: enkel lege velden van de nieuwe klant aanvullen; notities komen onder elkaar
    const ch = {}, val = v => String(v == null ? '' : v).replace(/^'/, '').trim();
    if (o.info) {
      ['email', 'address'].forEach(k => { if (!val(to[k]) && val(old[k])) ch[k] = val(old[k]); });
      ['phone', 'vat'].forEach(k => { if (!val(to[k]) && val(old[k])) ch[k] = "'" + val(old[k]); });
      const a = val(to.note), b = val(old.note);
      if (b && a != b) {
        ch.note = a ? a + '\n\n' + b : b;
        if (ch.note.length > 4000) throw new Error('De notities van beide klanten samen zijn te lang. Kort ze eerst in, of neem de contactgegevens niet over.');
      }
    }
    if (o.to) { if (Object.keys(ch).length) update_('Clients', 'id', [to.id], ch); }
    else insert_('Clients', Object.assign({ id: to.id, name: to.name, color: old.color || '' }, ch));
    update_('Projects', 'clientId', [id], { clientId: to.id });
    update_('Tariffs', 'clientId', [id], { clientId: to.id });
    list_('Materials').forEach(m => {  // stuks die nu aan deze klant verhuurd zijn
      const L = String(m.states || '').split('\n');
      if (L.some(x => x.trim() == 'verhuurd:' + id))
        update_('Materials', 'id', [m.id], { states: L.map(x => x.trim() == 'verhuurd:' + id ? 'verhuurd:' + to.id : x).join('\n') });
    });
    delete_('Clients', 'id', [id]);
    return { data: getData_(), id: to.id };
  });
}

function addProject_(clientId, name) {
  return withLock_(() => {
    if (!clientId) throw new Error('Kies eerst een klant');
    const id = uid_();
    insert_('Projects', { id, clientId, name: text_(name, 'Geef een projectnaam in'), nr: nextNr_() });
    return { data: part_('projects'), id };
  });
}

// projectnummers: het volgende vrije nummer; projecten zonder nummer krijgen er één (oudste eerst)
const nextNr_ = () => list_('Projects').reduce((m, p) => Math.max(m, +p.nr || 0), 0) + 1;
function nrFill_() {
  if (!list_('Projects').some(p => !(+p.nr))) return;
  withLock_(() => { let n = nextNr_(); list_('Projects').filter(p => !(+p.nr)).forEach(p => update_('Projects', 'id', [p.id], { nr: n++ })); });
}
const nrOf_ = t => { const m = String(t || '').match(/(?:^|[^\w&])#(\d{1,6})\b/); return m ? +m[1] : 0; };

function updateProject_(id, name, clientId, tariffId) {
  return withLock_(() => {
    const ch = { name: text_(name, 'Geef een projectnaam in'), clientId };
    if (tariffId !== undefined) {
      const t = list_('Tariffs').find(x => x.id == tariffId);
      ch.tariffId = t && (t.projectId ? t.projectId == id : !t.clientId || t.clientId == clientId) ? tariffId : '';
    }
    update_('Projects', 'id', [id], ch);
    update_('Tariffs', 'projectId', [id], { clientId });  // eigen tarieven verhuizen mee met het project
    return part_('projects', 'tariffs');
  });
}

// ---------- timer ----------
// tijdstip van een offline gedrukte Start of Stop (anders nu); nooit in de toekomst en hoogstens 7 dagen terug
function when_(at) {
  const now = new Date(), d = at ? new Date(at) : null;
  return d && !isNaN(d) && d <= now && now - d < 7 * 864e5 ? d : now;
}
function startTimer_(projectId, location, carpool, at) {
  return withLock_(() => {
    if (!projectId) throw new Error('Kies eerst een project');
    if (list_('Entries').some(e => e.start && !e.end)) throw new Error('Er loopt al een timer');
    const id = uid_(), now = when_(at), d = draft_(), loc = String(location || d.loc || '').trim(), cp = String(carpool === undefined ? d.cp || '' : carpool || '').trim(), key = dayOf_(now) + '|' + projectId + '|' + id;
    insert_('Entries', { id, projectId, start: now, end: '', location: loc, invoiced: false, km: jobKm_(cp, loc, true), carpool: cp });
    // wat vooraf klaargezet is, hoort vanaf nu bij deze job
    if (d.note) insert_('Notes', { key, note: d.note });
    if (d.tar && (d.tar == 'none' || tariffFits_(d.tar, projectId))) insert_('DayTariffs', { key, tariffId: d.tar });
    ['Expenses', 'Rentals'].forEach(s => update_(s, 'id', list_(s).filter(x => x.entryId == 'next' && !(x.invoiced === true || String(x.invoiced).toLowerCase() == 'true')).map(x => x.id), { projectId, entryId: id, date: now }));
    props_().deleteProperty(draftKey_());
    return part_('entries', 'expenses', 'rentals', 'notes', 'dayTariffs');
  });
}

// Klaargezet voor de volgende job zolang er geen timer loopt: p = project, note, loc, tar = tarief.
// Onkosten en verhuur voor de volgende job hebben entryId 'next'.
const draftKey_ = () => demoOn_() ? 'draftDemo' : 'draft';
function draft_() { try { return JSON.parse(props_().getProperty(draftKey_()) || '{}') || {}; } catch (e) { return {}; } }
function saveDraft_(ch) {
  return withLock_(() => {
    const d = draft_();
    ['p', 'note', 'loc', 'tar', 'cp'].forEach(k => { if (ch && k in ch) d[k] = String(ch[k] || '').trim(); });
    if ((d.note || '').length > 2000) throw new Error('De notitie mag hoogstens 2000 tekens lang zijn');
    props_().setProperty(draftKey_(), JSON.stringify(d));
    return part_('draft');
  });
}

// notitie die vóór Start getypt is (sleutel dag|project) aan de job zelf hangen, zodat ze meeverhuist
function claimNote_(e) {
  const dp = dayOf_(e.start) + '|' + e.projectId;
  if (isFirst_(e) && !list_('Notes').some(n => keyId_(n.key) == e.id)) update_('Notes', 'key', [dp], { key: dp + '|' + e.id });
}

// Locatie van een job wijzigen vanuit het Timer-scherm (de kilometers volgen via fillKm)
// carpool: afspreekpunt ('' = geen carpool, '@pickup' = opgehaald: 0 km, weglaten = ongewijzigd)
const PICKUP_ = '@pickup';
// km van een job: opgehaald = 0, carpool = tot het afspreekpunt, anders tot de werkplek
const jobKm_ = (cp, loc, cachedOnly) => cp == PICKUP_ ? 0 : tripKm_(cp || loc, cachedOnly);
function setLocation_(id, location, carpool) {
  location = String(location || '').trim();
  return withLock_(() => {
    const e = list_('Entries').find(e => e.id == id);
    if (!e) throw new Error('Deze job bestaat niet meer');
    const cp = carpool === undefined || carpool === null ? String(e.carpool || '') : String(carpool).trim();
    update_('Entries', 'id', [id], { location, carpool: cp, km: jobKm_(cp, location, true) });
    return part_('entries');
  });
}

// Lopende timer naar een ander project verhuizen, samen met de onkosten en verhuur
// die sinds de laatste Stop vandaag voor het oude project zijn toegevoegd
function moveRunning_(projectId) {
  return withLock_(() => {
    if (!projectId) throw new Error('Kies eerst een project');
    const r = list_('Entries').find(e => e.start && !e.end);
    if (!r || r.projectId == projectId) return part_('entries');
    const old = r.projectId;
    const from = new Date(); from.setHours(0, 0, 0, 0);
    const reset = props_().getProperty('timerReset');
    if (reset && new Date(reset) > from) from.setTime(new Date(reset).getTime());
    const ids = list => list.filter(x => x.entryId == r.id || (!x.entryId && x.projectId == old && new Date(x.date) >= from)).map(x => x.id);
    claimNote_(r);
    update_('Entries', 'id', [r.id], { projectId });
    update_('Expenses', 'id', ids(list_('Expenses')), { projectId });
    update_('Rentals', 'id', ids(list_('Rentals')), { projectId });
    ['Notes', 'DayTariffs'].forEach(s => list_(s).filter(n => keyId_(n.key) == r.id)
      .forEach(n => update_(s, 'key', [n.key], { key: keyDP_(n.key).split('|')[0] + '|' + projectId + '|' + r.id })));
    // gekozen tarief verhuist mee, tenzij het nieuwe project een eigen standaardtarief heeft of het tarief niet bij dat project kan
    const np = list_('Projects').find(x => x.id == projectId), def = np && np.tariffId && tariffFits_(np.tariffId, projectId);
    delete_('DayTariffs', 'key', list_('DayTariffs').filter(n => keyId_(n.key) == r.id
      && (def || !(n.tariffId == 'none' || n.tariffId == 'default' || tariffFits_(n.tariffId, projectId)))).map(n => n.key));
    return part_('entries', 'expenses', 'rentals', 'dayTariffs');
  });
}

// Startuur van de lopende timer aanpassen vanuit het Timer-scherm (zelfde dag, niet in de toekomst, niet over een andere job)
function setRunningStart_(id, start) {
  return withLock_(() => {
    const E = list_('Entries'), r = E.find(e => e.id == id), s = new Date(start), now = new Date();
    if (!r || r.end) throw new Error('Deze timer loopt niet meer');
    if (isNaN(s)) throw new Error('Ongeldig startuur');
    if (s > now) throw new Error('Het startuur moet in het verleden liggen');
    if (dayOf_(s) != dayOf_(r.start)) throw new Error('Het startuur moet op dezelfde dag blijven');
    const o = E.find(e => e.id != id && e.end && new Date(e.start) < now && new Date(e.end) > s);
    if (o) throw new Error('Dit valt samen met een andere job (tot ' + Utilities.formatDate(new Date(o.end), Session.getScriptTimeZone(), 'HH:mm') + '). Kies een later startuur.');
    update_('Entries', 'id', [id], { start: s });
    return part_('entries');
  });
}

// na Start op de achtergrond: de kilometers naar de locatie opzoeken en invullen
function fillKm_(id) {
  const e = list_('Entries').find(e => e.id == id);
  if (e && e.carpool == PICKUP_) return null;  // opgehaald: geen km
  const dest = e && (e.carpool || e.location);
  if (!e || e.km !== '' || !dest) return null;
  const km = tripKm_(dest);  // Google Maps, buiten het slot zodat andere acties niet moeten wachten
  if (km === '') return null;
  return withLock_(() => {
    T__ = {};
    const x = list_('Entries').find(x => x.id == id);
    if (x && x.km === '' && x.location == e.location && (x.carpool || '') == (e.carpool || '')) update_('Entries', 'id', [id], { km });
    return part_('entries');
  });
}

function stopTimer_(at) {
  return withLock_(() => {
    const running = list_('Entries').find(e => e.start && !e.end);
    if (!running) throw new Error('Er loopt geen timer');
    const end = when_(at), s = new Date(running.start);
    update_('Entries', 'id', [running.id], { end: end < s ? new Date() : end });
    // vanaf nu begint de Timer met lege onkosten en verhuur
    props_().setProperty('timerReset', new Date().toISOString());
    return part_('entries', 'since');
  });
}

// Job achteraf toevoegen (vanuit de Kalender). p = {projectId, start, end (ISO), location, km ('' = automatisch), note}
function addEntry_(p) {
  p = p || {};
  const projectId = String(p.projectId || ''), loc = String(p.location || '').trim(), note = String(p.note || '').trim();
  const s = new Date(p.start), en = new Date(p.end);
  if (isNaN(s) || isNaN(en)) throw new Error('Ongeldig begin- of einduur');
  if (en <= s) throw new Error('Het einde moet na het begin liggen');
  if (en - s > 24 * 3600000) throw new Error('Een job duurt hoogstens 24 uur');
  if (note.length > 2000) throw new Error('De notitie mag hoogstens 2000 tekens lang zijn');
  const kIn = String(p.km == null ? '' : p.km).trim().replace(',', '.');
  if (kIn !== '' && !(Number(kIn) >= 0)) throw new Error('Geef een geldig aantal km in');
  const km = kIn !== '' ? Math.round(Number(kIn) * 10) / 10 : tripKm_(loc);  // Google Maps buiten het slot
  return withLock_(() => {
    if (!list_('Projects').some(x => x.id == projectId)) throw new Error('Kies een project');
    const id = uid_();
    insert_('Entries', { id, projectId, start: s, end: en, location: loc, invoiced: false, km });
    if (note) insert_('Notes', { key: dayOf_(s) + '|' + projectId + '|' + id, note });
    return { data: part_('entries', 'notes'), id };
  });
}

// ---------- onkosten en bonnetjes ----------
let F__ = null;
function folder_() {
  if (F__) return F__;
  const name = FOLDER + (demoOn_() ? ' (demo)' : ''), key = 'folderId' + (demoOn_() ? 'Demo' : '');
  const id = props_().getProperty(key);  // onthouden map: veel sneller dan zoeken op naam
  if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return F__ = f; } catch (e) {} }
  const it = DriveApp.getFoldersByName(name);
  F__ = it.hasNext() ? it.next() : DriveApp.createFolder(name);
  props_().setProperty(key, F__.getId());
  return F__;
}

// Bonnetje naar de prullenbak van Google Drive (30 dagen terug te halen)
function trashReceipt_(fileId) {
  if (!fileId) return;
  try { DriveApp.getFileById(fileId).setTrashed(true); } catch (e) {}
}

function addExpense_(projectId, amount, description, file) {
  return withLock_(() => {
    if (!projectId) throw new Error('Kies eerst een project');
    const a = Number(amount);
    if (!(a > 0)) throw new Error('Geef een bedrag in');
    let receiptId = '';
    if (file) {
      const blob = Utilities.newBlob(Utilities.base64Decode(file.data), file.type, file.name);
      receiptId = folder_().createFile(blob).getId();
    }
    insert_('Expenses', { id: uid_(), projectId, date: new Date(), amount: a, description: description || '', receiptId, invoiced: false, entryId: activeEntry_(projectId) });
    return part_('expenses');
  });
}

// Onkost aanpassen vanuit het overzicht; c.file vervangt het bonnetje, c.removeReceipt gooit het weg
function updateExpense_(id, c) {
  return withLock_(() => {
    const x = list_('Expenses').find(x => x.id == id);
    if (!x) throw new Error('Onkost niet gevonden');
    const a = Number(c.amount);
    if (!(a > 0)) throw new Error('Geef een bedrag in');
    const ch = { amount: a, description: String(c.description || '').trim(), invoiced: !!c.invoiced };
    if (c.projectId) ch.projectId = c.projectId;
    if (/^\d{4}-\d{2}-\d{2}$/.test(c.date || '')) {
      const [y, m, d] = c.date.split('-').map(Number), nd = new Date(x.date || new Date());
      nd.setFullYear(y, m - 1, d);  // uur van de oorspronkelijke onkost behouden
      ch.date = nd;
    }
    if (c.removeReceipt || c.file) { trashReceipt_(x.receiptId); ch.receiptId = ''; }
    if (c.file) {
      const blob = Utilities.newBlob(Utilities.base64Decode(c.file.data), c.file.type, c.file.name);
      ch.receiptId = folder_().createFile(blob).getId();
    }
    update_('Expenses', 'id', [id], ch);
    return part_('expenses');
  });
}

function deleteExpense_(id) {
  return deleteItems_([], [id]);
}

// Foto van een bonnetje tonen zonder te downloaden
function getReceipt_(fileId) {
  const blob = DriveApp.getFileById(fileId).getBlob();
  return 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes());
}

// ---------- locatie ----------
// Zet de GPS-coördinaten van je telefoon om in straat en gemeente
function placeFromCoords_(lat, lng) {
  const r = Maps.newGeocoder().setLanguage('nl').reverseGeocode(lat, lng);
  if (!r.results || !r.results.length) return lat.toFixed(5) + ', ' + lng.toFixed(5);
  const comps = r.results[0].address_components;
  const get = t => (comps.find(c => c.types.includes(t)) || {}).long_name;
  const street = [get('route'), get('street_number')].filter(Boolean).join(' ');
  const town = get('locality') || get('postal_town') || get('administrative_area_level_2');
  return [street, town].filter(Boolean).join(', ') || r.results[0].formatted_address;
}

// ---------- kilometers ----------
// ---------- dagvergoedingen ----------
// Eén dag aanpassen. mode: auto (geen eigen keuze), be, abroad of no (niet meetellen)
function saveAllowance_(day, a) {
  return withLock_(() => {
    day = String(day || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error('Ongeldige dag');
    const mode = a && a.mode;
    if (!['auto', 'be', 'abroad', 'no'].includes(mode)) throw new Error('Ongeldige keuze');
    const rate = String(a.rate == null ? '' : a.rate).trim() === '' ? '' : price_(a.rate);
    const row = { day: "'" + day, mode, country: String(a.country || '').trim(), rate, note: String(a.note || '').trim(),  // ' = als tekst bewaren, niet als datum
      cat: ['2', '1L', '2L', 'L'].includes(String(a.cat || '')) ? "'" + a.cat : '' };  // buitenland: leeg = categorie 1, 2 = categorie 2, L = plus overnachting
    const t = table_('Allowances');
    const old = t.rows.filter(r => String(r.obj.day).replace(/^'/, '') == day).map(r => r.row).sort((x, y) => y - x);
    old.forEach(r => t.s.deleteRow(r)); delete T__['Allowances'];
    if (mode != 'auto' || row.note || row.rate !== '' || row.cat) insert_('Allowances', row);
    return getData_();
  });
}
// In welk land ligt een locatie? {locatie: {code: 'FR', name: 'Frankrijk'} of null}. Onthouden voor 6 uur.
function locCountries_(locs) {
  const cache = CacheService.getUserCache(), out = {};
  (Array.isArray(locs) ? locs : []).slice(0, 60).forEach(l => {
    l = String(l || '').trim(); if (!l) return;
    const key = 'cc_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, l));
    let v = cache.get(key);
    if (v == null) {
      try {
        const r = Maps.newGeocoder().setLanguage('nl').setRegion('be').geocode(l).results[0];
        const c = r && r.address_components.find(a => a.types.includes('country'));
        v = c ? c.short_name + '|' + c.long_name : '';
      } catch (e) { v = ''; }
      cache.put(key, v, 21600);
    }
    out[l] = v ? { code: v.split('|')[0], name: v.split('|')[1] } : null;
  });
  return out;
}

// Maand goedkeuren (of de goedkeuring intrekken). Bewaard als rij met de maand (jjjj-mm) als sleutel.
function approveMonth_(ym, on, total) {
  return withLock_(() => {
    ym = String(ym || '');
    if (!/^\d{4}-\d{2}$/.test(ym)) throw new Error('Ongeldige maand');
    const t = table_('Allowances');
    t.rows.filter(r => String(r.obj.day).replace(/^'/, '') == ym).map(r => r.row).sort((x, y) => y - x).forEach(r => t.s.deleteRow(r)); delete T__['Allowances'];
    const tot = Math.round(Number(total) * 100) / 100;
    if (on) insert_('Allowances', { day: "'" + ym, mode: 'approved', country: '', rate: tot >= 0 ? tot : '', note: new Date().toISOString() });
    return getData_();
  });
}

// Goedgekeurde maand als uitbetaald markeren (on = true) of terug op "te betalen" zetten
function setPaid_(ym, on) {
  return withLock_(() => {
    ym = String(ym || '');
    if (!/^\d{4}-\d{2}$/.test(ym)) throw new Error('Ongeldige maand');
    const t = table_('Allowances'), col = t.head.indexOf('paid') + 1;
    const r = t.rows.find(x => String(x.obj.day).replace(/^'/, '') == ym && x.obj.mode == 'approved');
    if (!r) throw new Error('Keur de maand eerst goed');
    t.s.getRange(r.row, col).setValue(on ? "'" + new Date().toISOString() : ''); delete T__['Allowances'];
    return getData_();
  });
}
function saveDvInfo_(name, company) {
  props_().setProperty('dvName', String(name || '').trim());
  props_().setProperty('dvCompany', String(company || '').trim());
  return getData_();
}

// PointSource-logo (zwart, transparante achtergrond) voor bovenaan de PDF
const LOGO_PNG = 'data:image/png;base64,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';

// Nette PDF van een goedgekeurde maand, bewaard in Google Drive
function makeDvPdf_(p) {
  const e = v => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const eur = a => '€ ' + Number(a || 0).toFixed(2).replace('.', ',');
  const rows = (p && Array.isArray(p.rows) ? p.rows : []);
  const who = [props_().getProperty('dvName'), props_().getProperty('dvCompany')].filter(Boolean).map(e).join(' · ');
  const th = 'style="text-align:left;border-bottom:2px solid #2a2e33;padding:6px 6px;font-size:10pt"';
  const td = 'style="border-bottom:1px solid #dcdfe3;padding:6px 6px;font-size:10pt;vertical-align:top;overflow-wrap:break-word;word-break:break-word"';  // lange straatnamen afbreken i.p.v. over de volgende kolom
  const tdn = 'style="border-bottom:1px solid #dcdfe3;padding:6px 6px;font-size:10pt;vertical-align:top;white-space:nowrap"';  // datum en uren nooit op twee regels
  const tdr = 'style="border-bottom:1px solid #dcdfe3;padding:6px 6px;font-size:10pt;vertical-align:top;text-align:right;white-space:nowrap"';
  // klant en project per regel, zodat ze naast elkaar blijven staan als er meer dan één op een dag is
  const lines = (r, i) => (Array.isArray(r.pairs) ? r.pairs : []).map(x => e(x[i])).join('<br>');
  // één blok per groep (België, Buitenland) met een eigen totaal
  const section = (title, rs, n, amt) => !rs.length ? '' : `
    <div style="font-size:13pt;font-weight:bold;margin:18px 0 6px">${title}</div>
    <table style="width:100%;border-collapse:collapse;table-layout:fixed">
      <colgroup><col style="width:14%"><col style="width:11%"><col style="width:19%"><col style="width:19%"><col style="width:14%"><col style="width:12%"><col style="width:11%"></colgroup>
      <tr><th ${th}>Datum</th><th ${th}>Uren</th><th ${th}>Klant</th><th ${th}>Project</th><th ${th}>Locatie</th><th ${th}>Land</th>
          <th style="text-align:right;border-bottom:2px solid #2a2e33;padding:6px;font-size:10pt">Bedrag</th></tr>
      ${rs.map(r => `<tr><td ${tdn}>${e(r.date)}</td><td ${tdn}>${e(r.hours)}</td><td ${td}>${lines(r, 0)}</td><td ${td}>${lines(r, 1)}</td>
        <td ${td}>${e(r.locs)}</td><td ${td}>${e(r.land)}${r.note ? `<br><span style="color:#5d636b;font-size:9pt">${e(r.note)}</span>` : ''}</td>
        <td ${tdr}>${eur(r.amt)}</td></tr>`).join('')}
      <tr><td colspan="6" style="padding:7px 6px;font-size:10.5pt;font-weight:bold;background:#f1f2f4">Totaal ${title}: ${n} ${n == 1 ? 'dag' : 'dagen'}</td>
          <td style="padding:7px 6px;font-size:10.5pt;font-weight:bold;text-align:right;background:#f1f2f4;white-space:nowrap">${eur(amt)}</td></tr>
    </table>`;
  const docTitle = 'Dagvergoedingen ' + String(p.label || p.ym || '');
  const html = `<html><head><meta charset="utf-8"><title>${e(docTitle)}</title></head><body style="font-family:Arial,Helvetica,sans-serif;color:#1c1f23">
    <table style="width:100%;border-collapse:collapse;margin-bottom:16px"><tr>
      <td style="border-left:8px solid #e8590c;padding-left:12px;vertical-align:middle">
        <div style="font-size:20pt;font-weight:bold">Dagvergoedingen ${e(p.label)}</div>
        ${who ? `<div style="font-size:11pt;margin-top:4px">${who}</div>` : ''}
        <div style="font-size:9pt;color:#5d636b;margin-top:4px">${p.preview ? 'Voorbeeld, nog niet goedgekeurd' : 'Goedgekeurd op ' + e(p.approved)}</div>
      </td>
      <td style="text-align:right;vertical-align:middle;width:150px"><img src="${LOGO_PNG}" width="140" height="85" alt="PointSource"></td>
    </tr></table>
    ${section('België', rows.filter(r => r.group == 'be'), p.be, p.beAmt)}
    ${section('Buitenland', rows.filter(r => r.group == 'ab'), p.ab, p.abAmt)}
    <table style="width:100%;border-collapse:collapse;margin-top:18px;font-size:12pt"><tr>
      <td style="padding:8px 6px;font-weight:bold;border-top:3px solid #2a2e33">Totaal dagvergoedingen ${e(p.label)}</td>
      <td style="padding:8px 6px;text-align:right;font-weight:bold;border-top:3px solid #2a2e33;white-space:nowrap">${eur(p.tot)}</td></tr></table>
    ${p.skipped ? `<p style="font-size:9pt;color:#5d636b;margin-top:12px">${e(p.skipped)}</p>` : ''}
    <p style="font-size:8pt;color:#5d636b;margin-top:24px">${p.foot ? e(String(p.foot).slice(0, 600)) : `Forfaitaire dagvergoeding binnenlandse dienstreizen (minstens 6 uur): € 21,64 per dag sinds 1 maart 2026,
      € 22,08 per dag sinds 1 september 2026. Buitenland: bedrag uit de landenlijst (categorie 1, sinds 1 augustus 2025) of het algemeen forfait van € 37,18 per dag.`} Gemaakt met Roadbook.</p>
  </body></html>`;
  const name = dvPdfName_(p.ym);
  const pdf = Utilities.newBlob(html, 'text/html', docTitle + '.html').getAs('application/pdf').setName(name);
  if (p.preview) return { data: Utilities.base64Encode(pdf.getBytes()) };  // voorbeeld: niets bewaren
  const fname = 'Roadbook dagvergoedingen' + (demoOn_() ? ' (demo)' : '');
  const it = DriveApp.getFoldersByName(fname), folder = it.hasNext() ? it.next() : DriveApp.createFolder(fname);
  const id = folder.createFile(pdf).getId();
  // PDF onthouden bij de goedgekeurde maand, zodat hij altijd terug te vinden is
  const t = table_('Allowances'), col = t.head.indexOf('country') + 1;
  t.rows.filter(r => String(r.obj.day).replace(/^'/, '') == String(p.ym) && r.obj.mode == 'approved').forEach(r => t.s.getRange(r.row, col).setValue(id)); delete T__['Allowances'];
  return { id, name };
}

// Rekening voor de QR-code van de overschrijving. IBAN wordt gecontroleerd (controlegetal).
function saveDvBank_(payee, iban, bic) {
  payee = String(payee || '').trim();
  iban = String(iban || '').replace(/\s/g, '').toUpperCase();
  bic = String(bic || '').replace(/\s/g, '').toUpperCase();
  if (iban) {
    const r = (iban.slice(4) + iban.slice(0, 4)).replace(/[A-Z]/g, c => c.charCodeAt(0) - 55);
    let m = 0; for (const ch of r) m = (m * 10 + Number(ch)) % 97;
    if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(iban) || m !== 1) throw new Error('Dit rekeningnummer klopt niet. Kijk het nog eens na.');
    if (!payee) throw new Error('Vul ook de naam van de rekeninghouder in');
  }
  if (payee.length > 70) throw new Error('De naam mag hoogstens 70 tekens lang zijn');
  if (bic && !/^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(bic)) throw new Error('Deze BIC klopt niet');
  props_().setProperty('dvPayee', payee); props_().setProperty('dvIban', iban); props_().setProperty('dvBic', bic);
  return getData_();
}

// ---------- Dropbox: de PDF van een goedgekeurde maand in een vaste map zetten ----------
// Koppelen gaat met de PKCE-methode van Dropbox: alleen de App key is nodig, er wordt geen wachtwoord of geheim bewaard.
// Wat bewaard wordt (enkel in jouw eigen scripteigenschappen): de App key, de map en een vernieuwingssleutel van Dropbox.
const DBX_AUTH_ = 'https://www.dropbox.com/oauth2/authorize', DBX_TOKEN_ = 'https://api.dropboxapi.com/oauth2/token';
const dbxDoneKey_ = () => 'dbxDone' + (demoOn_() ? 'Demo' : '');
function dbxDone_() { try { return JSON.parse(props_().getProperty(dbxDoneKey_()) || '{}'); } catch (e) { return {}; } }
function dbxFolder_(f) {
  f = String(f || '').trim().replace(/\\/g, '/').replace(/\/{2,}/g, '/').replace(/\/+$/, '');
  if (f && f[0] != '/') f = '/' + f;
  if (/[:?*"<>|]/.test(f)) throw new Error('Deze tekens mogen niet in een mapnaam: : ? * " < > |');
  return f;
}
function saveDbx_(key, folder) {
  key = String(key || '').trim(); folder = dbxFolder_(folder);
  if (key && !/^[a-z0-9]{8,32}$/i.test(key)) throw new Error('Deze App key ziet er niet juist uit');
  if (key != (props_().getProperty('dbxKey') || '')) dbxForget_();  // andere app: opnieuw koppelen
  props_().setProperty('dbxKey', key); props_().setProperty('dbxFolder', folder);
  return getData_();
}
function setDbxAuto_(on) { props_().setProperty('dbxAuto', on ? '1' : '0'); return getData_(); }
function dbxForget_() { ['dbxRefresh', 'dbxAt', 'dbxAtExp', 'dbxWho', 'dbxVerifier', 'dbxRoot'].forEach(k => props_().deleteProperty(k)); }
// Stap 1: de link naar Dropbox om toegang te geven
function dbxStart_() {
  const key = props_().getProperty('dbxKey');
  if (!key) throw new Error('Vul eerst de App key in en sla op');
  const verifier = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  const challenge = Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, verifier)).replace(/=+$/, '');
  props_().setProperty('dbxVerifier', verifier);
  return DBX_AUTH_ + '?client_id=' + encodeURIComponent(key) + '&response_type=code&token_access_type=offline'
    + '&code_challenge=' + challenge + '&code_challenge_method=S256';
}
function dbxPost_(url, form) {
  const r = UrlFetchApp.fetch(url, { method: 'post', payload: form, muteHttpExceptions: true });
  let j = {}; try { j = JSON.parse(r.getContentText()); } catch (e) {}
  return { code: r.getResponseCode(), j };
}
// Stap 2: de code die Dropbox toont, inwisselen voor een blijvende koppeling
function dbxConnect_(code) {
  code = String(code || '').trim();
  const key = props_().getProperty('dbxKey'), verifier = props_().getProperty('dbxVerifier');
  if (!code) throw new Error('Plak de code die Dropbox toont');
  if (!key || !verifier) throw new Error('Klik eerst op Koppelen');
  const r = dbxPost_(DBX_TOKEN_, { code, grant_type: 'authorization_code', code_verifier: verifier, client_id: key });
  if (r.code != 200 || !r.j.refresh_token) throw new Error('Dropbox aanvaardde de code niet' + (r.j.error_description ? ' (' + r.j.error_description + ')' : '') + '. Klik opnieuw op Koppelen en probeer met een nieuwe code.');
  props_().setProperty('dbxRefresh', r.j.refresh_token);
  props_().setProperty('dbxAt', r.j.access_token); props_().setProperty('dbxAtExp', String(Date.now() + (Number(r.j.expires_in) || 3600) * 1000));
  props_().deleteProperty('dbxVerifier'); props_().deleteProperty('dbxRoot');
  try {
    const a = UrlFetchApp.fetch('https://api.dropboxapi.com/2/users/get_current_account', { method: 'post', contentType: 'application/json', payload: 'null', headers: { Authorization: 'Bearer ' + r.j.access_token }, muteHttpExceptions: true });
    const j = JSON.parse(a.getContentText());
    props_().setProperty('dbxWho', [j.name && j.name.display_name, j.email].filter(Boolean).join(' · '));
  } catch (e) {}
  return getData_();
}
function dbxUnlink_() {
  const at = props_().getProperty('dbxAt');
  if (at) try { UrlFetchApp.fetch('https://api.dropboxapi.com/2/auth/token/revoke', { method: 'post', headers: { Authorization: 'Bearer ' + at }, muteHttpExceptions: true }); } catch (e) {}
  dbxForget_();
  return getData_();
}
// geldige toegangssleutel (Dropbox geeft er telkens een voor ongeveer 4 uur)
function dbxToken_() {
  const p = props_(), at = p.getProperty('dbxAt'), exp = Number(p.getProperty('dbxAtExp') || 0);
  if (at && exp > Date.now() + 60000) return at;
  const rt = p.getProperty('dbxRefresh');
  if (!rt) throw new Error('Dropbox is nog niet gekoppeld. Dat doe je in Settings.');
  const r = dbxPost_(DBX_TOKEN_, { grant_type: 'refresh_token', refresh_token: rt, client_id: p.getProperty('dbxKey') });
  if (r.code != 200 || !r.j.access_token) {
    if (r.j.error == 'invalid_grant') { dbxForget_(); throw new Error('De koppeling met Dropbox is niet meer geldig. Koppel opnieuw in Settings.'); }
    throw new Error('Dropbox is even niet bereikbaar. Probeer het straks opnieuw.');
  }
  p.setProperty('dbxAt', r.j.access_token); p.setProperty('dbxAtExp', String(Date.now() + (Number(r.j.expires_in) || 3600) * 1000));
  return r.j.access_token;
}
// Bij een Dropbox-teamaccount zit je persoonlijke deel los van de teamruimte. De API kijkt standaard enkel naar het
// persoonlijke deel; met deze kop werken alle paden vanaf de teamroot, zodat ook teammappen zichtbaar zijn.
function dbxRootHdr_(tok) {
  const p = props_();
  let id = p.getProperty('dbxRoot');
  if (id == null) {
    id = 'none';
    try {
      const a = UrlFetchApp.fetch('https://api.dropboxapi.com/2/users/get_current_account', { method: 'post', contentType: 'application/json', payload: 'null', headers: { Authorization: 'Bearer ' + tok }, muteHttpExceptions: true });
      if (a.getResponseCode() != 200) return {};
      const ri = JSON.parse(a.getContentText()).root_info || {};
      if (ri.root_namespace_id && ri.root_namespace_id != ri.home_namespace_id) id = String(ri.root_namespace_id);
    } catch (e) { return {}; }
    p.setProperty('dbxRoot', id);
  }
  return id == 'none' ? {} : { 'Dropbox-API-Path-Root': JSON.stringify({ '.tag': 'root', root: id }) };
}
// Mappen in Dropbox (voor de mappenkiezer in Settings). Vraagt de toestemming files.metadata.read.
function dbxApi_(ep, body) {
  const tok = dbxToken_();
  const r = UrlFetchApp.fetch('https://api.dropboxapi.com/2/' + ep, { method: 'post', contentType: 'application/json',
    headers: Object.assign({ Authorization: 'Bearer ' + tok }, dbxRootHdr_(tok)), payload: JSON.stringify(body), muteHttpExceptions: true });
  const t = r.getContentText(); let j = {}; try { j = JSON.parse(t); } catch (e) {}
  if (r.getResponseCode() == 200) return j;
  if (/missing_scope|required scope/.test(t)) { const sc = (t.match(/required_scope\W+([\w.]+)/) || [])[1] || (/create_folder/.test(ep) ? 'files.content.write' : 'files.metadata.read');
    throw new Error('Je Dropbox-app mist de toestemming ' + sc + '. Vink die op dropbox.com/developers/apps bij Permissions aan, klik op Submit en koppel Dropbox daarna opnieuw in Settings.'); }
  if (/not_found/.test(t)) throw new Error('Deze map bestaat niet (meer) in Dropbox.');
  if (/conflict/.test(t)) throw new Error('Er bestaat al een map met die naam.');
  throw new Error('Dropbox gaf een fout (' + r.getResponseCode() + (j.error_summary ? ': ' + j.error_summary : typeof t == 'string' && t && !/^\s*[{<]/.test(t) ? ': ' + t.slice(0, 160) : '') + ').');
}
function dbxFolders_(path) {
  path = dbxFolder_(path);
  let j = dbxApi_('files/list_folder', { path, include_deleted: false, limit: 500 }), out = [];
  for (let n = 0; ; n++) {
    out = out.concat((j.entries || []).filter(e => e['.tag'] == 'folder').map(e => ({ name: e.name, path: e.path_display })));
    if (!j.has_more || n > 4) break;
    j = dbxApi_('files/list_folder/continue', { cursor: j.cursor });
  }
  return { path, folders: out.sort((a, b) => a.name.localeCompare(b.name, 'nl', { sensitivity: 'base' })) };
}
function dbxMkdir_(path) {
  path = dbxFolder_(path);
  if (!path) throw new Error('Geef de map een naam');
  const j = dbxApi_('files/create_folder_v2', { path, autorename: false });
  return { path: j.metadata ? j.metadata.path_display : path };
}
// De PDF van een goedgekeurde maand naar Dropbox. Een vorige versie van dezelfde maand wordt vervangen.
// Bestandsnaam van de PDF: 'Dagvergoedingen 2026-11 november.pdf' (sorteert op datum, maand voluit erachter)
const MAANDEN_ = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
function dvPdfName_(ym) {
  ym = String(ym || '');
  const m = MAANDEN_[Number(ym.slice(5, 7)) - 1];
  return 'Dagvergoedingen ' + ym + (m ? ' ' + m : '') + (demoOn_() ? ' (demo)' : '') + '.pdf';
}
function exportDvPdf_(ym) {
  ym = String(ym || '');
  if (!/^\d{4}-\d{2}$/.test(ym)) throw new Error('Ongeldige maand');
  const ap = list_('Allowances').find(a => String(a.day).replace(/^'/, '') == ym && a.mode == 'approved');
  if (!ap) throw new Error('Keur de maand eerst goed');
  if (!ap.country) throw new Error('Er is nog geen PDF voor deze maand');
  const folder = (props_().getProperty('dbxFolder') || '').replace(/\{jaar\}/gi, ym.slice(0, 4)).replace(/\{maand\}/gi, ym.slice(5));
  if (!folder) throw new Error('Kies eerst in Settings de map in Dropbox');
  const tok = dbxToken_();
  const blob = DriveApp.getFileById(ap.country).getBlob();
  const path = folder + '/' + dvPdfName_(ym);
  // Dropbox wil deze kop in gewone ASCII: andere tekens (é, ë…) als \\uXXXX
  const arg = JSON.stringify({ path, mode: 'overwrite', autorename: false, mute: false })
    .replace(/[\u007f-￿]/g, ch => '\\u' + ('000' + ch.charCodeAt(0).toString(16)).slice(-4));
  const r = UrlFetchApp.fetch('https://content.dropboxapi.com/2/files/upload', {
    method: 'post', contentType: 'application/octet-stream', payload: blob.getBytes(), muteHttpExceptions: true,
    headers: Object.assign({ Authorization: 'Bearer ' + tok, 'Dropbox-API-Arg': arg }, dbxRootHdr_(tok)) });
  const code = r.getResponseCode(), txt = r.getContentText();
  if (code != 200) {
    if (/missing_scope/.test(txt)) throw new Error('De Dropbox-app mag nog geen bestanden schrijven. Zet files.content.write aan bij Permissions en koppel opnieuw.');
    if (/insufficient_space/.test(txt)) throw new Error('Je Dropbox is vol');
    if (/malformed_path|disallowed_name/.test(txt)) throw new Error('Deze map kan Dropbox niet gebruiken. Pas de map aan in Settings.');
    if (code == 401) { props_().deleteProperty('dbxAt'); throw new Error('Dropbox vroeg om opnieuw aan te melden. Probeer nog eens, of koppel opnieuw in Settings.'); }
    throw new Error('Exporteren naar Dropbox lukte niet (' + code + ')');
  }
  let shown = path; try { shown = JSON.parse(txt).path_display || path; } catch (e) {}
  const done = dbxDone_(); done[ym] = { at: new Date().toISOString(), path: shown };
  props_().setProperty(dbxDoneKey_(), JSON.stringify(done));
  return getData_();
}

// ---------- tarieven ----------
function saveTariff_(t) {
  t = t || {};
  const name = text_(t.name, 'Geef het tarief een naam');
  const kind = t.kind == 'fixed' || t.kind == 'total' ? t.kind : 'day';
  const n = (v, msg, min) => { const x = Number(String(v == null ? '' : v).replace(',', '.')); if (!isFinite(x) || x < (min || 0)) throw new Error(msg); return x; };
  const row = { name, kind, price: n(t.price, 'Geef een geldige prijs in'),
    hours: kind == 'day' ? n(t.hours, 'Geef het aantal inbegrepen uren in', 0.25) : '',
    ot: kind == 'day' ? n(t.ot, 'Geef een geldige prijs per overuur in') : '',
    grace: kind == 'day' ? Math.min(59, Math.round(n(t.grace == '' || t.grace == null ? 20 : t.grace, 'Geef het aantal minuten in'))) : '',
    color: /^#[0-9a-f]{6}$/i.test(t.color || '') ? t.color : '#e8590c',
    clientId: t.clientId && list_('Clients').some(x => x.id == t.clientId) ? t.clientId : '',
    km: String(t.km == null ? '' : t.km).trim() === '' ? '' : n(t.km, 'Geef een geldige prijs per km in') };
  return withLock_(() => {
    const cur = t.id && list_('Tariffs').find(x => x.id == t.id), id = cur ? cur.id : uid_();
    const pid = t.projectId === undefined ? (cur ? cur.projectId : '') : t.projectId, P = list_('Projects'), p = pid && P.find(x => x.id == pid);
    if (pid && !p) throw new Error('Dit project bestaat niet meer');
    if (kind == 'total' && !p) throw new Error('Kies het project waarvoor deze totaalprijs geldt');
    row.projectId = p ? p.id : '';
    if (p) row.clientId = p.clientId;
    if (cur) update_('Tariffs', 'id', [id], row);
    else insert_('Tariffs', Object.assign({ id }, row));
    if (p) {
      // andere projecten kunnen dit tarief niet meer als standaard hebben
      update_('Projects', 'id', P.filter(x => x.tariffId == id && x.id != p.id).map(x => x.id), { tariffId: '' });
      if (t.def === true) update_('Projects', 'id', [p.id], { tariffId: id });
      else if (t.def === false && p.tariffId == id) update_('Projects', 'id', [p.id], { tariffId: '' });
    }
    return part_('tariffs', 'projects');
  });
}
function deleteTariff_(id) {
  return withLock_(() => {
    delete_('Tariffs', 'id', [id]);
    update_('Projects', 'tariffId', [id], { tariffId: '' });  // projecten met dit standaardtarief: geen standaard meer
    delete_('DayTariffs', 'tariffId', [id]);
    return part_('tariffs', 'projects', 'dayTariffs');
  });
}
function tariffFits_(tariffId, projectId) {
  const t = list_('Tariffs').find(x => x.id == tariffId), p = list_('Projects').find(x => x.id == projectId);
  return !!t && (t.projectId ? t.projectId == projectId : !t.clientId || (p && p.clientId == t.clientId));
}
// tarief van één dagkaart: '' = het standaardtarief van het project volgen, 'none' = geen tarief, anders een tarief-id
// ---------- dagkaarten: één per job ----------
// Sleutel van een kaart: dag|project|job-id (oude notities en tarieven hebben nog dag|project)
const dayOf_ = d => Utilities.formatDate(new Date(d), Session.getScriptTimeZone(), 'yyyy-MM-dd');
const keyId_ = k => String(k).split('|')[2] || '';
const keyDP_ = k => String(k).split('|').slice(0, 2).join('|');
function isFirst_(e) {
  const d = dayOf_(e.start);
  return !list_('Entries').some(x => x.id != e.id && x.projectId == e.projectId && dayOf_(x.start) == d &&
    (new Date(x.start) < new Date(e.start) || (+new Date(x.start) == +new Date(e.start) && x.id < e.id)));
}
// alle sleutels waaronder iets van deze kaart kan staan
function cardKeys_(name, key) {
  const id = keyId_(key);
  const K = list_(name).map(n => String(n.key)).filter(k => id ? keyId_(k) == id : k == key);
  const e = id && list_('Entries').find(x => x.id == id);
  if (name == 'Notes' && e && isFirst_(e)) K.push(dayOf_(e.start) + '|' + e.projectId);
  return K;
}
// de job waar een nieuwe onkost of verhuur bij hoort: de lopende, anders de volgende ('next')
function activeEntry_(projectId) {
  const r = list_('Entries').find(e => e.start && !e.end);
  return r ? (r.projectId == projectId ? r.id : '') : 'next';
}
// Dagkaarten samenvoegen: eerste begin tot laatste einde (pauze inbegrepen), hoogste km
function mergeCards_(ids) {
  return withLock_(() => {
    const E = list_('Entries').filter(e => (ids || []).includes(e.id)).sort((a, b) => new Date(a.start) - new Date(b.start));
    if (E.length < 2 || E.length != ids.length) throw new Error('Kies minstens twee dagkaarten');
    if (E.some(e => !e.end)) throw new Error('Stop eerst de lopende timer');
    const keep = E[0], other = E.slice(1).map(e => e.id), yes = v => v === true || String(v).toLowerCase() == 'true';
    if (E.some(e => e.projectId != keep.projectId || dayOf_(e.start) != dayOf_(keep.start))) throw new Error('Samenvoegen kan alleen met hetzelfde project op dezelfde dag');
    if (E.some(e => yes(e.invoiced) != yes(keep.invoiced))) throw new Error('Zet de kaarten eerst op dezelfde status');
    const kms = E.map(e => parseFloat(e.km)).filter(k => !isNaN(k)), key = dayOf_(keep.start) + '|' + keep.projectId + '|' + keep.id;
    const N = list_('Notes'), T = list_('DayTariffs'), notes = [];
    E.forEach(e => {
      const n = N.find(n => keyId_(n.key) == e.id) || (isFirst_(e) && N.find(n => n.key == keyDP_(key)));
      if (n && n.note && !notes.includes(n.note)) notes.push(n.note);
    });
    const t = E.map(e => T.find(t => keyId_(t.key) == e.id)).find(Boolean);
    const nk = E.reduce((L, e) => L.concat(cardKeys_('Notes', '||' + e.id)), []), tk = E.reduce((L, e) => L.concat(cardKeys_('DayTariffs', '||' + e.id)), []);
    ['Expenses', 'Rentals'].forEach(s => update_(s, 'entryId', other, { entryId: keep.id }));
    update_('Entries', 'id', [keep.id], { end: new Date(Math.max(...E.map(e => +new Date(e.end)))), km: kms.length ? Math.max(...kms) : '',
      location: [...new Set(E.map(e => String(e.location || '').trim()).filter(Boolean))].join(', ') });
    delete_('Entries', 'id', other);
    delete_('Notes', 'key', nk); if (notes.length) insert_('Notes', { key, note: notes.join('\n') });
    delete_('DayTariffs', 'key', tk); if (t) insert_('DayTariffs', { key, tariffId: t.tariffId });
    return part_('entries', 'expenses', 'rentals', 'notes', 'dayTariffs');
  });
}

function setCardTariff_(key, tariffId) {
  key = String(key || ''); tariffId = String(tariffId || '');
  if (!/^\d{4}-\d{2}-\d{2}\|.+/.test(key)) throw new Error('Kies eerst een project');
  if (tariffId && tariffId != 'none' && !tariffFits_(tariffId, key.split('|')[1])) throw new Error('Dit tarief hoort niet bij deze klant of bestaat niet meer');
  return withLock_(() => {
    const id = keyId_(key);
    delete_('DayTariffs', 'key', cardKeys_('DayTariffs', key));
    if (!tariffId && id && list_('DayTariffs').some(t => t.key == keyDP_(key))) tariffId = 'default';  // het oude dagtarief geldt niet voor deze kaart
    if (tariffId) insert_('DayTariffs', { key, tariffId });
    return part_('dayTariffs');
  });
}

// Notitie bij een dagkaart (sleutel = dag|project), ook vanuit het Timer-scherm
function saveNote_(key, note) {
  key = String(key || ''); note = String(note || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}\|.+/.test(key)) throw new Error('Kies eerst een project');
  if (note.length > 2000) throw new Error('De notitie mag hoogstens 2000 tekens lang zijn');
  return withLock_(() => {
    // is de timer intussen naar een ander project verhuisd, dan volgt de notitie de job
    const e = keyId_(key) && list_('Entries').find(x => x.id == keyId_(key));
    if (e) key = dayOf_(e.start) + '|' + e.projectId + '|' + e.id;
    delete_('Notes', 'key', cardKeys_('Notes', key));
    if (note) insert_('Notes', { key, note });
    return part_('notes');
  });
}

function setDvAbroad_(mode) {
  props_().setProperty('dvAbroad', mode == 'flat' ? 'flat' : 'list');
  return getData_();
}

/* Landenlijst buitenland (uit de PDF van het ministerieel besluit, in de pagina uitgelezen).
   Eén lijst per ingangsdatum, zodat oudere maanden hun oude bedragen houden. Rij: [landcode of naam, max. logement, categorie 1, categorie 2]. */
function dvListsIdx_() { try { const a = JSON.parse(props_().getProperty('dvLists') || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
function dvLists_() {
  return dvListsIdx_().map(f => { try { return JSON.parse(props_().getProperty('dvList_' + f) || 'null'); } catch (e) { return null; } }).filter(Boolean);
}
function saveDvList_(list) {
  return withLock_(() => {
    const from = String(list && list.from || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from)) throw new Error('Geen geldige ingangsdatum gevonden in de PDF');
    const n = v => v == null || v === '' ? null : Math.round(Number(v) * 100) / 100;
    const rows = (Array.isArray(list.rows) ? list.rows : []).slice(0, 400).map(r => [String(r[0] || '').slice(0, 60), n(r[1]), n(r[2]), n(r[3])])
      .filter(r => r[0] && r[2] > 0 && r[2] < 10000 && (r[3] == null || r[3] < 10000) && (r[1] == null || r[1] < 10000));
    if (rows.length < 50) throw new Error('Te weinig landen gevonden in de PDF (' + rows.length + ')');
    const v = JSON.stringify({ from, title: String(list.title || '').slice(0, 80), file: String(list.file || '').slice(0, 120), saved: new Date().toISOString(), rows });
    if (v.length > 8500) throw new Error('Landenlijst te groot om te bewaren');
    props_().setProperty('dvList_' + from, v);
    props_().setProperty('dvLists', JSON.stringify(uniq_(dvListsIdx_().concat(from)).sort()));
    return getData_();
  });
}
/* Eigen tarieven België: kind 'day' = forfaitaire dagvergoeding, 'night' = overnachting. Elk tarief geldt vanaf een datum. */
function dvBeRates_() {
  try { const o = JSON.parse(props_().getProperty('dvBeRates') || '{}'); return { day: Array.isArray(o.day) ? o.day : [], night: Array.isArray(o.night) ? o.night : [] }; }
  catch (e) { return { day: [], night: [] }; }
}
function saveBeRate_(kind, from, rate) {
  return withLock_(() => {
    if (!['day', 'night'].includes(kind)) throw new Error('Ongeldige soort');
    from = String(from || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from)) throw new Error('Kies een datum');
    const r = Math.round(Number(String(rate).replace(',', '.')) * 100) / 100;
    if (!(r >= 0 && r < 10000)) throw new Error('Geef een geldig bedrag in');
    const o = dvBeRates_();
    o[kind] = o[kind].filter(x => x[0] != from).concat([[from, r]]).sort((a, b) => String(a[0]).localeCompare(String(b[0]))).slice(-100);
    props_().setProperty('dvBeRates', JSON.stringify(o));
    return getData_();
  });
}
function deleteBeRate_(kind, from) {
  return withLock_(() => {
    const o = dvBeRates_();
    if (o[kind]) o[kind] = o[kind].filter(x => x[0] != String(from || ''));
    props_().setProperty('dvBeRates', JSON.stringify(o));
    return getData_();
  });
}
function deleteDvList_(from) {
  return withLock_(() => {
    from = String(from || '');
    props_().deleteProperty('dvList_' + from);
    props_().setProperty('dvLists', JSON.stringify(dvListsIdx_().filter(f => f != from)));
    return getData_();
  });
}
const uniq_ = a => a.filter((x, i) => a.indexOf(x) == i);

function setDvCap_(on) {
  props_().setProperty('dvCap', on ? '1' : '0');
  return getData_();
}

// ---------- agenda (iCloud: openbare agendalink, .ics) ----------
// De app leest de afspraken van vandaag om klant, project en locatie klaar te zetten. De link blijft op de server.
const icsHttps_ = u => String(u || '').trim().replace(/^webcals?:\/\//i, 'https://');
function icsFetch_(url) {
  const r = UrlFetchApp.fetch(icsHttps_(url), { muteHttpExceptions: true, followRedirects: true });
  const t = r.getContentText();
  if (r.getResponseCode() != 200 || t.indexOf('BEGIN:VCALENDAR') < 0) throw new Error('Deze link geeft geen agenda terug. Kopieer de link van "Openbare agenda" opnieuw.');
  return t;
}
function saveIcs_(url) {
  url = String(url || '').trim();
  if (url && !/^(webcals?|https):\/\/[^\s]+$/i.test(url)) throw new Error('Plak de volledige agendalink (begint met webcal:// of https://)');
  if (url) icsFetch_(url);  // eerst nakijken of de link werkt
  if (url) props_().setProperty('icsUrl', url); else props_().deleteProperty('icsUrl');
  try { CacheService.getUserCache().remove('calDay'); } catch (e) {}
  return part_('icsOn');
}
// ---------- projectbestanden in Dropbox ----------
// Elk project kan een map in Dropbox hebben (pFolders: projectId -> pad). De app toont die bestanden onderaan het
// Timer-scherm. Openen gaat met een tijdelijke link (4 uur geldig); uploaden gaat rechtstreeks van de browser naar
// Dropbox met een tijdelijke uploadlink, zodat grote bestanden niet via de server hoeven.
// per project een lijst mappen, nieuwste eerst (een project dat later opnieuw loopt krijgt een nieuwe datummap)
function pFolders_() {
  let m; try { m = JSON.parse(props_().getProperty('pFolders') || '{}') || {}; } catch (e) { m = {}; }
  Object.keys(m).forEach(k => { m[k] = (Array.isArray(m[k]) ? m[k] : [m[k]]).filter(Boolean); });
  return m;
}
function pfSet_(projectId, path, drop) {
  if (!list_('Projects').some(p => p.id == projectId)) throw new Error('Project niet gevonden');
  path = dbxFolder_(path);
  const m = pFolders_(), L = m[projectId] || [];
  if (!path) delete m[projectId];
  else if (drop) m[projectId] = L.filter(x => x.toLowerCase() != path.toLowerCase());
  else m[projectId] = [path].concat(L.filter(x => x.toLowerCase() != path.toLowerCase())).slice(0, 25);
  if (m[projectId] && !m[projectId].length) delete m[projectId];
  props_().setProperty('pFolders', JSON.stringify(m));
  return part_('pFolders');
}
// hoofdmap voor de projectmappen ("MM_DD Klant - Project"), los van de map voor dagvergoedingen
function pfRoot_(path) {
  path = String(path || '').trim();
  const t = dbxFolder_(path.replace(/\{(jaar|maand)\}/gi, 'x'));  // controle op verboden tekens
  if (path) props_().setProperty('pRoot', dbxFolder_(path)); else props_().deleteProperty('pRoot');
  return part_('pRoot');
}
const pfRootFor_ = day => { const r = props_().getProperty('pRoot') || ''; return r.replace(/\{jaar\}/gi, day.slice(0, 4)).replace(/\{maand\}/gi, day.slice(5, 7)); };
const pfNorm_ = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
// past een map bij de job? De naam begint met MM_DD en bevat het project (2), ook de klant (+1), of enkel woorden uit klant en project (2)
function pfScore_(name, pre, client, project, nr) {
  if (name.indexOf(pre) != 0 || /^\d/.test(name.slice(pre.length))) return 0;
  if (nr && nrOf_(name) == nr) return 5;           // zelfde projectnummer: zeker de juiste map
  if (nrOf_(name) && nr && nrOf_(name) != nr) return 0;  // een ander nummer: een ander project
  const n = pfNorm_(name.slice(pre.length).replace(/#\d+/g, ' ')), pn = pfNorm_(project), cn = pfNorm_(client), all = (cn + ' ' + pn).split(' ');
  if (!n) return 0;
  const has = x => x && (' ' + n + ' ').includes(' ' + x + ' ');
  return (has(pn) || n.split(' ').every(w => all.includes(w)) ? 2 : 0) + (has(cn) ? 1 : 0);
}
// projectmap zoeken: eerst in de hoofdmap (Settings) en naast mappen die al gekoppeld zijn, daarna in heel Dropbox
function pfFind_(day, client, project, nr) {
  nr = +nr || 0;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day || '')) throw new Error('Geen datum');
  const root = pfRootFor_(day), pre = day.slice(5, 7) + '_' + day.slice(8, 10);
  const name = pre + (nr ? ' #' + nr : '') + ' ' + [client, project].filter(Boolean).join(' - ');
  const pick = L => { const b = L.map(f => [f, pfScore_(f.name, pre, client, project, nr)]).filter(x => x[1] >= 2).sort((a, b) => b[1] - a[1])[0]; return b ? b[0].path : ''; };
  const near = [].concat(...Object.values(pFolders_())).map(p => p.replace(/\/[^/]*$/, '')).reverse();
  let missing = false;
  for (const dir of uniq_([root].concat(near).filter(Boolean)).slice(0, 4)) {
    let L; try { L = dbxFolders_(dir).folders; } catch (e) { if (!/bestaat niet/.test(e.message)) throw e; if (dir == root) missing = true; continue; }
    const path = pick(L); if (path) return { root, path, name };
  }
  const seen = {}, other = p => (p.match(/\/((?:19|20)\d\d)(?=\/)/g) || []).some(y => y.slice(1) != day.slice(0, 4));  // niet de map van een ander jaar
  for (const q of uniq_([nr ? '#' + nr : '', pre, project, client].map(x => String(x || '').trim()).filter(Boolean))) {
    const r = dbxApi_('files/search_v2', { query: q.slice(0, 200), options: { filename_only: true, file_categories: ['folder'], max_results: 200 } });
    (r.matches || []).map(m => m.metadata && m.metadata.metadata).filter(m => m && m['.tag'] == 'folder' && !other(m.path_display)).forEach(m => { seen[m.path_display] = { name: m.name, path: m.path_display }; });
    const path = pick(Object.values(seen)); if (path) return { root, path, name };
  }
  return { root, path: '', missing, name };
}
// map "MM_DD Klant - Project" aanmaken in de hoofdmap en aan het project koppelen
function pfMake_(projectId, day) {
  const p = list_('Projects').find(x => x.id == projectId); if (!p) throw new Error('Project niet gevonden');
  const c = list_('Clients').find(x => x.id == p.clientId) || {};
  const root = pfRootFor_(day); if (!root) throw new Error('Kies eerst in Settings de map voor je projectmappen');
  const name = (day.slice(5, 7) + '_' + day.slice(8, 10) + (+p.nr ? ' #' + p.nr : '') + ' ' + [c.name, p.name].filter(Boolean).join(' - ')).replace(/[\\/:?*"<>|]/g, '_');
  let path = root + '/' + name;
  try { path = dbxMkdir_(path).path; } catch (e) { if (!/bestaat al/.test(e.message)) throw e; }
  return pfSet_(projectId, path);
}
const pfIn_ = (folder, path) => { const f = dbxFolder_(folder).toLowerCase(), p = String(path || '').toLowerCase(); return f && p.indexOf(f + '/') == 0; };
function pfList_(folder) {
  folder = dbxFolder_(folder); if (!folder) throw new Error('Geen map');
  let j = dbxApi_('files/list_folder', { path: folder, include_deleted: false, limit: 500 }), out = [];
  for (let n = 0; ; n++) {
    out = out.concat((j.entries || []).map(e => ({ name: e.name, path: e.path_display, dir: e['.tag'] == 'folder', size: e.size || 0,
      at: e.server_modified || e.client_modified || '', rev: e.rev || '' })));
    if (!j.has_more || n > 3) break;
    j = dbxApi_('files/list_folder/continue', { cursor: j.cursor });
  }
  out.sort((a, b) => (b.dir - a.dir) || String(b.at).localeCompare(String(a.at)));
  return { folder, files: out };
}
// kleine previews (jpeg, data-URL) voor foto's en pdf's, per bestand kort bewaard
function pfThumbs_(folder, paths) {
  paths = (paths || []).filter(p => pfIn_(folder, p)).slice(0, 25);
  const cache = CacheService.getUserCache(), out = {}, need = [];
  paths.forEach(p => { const c = cache.get('th:' + p.toLowerCase()); if (c) out[p] = c; else need.push(p); });
  if (need.length) {
    const tok = dbxToken_();
    const r = UrlFetchApp.fetch('https://content.dropboxapi.com/2/files/get_thumbnail_batch', { method: 'post', contentType: 'application/json',
      headers: Object.assign({ Authorization: 'Bearer ' + tok }, dbxRootHdr_(tok)), muteHttpExceptions: true,
      payload: JSON.stringify({ entries: need.map(path => ({ path, format: 'jpeg', size: 'w256h256', mode: 'fitone_bestfit' })) }) });
    if (r.getResponseCode() == 200) {
      (JSON.parse(r.getContentText()).entries || []).forEach((e, i) => {
        if (e['.tag'] != 'success' || !e.thumbnail) return;
        const d = 'data:image/jpeg;base64,' + e.thumbnail; out[need[i]] = d;
        if (d.length < 90000) try { cache.put('th:' + need[i].toLowerCase(), d, 21600); } catch (x) {}
      });
    }
  }
  return out;
}
function pfLink_(folder, path) {
  if (!pfIn_(folder, path)) throw new Error('Dit bestand hoort niet bij deze map');
  return dbxApi_('files/get_temporary_link', { path }).link;
}
// inhoud van een bestand voor het voorbeeld in de app (data-URL): pdf en foto's zoals ze zijn, Word en PowerPoint door Dropbox omgezet naar pdf
function pfData_(folder, path) {
  if (!pfIn_(folder, path)) throw new Error('Dit bestand hoort niet bij deze map');
  const ext = (String(path).match(/\.([a-z0-9]+)$/i) || [, ''])[1].toLowerCase(), img = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' }[ext];
  const conv = /^(docx?|docm|odt|rtf|pptx?|odp)$/.test(ext);
  if (ext != 'pdf' && !img && !conv) throw new Error('Van dit soort bestand is geen voorbeeld mogelijk');
  const tok = dbxToken_(), arg = JSON.stringify({ path }).replace(/[\u007f-\uffff]/g, ch => '\\u' + ('000' + ch.charCodeAt(0).toString(16)).slice(-4));
  const r = UrlFetchApp.fetch('https://content.dropboxapi.com/2/files/' + (conv ? 'get_preview' : 'download'), { method: 'post', contentType: 'application/octet-stream', muteHttpExceptions: true,
    headers: Object.assign({ Authorization: 'Bearer ' + tok, 'Dropbox-API-Arg': arg }, dbxRootHdr_(tok)) });
  if (r.getResponseCode() != 200) throw new Error(/not_found/.test(r.getContentText()) ? 'Dit bestand bestaat niet (meer) in Dropbox.' : 'Dropbox gaf geen voorbeeld (' + r.getResponseCode() + ')');
  const b = r.getContent(); if (b.length > 15e6) throw new Error('Dit bestand is te groot voor een voorbeeld');
  return 'data:' + (img || 'application/pdf') + ';base64,' + Utilities.base64Encode(b);
}
function pfUpLink_(folder, name) {
  folder = dbxFolder_(folder); name = String(name || '').replace(/[\\/:?*"<>|]/g, '_').trim().slice(0, 200);
  if (!folder || !name) throw new Error('Geen map of bestandsnaam');
  return dbxApi_('files/get_temporary_upload_link', { commit_info: { path: folder + '/' + name, mode: 'add', autorename: true, mute: false }, duration: 3600 }).link;
}

// geleerde koppelingen: genormaliseerde titel van een afspraak -> projectId
function calMap_() { try { return JSON.parse(props_().getProperty('calMap') || '{}') || {}; } catch (e) { return {}; } }
function calLearn_(title, projectId) {
  title = String(title || '').trim().toLowerCase().slice(0, 120);
  if (!title || !list_('Projects').some(p => p.id == projectId)) return null;
  const m = calMap_(); delete m[title]; m[title] = projectId;
  const k = Object.keys(m); k.slice(0, Math.max(0, k.length - 300)).forEach(x => delete m[x]);  // de oudste eruit
  props_().setProperty('calMap', JSON.stringify(m));
  return part_('calMap');
}
// demomodus: verzonnen afspraken (vandaag, morgen, over 3 dagen), zodat de echte agenda nooit in een demo verschijnt
function demoCal_(plus) {
  const tz = Session.getScriptTimeZone(), day = Utilities.formatDate(new Date(Date.now() + plus * 864e5), tz, 'yyyy-MM-dd');
  const at = hm => Utilities.parseDate(day + ' ' + hm, tz, 'yyyy-MM-dd HH:mm').toISOString();
  const E = [
    { title: 'Bouwbedrijf Claes - Werfopvolging Leuven', loc: 'Tiensestraat 120, Leuven', from: '07:30', to: '17:00', notes: [
      'Werfvergadering en controle van fase 2.', '',
      '07:30 Aankomst werf, koffie in de werfkeet', '08:00 - 09:00 Werfvergadering', '09:00 - 12:00 Rondgang met de architect',
      '12:00 Lunch', '13:00 - 16:00 Controle afwerking blok B', '16:30 Verslag doorsturen', '',
      'Let op: veiligheidsschoenen en helm verplicht op de werf.', '',
      'Werfleider: Tom Claes 0477 12 34 56', 'Architect: Sara Peeters 0486 65 43 21'].join('\n') },
    { title: 'De Groene Tuin - Tuinontwerp', loc: 'Mechelen', from: '09:00', to: '13:00', notes: ['Presentatie ontwerp aan de klant.', '', '09:00 Opbouw', '10:00 - 12:00 Presentatie', '', 'Contact: An Wouters 0499 11 22 33'].join('\n') },
    { title: 'Studio Lemaire - Nieuwe website', loc: 'Gent', from: '10:00', to: '16:00', notes: '10:00 Kick-off\n14:00 - 16:00 Workshop' }];
  const e = E[plus == 0 ? 0 : plus == 1 ? 1 : 2];
  return [{ title: e.title, loc: e.loc, notes: e.notes, start: at(e.from), end: at(e.to), allDay: false }];
}
// afspraken van vandaag (in de tijdzone van het script), kort bewaard zodat de app snel blijft
function calToday_(fresh) {
  if (demoOn_()) return demoCal_(0);
  const url = props_().getProperty('icsUrl'); if (!url) return [];
  const tz = Session.getScriptTimeZone(), day = Utilities.formatDate(new Date(), tz, 'yyyyMMdd'), cache = CacheService.getUserCache();
  if (!fresh) { const c = cache.get('calDay'); if (c) { const o = JSON.parse(c); if (o.day == day) return o.ev; } }
  const ev = icsDay_(icsFetch_(url), day, tz);
  try { cache.put('calDay', JSON.stringify({ day, ev }), 600); } catch (e) {}
  return ev;
}
// ics-tekst -> afspraken die op dag (yyyyMMdd) vallen, herhalingen (RRULE) inbegrepen
function icsDay_(text, day, tz) { return icsOn_(icsParse_(text, tz), day, tz); }
function icsParse_(text, tz) {
  const lines = String(text).replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/);
  const unesc = v => v.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');
  const evs = []; let cur = null;
  for (const ln of lines) {
    if (ln == 'BEGIN:VEVENT') { cur = {}; continue; }
    if (ln == 'END:VEVENT') { if (cur) evs.push(cur); cur = null; continue; }
    if (!cur) continue;
    const i = ln.indexOf(':'); if (i < 0) continue;
    const head = ln.slice(0, i).split(';'), name = head[0].toUpperCase(), val = ln.slice(i + 1);
    const prm = Object.fromEntries(head.slice(1).map(x => { const j = x.indexOf('='); return [x.slice(0, j).toUpperCase(), x.slice(j + 1).replace(/^"|"$/g, '')]; }));
    if (name == 'SUMMARY') cur.title = unesc(val); else if (name == 'LOCATION') cur.loc = unesc(val); else if (name == 'DESCRIPTION') cur.notes = unesc(val);
    else if (name == 'UID') cur.uid = val; else if (name == 'STATUS') cur.status = val.toUpperCase(); else if (name == 'RRULE') cur.rrule = val;
    else if (name == 'DTSTART' || name == 'DTEND' || name == 'RECURRENCE-ID') cur[name] = icsDate_(val, prm, tz);
    else if (name == 'DURATION') cur.dur = icsDur_(val);
    else if (name == 'EXDATE') (cur.ex = cur.ex || []).push(...val.split(',').map(v => icsDate_(v, prm, tz)));
  }
  return evs;
}
function icsOn_(evs, day, tz) {
  const D0 = Utilities.parseDate(day, tz, 'yyyyMMdd').getTime(), D1 = D0 + 864e5 + 3600e3 * 2;  // marge voor zomeruur
  const dayOf = t => Utilities.formatDate(new Date(t), tz, 'yyyyMMdd');
  const moved = new Set(evs.filter(e => e['RECURRENCE-ID']).map(e => e.uid + '|' + e['RECURRENCE-ID'].t));
  const out = [];
  for (const e of evs) {
    if (!e.DTSTART || e.status == 'CANCELLED') continue;
    const len = e.DTEND ? e.DTEND.t - e.DTSTART.t : e.dur != null ? e.dur : e.DTSTART.allDay ? 864e5 : 0;
    const hit = t => { if (e.DTSTART.allDay) return dayOf(t) <= day && dayOf(t + Math.max(len, 864e5) - 1) >= day;
      return dayOf(t) == day || (t < D0 && t + len > D0); };
    const starts = e.rrule && !e['RECURRENCE-ID'] ? icsRepeat_(e, D1) : [e.DTSTART.t];
    const ex = new Set((e.ex || []).map(x => x.t));
    for (const t of starts) {
      if (ex.has(t) || (e.rrule && !e['RECURRENCE-ID'] && moved.has(e.uid + '|' + t)) || !hit(t)) continue;
      out.push({ title: String(e.title || '').trim(), loc: String(e.loc || '').trim(), notes: String(e.notes || '').trim().slice(0, 3000),
        start: new Date(t).toISOString(), end: new Date(t + len).toISOString(), allDay: !!e.DTSTART.allDay });
    }
  }
  return out.sort((a, b) => (b.allDay - a.allDay) || a.start.localeCompare(b.start)).slice(0, 20);
}
// afspraken van de komende dagen (voor de Kalender: geplande jobs in het grijs); kort bewaard
function calRange_(from, days) {
  if (demoOn_()) return [0, 1, 3].map(demoCal_).flat();
  const url = props_().getProperty('icsUrl'); if (!url) return [];
  const tz = Session.getScriptTimeZone(); days = Math.max(1, Math.min(120, +days || 56));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from || '')) from = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
  const key = 'calR' + from + '|' + days, cache = CacheService.getUserCache(), c = cache.get(key);
  if (c) return JSON.parse(c);
  const evs = icsParse_(icsFetch_(url), tz), out = [], seen = {};
  for (let i = 0; i < days; i++) {
    const d = Utilities.formatDate(new Date(Utilities.parseDate(from, tz, 'yyyy-MM-dd').getTime() + i * 864e5 + 3 * 36e5), tz, 'yyyyMMdd');
    icsOn_(evs, d, tz).forEach(e => { const k = e.title + '|' + e.start; if (seen[k]) return; seen[k] = 1;
      out.push(Object.assign(e, { notes: e.notes.slice(0, 1500) })); });
  }
  const res = out.slice(0, 300), j = JSON.stringify(res);
  if (j.length < 95000) try { cache.put(key, j, 600); } catch (e) {}
  return res;
}
function icsDate_(v, prm, tz) {
  v = String(v).trim();
  if (prm.VALUE == 'DATE' || /^\d{8}$/.test(v)) return { t: Utilities.parseDate(v.slice(0, 8), tz, 'yyyyMMdd').getTime(), allDay: true };
  const m = v.match(/^(\d{8}T\d{6})(Z?)$/); if (!m) return null;
  return { t: Utilities.parseDate(m[1], m[2] ? 'UTC' : (prm.TZID || tz), "yyyyMMdd'T'HHmmss").getTime() };
}
function icsDur_(v) {
  const m = String(v).match(/^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/); if (!m) return null;
  return (m[1] == '-' ? -1 : 1) * ((+m[2] || 0) * 6048e5 + (+m[3] || 0) * 864e5 + (+m[4] || 0) * 36e5 + (+m[5] || 0) * 6e4 + (+m[6] || 0) * 1e3);
}
// begintijden van een herhaalde afspraak tot 'until' (DAILY, WEEKLY met BYDAY, MONTHLY, YEARLY; INTERVAL, COUNT, UNTIL)
function icsRepeat_(e, until) {
  const r = Object.fromEntries(e.rrule.split(';').map(x => x.split('=')).map(([k, v]) => [k.toUpperCase(), v]));
  const iv = Math.max(1, +r.INTERVAL || 1), count = +r.COUNT || Infinity, s0 = new Date(e.DTSTART.t);
  const end = r.UNTIL ? Math.min(until, icsDate_(r.UNTIL, {}, 'UTC').t + (r.UNTIL.length == 8 ? 864e5 - 1 : 0)) : until;
  const DOW = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 }, by = r.BYDAY ? r.BYDAY.split(',').map(x => DOW[x.slice(-2)]).filter(x => x != null) : null;
  const out = []; let n = 0;
  const at = (base, addDays) => { const d = new Date(base); d.setDate(d.getDate() + addDays); return d.getTime(); };  // behoudt het uur over zomer-/wintertijd
  for (let k = 0; k < 5000 && n < count; k++) {
    let cands = [];
    if (r.FREQ == 'DAILY') cands = [at(s0, k * iv)];
    else if (r.FREQ == 'WEEKLY') { const wk = at(s0, k * 7 * iv - s0.getDay()); cands = (by || [s0.getDay()]).slice().sort().map(d => at(wk, d)); }
    else if (r.FREQ == 'MONTHLY') { const d = new Date(s0); d.setMonth(s0.getMonth() + k * iv); if (d.getDate() == s0.getDate()) cands = [d.getTime()]; }
    else if (r.FREQ == 'YEARLY') { const d = new Date(s0); d.setFullYear(s0.getFullYear() + k * iv); if (d.getDate() == s0.getDate()) cands = [d.getTime()]; }
    else return [e.DTSTART.t];
    for (const t of cands) { if (t < e.DTSTART.t) continue; if (t > end || n >= count) return out; out.push(t); n++; }
    if (cands.length && cands[0] > end) break;
  }
  return out;
}

// Bewaarde afspreekpunten voor carpool (lijst met namen of adressen)
function spots_() { try { const a = JSON.parse(props_().getProperty('cpSpots') || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
function saveSpots_(list) {
  const a = [...new Set((Array.isArray(list) ? list : []).map(x => String(x || '').trim().slice(0, 200)).filter(Boolean))].slice(0, 30);
  props_().setProperty('cpSpots', JSON.stringify(a));
  return part_('spots');
}

function saveHome_(address) {
  PropertiesService.getUserProperties().setProperty('home', String(address || '').trim());
  return getData_();
}

// Afstand met de auto van thuis naar de locatie en terug, in km (leeg als het niet lukt)
// cachedOnly: enkel een al gekende afstand teruggeven (Start wacht dan niet op Google Maps)
function tripKm_(dest, cachedOnly) {
  const home = PropertiesService.getUserProperties().getProperty('home');
  if (!home || !dest) return '';
  const key = 'km_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, home + '|' + dest));
  const cache = CacheService.getUserCache();
  const hit = cache.get(key);
  if (hit) return Number(hit);
  if (cachedOnly) return '';
  try {
    const leg = (a, b) => Maps.newDirectionFinder().setOrigin(a).setDestination(b)
      .setMode(Maps.DirectionFinder.Mode.DRIVING).getDirections().routes[0].legs[0].distance.value;
    const km = Math.round((leg(home, dest) + leg(dest, home)) / 100) / 10;
    cache.put(key, String(km), 21600);
    return km;
  } catch (e) { return ''; }
}

function kmFor_(location) {
  return tripKm_(String(location || '').trim());
}

// ---------- inventory en verhuur ----------
function price_(v) {
  const s = String(v == null ? '' : v).trim().replace(',', '.');
  const p = Number(s);
  if (s === '' || !(p >= 0)) throw new Error('Geef een geldige prijs in');
  return Math.round(p * 100) / 100;
}

// Aantal stuks (1–999) en per stuk een serienummer (mag leeg zijn)
function qty_(v) {
  const q = Math.floor(Number(v == null || v === '' ? 1 : v));
  if (!(q >= 1 && q <= 999)) throw new Error('Geef een aantal tussen 1 en 999 in');
  return q;
}
function serials_(list, qty) {
  const a = (Array.isArray(list) ? list : []).slice(0, qty).map(x => String(x || '').replace(/\s+/g, ' ').trim());
  while (a.length < qty) a.push('');
  return a.some(Boolean) ? a.join('\n') : '';
}
// Status per stuk: [{s: '' | 'verhuurd' | 'herstelling', c: klant-id}]
function states_(list, qty) {
  const a = (Array.isArray(list) ? list : []).slice(0, qty).map(x => {
    const st = x && x.s;
    if (st == 'herstelling') return 'herstelling';
    if (st == 'verhuurd') return 'verhuurd:' + String(x.c || '').trim();
    if (st) throw new Error('Onbekende status: ' + st);
    return '';
  });
  while (a.length < qty) a.push('');
  return a.some(Boolean) ? a.join('\n') : '';
}
function matFields_(m) {
  const qty = qty_(m && m.qty);
  return { name: text_(m && m.name, 'Geef een naam in'), price: price_(m.price), note: String(m.note || '').trim(),
           qty, serials: serials_(m.serials, qty), states: states_(m.states, qty) };
}

function addMaterial_(m) {
  return withLock_(() => {
    insert_('Materials', Object.assign({ id: uid_() }, matFields_(m)));
    return getData_();
  });
}

function updateMaterial_(id, m) {
  return withLock_(() => {
    update_('Materials', 'id', [id], matFields_(m));
    return getData_();
  });
}

// Verhuur die al geregistreerd is, blijft bestaan (naam en prijs zijn mee bewaard)
function deleteMaterial_(id) {
  return withLock_(() => { delete_('Materials', 'id', [id]); return getData_(); });
}

// Verhuur toevoegen vanuit de timer: items = [{materialId, qty}]
function addRentals_(projectId, items) {
  return withLock_(() => {
    if (!projectId) throw new Error('Kies eerst een project');
    const rows = (items || []).filter(i => Number(i.qty) > 0);
    if (!rows.length) throw new Error('Kies minstens één materiaal');
    const mats = list_('Materials'), now = new Date(), entryId = activeEntry_(projectId);
    rows.forEach(i => {
      const m = mats.find(m => m.id == i.materialId);
      if (!m) throw new Error('Materiaal niet gevonden');
      insert_('Rentals', { id: uid_(), projectId, date: now, materialId: m.id, name: m.name, price: Number(m.price) || 0, qty: Number(i.qty), invoiced: false, entryId });
    });
    return getData_();
  });
}

// Alle verhuur van één dag en project in één keer bewaren.
// rows = de volledige gewenste lijst: met id = aanpassen, zonder id = nieuw; wat ontbreekt wordt verwijderd.
// cardIds = de verhuur die op deze kaart stond: alleen die mag verdwijnen, nooit die van een andere kaart
function saveRentalDay_(projectId, day, rows, cardIds, entryId) {
  return withLock_(() => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day || '')) throw new Error('Ongeldige dag');
    const tz = Session.getScriptTimeZone(), ymd = d => Utilities.formatDate(new Date(d), tz, 'yyyy-MM-dd');
    const mats = list_('Materials');
    const clean = (rows || []).map(r => {
      const qty = Number(String(r.qty).replace(',', '.'));
      if (!(qty > 0)) throw new Error('Het aantal moet groter dan 0 zijn');
      const out = { id: r.id || '', qty, price: price_(r.price) };
      if (!out.id) {
        const m = mats.find(m => m.id == r.materialId);
        if (!m) throw new Error('Materiaal niet gevonden');
        out.materialId = m.id; out.name = m.name;
      }
      return out;
    });
    const cur = list_('Rentals').filter(r => r.projectId == projectId && ymd(r.date) == day && Array.isArray(cardIds) && cardIds.includes(r.id));
    const keep = clean.filter(r => r.id).map(r => r.id);
    delete_('Rentals', 'id', cur.filter(r => !keep.includes(r.id)).map(r => r.id));
    const [y, mo, d] = day.split('-').map(Number);
    clean.forEach(r => {
      if (r.id) update_('Rentals', 'id', [r.id], { qty: r.qty, price: r.price });
      else insert_('Rentals', { id: uid_(), projectId, date: new Date(y, mo - 1, d, 12), materialId: r.materialId,
                                name: r.name, price: r.price, qty: r.qty, invoiced: false, entryId: entryId || '' });
    });
    return getData_();
  });
}

// ---------- overzicht ----------
function setInvoiced_(entryIds, expenseIds, value, rentalIds) {
  return withLock_(() => {
    update_('Entries', 'id', entryIds, { invoiced: !!value });
    update_('Expenses', 'id', expenseIds, { invoiced: !!value });
    update_('Rentals', 'id', rentalIds, { invoiced: !!value });
    return part_('entries', 'expenses', 'rentals');
  });
}

function deleteItems_(entryIds, expenseIds, rentalIds) {
  return withLock_(() => {
    list_('Expenses').filter(x => (expenseIds || []).includes(x.id)).forEach(x => trashReceipt_(x.receiptId));
    (entryIds || []).forEach(id => { delete_('Notes', 'key', cardKeys_('Notes', '||' + id)); delete_('DayTariffs', 'key', cardKeys_('DayTariffs', '||' + id)); });
    delete_('Entries', 'id', entryIds);
    delete_('Expenses', 'id', expenseIds);
    delete_('Rentals', 'id', rentalIds);
    return part_('entries', 'expenses', 'rentals', 'notes', 'dayTariffs');
  });
}

// Bewaart alle wijzigingen van één dagkaart in één keer
// c.move = { projectId, entries, expenses, rentals }: de kaart naar een ander project (en dus klant) verhuizen
function saveDay_(c) {
  return withLock_(() => {
    // c.move: de kaart verhuist naar een ander project en/of een andere datum (mv.projectId, mv.day)
    const mv = c.move, [day0, proj0, eid] = c.key.split('|');
    const oldNotes = cardKeys_('Notes', c.key), ownT = cardKeys_('DayTariffs', c.key);  // vóór de verplaatsing opzoeken
    if (mv && mv.projectId && !list_('Projects').some(p => p.id == mv.projectId)) throw new Error('Project niet gevonden');
    if (mv && mv.day && !/^\d{4}-\d{2}-\d{2}$/.test(mv.day)) throw new Error('Geef een geldige datum in');
    const day = mv && mv.day || day0, proj = mv && mv.projectId || proj0;
    // nieuwe onkosten en verhuur: eerst alles nakijken, dan pas schrijven
    const [dy, dm, dd] = day.split('-').map(Number);
    const at = new Date(dy, dm - 1, dd, 12);
    const newX = (c.addExpenses || []).map(x => {
      const a = Number(x.amount);
      if (!(a > 0)) throw new Error('Geef een bedrag in');
      return { amount: a, description: String(x.description || '').trim(), file: x.file };
    });
    const mats = (c.rentRows || []).some(x => !x.id) ? list_('Materials') : [];  // alleen nodig voor nieuwe verhuur
    const rent = (c.rentRows || []).map(x => {
      const qty = Number(x.qty);
      if (!(qty > 0)) throw new Error('Het aantal moet groter dan 0 zijn');
      const m = x.id ? null : mats.find(m => m.id == x.materialId);
      if (!x.id && !m) throw new Error('Materiaal niet gevonden');
      return { id: x.id, qty, price: price_(x.price), m };
    });
    const xs = list_('Expenses');
    const updX = (c.updExpenses || []).map(x => {
      const a = Number(x.amount), old = xs.find(o => o.id == x.id);
      if (!old) throw new Error('Onkost niet gevonden');
      if (!(a > 0)) throw new Error('Geef een bedrag in');
      return { id: x.id, old, file: x.file, drop: !!(x.file || x.removeReceipt), ch: { amount: a, description: String(x.description || '').trim() } };
    });
    const upload = f => f ? folder_().createFile(Utilities.newBlob(Utilities.base64Decode(f.data), f.type, f.name)).getId() : '';
    newX.forEach(x => { x.receiptId = upload(x.file); });
    updX.forEach(x => { if (x.drop) x.ch.receiptId = upload(x.file); });
    (c.times || []).forEach(t => {
      const s = new Date(t.start), e = new Date(t.end);
      if (!(e > s)) throw new Error('Het einduur moet na het beginuur liggen');
      const k = parseFloat(t.km);
      update_('Entries', 'id', [t.id], Object.assign({ start: s, end: e, location: t.location || '', km: isNaN(k) ? '' : k },
        t.carpool === undefined ? {} : { carpool: String(t.carpool || '').trim().slice(0, 200) }));
    });
    updX.forEach(x => { update_('Expenses', 'id', [x.id], x.ch); if (x.drop) trashReceipt_(x.old.receiptId); });
    xs.filter(x => (c.delExpenses || []).includes(x.id)).forEach(x => trashReceipt_(x.receiptId));
    delete_('Entries', 'id', c.delEntries);
    delete_('Expenses', 'id', c.delExpenses);
    delete_('Rentals', 'id', c.delRentals);
    newX.forEach(x => insert_('Expenses', { id: uid_(), projectId: proj, date: at, amount: x.amount, description: x.description, receiptId: x.receiptId, invoiced: false, entryId: eid || '' }));
    rent.forEach(x => x.id ? update_('Rentals', 'id', [x.id], { qty: x.qty, price: x.price })
      : insert_('Rentals', { id: uid_(), projectId: proj, date: at, materialId: x.m.id, name: x.m.name, price: x.price, qty: x.qty, invoiced: false, entryId: eid || '' }));
    let key = c.key, note = c.note;
    if (mv) {
      key = day + '|' + proj + (eid ? '|' + eid : '');
      // de uren van de jobs komen al mee in c.times; onkosten en verhuur krijgen de nieuwe datum (middag)
      const ch = Object.assign(proj != proj0 ? { projectId: proj } : {}, day != day0 ? { date: at } : {}, eid ? { entryId: eid } : {});
      if (proj != proj0) update_('Entries', 'id', mv.entries, { projectId: proj });
      update_('Expenses', 'id', mv.expenses, ch);
      update_('Rentals', 'id', mv.rentals, ch);
      // notitie en eigen tarief verhuizen mee; wat al op de doelkaart staat, blijft behouden
      const there = eid ? null : list_('Notes').find(n => n.key == key);
      if (there && there.note && there.note != note) note = [there.note, note].filter(Boolean).join('\n');
      const ts = list_('DayTariffs'), o = ts.find(t => ownT.includes(t.key)) || (eid && ts.find(t => t.key == day0 + '|' + proj0));
      delete_('DayTariffs', 'key', ownT);
      if (o && (eid || !ts.some(t => t.key == key)) && (o.tariffId == 'default' || o.tariffId == 'none' || tariffFits_(o.tariffId, proj)))
        insert_('DayTariffs', { key, tariffId: o.tariffId });
    }
    delete_('Notes', 'key', eid ? oldNotes : [c.key, key]);
    (c.delEntries || []).forEach(id => { delete_('Notes', 'key', list_('Notes').map(n => n.key).filter(k => keyId_(k) == id)); delete_('DayTariffs', 'key', list_('DayTariffs').map(n => n.key).filter(k => keyId_(k) == id)); });
    if (eid && (c.delEntries || []).includes(eid)) note = '';  // kaart verwijderd: haar notitie ook
    if (note) insert_('Notes', { key, note });
    return part_('entries', 'expenses', 'rentals', 'notes', 'dayTariffs');
  });
}
// Eenmalig in de editor uitvoeren om toestemming te geven (o.a. voor Dropbox via UrlFetchApp)
function machtigen() {
  UrlFetchApp.fetch('https://www.google.com', { muteHttpExceptions: true });
  DriveApp.getRootFolder();
  SpreadsheetApp.getActive();
}

// ---------- bestanden archiveren in de projectmap (submap "Archived") en terugzetten ----------
// naarArchief = true: gekozen bestanden van de projectmap naar "Archived" (wordt aangemaakt); false: terug naar de projectmap.
// Enkel bestanden die rechtstreeks in die map staan. Zelfde naam al aanwezig: Dropbox zet er een nummertje bij. Er wordt niets verwijderd.
const PF_ARCH_ = 'Archived';
function pfMove_(folder, paths, toArchive) {
  const bad = p => !/^\//.test(p) || /(^|\/)\.\.?(\/|$)/.test(p);
  folder = String(folder || '').replace(/\/+$/, '');
  if (!folder || bad(folder)) throw new Error('Ongeldige map');
  const arch = folder + '/' + PF_ARCH_, from = toArchive ? folder : arch, to = toArchive ? arch : folder;
  const pre = from.toLowerCase() + '/';
  const L = (Array.isArray(paths) ? paths : []).map(String)
    .filter(p => !bad(p) && p.toLowerCase().startsWith(pre) && p.slice(pre.length).indexOf('/') < 0 && p.length > pre.length);
  if (!L.length) throw new Error('Geen bestanden gekozen');
  if (L.length > 200) throw new Error('Kies maximaal 200 bestanden tegelijk');
  if (toArchive) { try { dbxApi_('files/create_folder_v2', { path: arch, autorename: false }); } catch (e) { /* bestaat al */ } }
  const entries = L.map(p => ({ from_path: p, to_path: to + '/' + p.slice(pre.length) }));
  let j = dbxApi_('files/move_batch_v2', { entries, autorename: true });
  const job = j['.tag'] == 'async_job_id' ? j.async_job_id : '';
  for (let n = 0; job && j['.tag'] != 'complete' && j['.tag'] != 'failed'; n++) {
    if (n > 50) throw new Error('Dropbox is nog bezig met verplaatsen. Kijk straks opnieuw.');
    Utilities.sleep(500);
    j = dbxApi_('files/move_batch/check_v2', { async_job_id: job });
  }
  if (j['.tag'] == 'failed') throw new Error('Verplaatsen in Dropbox is niet gelukt.');
  const res = j.entries || [], failed = [];
  res.forEach((r, i) => { if (r['.tag'] != 'success') failed.push(entries[i].from_path.split('/').pop()); });
  return { moved: res.length - failed.length, failed, folder: to };
}
