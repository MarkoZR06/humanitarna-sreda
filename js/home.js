/* Naslovna: odbrojavanje + kartica trenutnog događaja */
(function () {
  const CFG = window.HS_CONFIG;
  const $ = (id) => document.getElementById(id);
  let dogadjaj = null;
  let timer = null;

  function prikaziDogadjaj(ev) {
    dogadjaj = ev;
    if (!ev) {
      $('cd-eyebrow').textContent = 'Uskoro';
      $('cd-naslov').textContent = 'Nova Humanitarna Sreda se sprema';
      $('cd-sub').hidden = true;
      $('countdown').hidden = true;
      $('cd-meta').textContent = 'Datum objavljujemo uskoro – svrati ponovo.';
      $('event-card').hidden = true;
      return;
    }
    $('countdown').hidden = false;
    $('event-card').hidden = false;
    $('cd-sub').hidden = false;
    $('cd-eyebrow').textContent = kadaJe(ev.date);
    $('cd-naslov').textContent = 'Nova Humanitarna Sreda';
    $('cd-sub').textContent = ev.naziv + ' počinje za';
    $('ev-badge').textContent = 'Sledeći događaj';
    $('cd-meta').textContent = HS.formatDatumVreme(ev.date) + (ev.mesto ? ' · ' + ev.mesto : '');
    $('ev-naziv').textContent = ev.naziv;
    $('ev-datum').textContent = HS.formatDatumVreme(ev.date);
    $('ev-mesto').textContent = ev.mesto || '';
    $('ev-mesto').hidden = !ev.mesto;
    $('ev-ulaz').textContent = CFG.ULAZ;
    $('ev-opis').textContent = ev.opis || '';
    $('ev-link').href = ev.stranica || 'arcade.html';
    tick();
    clearInterval(timer);
    timer = setInterval(tick, 1000);
  }

  function tick() {
    if (!dogadjaj) return;
    const diff = dogadjaj.date.getTime() - Date.now();
    if (diff <= 0) {
      $('cd-eyebrow').textContent = 'Upravo sada';
      $('cd-naslov').textContent = 'Humanitarna Sreda je u toku';
      $('cd-sub').hidden = true;
      $('countdown').hidden = true;
      $('ev-badge').textContent = 'U toku';
      $('cd-meta').textContent = 'Događaj je u toku, još stižeš da dođeš.';
      if (diff < -CFG.TRAJANJE_SATI * 3600 * 1000) location.reload();
      return;
    }
    const s = Math.floor(diff / 1000);
    postavi('d', Math.floor(s / 86400), ['dan', 'dana', 'dana']);
    postavi('h', Math.floor((s % 86400) / 3600), ['sat', 'sata', 'sati']);
    postavi('m', Math.floor((s % 3600) / 60), ['minut', 'minuta', 'minuta']);
    postavi('s', s % 60, ['sekunda', 'sekunde', 'sekundi']);
  }

  // "Večeras" / "Ove srede" / "Sledeće srede" (nedelja počinje ponedeljkom), inače datum
  function kadaJe(d) {
    const ponedeljak = (x) => {
      const p = new Date(x.getFullYear(), x.getMonth(), x.getDate());
      p.setDate(p.getDate() - ((p.getDay() + 6) % 7));
      return p.getTime();
    };
    const nedelja = Math.round((ponedeljak(d) - ponedeljak(new Date())) / (7 * 86400000));
    const datum = HS.formatDatum(d).replace(/ \d{4}\.$/, '');
    const isti = d.toDateString() === new Date().toDateString();
    if (isti) return 'Večeras · ' + datum;
    if (d.getDay() === 3 && nedelja === 0) return 'Ove srede · ' + datum;
    if (d.getDay() === 3 && nedelja === 1) return 'Sledeće srede · ' + datum;
    return HS.formatDatum(d);
  }

  // Srpski oblici: 1 (21, 31…) dan / 2–4 dana / 5+ dana
  function oblik(n, [jedan, dvaDoCetiri, pet]) {
    const m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return jedan;
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return dvaDoCetiri;
    return pet;
  }
  function postavi(k, n, oblici) {
    $('cd-' + k).textContent = String(n).padStart(2, '0');
    $('cd-' + k + '-l').textContent = oblik(n, oblici);
  }

  async function init() {
    let events = [];
    try {
      const data = await HS.ucitaj();
      events = data.events;
    } catch (e) {
      console.warn('Ne mogu da učitam događaje, koristim rezervne podatke.', e);
    }
    prikaziDogadjaj(HS.sledeciDogadjaj(HS.pripremiDogadjaje(events)));
  }

  // Odmah prikaži rezervni događaj, pa zameni pravim kad stignu podaci
  prikaziDogadjaj(HS.sledeciDogadjaj(HS.pripremiDogadjaje([])));
  init();
})();
