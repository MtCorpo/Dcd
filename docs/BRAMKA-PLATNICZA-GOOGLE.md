# Bramka płatnicza DCD — Stripe Checkout, Google, mapy

Stan: 2026-12-29. Zasada Mikro: wszystko gotowe jak w
dillocrocodillo.ai.studio, jedno konto Stripe z DilloMem, DCD dokładane
do niego, bez nowych kont. BLIK zostaje. Ceny bez zmian.

## 1. Bramka płatnicza

- Frontend: `src/lib/payments.ts` — `createCheckoutSession()` woła
  `POST /api/payments/create-session` z pozycjami koszyka; odpowiedź
  `checkoutUrl` przekierowuje do Stripe Checkout. Metody: BLIK, karta,
  Przelewy24, Apple Pay (metody wewnątrz Stripe).
- Klucz publikowalny tylko z sekretu Actions
  `VITE_STRIPE_PUBLISHABLE_KEY` (Mikro: GitHub → MtCorpo/Dcd → Settings →
  Secrets and variables → Actions). Bez kluczy w repo i w czacie.
- Backend (specyfikacja/demo): endpoint już jest w `server.ts`
  (`/api/payments/create-session`, Stripe REST, sekret
  `STRIPE_SECRET_KEY` tylko po stronie backendu). Na GitHub Pages
  backend nie działa, więc frontend jawnie przechodzi w tryb demo
  `test_gateway` (zamówienie zapisane, bez obciążenia). Docelowo ten
  sam endpoint na Firebase Functions albo Cloudflare Workers, sekret
  jako sekret funkcji, webhook `checkout.session.completed` zmienia
  status zamówienia na `paid`, podział Stripe Connect po formie prawnej.
- Aktywacja produkcyjna czeka na: logowanie Mikro do Stripe
  (dillocrocodillo@gmail.com, passkey/hasło), sekret publikowalny
  w Actions, backend /api/*, forma prawna do rozliczeń Connect.

## 2. Logowanie Google / Firebase

- Firebase Auth jak w AI Studio: Google, e-mail/hasło, gość;
  Facebook/Apple w kodzie, włączenie w konsoli Firebase po stronie
  Mikro (Meta app / Apple Developer, Authorized domains
  `mtcorpo.github.io`).
- Konfiguracja: sekrety `VITE_FIREBASE_*` mają pierwszeństwo, bez nich
  konfiguracja appletu AI Studio (konto rec.global2@gmail.com).
  Jeden profil `users/{uid}`.

## 3. Usługi Google i mapy

- Google Maps z sekretu `VITE_GOOGLE_MAPS_API_KEY` (ograniczyć
  w Google Cloud do referrerów `mtcorpo.github.io/*`, tylko Maps
  JavaScript API). Bez klucza fallback OpenStreetMap
  (`OsmFallbackMap`) zamiast pustego komunikatu; CommunityMiniMap ma
  własny fallback SVG.

## 4. Porównanie z dillocrocodillo.ai.studio

Publiczne pobranie 2026-12-29: strona odpowiada, ale bez czytelnej
treści (ekran przejściowy SPA), więc różnic wizualnych nie da się
zweryfikować bez logowania Mikro na rec.global2@gmail.com.
Funkcjonalnie wersja GitHub ma ten sam projekt Firebase/applet,
logowanie Google, mapy Google po dodaniu sekretu i marketplace
z bramką Stripe w trybie demo do czasu backendu.
