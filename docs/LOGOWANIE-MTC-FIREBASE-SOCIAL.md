# Logowanie MTC — jeden profil, Firebase i social media

Status: specyfikacja, tryb demonstracyjny. Żadnych kluczy w repo —
konfiguracja wyłącznie z `VITE_FIREBASE_*` / sekretów Actions.
Zasada Mikro (2026-12-27): logowanie wszędzie przez Firebase —
Facebook, Google i inne social media — pod jednym stworzonym profilem MTC.

## 1. Jeden profil MTC
- Jedno konto Firebase Auth = jeden profil MTC (`users/{uid}` w Firestore)
  wspólny dla wszystkich aplikacji grupy MicroTechCorpo.
- Profil: imię/nazwa, e-mail, telefon, adres, język, kraj, zdjęcie,
  zgody RODO, Punkty Dillo, karta DCD NFC, subkonto rozliczeń.
- Logowanie w jednej aplikacji = ten sam profil w pozostałych
  (ten sam projekt Firebase dla całej grupy, domeny aplikacji
  w Authorized domains).

## 2. Dostawcy logowania
| Dostawca | Firebase Auth | Uwagi |
|---|---|---|
| Google | tak, działa (Dcd, MtcWork, Mk-express po konfiguracji) | podstawowy |
| Facebook | tak (FacebookAuthProvider) | wymaga aplikacji Meta i sekretu w konsoli Firebase, nie w repo |
| Apple | tak (OAuthProvider apple.com) | wymaga konta Apple Developer |
| E-mail/hasło | tak | weryfikacja e-mail, reset hasła |
| Telefon/SMS | tak (PhoneAuth) | koszt SMS, etap późniejszy |
| WhatsApp | NIE ma dostawcy Firebase | tylko link/kontakt, nie logowanie |
| X (Twitter) | tak (TwitterAuthProvider) | opcjonalnie, niski priorytet |
| Instagram | NIE ma dostawcy Firebase | tylko link do profilu, nie logowanie |
| Gość | anonimowo / bez konta | przeglądanie i zamówienie testowe |

Przyciski WhatsApp/Instagram w panelach logowania oznaczamy
„w budowie / kontakt”, nie udajemy logowania.

## 3. Role profilu
- klient, pracownik, kurier, medyk, kierowca, pomocnik,
  licencjobiorca/operator lokalu, dostawca lokalny, producent,
  ambasador, admin MTC.
- Rola nie wynika z dostawcy logowania, tylko z weryfikacji
  (tożsamość, kwalifikacje, umowa) zapisanej w profilu.
- Uprawnienia przez custom claims / reguły Firestore per rola;
  admin tylko dla kont MTC po weryfikacji.

## 4. Łączenie kont
- Ten sam e-mail z Google i Facebooka = jedno konto po potwierdzeniu
  (account linking w Firebase), bez duplikatów profilu.
- Konflikt e-maila: użytkownik loguje się pierwszym dostawcą
  i łączy drugi w ustawieniach profilu.
- Usunięcie konta: eksport danych, usunięcie profilu i subkonta
  według RODO, historia zamówień anonimizowana księgowo.

## 5. RODO i bezpieczeństwo
- Zgody osobno: konto, marketing, lokalizacja, powiadomienia.
- Dane profilu tylko do celów usługi; social login pobiera
  wyłącznie imię, e-mail i zdjęcie.
- Hasła nigdy w repo ani czacie; sekrety dostawców tylko
  w konsoli Firebase / sekretach Actions.
- Reguły Firestore: użytkownik widzi tylko swój profil i zamówienia,
  admin widzi zakres swojej roli.

## 6. Etapy per aplikacja
| Aplikacja | Stan | Następny krok |
|---|---|---|
| Dcd | Google działa, Facebook/Apple dodane w kodzie | włączyć dostawców w konsoli Firebase |
| Mk-express | panel logowania gotowy, Firebase warunkowy | projekt Firebase Mikro + wartości |
| MtcWork | Firebase Auth e-mail/social w kodzie | wspólny projekt MTC, role pracowników |
| Mmt | demo | panel logowania po pilotażu |
| Microtechcorpo | hub z adminem | wspólny profil MTC |
| Mtcos | centrum agentów | logowanie admin/agent, role |

Kolejność: wspólny projekt Firebase MTC → Google/Facebook/Apple/e-mail
we wszystkich aplikacjach → role i weryfikacja → subkonta rozliczeń.
Aktywacja produkcyjna po formie prawnej MTC.
