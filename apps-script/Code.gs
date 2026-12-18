/**
 * Humanitarna Sreda – "API" nad Google Sheetom
 *
 * Tabovi u Sheetu:
 *   Prijave   – odgovori sa Google Forme
 *               A: Vremenska oznaka | B: Ime ili nadimak | C: Izvođač | D: Naziv pesme | E: Odobreno (DA/NE)
 *   Glasovi   – popunjava ova skripta (ne diraj ručno)
 *   Dogadjaji – popunjavaš ručno:
 *               A: Datum i vreme | B: Naziv | C: Opis | D: Mesto | E: Slika (link) | F: Stranica
 *
 * Prvi put: izaberi funkciju "setup" gore i klikni Run.
 */

const TAB_PRIJAVE = 'Prijave';
const TAB_GLASOVI = 'Glasovi';
const TAB_DOGADJAJI = 'Dogadjaji';
const CACHE_SEKUNDI = 8;

/* ---------- Ulazna tačka za sajt ---------- */
function doGet(e) {
  const p = (e && e.parameter) || {};
  let out;
  try {
    out = p.action === 'vote' ? glasaj_(p) : podaci_();
  } catch (err) {
    out = { ok: false, error: String(err) };
  }
  return ContentService
    .createTextOutput(JSON.stringify(out))
    .setMimeType(ContentService.MimeType.JSON);
}

/* ---------- Čitanje svih podataka ---------- */
function podaci_() {
  const cache = CacheService.getScriptCache();
  const hit = cache.get('data');
  if (hit) return JSON.parse(hit);

  const ss = tabela_();
  const singers = pevaci_(ss);
  const stats = statistika_(ss);
  singers.forEach(function (s) {
    const st = stats[s.id];
    s.votes = st ? st.n : 0;
    s.avg = st ? Math.round((st.sum / st.n) * 100) / 100 : 0;
  });

  const data = {
    ok: true,
    singers: singers,
    events: dogadjaji_(ss),
    updated: new Date().toISOString()
  };
  cache.put('data', JSON.stringify(data), CACHE_SEKUNDI);
  return data;
}

function odobren_(v) {
  if (v === true) return true;
  return /^(da|d|yes|y|x|ok|true|да|д|✓|✔)$/i.test(String(v).trim());
}

/** Tab sa prijavama: po imenu "Prijave", a ako ga nema – tab povezan sa formom */
function tabPrijave_(ss) {
  const poImenu = ss.getSheetByName(TAB_PRIJAVE);
  if (poImenu) return poImenu;
  const sheets = ss.getSheets();
  for (let i = 0; i < sheets.length; i++) {
    try { if (sheets[i].getFormUrl()) return sheets[i]; } catch (e) {}
  }
  return null;
}

function tabela_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Skripta nije vezana za Sheet. Otvori Sheet → Extensions/Додаци → Apps Script i nalepi kod tamo.');
  return ss;
}

function pevaci_(ss) {
  const sh = tabPrijave_(ss);
  if (!sh || sh.getLastRow() < 2) return [];
  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, 5).getValues();
  const out = [];
  rows.forEach(function (r, i) {
    const ime = String(r[1] || '').trim();
    const pesma = String(r[3] || '').trim();
    if (!ime || !pesma || !odobren_(r[4])) return;
    const ts = r[0] instanceof Date ? r[0].getTime() : null;
    out.push({
      id: ts ? 'p' + ts : 'r' + (i + 2),
      ime: ime,
      izvodjac: String(r[2] || '').trim(),
      pesma: pesma
    });
  });
  return out;
}

function statistika_(ss) {
  const sh = ss.getSheetByName(TAB_GLASOVI);
  const stats = {};
  if (!sh || sh.getLastRow() < 2) return stats;
  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, 5).getValues();
  rows.forEach(function (r) {
    const id = String(r[1]);
    const o = Number(r[3]);
    if (!id || !(o >= 1 && o <= 5)) return;
    if (!stats[id]) stats[id] = { n: 0, sum: 0 };
    stats[id].n++;
    stats[id].sum += o;
  });
  return stats;
}

function parsirajDatum_(v) {
  if (v instanceof Date) return v;
  // podržava i tekst tipa "9.12.2026 20:00"
  const m = String(v || '').match(/(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})\.?\s*(?:(\d{1,2})[:.](\d{2}))?/);
  if (!m) return null;
  const p2 = (x) => ('0' + x).slice(-2);
  return Utilities.parseDate(p2(m[1]) + '.' + p2(m[2]) + '.' + m[3] + ' ' + p2(m[4] || 0) + ':' + p2(m[5] || 0), 'Europe/Belgrade', 'dd.MM.yyyy HH:mm');
}

function dogadjaji_(ss) {
  const sh = ss.getSheetByName(TAB_DOGADJAJI);
  if (!sh || sh.getLastRow() < 2) return [];
  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, 6).getValues();
  const out = [];
  rows.forEach(function (r) {
    const d = parsirajDatum_(r[0]);
    const naziv = String(r[1] || '').trim();
    if (!d || !naziv) return;
    out.push({
      datum: d.toISOString(),
      naziv: naziv,
      opis: String(r[2] || '').trim(),
      mesto: String(r[3] || '').trim(),
      slika: String(r[4] || '').trim(),
      stranica: String(r[5] || '').trim()
    });
  });
  return out;
}

/* ---------- Glasanje ---------- */
function glasaj_(p) {
  const id = String(p.id || '');
  const ocena = parseInt(p.ocena, 10);
  const device = String(p.device || '').slice(0, 64);
  if (!id || !(ocena >= 1 && ocena <= 5) || device.length < 8) {
    return { ok: false, error: 'Neispravan glas' };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const ss = tabela_();
    const pevac = pevaci_(ss).filter(function (s) { return s.id === id; })[0];
    if (!pevac) return { ok: false, error: 'Pevač ne postoji' };

    const sh = ss.getSheetByName(TAB_GLASOVI) || napraviTab_(ss, TAB_GLASOVI, ['Vreme', 'ID pevača', 'Pevač – pesma', 'Ocena', 'Uređaj']);
    if (sh.getLastRow() > 1) {
      const postojeci = sh.getRange(2, 1, sh.getLastRow() - 1, 5).getValues();
      const vec = postojeci.some(function (r) { return String(r[1]) === id && String(r[4]) === device; });
      if (vec) return { ok: false, reason: 'already' };
    }
    sh.appendRow([new Date(), id, pevac.ime + ' – ' + pevac.pesma, ocena, device]);
    CacheService.getScriptCache().remove('data');
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

/* ---------- Jednokratno podešavanje ---------- */
function napraviTab_(ss, ime, zaglavlje) {
  const sh = ss.insertSheet(ime);
  sh.getRange(1, 1, 1, zaglavlje.length).setValues([zaglavlje]).setFontWeight('bold');
  sh.setFrozenRows(1);
  return sh;
}

function setup() {
  const ss = tabela_();
  ss.setSpreadsheetTimeZone('Europe/Belgrade');
  console.log('Sheet: ' + ss.getName());

  // 1) Tab sa prijavama
  const prijave = tabPrijave_(ss);
  if (!prijave) {
    throw new Error('Ne nalazim tab sa odgovorima forme. Preimenuj ga (dole, na dnu Sheeta) u "' + TAB_PRIJAVE + '" i pokreni setup ponovo.');
  }
  if (prijave.getName() !== TAB_PRIJAVE) {
    console.log('Preimenujem tab "' + prijave.getName() + '" u "' + TAB_PRIJAVE + '"');
    prijave.setName(TAB_PRIJAVE);
  }
  prijave.getRange('E1').setValue('Odobreno').setFontWeight('bold');
  // Padajući meni DA/NE (bez upisivanja vrednosti, da forma ne bi pisala ispod)
  const pravilo = SpreadsheetApp.newDataValidation()
    .requireValueInList(['DA', 'NE'], true)
    .setAllowInvalid(true)
    .build();
  prijave.getRange('E2:E1000').setDataValidation(pravilo);
  console.log('OK: kolona E "Odobreno" (DA/NE) u tabu ' + TAB_PRIJAVE);

  // 2) Tab za glasove
  if (!ss.getSheetByName(TAB_GLASOVI)) {
    napraviTab_(ss, TAB_GLASOVI, ['Vreme', 'ID pevača', 'Pevač – pesma', 'Ocena', 'Uređaj']);
    console.log('OK: napravljen tab ' + TAB_GLASOVI);
  }

  // 3) Tab za događaje (sa prvim redom za ovu sredu)
  if (!ss.getSheetByName(TAB_DOGADJAJI)) {
    const sh = napraviTab_(ss, TAB_DOGADJAJI, ['Datum i vreme', 'Naziv', 'Opis', 'Mesto', 'Slika (link)', 'Stranica']);
    sh.getRange('A:A').setNumberFormat('dd.MM.yyyy HH:mm');
    sh.getRange(2, 1, 1, 6).setValues([[
      Utilities.parseDate('09.12.2026 20:00', 'Europe/Belgrade', 'dd.MM.yyyy HH:mm'), 'Karaoke veče', 'Karaoke veče za Petru i Veru Vojnović.', '', '', 'karaoke.html'
    ]]);
    console.log('OK: napravljen tab ' + TAB_DOGADJAJI + ' (proveri datum i vreme u redu 2)');
  }

  console.log('GOTOVO. Sledeći korak: Deploy → New deployment → Web app.');
}

/** Za proveru: izaberi "test" i klikni Run – u Execution log-u vidiš šta sajt dobija */
function test() {
  CacheService.getScriptCache().remove('data');
  const d = podaci_();
  console.log('Odobrenih pevača: ' + d.singers.length + ', događaja: ' + d.events.length);
  console.log(JSON.stringify(d, null, 2));
}
