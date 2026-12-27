# Firebase — Dillo Crocodillo (DCD)

Stan na 2026-12-27: Firebase jest już podłączony w aplikacji przez
`src/lib/firebase.ts` (Auth z logowaniem Google + Firestore) i konfigurację
appletu AI Studio `firebase-applet-config.json`. DilloMem jest wbudowany
w tę samą aplikację (`src/components/DilloMemStudio.tsx`, zakładka admina
„DilloMem · Odzież → Marketplace”), więc osobny projekt Firebase dla
DilloMem nie jest potrzebny i nie należy go duplikować.

## Konfiguracja docelowa (poza AI Studio)

Gdy aplikacja wyjdzie poza AI Studio, wartości konfiguracji należy podać
przez zmienne środowiskowe `VITE_FIREBASE_*` (patrz `.env.example`) albo
sekrety GitHub Actions — nigdy w czacie i nigdy jako nowe klucze w repo.
Do tego czasu obowiązuje istniejąca konfiguracja appletu.

Kroki dla właściciela projektu:
1. console.firebase.google.com → projekt → Authentication: włącz
   e-mail/hasło i Google, dodaj `mtcorpo.github.io` do Authorized domains.
2. Firestore: reguły z `firestore.rules` w tym repo.
3. Wartości `firebaseConfig` wpisz do lokalnego `.env` wg `.env.example`.

Płatności nie są aktywowane — marketplace działa w trybie demonstracyjnym.
