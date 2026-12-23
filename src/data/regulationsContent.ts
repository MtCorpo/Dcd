export interface RegulationClause {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface RegulationPart {
  id: string;
  partLabel: string;
  title: string;
  clauses: RegulationClause[];
}

export const LOGIN_SHORT_PRIVACY_NOTICE = {
  title: 'Bezpieczeństwo i Prywatność w DilloCrocodillo',
  body: 'Logując się do aplikacji, akceptujesz Regulamin Społeczności, Regulamin Geolokalizacji, Regulamin Marketplace oraz Politykę Prywatności (RODO / MTC OS). Twój profil w społeczności jest chroniony losowym pseudonimem aż do momentu zaakceptowania znajomego. Twoja lokalizacja na Mini-Mapie jest opóźniona i przesunięta losowo o 10–20 km. Usunięte wiadomości z czatu znikają trwale z serwerów. Nie sprzedajemy Twoich danych i nie profilujemy Cię reklamowo. Publikacja nagości lub treści obraźliwych skutkuje natychmiastowym usunięciem konta.',
};

export const DILLO_REGULATIONS_PARTS: RegulationPart[] = [
  {
    id: 'part-1',
    partLabel: 'CZĘŚĆ I',
    title: 'Regulamin Społeczności i Korzystania z Aplikacji DilloCrocodillo',
    clauses: [
      {
        heading: '§ 1. Postanowienia ogólne',
        paragraphs: [
          'Niniejszy Regulamin określa zasady korzystania z platformy społecznościowej DilloCrocodillo, w tym zasady publikacji treści, ochrony tożsamości, geolokalizacji, komunikacji oraz korzystania z modułu Marketplace.',
          'Rejestracja w serwisie, logowanie lub przeglądanie zasobów w trybie gościa oznacza akceptację niniejszego Regulaminu oraz Polityki Prywatności.',
        ],
      },
      {
        heading: '§ 2. Rejestracja, weryfikacja i odzyskiwanie konta',
        paragraphs: [
          'Utworzenie pełnego profilu wymaga podania i weryfikacji daty urodzenia, określenia płci (Mężczyzna / Kobieta) oraz potwierdzenia adresu e-mail przypisanego do konta.',
          'Opcjonalnie Użytkownik może powiązać z kontem numer telefonu lub zewnętrzne konto w mediach społecznościowych w celu dodatkowego zabezpieczenia oraz odzyskiwania dostępu do profilu.',
        ],
      },
      {
        heading: '§ 3. System losowych pseudonimów (Nicków) i ujawnianie tożsamości',
        paragraphs: [
          'W celu zachowania pełnej prywatności podczas przeglądania społeczności przez gości oraz użytkowników niebędących w relacji znajomości, system automatycznie wyświetla losowo przydzielone pseudonimy (nicki).',
          'Prawdziwe dane profilowe (imię, nazwisko, pełna nazwa profilu) są chronione i pozostają ukryte dla osób postronnych.',
          'Pełna nazwa profilu, imię i nazwisko zostają odblokowane i widoczne w zakładce Znajomi dopiero po wysłaniu zaproszenia i jego obustronnym zaakceptowaniu przez obu Użytkowników.',
        ],
      },
      {
        heading: '§ 4. Statusy widoczności i zarządzanie profilem',
        paragraphs: [
          'Użytkownik posiada pełną kontrolę nad swoją widocznością w społeczności i w każdej chwili może ustawić jeden z trzech statusów:',
          'Wyszukiwarka społeczności umożliwia filtrowanie profili według kraju, regionu, miasta, wieku oraz płci wyłącznie wśród profili, które nie mają aktywnej opcji ukrycia.',
        ],
        bullets: [
          'Online – profil jest aktywny w społeczności.',
          'Zajęty – profil widnieje jako niedostępny do rozmów.',
          'Ukryj profil – profil zostaje całkowicie wyłączony z wyników wyszukiwania, proponowanych profili oraz podglądu społeczności.',
        ],
      },
      {
        heading: '§ 5. Zasady publikacji zdjęć i treści zabronione',
        paragraphs: [
          'Wyłączną odpowiedzialność za publikowane zdjęcia i grafiki ponosi Użytkownik, który je zamieścił. Administrator platformy DilloCrocodillo nie prowadzi premoderacji przed publikacją i nie ponosi odpowiedzialności za materiały dodawane przez Użytkowników.',
          'Użytkownik oświadcza, że posiada prawa autorskie do publikowanych zdjęć oraz zgodę osób na nich uwidocznionych.',
          'Obowiązuje bezwzględny zakaz publikowania zdjęć i grafik zawierających:',
        ],
        bullets: [
          'Nagość, treści erotyczne, pornograficzne lub o charakterze seksualnym (w tym grafiki i rysunki).',
          'Treści obraźliwe, wulgarne, przemocowe, dyskryminujące lub urażające innych członków społeczności.',
          'Treści naruszające przepisy prawa lub dobra osobiste osób trzecich.',
        ],
      },
      {
        heading: '§ 6. Rubryka „Zgłoś profil” i natychmiastowe usuwanie kont',
        paragraphs: [
          'Każdy Użytkownik ma prawo zgłosić profil lub zdjęcie naruszające Regulamin za pomocą funkcji Zgłoś profil.',
          'W przypadku wykrycia niezgodnych grafik przez systemy zabezpieczeń lub po zatwierdzeniu zgłoszenia przez moderatora, niezgodne zdjęcie oraz cały profil Użytkownika zostają trwale i nieodwracalnie usunięte z platformy DilloCrocodillo bez wcześniejszego ostrzeżenia.',
        ],
      },
    ],
  },
  {
    id: 'part-2',
    partLabel: 'CZĘŚĆ II',
    title: 'Regulamin Geolokalizacji i Mini-Mapy Społeczności',
    clauses: [
      {
        heading: '§ 1. Zasada braku śledzenia w czasie rzeczywistym',
        paragraphs: [
          'Platforma DilloCrocodillo nigdy nie rejestruje, nie przechowuje ani nie udostępnia dokładnych współrzędnych GPS Użytkownika w czasie rzeczywistym.',
          'Wyświetlanie proponowanych profili „w pobliżu” oraz lokalizacji na Mini-Mapie opiera się wyłącznie na przybliżonym obszarze geograficznym.',
        ],
      },
      {
        heading: '§ 2. Opóźnienie czasowe i losowy błąd położenia (10–20 km)',
        paragraphs: [
          'Każda pinezka wyświetlana na Mini-Mapie Społeczności jest generowana z zastosowaniem celowego opóźnienia czasowego oraz algorytmu losowego przesunięcia (błędu położenia) w promieniu od 10 km do 20 km od przybliżonego rejonu Użytkownika.',
          'Rozwiązanie to gwarantuje ochronę fizyczną Użytkownika i uniemożliwia ustalenie jego faktycznego miejsca pobytu.',
        ],
      },
      {
        heading: '§ 3. Kafelek aktywacji pinezki na Mini-Mapie',
        paragraphs: [
          'Użytkownik samodzielnie decyduje o widoczności na Mini-Mapie za pomocą dedykowanego kafelka Włącz / Wyłącz pinezkę na mapie w swoim profilu.',
          'Po włączeniu opcji i ustawieniu statusu Online, na Mini-Mapie w zakładce Społeczność pojawia się znacznik w formie miniaturki zdjęcia profilowego z losowo przydzielonym nickiem.',
          'Kliknięcie pinezki na mapie umożliwia wyłącznie otwarcie podglądu profilu oraz wysłanie zaproszenia do znajomych. Wyłączenie kafelka natychmiast usuwa pinezkę z mapy.',
        ],
      },
    ],
  },
  {
    id: 'part-3',
    partLabel: 'CZĘŚĆ III',
    title: 'Regulamin Czatu i Trwałego Usuwania Danych (Zero-Retention)',
    clauses: [
      {
        heading: '§ 1. Natychmiastowe i trwałe kasowanie wiadomości',
        paragraphs: [
          'Historia czatu pomiędzy Użytkownikami działa w architekturze bezpowrotnego usuwania danych.',
          'Z chwilą usunięcia wiadomości lub konwersacji w oknie czatu przez Użytkownika, wszelkie treści, załączniki i metadane znikają natychmiast i są trwale nadpisywane oraz kasowane z serwerów systemu.',
          'Administrator nie tworzy kopii zapasowych usuniętych wiadomości. Dane raz usunięte przestają istnieć w infrastrukturze DilloCrocodillo i nie ma technicznej możliwości ich odzyskania.',
        ],
      },
    ],
  },
  {
    id: 'part-4',
    partLabel: 'CZĘŚĆ IV',
    title: 'Polityka Prywatności, Ochrona Danych (RODO) i Anonimowość w Sieci',
    clauses: [
      {
        heading: '§ 1. Podstawy prawne i gwarancje konstytucyjne',
        paragraphs: [
          'Ochrona prywatności i anonimowości Użytkowników DilloCrocodillo opiera się na najwyższych standardach prawa krajowego i międzynarodowego, w tym:',
        ],
        bullets: [
          'Rozporządzeniu Parlamentu Europejskiego i Rady (UE) 2016/679 (RODO – w szczególności art. 5 zasada minimalizacji danych, art. 17 prawo do trwałego usunięcia danych, art. 25 ochrona danych w fazie projektowania oraz art. 32 bezpieczeństwo przetwarzania).',
          'Przepisach Konstytucji Rzeczypospolitej Polskiej (art. 47 prawo do ochrony życia prywatnego, art. 49 wolność i ochrona tajemnicy komunikowania się, art. 51 autonomia informacyjna jednostki).',
          'Akcie o Usługach Cyfrowych (DSA), Dyrektywie ePrivacy, art. 8 Europejskiej Konwencji Praw Człowieka, art. 17 Międzynarodowego Paktu Praw Obywatelskich i Politycznych oraz art. 12 Powszechnej Deklaracji Praw Człowieka.',
        ],
      },
      {
        heading: '§ 2. Bezwzględny zakaz handlu danymi i profilowania marketingowego',
        paragraphs: [
          'DilloCrocodillo nie gromadzi, nie przetwarza ani nie udostępnia danych osobowych, behawioralnych ani lokalizacyjnych w celach marketingowych lub reklamowych.',
          'Dane Użytkowników nigdy nie są sprzedawane, wynajmowane ani przekazywane brokerom danych, sieciom reklamowym ani podmiotom trzecim.',
          'Profil Użytkownika jest zabezpieczony przed nieautoryzowanym skanowaniem (scrapingiem), wykradaniem danych oraz indeksowaniem przez podmioty zewnętrzne.',
        ],
      },
    ],
  },
  {
    id: 'part-5',
    partLabel: 'CZĘŚĆ V',
    title: 'Regulamin Marketplace i Płatności',
    clauses: [
      {
        heading: '§ 1. Odrębność regulacji transakcyjnych',
        paragraphs: [
          'Korzystanie z funkcji Marketplace oraz realizacja płatności lub zakupów w ramach platformy podlega odrębnym przepisom prawa handlowego, podatkowego, konsumenckiego oraz ustawie o przeciwdziałaniu praniu pieniędzy i finansowaniu terroryzmu (AML).',
          'Obsługa płatności realizowana jest wyłącznie za pośrednictwem certyfikowanych, zewnętrznych operatorów płatniczych spełniających wymogi bezpieczeństwa PCI DSS.',
          'Dane niezbędne do realizacji transakcji w Marketplace są całkowicie odizolowane od anonimowego profilu społecznościowego oraz danych geolokalizacyjnych Użytkownika.',
        ],
      },
    ],
  },
  {
    id: 'part-6',
    partLabel: 'CZĘŚĆ VI',
    title: 'Protokół Ochrony przed Inwigilacją, Weryfikacja Nakazów oraz Roszczenia Odszkodowawcze (System MTC OS)',
    clauses: [
      {
        heading: '§ 1. Zasada nieudostępniania danych organom i podmiotom zewnętrznym',
        paragraphs: [
          'DilloCrocodillo nie udostępnia danych ani informacji o Użytkownikach żadnym organom kontrolnym, dochodzeniowym, służbom ani podmiotom trzecim bez uprzedniego pisemnego zawiadomienia administracji DilloCrocodillo oraz przejścia pełnej procedury weryfikacji prawno-konstytucyjnej w systemie MTC OS.',
          'Niedopuszczalne jest jakiekolwiek nieuzasadnione kontrolowanie, profilowanie lub inwigilowanie Użytkowników bez prawomocnej, indywidualnej podstawy ustawowej.',
        ],
      },
      {
        heading: '§ 2. Weryfikacja nakazów i ograniczenia techniczne (Brak danych do wydania)',
        paragraphs: [
          'Nawet w przypadku złożenia formalnego wniosku lub prawomocnego nakazu sądowego uzasadnionego przesłankami ustawowymi (takimi jak przeciwdziałanie terroryzmowi, ochrona małoletnich przed wykorzystywaniem, ciężkie przestępstwa przeciwko bezpieczeństwu państwa lub poważna przestępczość teleinformatyczna), system MTC OS przeprowadza szczegółową analizę zgodności żądania z Konstytucją, prawami obywatelskimi, prawami dziecka oraz zasadą proporcjonalności.',
          'Złożenie nakazu nie gwarantuje uzyskania danych osobowych ani lokalizacyjnych, ponieważ ze względu na architekturę prywatności DilloCrocodillo:',
        ],
        bullets: [
          'Wiadomości usunięte z czatu są trwale kasowane i nie istnieją w systemie.',
          'Prawdziwa lokalizacja GPS nie jest rejestrowana (system operuje wyłącznie na losowym przesunięciu 10–20 km z opóźnieniem).',
          'Dane niegromadzone przez system nie mogą zostać udostępnione żadnemu podmiotowi.',
        ],
      },
      {
        heading: '§ 3. Odpowiedzialność karna i wielomilionowe roszczenia odszkodowawcze za naruszenie zabezpieczeń',
        paragraphs: [
          'Jakakolwiek próba złamania haseł, obejścia zabezpieczeń kryptograficznych, nieuprawnionego dostępu do infrastruktury DilloCrocodillo lub pozyskiwania danych Użytkowników z naruszeniem przepisów prawa i niniejszego Regulaminu – niezależnie od tego, czy dopuszcza się jej osoba prywatna, podmiot komercyjny, czy funkcjonariusz organu lub służby – stanowi przestępstwo przeciwko ochronie informacji (m.in. art. 267 Kodeksu karnego) oraz rażące naruszenie praw konstytucyjnych i przepisów o ochronie danych osobowych.',
          'W przypadku wykrycia próby nieuprawnionego dostępu lub bezprawnej inwigilacji, system nadzoru prawnego MTC OS automatycznie generuje:',
        ],
        bullets: [
          'Formalne wnioski odwoławcze i skargi konstytucyjne kwestionujące bezprawne żądania.',
          'Zawiadomienia o popełnieniu przestępstwa do właściwych organów ścigania i sądów.',
          'Pozwy i wezwania do zapłaty wielomilionowych odszkodowań oraz zadośćuczynień za naruszenie dóbr osobistych, tajemnicy komunikowania się i zabezpieczeń teleinformatycznych – dochodzonych na rzecz poszkodowanego Użytkownika, platformy DilloCrocodillo oraz na cele społeczne, w tym na rzecz ogrodów zoologicznych i fundacji ochrony przyrody oraz praw obywatelskich.',
        ],
      },
    ],
  },
];
