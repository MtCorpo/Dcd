# Agent kompletowania zamówień Dillo — pojedyncze sztuki eco

Status: specyfikacja, tryb demonstracyjny, płatności nieaktywne.
Zasada Mikro (2026-12-27): w Dillo mamy agenta kompletowania zamówień —
jeden odpowiada za NFC, inni za materiał, inni wysyłają na koniec
do klienta pojedyncze sztuki w programie eko.

## 1. Model
Eco made-to-order bez magazynów: każda sztuka powstaje pod konkretne
zamówienie klienta. Agent kompletowania prowadzi zamówienie przez
etapy i pilnuje, żeby nic nie zalegało i nic nie produkowało się
na zapas.

## 2. Przepływ zamówienia
1. **Zamówienie** — klient wybiera projekt (DilloMem Studio / drop),
   rozmiar i bazę; zamówienie trafia do agenta kompletowania
   ze statusem `nowe`.
2. **Agent NFC** — przydziela kartę/tag NFC i Virtual Guardian:
   unikalny identyfikator sztuki, paszport produktu (DPP),
   powiązanie z profilem klienta i Punktami Dillo.
   Start: karta/tag; wszyte NFC przy seriach od 500 szt.
3. **Agent materiału** — dobiera bazę eco (organiczna bawełna,
   materiały z recyklingu), zamawia dokładnie jedną sztukę
   u producenta/drukarni, pilnuje jakości i terminu.
   Żadnych zapasów magazynowych.
4. **Produkcja** — druk/haft/szycie pojedynczej sztuki,
   kontrola jakości, zdjęcie gotowej sztuki do klienta.
5. **Agent wysyłki** — pakowanie eco, etykieta, wysyłka prosto
   do klienta, śledzenie przesyłki, powiadomienia w profilu MTC.
6. **Po dostawie** — aktywacja NFC przez klienta, Virtual Guardian,
   punkty bonusowe, opcja zwrotu/recyklingu.

## 3. Statusy zamówienia
`nowe → nfc-przydzielone → material-zamowiony → w-produkcji →
kontrola-jakosci → wyslane → dostarczone → nfc-aktywne`
oraz `zwrot`, `recykling`, `anulowane`. Klient widzi status
w panelu, admin widzi kolejkę agenta kompletowania.

## 4. Rozliczenia i subkonta
- Klient płaci raz; podział przez subkonta marketplace:
  producent materiału, drukarnia/szwalnia, kurier, MTC
  (marka, agent, NFC), do 5% zysku na ochronę gadów.
- Rozliczenie producenta po wysyłce sztuki, nie przed produkcją
  serii — brak kapitału zamrożonego w magazynie.
- Aktywacja płatności po formie prawnej MTC.

## 5. Zwroty i recykling RGE
- Zwrot sztuki: ocena stanu, odsprzedaż jako unikat albo
  recykling materiałowy RGE/GAL; NFC dezaktywowane lub
  przepisywane na nowego właściciela.
- Zużyta odzież klienta: program zwrotu do recyklingu,
  punkty bonusowe, obieg zamknięty MicroTechCorpo.

## 6. Panel admina
- Kolejka zamówień agenta kompletowania z etapami i terminami.
- Agenci: NFC, materiał, produkcja, wysyłka — zadania, statusy,
  alerty opóźnień.
- Raporty: czas realizacji pojedynczej sztuki, koszt, ślad
  materiałowy, zwroty i recykling.

## 7. Etapy wdrożenia
Demo (statusy i dokumentacja) → pilot z jedną drukarnią
i kartami NFC → subkonta rozliczeń → skala dropów i licencje.
