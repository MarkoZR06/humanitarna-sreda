/* Zajedničke funkcije za sve stranice */
(function () {
  const CFG = window.HS_CONFIG;
  const DEMO = !CFG.API_URL;

  /* ---------- Datumi ---------- */
  const DANI = ['nedelja', 'ponedeljak', 'utorak', 'sreda', 'četvrtak', 'petak', 'subota'];
  const MESECI = ['januara', 'februara', 'marta', 'aprila', 'maja', 'juna', 'jula',
    'avgusta', 'septembra', 'oktobra', 'novembra', 'decembra'];
  const pad = (n) => String(n).padStart(2, '0');

  function formatDatumVreme(d) {
    const dan = DANI[d.getDay()];
    return `${dan[0].toUpperCase() + dan.slice(1)}, ${d.getDate()}. ${MESECI[d.getMonth()]} u ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
  function formatDatum(d) {
    return `${d.getDate()}. ${MESECI[d.getMonth()]} ${d.getFullYear()}.`;
  }

  /* ---------- Uređaj (za glasanje) ---------- */
  function deviceId() {
    let id = localStorage.getItem('hs_device');
    if (!id) {
      id = (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));
      localStorage.setItem('hs_device', id);
    }
    return id;
  }
  function mojiGlasovi() {
    try { return JSON.parse(localStorage.getItem('hs_votes') || '{}'); } catch (e) { return {}; }
  }
  function sacuvajGlas(id, ocena) {
    const v = mojiGlasovi();
    v[id] = ocena;
    localStorage.setItem('hs_votes', JSON.stringify(v));
  }

  /* ---------- Demo podaci (dok API_URL nije podešen) ---------- */
  const DEMO_PEVACI = [
    ['Primer Pevač 1', 'Bajaga', 'Moji drugovi'],
    ['Primer Pevač 2', 'Zdravko Čolić', 'Ti si mi u krvi'],
    ['Primer Pevač 3', 'Riblja Čorba', 'Lutka sa naslovne strane'],
    ['Primer Pevač 4', 'Ekatarina Velika', 'Par godina za nas'],
    ['Primer Pevač 5', 'Đorđe Balašević', 'Ćaletova pesma'],
    ['Primer Pevač 6', 'Parni Valjak', 'Jesen u meni'],
    ['Primer Pevač 7', 'Van Gogh', 'Neko te ima'],
    ['Primer Pevač 8', 'Zana', 'Dodirni mi kolena']
  ];
  function demoData() {
    const demoVotes = JSON.parse(localStorage.getItem('hs_demo_votes') || '{}');
    const singers = DEMO_PEVACI.map((p, i) => {
      const id = 'demo' + i;
      const base = [[5, 4, 5], [3, 4], [5, 5, 4, 5], [], [4], [2, 3, 4], [5, 4], [3]][i];
      const all = base.concat(demoVotes[id] ? [demoVotes[id]] : []);
      const sum = all.reduce((a, b) => a + b, 0);
      return { id, ime: p[0], izvodjac: p[1], pesma: p[2], votes: all.length, avg: all.length ? sum / all.length : 0 };
    });
    return { ok: true, demo: true, singers, events: [] };
  }

  /* ---------- API ---------- */
  async function ucitaj() {
    if (DEMO) return demoData();
    const res = await fetch(`${CFG.API_URL}?action=data&t=${Date.now()}`);
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'Greška pri učitavanju');
    return data;
  }

  async function glasaj(id, ocena) {
    if (DEMO) {
      const v = JSON.parse(localStorage.getItem('hs_demo_votes') || '{}');
      v[id] = ocena;
      localStorage.setItem('hs_demo_votes', JSON.stringify(v));
      return { ok: true };
    }
    const url = `${CFG.API_URL}?action=vote&id=${encodeURIComponent(id)}&ocena=${ocena}&device=${encodeURIComponent(deviceId())}&t=${Date.now()}`;
    const res = await fetch(url);
    return res.json();
  }

  /* ---------- Događaji ---------- */
  function pripremiDogadjaje(events) {
    const list = (events || []).map((e) => Object.assign({}, e, { date: new Date(e.datum) }))
      .filter((e) => !isNaN(e.date));
    list.sort((a, b) => a.date - b.date);
    return list;
  }
  function trajanjeMs() { return (CFG.TRAJANJE_SATI || 5) * 3600 * 1000; }
  /** Sledeći ili trenutni (u toku) događaj: prvo iz Sheeta, pa iz config.js */
  function sledeciDogadjaj(list) {
    const now = Date.now();
    const izSheeta = list.find((e) => e.date.getTime() + trajanjeMs() > now);
    if (izSheeta) return izSheeta;
    const r = CFG.SLEDECI_DOGADJAJ;
    if (r) {
      const date = new Date(r.datum);
      if (!isNaN(date) && date.getTime() + trajanjeMs() > now) return Object.assign({}, r, { date });
    }
    return null;
  }
  function prosliDogadjaji(list) {
    const now = Date.now();
    return list.filter((e) => e.date.getTime() + trajanjeMs() <= now).reverse();
  }

  /* ---------- Blok "Za koga skupljamo" ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function renderCilj(el) {
    const c = window.HS_CILJ;
    if (!el || !c) return;
    el.innerHTML = `
      ${c.slika ? `<a class="cause__banner" href="${esc(c.link)}" target="_blank" rel="noopener"><img src="${esc(c.slika)}" alt="${esc(c.slikaOpis || c.naslov)}" loading="lazy"></a>` : ''}
      <div class="cause__story">
        <span class="eyebrow">${esc(c.podnaslov)}</span>
        <h3>${esc(c.naslov)}</h3>
        ${c.tekst.map((p) => `<p>${esc(p)}</p>`).join('')}
        <a class="link-arrow" href="${esc(c.link)}" target="_blank" rel="noopener">${esc(c.linkTekst)} →</a>
      </div>
      <div class="cause__donate">
        <h4>Kako možeš da pomogneš</h4>
        <p class="muted">${esc(c.napomena)}</p>
        <ul class="accounts">
          ${c.racuni.map((r) => `
            <li>
              <span class="accounts__label">${esc(r.label)}</span>
              <span class="accounts__value">${esc(r.value)}</span>
              <button class="copy-btn" type="button" data-copy="${esc(r.value)}" aria-label="Kopiraj ${esc(r.label)}">Kopiraj</button>
            </li>`).join('')}
        </ul>
        ${c.sms ? `<p class="sms">📱 ${esc(c.sms)}</p>` : ''}
      </div>`;
  }

  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('.copy-btn');
    if (!btn) return;
    try {
      await navigator.clipboard.writeText(btn.dataset.copy);
      toast('Kopirano');
    } catch (err) {
      toast(btn.dataset.copy);
    }
  });

  /* ---------- Toast poruka ---------- */
  let toastTimer;
  function toast(msg) {
    let t = document.getElementById('toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'toast';
      t.className = 'toast';
      t.setAttribute('role', 'status');
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
  }

  /* ---------- Demo oznaka ---------- */
  document.addEventListener('DOMContentLoaded', () => {
    if (DEMO) {
      const b = document.createElement('div');
      b.className = 'demo-badge';
      b.textContent = 'DEMO režim – Google Sheet još nije povezan';
      document.body.appendChild(b);
    }
    document.querySelectorAll('[data-cilj]').forEach(renderCilj);
    const y = document.getElementById('year');
    if (y) y.textContent = new Date().getFullYear();
  });

  window.HS = {
    DEMO, ucitaj, glasaj, mojiGlasovi, sacuvajGlas, toast, esc,
    formatDatum, formatDatumVreme, pripremiDogadjaje, sledeciDogadjaj, prosliDogadjaji
  };
})();
