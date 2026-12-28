# Wspólne funkcje MTC — Dillo Crocodillo (DCD)

Stan: 2026-12-28. Zasada Mikro: „Wszystko aktywujesz” — aktywne jest
wszystko, co działa bez kluczy, formy prawnej i kont płatniczych.
Reszta jest jawnie demo albo zablokowana (tabela na końcu).
Żadnych kluczy w repo ani w czacie; wygląd i marketplace bez zmian
(marketplace 180 produktów, committed `dist/` nietknięty).

## 1. Logowanie — wyłącznie Firebase, jeden projekt AI Studio

- Jeden projekt Firebase (applet AI Studio) dla całej grupy MTC.
  Zweryfikowano 2026-12-28: `firebase-applet-config.json` w DCD
  i w Ghost Drive Elite wskazuje ten sam projekt (identyczny
  `projectId`), więc profil jest wspólny bez migracji.
- Konfiguracja w kodzie: `src/lib/firebase.ts` (Auth + Firestore).
  Docelowo wartości `VITE_FIREBASE_*` z sekretów GitHub Actions
  (patrz `.env.example`, `docs/workflow-env.example.yml`) — dziś
  obowiązuje konfiguracja appletu, nic nie trzeba wpisywać.
- Profil: jeden dokument `users/{uid}` w Firestore, wspólny dla
  aplikacji MTC. Rola (`role`) wynika z weryfikacji (tożsamość,
  kwalifikacje, umowa, nadanie przez admina), nigdy z dostawcy
  logowania. Szczegóły: `docs/LOGOWANIE-MTC-FIREBASE-SOCIAL.md`.
- Aktywne w kodzie: gość (przeglądanie bez konta), Google,
  e-mail/hasło, Facebook i Apple (przyciski + providery w kodzie).
- Zablokowane po stronie konsoli (Mikro): włączenie Facebook/Apple
  w Firebase Console (Facebook: aplikacja Meta; Apple: konto Apple
  Developer) oraz `mtcorpo.github.io` w Authorized domains, jeśli
  jeszcze nie ma. WhatsApp/Instagram nie mają dostawcy Firebase
  Auth — tylko kontakt/link, nie logowanie.

## 2. Płatności — wyłącznie Stripe, poza DilloMem demo

- Marketplace DCD: Stripe Checkout w trybie demo. Na GitHub Pages
  nie ma backendu, więc bramka jest testowa i nieaktywna — zamówienie
  zapisuje się bez prawdziwego obciążenia (`CartCheckoutDrawer`).
  Metody BLIK / karta / P24 / Apple Pay to metody wewnątrz Stripe
  Checkout, nie osobni operatorzy.
- `STRIPE_SECRET_KEY` tylko na backendzie (`server.ts`, poza Pages),
  nigdy z prefiksem `VITE_`, nigdy w repo/czacie. Publishable key
  testowy jako sekret Actions `VITE_STRIPE_PUBLISHABLE_KEY`.
- Stripe Connect (subkonta sprzedawców/producentów, podział wypłat):
  specyfikacja demo, nic nieaktywowane. Aktywacja dopiero po formie
  prawnej MTC i koncie Stripe — to jest bloker, nie kod.
- DilloMem Base44 (https://dillomem.base44.app) działa faktycznie
  wg Mikro — w tym repo tylko odnośnik i dokumentacja, bez integracji
  i bez kluczy. DilloMem Studio wbudowane w DCD publikuje do
  marketplace; jego płatności w DCD pozostają demo jak wyżej.
- Wyjątek do decyzji Mikro przed produkcją: dobrowolny datek
  „Szybki BLIK na telefon” dla Twórcy (`SupportAndLegalBar`) działa
  poza Stripe. Zgodnie z zasadą „płatności wyłącznie Stripe” do
  migracji na Stripe Payment Link albo świadomego zostawienia jako
  osobny datek twórcy, poza marketplace. W tym zadaniu nie ruszany
  (bez zmiany wyglądu).

## 3. Google Maps — obecny klucz AI Studio jako sekret Actions

- Kod już czyta `import.meta.env.VITE_GOOGLE_MAPS_API_KEY`
  (`LiveMapView`, `HomeLiveMapsSection`, `CommunityMiniMap`);
  bez klucza pokazuje komunikat/fallback demo, aplikacja działa.
- Mikro: wpisz obecny klucz AI Studio jako sekret GitHub Actions
  o nazwie `VITE_GOOGLE_MAPS_API_KEY` (nie w czacie, nie w repo).
  Klucz `VITE_` jest widoczny w bundlu — ogranicz go w Google Cloud
  do referrerów `mtcorpo.github.io/*` i tylko Maps JavaScript API.
- Wzorzec workflow z mapowaniem sekretów: `docs/workflow-env.example.yml`
  (plik przykładowy — NIE jest w `.github/workflows`, nic nie
  uruchamia; Mikro kopiuje go po nadaniu uprawnienia Workflows).

## 4. Aktywne / demo / zablokowane

| Funkcja | Stan |
|---|---|
| Gość, przeglądanie, marketplace 180 produktów | aktywne (demo) |
| Logowanie Google + e-mail/hasło, profil `users/{uid}`, role | aktywne w kodzie |
| Facebook / Apple logowanie | kod gotowy, zablokowane: włączenie w konsoli Firebase |
| Google Maps | kod gotowy, zablokowane: sekret Actions `VITE_GOOGLE_MAPS_API_KEY` |
| Stripe Checkout DCD | demo, bramka testowa, nieaktywna na Pages |
| Stripe Connect subkonta | demo/specyfikacja, zablokowane: forma prawna + konto Stripe |
| DilloMem Base44 | działa wg Mikro, tu tylko odnośnik |
| Datek BLIK na telefon | aktywny poza Stripe — decyzja Mikro (migracja/zostawić) |
| Workflow Actions z sekretami | przykład w `docs/`, zablokowane: uprawnienie Workflows + sekrety |
