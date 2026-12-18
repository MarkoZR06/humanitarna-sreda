/* =========================================================
   PODEŠAVANJA SAJTA – ovde menjaš linkove i osnovne podatke
   ========================================================= */
window.HS_CONFIG = {
  // Link Google Apps Script web aplikacije (završava se sa /exec).
  // Dok je prazno, sajt radi u DEMO režimu sa primer podacima.
  API_URL: 'https://script.google.com/macros/s/AKfycbx0rYjJ01lQdljts0UDbuRMxmynu_77l1mRS4cVkIKdh0TVt-Ipq597jc2aWLoDh8b7/exec',

  // Link Google Form-e za prijavu pevača (od njega se pravi QR kod).
  FORM_URL: 'https://docs.google.com/forms/d/e/1FAIpQLSfqAbKe1eaj4-cEITPZm_w2XmQXAglqO38v68wP32EOJyUENw/viewform',

  // Na koliko milisekundi se osvežavaju liste (20000 = 20 sekundi).
  REFRESH_MS: 20000,

  // Cena ulaza za trenutni događaj.
  ULAZ: '300 dinara',

  // Koliko sati posle početka se događaj smatra "u toku".
  TRAJANJE_SATI: 5,

  // Sledeći događaj za odbrojavanje na naslovnoj. Koristi se kad u tabu
  // "Dogadjaji" u Google Sheetu nema nijednog budućeg događaja.
  // (Ako upišeš budući događaj u Sheet, on ima prednost.)
  SLEDECI_DOGADJAJ: {
    naziv: 'Arcade Night',
    datum: '2026-12-23T19:00:00',
    mesto: 'BK Kvart, Trifkovićev trg 5',
    opis: 'Sledeća Humanitarna Sreda. Više detalja uskoro.',
    stranica: 'arcade.html'
  }
};
