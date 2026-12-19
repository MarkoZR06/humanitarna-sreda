# Uputstvo: povezivanje sajta sa Google Sheetom

## 1. Google Forma (prijava pevača)

1. Otvori [forms.google.com](https://forms.google.com) i napravi novu formu, npr. „Prijava za karaoke – Humanitarna Sreda".
2. Dodaj **tačno ova 3 pitanja, ovim redom** (sva tipa *Short answer*, sva obavezna):
   1. `Ime ili nadimak`
   2. `Izvođač`
   3. `Naziv pesme`
3. U podešavanjima forme isključi prikupljanje email adresa. U suprotnom forma dodaje kolonu i pomera ostale.
4. Na tabu **Responses** klikni **Link to Sheets** → *Create a new spreadsheet*.
5. Kopiraj link forme (dugme **Send** → ikonica linka). To je `FORM_URL`.

## 2. Google Sheet

1. Otvori Sheet koji je forma napravila.
2. Tab sa odgovorima (npr. „Form Responses 1") **preimenuj u `Prijave`**.
3. **Extensions → Apps Script**. Obriši sve što piše, nalepi ceo sadržaj fajla `apps-script/Code.gs` i sačuvaj (Ctrl+S).
4. Gore izaberi funkciju **`setup`** i klikni **Run**. Google će tražiti dozvole: *Review permissions* → tvoj nalog → *Advanced* → *Go to … (unsafe)* → *Allow*.
   Funkcija pravi tabove `Glasovi` i `Dogadjaji` i dodaje kolonu `Odobreno` (DA/NE) u `Prijave`.

## 3. Objavljivanje skripte (API za sajt)

1. U Apps Scriptu: **Deploy → New deployment**.
2. Kod *Select type* (zupčanik) izaberi **Web app**.
3. Podesi:
   - *Execute as*: **Me**
   - *Who has access*: **Anyone**
4. **Deploy**, pa kopiraj **Web app URL** (završava se sa `/exec`). To je `API_URL`.

> Ako kasnije menjaš kod skripte: **Deploy → Manage deployments → olovka → Version: New version → Deploy**. Tako URL ostaje isti.

## 4. Upisivanje linkova u sajt

U fajlu `js/config.js` popuni:

```js
API_URL: 'https://script.google.com/macros/s/..../exec',
FORM_URL: 'https://docs.google.com/forms/d/e/..../viewform',
```

Kad je `API_URL` popunjen, žuta oznaka „DEMO režim" nestaje.

## 5. Kako se koristi tokom događaja

- **Odobravanje pevača:** u tabu `Prijave`, kolona E, izaberi **DA**. Pevač se na sajtu pojavljuje posle najviše ~20 sekundi. Sa **NE** ili praznom ćelijom pevač se ne prikazuje.
- **Događaji:** u tab `Dogadjaji` upiši red za svaki događaj:

  | Datum i vreme | Naziv | Opis | Mesto | Slika (link) | Stranica |
  |---|---|---|---|---|---|
  | 09.12.2026 20:00 | Karaoke veče | Karaoke za Petru i Veru | … | (opciono) | karaoke.html |

  Najbliži budući događaj ide u odbrojavanje na naslovnoj. Događaji kojima je prošao datum automatski prelaze na stranicu „Događaji".
- **Novi događaj za novog korisnika pomoći:** tekst i račune menjaš u `js/cilj.js`, cenu ulaza u `js/config.js`.
- **Glasovi:** tab `Glasovi` popunjava skripta. Ne briši ga tokom događaja. Ako želiš da resetuješ glasanje za novo veče, obriši sve redove osim prvog.

## 6. Postavljanje na InfinityFree

1. Uloguj se na InfinityFree → *Control Panel* → **Online File Manager** (ili FTP, npr. FileZilla).
2. Uđi u folder **`htdocs`**.
3. Uploaduj: `index.html`, `dogadjaji.html`, `arcade.html` i foldere `css`, `js`, `assets`.
   Folder `apps-script` i ovaj fajl **ne** treba da idu na server.
