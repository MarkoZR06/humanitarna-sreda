/* Karaoke veče: QR kod, lista učesnika koja se vrti, glasanje, rezultati */
(function () {
  const CFG = window.HS_CONFIG;
  const $ = (id) => document.getElementById(id);
  const esc = HS.esc;

  /* ---------- Info o događaju ---------- */
  function prikaziInfo(events) {
    const list = HS.pripremiDogadjaje(events);
    const ev = HS.sledeciDogadjaj(list.filter((e) => /karaoke/i.test((e.stranica || '') + e.naziv))) ||
      HS.sledeciDogadjaj(list);
    $('k-ulaz').textContent = CFG.ULAZ;
    if (ev) {
      $('k-datum').textContent = HS.formatDatumVreme(ev.date);
      if (ev.mesto) { $('k-mesto').textContent = ev.mesto; $('k-mesto').hidden = false; }
    }
  }

  /* ---------- QR kod ---------- */
  function napraviQR() {
    if (!CFG.FORM_URL) return;
    $('form-link').href = CFG.FORM_URL;
    $('form-link').hidden = false;
    if (typeof qrcode !== 'function') return;
    const qr = qrcode(0, 'M');
    qr.addData(CFG.FORM_URL);
    qr.make();
    $('qr').innerHTML = qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
  }

  /* ---------- Zvezdice ---------- */
  function starsHtml(s) {
    const moj = HS.mojiGlasovi()[s.id];
    let html = `<div class="stars${moj ? ' locked' : ''}" role="group" aria-label="Oceni: ${esc(s.ime)}">`;
    // Redosled 5→1 zbog CSS efekta (flex row-reverse)
    for (let v = 5; v >= 1; v--) {
      html += `<button type="button" class="star${moj && v <= moj ? ' on' : ''}" data-v="${v}" aria-label="${v} od 5"${moj ? ' disabled' : ''}>★</button>`;
    }
    return html + '</div>';
  }

  function singerHtml(s, clone) {
    return `<div class="singer" data-id="${esc(s.id)}"${clone ? ' aria-hidden="true"' : ''}>
      <div class="singer__info">
        <span class="singer__line"><b class="singer__name">${esc(s.ime)}</b><span class="sep"> – </span><span class="singer__song">${esc(s.pesma)}</span></span>
        ${s.izvodjac ? `<span class="singer__artist">${esc(s.izvodjac)}</span>` : ''}
      </div>
      ${starsHtml(s)}
    </div>`;
  }

  function zakljucaj(id, ocena) {
    document.querySelectorAll(`.singer[data-id="${CSS.escape(id)}"] .stars`).forEach((st) => {
      st.classList.add('locked');
      st.querySelectorAll('.star').forEach((b) => {
        b.disabled = true;
        b.classList.toggle('on', Number(b.dataset.v) <= ocena);
      });
    });
  }
  function otkljucaj(id) {
    document.querySelectorAll(`.singer[data-id="${CSS.escape(id)}"] .stars`).forEach((st) => {
      st.classList.remove('locked');
      st.querySelectorAll('.star').forEach((b) => { b.disabled = false; b.classList.remove('on'); });
    });
  }

  /* ---------- Potvrda glasa ---------- */
  let modalOtvoren = false;
  let naCekanju = null; // { id, ocena }
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.hidden = true;
  modal.innerHTML = `
    <div class="modal__box" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <h3 id="modal-title">Potvrdi glas</h3>
      <p class="modal__who"></p>
      <div class="modal__stars" aria-hidden="true"></div>
      <p class="modal__ocena"></p>
      <p class="modal__note">Glas je konačan i posle ne može da se promeni.</p>
      <div class="modal__actions">
        <button type="button" class="btn btn--ghost" data-act="ne">Odustani</button>
        <button type="button" class="btn" data-act="da">Potvrdi glas</button>
      </div>
    </div>`;
  document.body.appendChild(modal);

  function oblikZvezdica(n) {
    return n === 1 ? 'zvezdicu' : n <= 4 ? 'zvezdice' : 'zvezdica';
  }

  function otvoriPotvrdu(singerEl, id, ocena) {
    naCekanju = { id, ocena };
    const ime = singerEl.querySelector('.singer__name').textContent;
    const pesma = singerEl.querySelector('.singer__song').textContent;
    modal.querySelector('.modal__who').innerHTML = `<b>${esc(ime)}</b> – ${esc(pesma)}`;
    modal.querySelector('.modal__stars').innerHTML =
      [1, 2, 3, 4, 5].map((v) => `<span class="${v <= ocena ? 'on' : ''}">★</span>`).join('');
    modal.querySelector('.modal__ocena').textContent = `Daješ ${ocena} ${oblikZvezdica(ocena)}`;
    modal.hidden = false;
    modalOtvoren = true;
    document.body.classList.add('modal-open');
    modal.querySelector('[data-act="da"]').focus();
  }

  function zatvoriPotvrdu() {
    modal.hidden = true;
    modalOtvoren = false;
    naCekanju = null;
    document.body.classList.remove('modal-open');
    pauziraj(1500);
  }

  modal.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]');
    if (e.target === modal || (act && act.dataset.act === 'ne')) return zatvoriPotvrdu();
    if (act && act.dataset.act === 'da' && naCekanju) {
      const { id, ocena } = naCekanju;
      zatvoriPotvrdu();
      posaljiGlas(id, ocena);
    }
  });
  document.addEventListener('keydown', (e) => {
    if (modalOtvoren && e.key === 'Escape') zatvoriPotvrdu();
  });

  $('ticker-track').addEventListener('click', (e) => {
    const btn = e.target.closest('.star');
    if (!btn || btn.disabled) return;
    const id = btn.closest('.singer').dataset.id;
    const ocena = Number(btn.dataset.v);
    if (HS.mojiGlasovi()[id]) return;
    otvoriPotvrdu(btn.closest('.singer'), id, ocena);
  });

  async function posaljiGlas(id, ocena) {
    if (HS.mojiGlasovi()[id]) return;
    pauziraj(3000);
    zakljucaj(id, ocena);
    HS.sacuvajGlas(id, ocena);
    try {
      const r = await HS.glasaj(id, ocena);
      if (r.ok) HS.toast(`Hvala na glasu! (${ocena} ★)`);
      else if (r.reason === 'already') HS.toast('Za ovog pevača je već glasano sa ovog telefona.');
      else throw new Error(r.error || 'greška');
      osvezi();
    } catch (err) {
      const v = HS.mojiGlasovi(); delete v[id];
      localStorage.setItem('hs_votes', JSON.stringify(v));
      otkljucaj(id);
      HS.toast('Glas nije poslat, pokušaj ponovo.');
    }
  }

  /* ---------- Lista koja se vrti ---------- */
  const ticker = $('ticker');
  const track = $('ticker-track');
  const BRZINA = 28; // piksela u sekundi
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let pos = 0, petlja = 0, pauzaDo = 0, hover = false, last = 0, potpis = null;

  function pauziraj(ms) { pauzaDo = Math.max(pauzaDo, performance.now() + ms); }

  ticker.addEventListener('mouseenter', () => { hover = true; });
  ticker.addEventListener('mouseleave', () => { hover = false; pos = ticker.scrollTop; });
  ticker.addEventListener('touchstart', () => pauziraj(4000), { passive: true });
  ticker.addEventListener('touchend', () => { pos = ticker.scrollTop; pauziraj(3000); }, { passive: true });
  ticker.addEventListener('wheel', () => { pauziraj(3000); }, { passive: true });
  ticker.addEventListener('focusin', () => pauziraj(5000));

  function frame(t) {
    const dt = last ? Math.min(t - last, 100) : 0;
    last = t;
    if (petlja > 0 && !hover && !modalOtvoren && t > pauzaDo && !reduceMotion) {
      pos += (BRZINA * dt) / 1000;
      if (pos >= petlja) pos -= petlja;
      ticker.scrollTop = pos;
    } else if (petlja > 0) {
      // ručno skrolovanje: drži poziciju u petlji
      if (ticker.scrollTop >= petlja) ticker.scrollTop -= petlja;
      pos = ticker.scrollTop;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  function prikaziUcesnike(singers) {
    $('singer-count').textContent = singers.length;
    const novi = singers.map((s) => `${s.id}|${s.ime}|${s.pesma}|${s.izvodjac}`).join('#');
    if (novi === potpis) return; // ništa novo – ne diraj listu (da ne skače)
    potpis = novi;

    if (!singers.length) {
      track.innerHTML = '<div class="empty">Još nema prijavljenih pevača. Budi prvi – skeniraj QR kod!</div>';
      petlja = 0;
      return;
    }
    track.innerHTML = singers.map((s) => singerHtml(s, false)).join('');
    ticker.classList.remove('is-looping');
    // Ako lista ne staje u prozor, dupliraj je da bi se beskonačno vrtela
    if (track.scrollHeight > ticker.clientHeight + 4) {
      track.insertAdjacentHTML('beforeend', singers.map((s) => singerHtml(s, true)).join(''));
      const first = track.children[0];
      const firstClone = track.children[singers.length];
      petlja = firstClone.offsetTop - first.offsetTop;
      ticker.classList.add('is-looping');
      if (pos >= petlja) pos = pos % petlja;
      ticker.scrollTop = pos;
    } else {
      petlja = 0;
      pos = 0;
      ticker.scrollTop = 0;
    }
  }

  /* ---------- Rezultati ---------- */
  function glasovaTekst(n) {
    const m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return `${n} glas`;
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return `${n} glasa`;
    return `${n} glasova`;
  }

  function prikaziRezultate(singers) {
    const sorted = singers.slice().sort((a, b) =>
      (b.votes > 0) - (a.votes > 0) || b.avg - a.avg || b.votes - a.votes || a.ime.localeCompare(b.ime));
    if (!sorted.length) {
      $('results').innerHTML = '<li class="empty">Rezultati će se pojaviti kad krene glasanje.</li>';
      return;
    }
    let rank = 0;
    $('results').innerHTML = sorted.map((s) => {
      const ima = s.votes > 0;
      if (ima) rank++;
      const pct = ima ? (s.avg / 5) * 100 : 0;
      return `<li class="result${ima ? '' : ' result--none'}${ima && rank <= 3 ? ' result--top' + rank : ''}">
        <span class="rank">${ima ? rank : '–'}</span>
        <div class="result__info">
          <span class="singer__line"><b>${esc(s.ime)}</b><span class="sep"> – </span>${esc(s.pesma)}</span>
          <span class="mini-stars" aria-hidden="true"><span style="width:${pct}%">★★★★★</span>★★★★★</span>
        </div>
        <div class="result__score">
          <span class="avg">${ima ? s.avg.toFixed(1).replace('.', ',') : '—'}</span>
          <small>${ima ? glasovaTekst(s.votes) : 'bez glasova'}</small>
        </div>
      </li>`;
    }).join('');
  }

  /* ---------- Učitavanje ---------- */
  let infoPrikazan = false;
  async function osvezi() {
    try {
      const data = await HS.ucitaj();
      if (!infoPrikazan) { prikaziInfo(data.events); infoPrikazan = true; }
      prikaziUcesnike(data.singers || []);
      prikaziRezultate(data.singers || []);
      const d = new Date();
      $('updated').textContent = `Poslednje osvežavanje: ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
    } catch (e) {
      console.warn(e);
      if (!infoPrikazan) { prikaziInfo([]); infoPrikazan = true; }
      $('updated').textContent = 'Ne mogu da osvežim listu – pokušavam ponovo…';
    }
  }

  prikaziInfo([]);
  napraviQR();
  osvezi();
  setInterval(osvezi, CFG.REFRESH_MS || 20000);
})();
