import type { CitesStatus, SpeciesGroup, WorldRegion } from '../types';

export interface CrocodiliaMediaPhoto {
  url: string;
  license: string;
  author: string;
  source: 'iNaturalist' | 'Wikimedia' | 'Studio DCD';
}

export interface CrocodiliaOccurrencePoint {
  lat: number;
  lng: number;
  country: string;
  year?: number;
}

export interface CrocodiliaSpeciesCard {
  id: string;
  chapterNumber: string;
  speciesLatin: string;
  speciesPl: string;
  commonEn: string;
  familyLatin: 'Crocodylidae' | 'Alligatoridae' | 'Gavialidae';
  genusLatin: string;
  speciesGroup: SpeciesGroup;
  worldRegions: WorldRegion[];
  citesStatus: CitesStatus;
  iucnCategory: string;
  iucnTrend: string;
  maxLengthCm: number;
  maxWeightKg: number;
  lifespanYears: number;
  distinctiveFeatures: string;
  habitatSummary: string;
  inSituDescription: string;
  exSituDescription: string;
  dietSummary: string;
  behaviorSummary: string;
  reproductionSummary: string;
  conservationNotes: string;
  notableZoos: string[];
  gbifTaxonKey?: number;
  gbifOccurrenceCount?: number;
  occurrences: CrocodiliaOccurrencePoint[];
  photos: CrocodiliaMediaPhoto[];
  lastSyncedAt: string;
  syncSource: 'live_open_api' | 'fallback_cache';
}

type BaseSpeciesEntry = Omit<
  CrocodiliaSpeciesCard,
  'occurrences' | 'photos' | 'lastSyncedAt' | 'syncSource'
>;

const BASE_CROCODILIA_SPECIES: BaseSpeciesEntry[] = [
  // =========================================================================
  // RODZINA: CROCODYLIDAE (KROKODYLE WŁAŚCIWE)
  // =========================================================================
  {
    id: 'sp-croc-niloticus',
    chapterNumber: 'Rozdział I',
    speciesLatin: 'Crocodylus niloticus',
    speciesPl: 'Krokodyl nilowy',
    commonEn: 'Nile Crocodile',
    familyLatin: 'Crocodylidae',
    genusLatin: 'Crocodylus',
    speciesGroup: 'krokodyle',
    worldRegions: ['Afryka', 'Polska', 'Europa'],
    citesStatus: 'CITES II',
    iucnCategory: 'LC',
    iucnTrend: 'Stabilny',
    maxLengthCm: 550,
    maxWeightKg: 750,
    lifespanYears: 70,
    distinctiveFeatures:
      'Masywny, wydłużony pysk o szerokiej podstawie, oliwkowo-brązowy grzbiet z ciemnymi przepaskami poprzecznymi oraz silnie rozwinięte łuski rogowe (osteodermy) chroniące kark i grzbiet.',
    habitatSummary:
      'Rzeki, delty, jeziora i rozległe mokradła Afryki Subsaharyjskiej oraz Madagaskaru (m.in. Nil, Zambezi, Limpopo, Delta Okawango).',
    inSituDescription:
      'Występuje w niemal całej Afryce Subsaharyjskiej oraz w dorzeczu Nilu od Egiptu i Sudanu po RPA. Preferuje głębokie zakola wolno płynących rzek, jeziora tektoniczne (Wiktorii, Tanganika), bagna delty Okawango oraz przybrzeżne estuaria namorzynowe. W porze suchej potrafi kopać wielometrowe nory brzegowe.',
    exSituDescription:
      'Jeden z najlepiej reprezentowanych gatunków w europejskich i polskich ogrodach zoologicznych (ZOO Wrocław Afrykarium, ZOO Warszawa, ZOO Safari Borysew, La Ferme aux Crocodiles, Crocworld RPA), gdzie uczestniczy w programach edukacji o ochronie drapieżników szczytowych.',
    dietSummary:
      'Młode jedzą owady, skorupiaki i ryby; dorosłe osobniki polują na duże ryby słodkowodne (tilapie, sumy), ptaki wodne oraz ssaki kopytne przy wodopojach.',
    behaviorSummary:
      'Gatunek silnie terytorialny o złożonej hierarchii społecznej. Samce demonstrują pozycję poprzez głośne uderzenia szczękami o taflę wody i drgania infradźwiękowe grzbietu.',
    reproductionSummary:
      'Samica składa 25–80 jaj w jamie wykopanej w piaszczystej łasze i strzeże gniazda przez ok. 90 dni, po czym delikatnie przenosi wyklute młode w pysku do płytkiej wody.',
    conservationNotes:
      'Odbudowany po nadmiernych polowaniach z połowy XX w.; chroniony na mocy Konwencji Waszyngtońskiej CITES (Załącznik II, część populacji w Załączniku I).',
    notableZoos: [
      'ZOO Wrocław · Afrykarium / Herpetarium',
      'ZOO Warszawa · Herpetarium',
      'ZOO Safari Borysew · Świat Wodny',
      'La Ferme aux Crocodiles (Pierrelatte)',
      'Crocworld Conservation Centre (RPA)',
      'St. Augustine Alligator Farm (USA)',
    ],
  },
  {
    id: 'sp-croc-suchus',
    chapterNumber: 'Rozdział II',
    speciesLatin: 'Crocodylus suchus',
    speciesPl: 'Krokodyl pustynny (zachodnioafrykański)',
    commonEn: 'West African Crocodile',
    familyLatin: 'Crocodylidae',
    genusLatin: 'Crocodylus',
    speciesGroup: 'krokodyle',
    worldRegions: ['Afryka', 'Europa'],
    citesStatus: 'CITES II',
    iucnCategory: 'LC',
    iucnTrend: 'Wymaga monitoringu',
    maxLengthCm: 350,
    maxWeightKg: 250,
    lifespanYears: 60,
    distinctiveFeatures:
      'Mniejszy i bardziej smukły od krokodyla nilowego; w 2011 r. potwierdzony badaniami mitochondrialnego DNA jako odrębny gatunek czczony w starożytnym Egipcie.',
    habitatSummary:
      'Rzeki sawannowe, oazy pustynne (guelty) i laguny Afryki Zachodniej oraz Środkowej od Mauretanii i Mali po Kongo.',
    inSituDescription:
      'Zasiedla izolowane zbiorniki wodne Sahary i Sahelu (m.in. guelty w Czadzie i Mauretanii), gdzie w porze suchej zapada w estywację w jaskiniach skalnych lub wyschniętych korytach, a także rzeki Senegal, Niger i Kongo.',
    exSituDescription:
      'Utrzymywany w wyspecjalizowanych ośrodkach europejskich (m.in. La Ferme aux Crocodiles we Francji, Zoo Köln, Chester Zoo) oraz St. Augustine Alligator Farm na Florydzie w celu rozdzielenia linii genetycznych od C. niloticus.',
    dietSummary: 'Ryby, płazy, małe antylopy, bezkręgowce oraz ptactwo wodne.',
    behaviorSummary:
      'Znacznie łagodniejszy wobec ludzi niż C. niloticus; w wielu wioskach Afryki Zachodniej (np. Bazoulé, Kachikally) otoczony tradycyjną ochroną kulturową.',
    reproductionSummary:
      'Składa 15–40 jaj na początku pory suchej; młode wykluwają się wraz z pierwszymi opadami monsunowymi zapewniającymi obfitość pokarmu.',
    conservationNotes:
      'Wymaga oddzielnej oceny IUCN ze względu na wcześniejsze łączenie statystyk z krokodylem nilowym oraz fragmentację populacji pustynnych.',
    notableZoos: [
      'La Ferme aux Crocodiles (Pierrelatte)',
      'St. Augustine Alligator Farm (USA)',
      'Chester Zoo (Wielka Brytania)',
    ],
  },
  {
    id: 'sp-croc-porosus',
    chapterNumber: 'Rozdział III',
    speciesLatin: 'Crocodylus porosus',
    speciesPl: 'Krokodyl różańcowy',
    commonEn: 'Saltwater Crocodile',
    familyLatin: 'Crocodylidae',
    genusLatin: 'Crocodylus',
    speciesGroup: 'krokodyle',
    worldRegions: ['Australia i Oceania', 'Azja', 'Europa'],
    citesStatus: 'CITES II',
    iucnCategory: 'LC',
    iucnTrend: 'Wzrostowy',
    maxLengthCm: 630,
    maxWeightKg: 1000,
    lifespanYears: 75,
    distinctiveFeatures:
      'Największy współcześnie żyjący gad na Ziemi. Charakterystyczne dwie wyniesione listwy biegnące od oczu wzdłuż pyska oraz drobniejsze, owalne łuski na bokach ciała.',
    habitatSummary:
      'Lasy namorzynowe, estuaria, przybrzeżne wyspy i rzeki pływowe od wschodnich Indii i Azji Płd.-Wsch. po północną Australię.',
    inSituDescription:
      'Znakomicie przystosowany do wody słonej dzięki gruczołom solnym na języku. Pokonuje setki kilometrów otwartego oceanu między wyspami Indonezji, Papui-Nowej Gwinei, północnej Australii (Kakadu, Rzeka Adelaide) i delty Sundarbans w Indiach.',
    exSituDescription:
      'Wizytówka największych parków australijskich i azjatyckich: Australia Zoo (Crocoseum w Queensland), Crocosaurus Cove (Darwin), Singapore Zoo oraz Madras Crocodile Bank Trust w Indiach.',
    dietSummary:
      'Kraby błotne, żółwie morskie, duże ryby rafowe i rzeczne, ptaki wodne, dziki, bawoły i ssaki przybrzeżne.',
    behaviorSummary:
      'Samce utrzymują rozległe terytoria wzdłuż całych estuariów, wykorzystując prądy pływowe do energooszczędnego przemieszczania się między żerowiskami.',
    reproductionSummary:
      'W porze deszczowej samica buduje duży kopiec gniazdowy z roślinności i błota (40–60 jaj); rozkładająca się materia organiczna utrzymuje stałą temperaturę inkubacji.',
    conservationNotes:
      'Po objęciu ochroną w Australii w latach 70. populacja w Terytorium Północnym odbudowała się spektakularnie; gatunek kluczowy dla równowagi estuariów.',
    notableZoos: [
      'Australia Zoo · The Crocoseum (Queensland)',
      'Crocosaurus Cove (Darwin)',
      'Singapore Zoo · Reptopia',
      'Madras Crocodile Bank Trust (Indie)',
      'St. Augustine Alligator Farm (USA)',
    ],
  },
  {
    id: 'sp-croc-acutus',
    chapterNumber: 'Rozdział IV',
    speciesLatin: 'Crocodylus acutus',
    speciesPl: 'Krokodyl amerykański',
    commonEn: 'American Crocodile',
    familyLatin: 'Crocodylidae',
    genusLatin: 'Crocodylus',
    speciesGroup: 'krokodyle',
    worldRegions: ['Ameryka Północna', 'Ameryka Południowa', 'Europa'],
    citesStatus: 'IUCN VU',
    iucnCategory: 'VU',
    iucnTrend: 'Stabilny / Odbudowa',
    maxLengthCm: 500,
    maxWeightKg: 500,
    lifespanYears: 70,
    distinctiveFeatures:
      'Smukły, wyraźnie zwężający się ku przodowi pysk z odsłoniętym czwartym zębem żuchwy oraz szarozielone ubarwienie dorosłych osobników.',
    habitatSummary:
      'Wybrzeża namorzynowe, laguny słonawe i rzeki od południowej Florydy, Karaibów i Meksyku po Kolumbię, Ekwador i Peru.',
    inSituDescription:
      'Jedyny krokodyl neotropikalny regularnie dzielący siedlisko z aligatorem amerykańskim na południowej Florydzie (Park Narodowy Everglades i Zatoka Biskajska), a także szeroko rozpowszechniony na Kubie, Jamajce i wybrzeżach Ameryki Środkowej.',
    exSituDescription:
      'Hodowany i badany m.in. w St. Augustine Alligator Farm (Floryda), Zoo de Cali (Kolumbia) oraz europejskich ogrodach uczestniczących w programach edukacyjnych.',
    dietSummary: 'Ryby morskie i słodkowodne, kraby, żółwie, ptaki oraz drobne ssaki.',
    behaviorSummary:
      'Bardziej skryty i płochliwy niż krokodyl nilowy; toleruje wysokie zasolenie dzięki aktywnym gruczołom językowym.',
    reproductionSummary:
      'Składa 30–60 jaj w wykopanych jamach na piaszczystych wydmach lub nasypach przybrzeżnych.',
    conservationNotes:
      'Wrażliwy (IUCN VU) z powodu utraty namorzynów pod zabudowę wybrzeży; sukces programów ochrony na Florydzie i w Kostaryce.',
    notableZoos: [
      'St. Augustine Alligator Farm (USA)',
      'Zoológico de Cali (Kolumbia)',
      'San Diego Zoo (USA)',
    ],
  },
  {
    id: 'sp-croc-intermedius',
    chapterNumber: 'Rozdział V',
    speciesLatin: 'Crocodylus intermedius',
    speciesPl: 'Krokodyl orinokański',
    commonEn: 'Orinoco Crocodile',
    familyLatin: 'Crocodylidae',
    genusLatin: 'Crocodylus',
    speciesGroup: 'krokodyle',
    worldRegions: ['Ameryka Południowa', 'Europa'],
    citesStatus: 'IUCN CR',
    iucnCategory: 'CR',
    iucnTrend: 'Krytycznie zagrożony',
    maxLengthCm: 520,
    maxWeightKg: 450,
    lifespanYears: 70,
    distinctiveFeatures:
      'Jeden z największych i najrzadszych krokodyli świata; wyróżnia się wyjątkowo wąskim, lekko zadartym na końcu pyskiem i żółtawym lub oliwkowym ubarwieniem.',
    habitatSummary:
      'Wyłącznie dorzecze rzeki Orinoko na równinach Llanos w Kolumbii i Wenezueli.',
    inSituDescription:
      'Endemit tropikalnych rzek sawannowych i lasów galeriowych dorzecza Orinoko (rzeki Meta, Capanaparo, Arauca). Na wolności pozostało zaledwie kilkaset dorosłych osobników w silnie rozproszonych subpopulacjach.',
    exSituDescription:
      'Kluczowe programy ratunkowe prowadzą St. Augustine Alligator Farm (USA), La Ferme aux Crocodiles (Francja) oraz wenezuelskie i kolumbijskie stacje rozrodcze (m.in. Wisirare / Estación Biológica El Frío).',
    dietSummary: 'Głównie duże ryby rzeczne, kapibary, ptaki brodzące oraz mniejsze gady.',
    behaviorSummary:
      'W okresie niskiego poziomu wód w Llanos dorosłe osobniki kopią głębokie nory w gliniastych brzegach rzek, czekając na powrót pory deszczowej.',
    reproductionSummary:
      'Samica składa 40–70 jaj w piaszczystych łachach podczas suchej zimy (styczeń–luty), a młode wykluwają się tuż przed wezbraniem wód.',
    conservationNotes:
      'Krytycznie zagrożony (IUCN CR, CITES I) po wyniszczających polowaniach skórniczych w XX wieku; programy reintrodukcji wypuściły dotąd tysiące podchowanych młodych.',
    notableZoos: [
      'La Ferme aux Crocodiles (Pierrelatte)',
      'St. Augustine Alligator Farm (USA)',
      'Zoológico de Cali (Kolumbia)',
    ],
  },
  {
    id: 'sp-croc-johnsoni',
    chapterNumber: 'Rozdział VI',
    speciesLatin: 'Crocodylus johnsoni',
    speciesPl: 'Krokodyl australijski (Johnstona)',
    commonEn: 'Freshwater Crocodile',
    familyLatin: 'Crocodylidae',
    genusLatin: 'Crocodylus',
    speciesGroup: 'krokodyle',
    worldRegions: ['Australia i Oceania', 'Europa'],
    citesStatus: 'CITES II',
    iucnCategory: 'LC',
    iucnTrend: 'Spadkowy lokalnie (ropucha aga)',
    maxLengthCm: 300,
    maxWeightKg: 100,
    lifespanYears: 55,
    distinctiveFeatures:
      'Smukły krokodyl słodkowodny o bardzo wąskim, stożkowatym pysku i igiełkowatych zębach przystosowanych do chwytania szybkich ryb.',
    habitatSummary:
      'Rzeki słodkowodne, billabongi, wąwozy skalne i laguny północnej Australii (Kimberley, Arnhem Land, Queensland).',
    inSituDescription:
      'Zamieszkuje śródlądowe wody północnej Australii powyżej zasięgu pływów krokodyla różańcowego. W chłodnej porze suchej gromadzi się licznie w głębokich rozlewiskach wąwozów skalnych (Windjana Gorge, Nitmiluk).',
    exSituDescription:
      'Prezentowany w Australia Zoo (Queensland), Crocosaurus Cove (Darwin) oraz wybranych ogrodach europejskich i amerykańskich (San Diego Zoo, St. Augustine Alligator Farm).',
    dietSummary: 'Ryby, żaby, jaszczurki, nietoperze, owady wodne i ptaki.',
    behaviorSummary:
      'Potrafi poruszać się po lądzie charakterystycznym galopem (tzw. high-speed gallop) przy ucieczce do wody.',
    reproductionSummary:
      'Składa 12–20 jaj w piaszczystych brzegach podczas australijskiej zimy; płeć potomstwa determinuje temperatura gniazda.',
    conservationNotes:
      'Głównym nowym zagrożeniem in-situ jest ekspansja trującej inwazyjnej ropuchy agi (Rhinella marina), której spożycie bywa śmiertelne dla młodych krokodyli.',
    notableZoos: [
      'Australia Zoo · The Crocoseum (Queensland)',
      'Crocosaurus Cove (Darwin)',
      'St. Augustine Alligator Farm (USA)',
    ],
  },
  {
    id: 'sp-croc-mindorensis',
    chapterNumber: 'Rozdział VII',
    speciesLatin: 'Crocodylus mindorensis',
    speciesPl: 'Krokodyl filipiński',
    commonEn: 'Philippine Crocodile',
    familyLatin: 'Crocodylidae',
    genusLatin: 'Crocodylus',
    speciesGroup: 'krokodyle',
    worldRegions: ['Azja', 'Europa'],
    citesStatus: 'IUCN CR',
    iucnCategory: 'CR',
    iucnTrend: 'Krytycznie zagrożony (~100 osobników dorosłych)',
    maxLengthCm: 310,
    maxWeightKg: 130,
    lifespanYears: 50,
    distinctiveFeatures:
      'Niewielki krokodyl słodkowodny o szerokim pysku i wyraźnym złocisto-brązowym ubarwieniu grzbietu z grubymi płytkami potylicznymi.',
    habitatSummary:
      'Wyłącznie wyspy Filipin: północny Luzon (Sierra Madre), wyspa Dalupiri oraz mokradła Ligawasan na Mindanao.',
    inSituDescription:
      'Jeden z najbardziej zagrożonych krokodyli na Ziemi — dzika populacja liczy około 90–140 dorosłych osobników w górskich potokach, stawach i bagnach północnego Luzonu oraz Mindanao.',
    exSituDescription:
      'Objęty rygorystycznym międzynarodowym programem hodowli zapasowej EAZA EEP i SSP: Chester Zoo (Wielka Brytania), Zoo Köln, Zoo Zürich oraz Gladys Porter Zoo i St. Augustine w USA.',
    dietSummary: 'Ślimaki wodne, krewetki, ryby, żaby i drobne ssaki.',
    behaviorSummary:
      'Para często kopie złożony system podziemnych nor brzegowych; mimo małych rozmiarów samice zawzięcie bronią gniazda przed waranami.',
    reproductionSummary:
      'Buduje niewielki kopiec gniazdowy z liści i gleby, w którym składa 7–30 jaj.',
    conservationNotes:
      'Fundacja Mabuwaya na Filipinach we współpracy z lokalnymi wioskami oraz europejskimi ogrodami ZOO prowadzi skuteczną ochronę gniazd i edukację.',
    notableZoos: [
      'Chester Zoo (Wielka Brytania)',
      'St. Augustine Alligator Farm (USA)',
      'Madras Crocodile Bank Trust (Indie)',
    ],
  },
  {
    id: 'sp-croc-moreletii',
    chapterNumber: 'Rozdział VIII',
    speciesLatin: 'Crocodylus moreletii',
    speciesPl: 'Krokodyl meksykański (Moreleta)',
    commonEn: "Morelet's Crocodile",
    familyLatin: 'Crocodylidae',
    genusLatin: 'Crocodylus',
    speciesGroup: 'krokodyle',
    worldRegions: ['Ameryka Północna', 'Ameryka Południowa', 'Europa'],
    citesStatus: 'CITES II',
    iucnCategory: 'LC',
    iucnTrend: 'Stabilny',
    maxLengthCm: 350,
    maxWeightKg: 250,
    lifespanYears: 55,
    distinctiveFeatures:
      'Średniej wielkości krokodyl o szerokim, masywnym pysku i wyraźnym ciemnym nakrapianiu na gardle oraz bokach ciała.',
    habitatSummary:
      'Słodkowodne jeziora krasowe (cenotes), bagna i rzeki Zatoki Meksykańskiej, Jukatanu, Belize i północnej Gwatemali.',
    inSituDescription:
      'Zasiedla zalesione bagna nizinne, słodkowodne laguny oraz cenotes Półwyspu Jukatan i dorzecza rzeki Usumacinta, rzadziej wód słonawych.',
    exSituDescription:
      'Prezentowany m.in. w St. Augustine Alligator Farm, Bronx Zoo (Nowy Jork), Zoo Berlin & Aquarium oraz kilku ośrodkach meksykańskich.',
    dietSummary: 'Ślimaki jabłkowe, ryby, żółwie, ptaki i drobne ssaki.',
    behaviorSummary:
      'Młode trzymają się gęstej roślinności pływającej; dorosłe często wydają niskie pomruki komunikacyjne w okresie godowym.',
    reproductionSummary:
      'Samica tworzy kopiec z roślinności nad brzegiem wody (20–45 jaj); bywa też, że kilka samic gniazduje blisko siebie dla wspólnej obrony przed ostronosami.',
    conservationNotes:
      'Udana ochrona w Meksyku i Belize pozwoliła przenieść część populacji z Załącznika I do II CITES.',
    notableZoos: [
      'St. Augustine Alligator Farm (USA)',
      'Bronx Zoo · World of Reptiles (USA)',
      'Zoo Berlin & Aquarium (Niemcy)',
    ],
  },
  {
    id: 'sp-croc-novaeguineae',
    chapterNumber: 'Rozdział IX',
    speciesLatin: 'Crocodylus novaeguineae',
    speciesPl: 'Krokodyl nowogwinejski',
    commonEn: 'New Guinea Crocodile',
    familyLatin: 'Crocodylidae',
    genusLatin: 'Crocodylus',
    speciesGroup: 'krokodyle',
    worldRegions: ['Australia i Oceania', 'Europa'],
    citesStatus: 'CITES II',
    iucnCategory: 'LC',
    iucnTrend: 'Stabilny',
    maxLengthCm: 350,
    maxWeightKg: 200,
    lifespanYears: 55,
    distinctiveFeatures:
      'Nocny krokodyl słodkowodny o średnio wydłużonym pysku i wyraźnych podłużnych listwach kostnych przed oczami.',
    habitatSummary:
      'Słodkowodne bagna, zarastające jeziora i rzeki północnej części wyspy Nowa Gwinea (dorzecza Sepik i Mamberamo).',
    inSituDescription:
      'Występuje wyłącznie w północnych nizinach Papui-Nowej Gwinei oraz indonezyjskiej prowincji Papua (po rozdzieleniu populacji południowej jako odrębnego gatunku C. halli w 2019 r.).',
    exSituDescription:
      'Obecny w wyspecjalizowanych kolekcjach w Australii, USA (St. Augustine Alligator Farm) oraz w azjatyckich i europejskich parkach herpetologicznych.',
    dietSummary: 'Ryby, wodne bezkręgowce, węże, płazy i ptaki wodne.',
    behaviorSummary:
      'Wybitnie nocny drapieżnik unikający otwartych słonych estuariów zajmowanych przez krokodyla różańcowego.',
    reproductionSummary:
      'Gniazduje w pływających matach trawiastych w porze suchej, składając 22–45 jaj.',
    conservationNotes:
      'Zrównoważone programy monitoringu społeczności lokalnych nad rzeką Sepik chronią siedliska bagienne.',
    notableZoos: ['St. Augustine Alligator Farm (USA)', 'Australia Zoo (Queensland)'],
  },
  {
    id: 'sp-croc-halli',
    chapterNumber: 'Rozdział X',
    speciesLatin: 'Crocodylus halli',
    speciesPl: 'Krokodyl Halla',
    commonEn: "Hall's New Guinea Crocodile",
    familyLatin: 'Crocodylidae',
    genusLatin: 'Crocodylus',
    speciesGroup: 'krokodyle',
    worldRegions: ['Australia i Oceania'],
    citesStatus: 'CITES II',
    iucnCategory: 'LC',
    iucnTrend: 'Oceniany osobno od 2019',
    maxLengthCm: 330,
    maxWeightKg: 180,
    lifespanYears: 50,
    distinctiveFeatures:
      'Opisany oficjalnie jako odrębny gatunek dopiero w 2019 roku na cześć badacza Philipa Halla; różni się układem łusek karkowych, krótszym pyskiem i porą lęgową od C. novaeguineae.',
    habitatSummary:
      'Bagna i rozlewiska rzeczne na południe od centralnego pasma górskiego Nowej Gwinei (dorzecze Fly, jezioro Murray).',
    inSituDescription:
      'Endemit południowej części Nowej Gwinei (dorzecza rzek Fly, Strickland oraz rzeki Południowej Papui). Żyje w głębokich bagnach torfowych i starorzeczach oddzielonych górami od północnego kuzyna.',
    exSituDescription:
      'Pojedyncze osobniki w ośrodkach naukowo-hodowlanych USA (m.in. St. Augustine Alligator Farm po weryfikacji genetycznej dawnych okazów nowogwinejskich).',
    dietSummary: 'Ryby słodkowodne, ptaki wodne, raki i małe ssaki.',
    behaviorSummary:
      'Różni się wyraźnie fenologią: przystępuje do lęgów w porze deszczowej, odwrotnie niż populacja północna.',
    reproductionSummary:
      'Składa jaja na pływających wyspach roślinności w trakcie sezonu mokrego.',
    conservationNotes:
      'Najnowszy formalnie opisany gatunek krokodyla na świecie — dowód znaczenia muzeów i badań genetycznych ZOO.',
    notableZoos: ['St. Augustine Alligator Farm (USA)'],
  },
  {
    id: 'sp-croc-palustris',
    chapterNumber: 'Rozdział XI',
    speciesLatin: 'Crocodylus palustris',
    speciesPl: 'Krokodyl błotny (mugger)',
    commonEn: 'Mugger Crocodile',
    familyLatin: 'Crocodylidae',
    genusLatin: 'Crocodylus',
    speciesGroup: 'krokodyle',
    worldRegions: ['Azja', 'Europa', 'Polska'],
    citesStatus: 'IUCN VU',
    iucnCategory: 'VU',
    iucnTrend: 'Stabilny lokalnie',
    maxLengthCm: 450,
    maxWeightKg: 450,
    lifespanYears: 60,
    distinctiveFeatures:
      'Najszerszy pysk spośród wszystkich krokodyli właściwych (zbliżony kształtem do aligatora), masywna budowa ciała oraz zdolność wędrówek lądowych między zbiornikami.',
    habitatSummary:
      'Jeziora, stawy, wolne rzeki i zbiorniki retencyjne Indii, Sri Lanki, Nepalu, Pakistanu oraz południowo-wschodniego Iranu.',
    inSituDescription:
      'Występuje od irańskiego Beludżystanu po Sri Lankę i Indie (m.in. Park Narodowy Ranthambore, rzeka Chambal, Yala). W okresach suszy wędruje nocą nawet kilka kilometrów w poszukiwaniu wody.',
    exSituDescription:
      'Flagowy gatunek Madras Crocodile Bank Trust w Indiach (ponad 1000 osobników i programy badawcze) oraz wybranych ogrodów europejskich (Zoo Praha, La Ferme aux Crocodiles).',
    dietSummary: 'Ryby, żaby, ptaki wodne, małpy, jelenie aksis i drobne gady.',
    behaviorSummary:
      'Jeden z nielicznych krokodyli wykazujących zachowania użycia prostych przynęt (gałązek na pysku w sezonie lęgowym ptaków) oraz kopiący głębokie nory termoregulacyjne.',
    reproductionSummary:
      'Samica składa 25–35 jaj w komorze wykopanej na brzegu; nierzadko wyprowadza dwa lęgi w jednym roku.',
    conservationNotes:
      'Chroniony w Indiach i Iranie (lokalnie czczony jako „Gando”); głównym wyzwaniem pozostają sieci rybackie i konflikty przy zbiornikach wiejskich.',
    notableZoos: [
      'Madras Crocodile Bank Trust (Indie)',
      'Zoo Praha (Czechy)',
      'St. Augustine Alligator Farm (USA)',
    ],
  },
  {
    id: 'sp-croc-rhombifer',
    chapterNumber: 'Rozdział XII',
    speciesLatin: 'Crocodylus rhombifer',
    speciesPl: 'Krokodyl kubański',
    commonEn: 'Cuban Crocodile',
    familyLatin: 'Crocodylidae',
    genusLatin: 'Crocodylus',
    speciesGroup: 'krokodyle',
    worldRegions: ['Ameryka Północna', 'Europa'],
    citesStatus: 'IUCN CR',
    iucnCategory: 'CR',
    iucnTrend: 'Krytycznie zagrożony',
    maxLengthCm: 350,
    maxWeightKg: 215,
    lifespanYears: 55,
    distinctiveFeatures:
      'Uderzające żółto-czarne nakrapianie, długie silne kończyny tylne przystosowane do szybkiego biegu i wyskoków z wody ponad 1,5 m w górę oraz charakterystyczne kostne wyrostki za oczami.',
    habitatSummary:
      'Najmniejszy zasięg naturalny ze wszystkich krokodyli — wyłącznie słodkowodne bagna Zapata i Lanier na Kubie.',
    inSituDescription:
      'Endemit Kuby ograniczony obecnie do zaledwie dwóch mokradeł: Bagna Zapata (Ciénaga de Zapata) na głównej wyspie oraz Bagna Lanier na Isla de la Juventud.',
    exSituDescription:
      'Utrzymywany w starannie nadzorowanych księgach rodowodowych przed hybrydyzacją: San Diego Zoo, St. Augustine Alligator Farm, Bronx Zoo oraz Chester Zoo i Zoo Praha w Europie.',
    dietSummary: 'Żółwie słodkowodne, ryby (gar), hutie kubańskie i zdziczałe ssaki.',
    behaviorSummary:
      'Uważany za najbardziej lądowego i jednego z najbardziej inteligentnych krokodyli: wykazuje skoordynowane polowania grupowe w płyciznach.',
    reproductionSummary:
      'Składa 30–40 jaj w kopcach z torfu i roślinności między majem a lipcem.',
    conservationNotes:
      'Krytycznie zagrożony (IUCN CR) dodatkowo przez hybrydyzację z krokodylem amerykańskim; w ogrodach ZOO prowadzi się testy DNA przed każdym kojarzeniem.',
    notableZoos: [
      'San Diego Zoo (USA)',
      'Chester Zoo (Wielka Brytania)',
      'St. Augustine Alligator Farm (USA)',
      'Zoo Praha (Czechy)',
    ],
  },
  {
    id: 'sp-croc-siamensis',
    chapterNumber: 'Rozdział XIII',
    speciesLatin: 'Crocodylus siamensis',
    speciesPl: 'Krokodyl syjamski',
    commonEn: 'Siamese Crocodile',
    familyLatin: 'Crocodylidae',
    genusLatin: 'Crocodylus',
    speciesGroup: 'krokodyle',
    worldRegions: ['Azja', 'Polska', 'Europa'],
    citesStatus: 'IUCN CR',
    iucnCategory: 'CR',
    iucnTrend: 'Krytycznie zagrożony',
    maxLengthCm: 380,
    maxWeightKg: 350,
    lifespanYears: 55,
    distinctiveFeatures:
      'Wyrazista wyniesiona listwa kostna między oczami, szeroki pysk i kontrastowy oliwkowo-złoty wzór łusek na bokach.',
    habitatSummary:
      'Wolno płynące rzeki, mokradła i jeziora Tajlandii, Kambodży (Góry Kardamonowe), Laosu, Wietnamu oraz Borneo (Kalimantan).',
    inSituDescription:
      'Jeszcze w latach 90. uznawany za niemal wymarły w naturze. Obecnie małe dzikie grupy przetrwały głównie w Górach Kardamonowych w Kambodży oraz w rezerwatach Tajlandii (Pang Sida) i Laosu.',
    exSituDescription:
      'Rozmnażany w polskich i międzynarodowych programach ochrony: ZOO Łódź Orientarium, Bronx Zoo (USA), Singapore Zoo, Madras Crocodile Bank Trust oraz La Ferme aux Crocodiles.',
    dietSummary: 'Głównie ryby, węże wodne, płazy i niewielkie ssaki.',
    behaviorSummary:
      'Spokojny w stosunku do człowieka, preferuje płytkie zarośnięte odcinki rzek o mulistym dnie.',
    reproductionSummary:
      'Buduje kopiec lęgowy z opadłych liści i błota na początku pory monsunowej (20–50 jaj).',
    conservationNotes:
      'Współpraca Flora & Fauna International oraz ogrodów ZOO umożliwiła powrót dziesiątek genetycznie czystych osobników do rzek Kambodży.',
    notableZoos: [
      'ZOO Łódź Orientarium (Polska)',
      'Bronx Zoo · World of Reptiles (USA)',
      'Singapore Zoo · Reptopia',
      'Madras Crocodile Bank Trust (Indie)',
    ],
  },
  {
    id: 'sp-osteolaemus-tetraspis',
    chapterNumber: 'Rozdział XIV',
    speciesLatin: 'Osteolaemus tetraspis',
    speciesPl: 'Krokodyl krótkopyski (zachodni)',
    commonEn: 'West African Dwarf Crocodile',
    familyLatin: 'Crocodylidae',
    genusLatin: 'Osteolaemus',
    speciesGroup: 'krokodyle',
    worldRegions: ['Afryka', 'Polska', 'Europa'],
    citesStatus: 'IUCN VU',
    iucnCategory: 'VU',
    iucnTrend: 'Spadkowy',
    maxLengthCm: 190,
    maxWeightKg: 45,
    lifespanYears: 50,
    distinctiveFeatures:
      'Najmniejszy przedstawiciel rodziny krokodyli właściwych. Krótki, tępy pysk, ciemny niemal czarny grzbiet oraz silny pancerz kostny chroniący także brzuch i szyję.',
    habitatSummary:
      'Gęste nizinne lasy deszczowe, bagna i zacienione strumienie Afryki Zachodniej od Senegalu po Kamerun.',
    inSituDescription:
      'Zasiedla cieniste leśne strumienie, torfowiska oraz sezonowe kałuże lasów tropikalnych Gwinei, Liberii, Wybrzeża Kości Słoniowej, Ghany i Nigerii.',
    exSituDescription:
      'Powszechny i niezwykle ważny gatunek w programie EAZA EEP: ZOO Poznań (Nowe ZOO), ZOO Opole, Zoo Berlin & Aquarium, Chester Zoo i St. Augustine Alligator Farm.',
    dietSummary: 'Kraby słodkowodne, duże owady, żaby, małe ryby oraz okazjonalnie opadłe owoce leśne.',
    behaviorSummary:
      'Prowadzi nocny i bardzo skryty tryb życia; dnie spędza w norach wykopanych pod korzeniami drzew nad wodą.',
    reproductionSummary:
      'Składa tylko 10–20 jaj w wilgotnym kopcu z gnijących liści leśnych, gdzie ciepło rozkładu ogrzewa lęg w cieniu koron drzew.',
    conservationNotes:
      'Zagrożony lokalnie polowaniami na tzw. bushmeat oraz wycinką lasów galeriowych; chroniony w CITES Załącznik I.',
    notableZoos: [
      'ZOO Poznań · Nowe ZOO (Polska)',
      'ZOO Opole · Wyspa Bolko (Polska)',
      'Zoo Berlin & Aquarium (Niemcy)',
      'Chester Zoo (Wielka Brytania)',
      'St. Augustine Alligator Farm (USA)',
    ],
  },
  {
    id: 'sp-osteolaemus-osborni',
    chapterNumber: 'Rozdział XV',
    speciesLatin: 'Osteolaemus osborni',
    speciesPl: 'Krokodyl krótkopyski kongijski (Osborna)',
    commonEn: 'Congo Dwarf Crocodile',
    familyLatin: 'Crocodylidae',
    genusLatin: 'Osteolaemus',
    speciesGroup: 'krokodyle',
    worldRegions: ['Afryka', 'Europa'],
    citesStatus: 'CITES I',
    iucnCategory: 'VU',
    iucnTrend: 'Spadkowy',
    maxLengthCm: 170,
    maxWeightKg: 38,
    lifespanYears: 45,
    distinctiveFeatures:
      'Bardziej płaski pysk i nieco delikatniejszy pancerz grzbietowy niż u zachodniego O. tetraspis; zamieszkuje unikatowe zalane lasy Kotliny Konga.',
    habitatSummary:
      'Zalewowe lasy deszczowe i czarne rzeki dorzecza Konga (DRK, Republika Konga, Gabon).',
    inSituDescription:
      'Żyje w sercu Kotliny Konga, w tym w jaskiniach wapiennych Gabonu (słynna populacja „jaskiniowych” krokodyli z Abandy o pomarańczowym zabarwieniu skóry od alkalicznego guana nietoperzy).',
    exSituDescription:
      'Rzadki w hodowlach; badany genetycznie w europejskich i amerykańskich kolekcjach (St. Augustine Alligator Farm, wybrane parki europejskie).',
    dietSummary: 'Kraby leśne, ślimaki, nietoperze jaskiniowe (populacje z Abandy), ryby i płazy.',
    behaviorSummary:
      'W populacji z gabońskich jaskiń osobniki potrafią żyć niemal w całkowitej ciemności przez długie lata.',
    reproductionSummary:
      'Buduje kopce gniazdowe w gęstym podszycie leśnym z dala od głównych nurtów rzecznych.',
    conservationNotes:
      'Wyodrębniony ponownie jako samodzielny gatunek w badaniach filogenetycznych XXI wieku.',
    notableZoos: ['St. Augustine Alligator Farm (USA)', 'Crocworld Conservation Centre (RPA)'],
  },
  {
    id: 'sp-mecistops-cataphractus',
    chapterNumber: 'Rozdział XVI',
    speciesLatin: 'Mecistops cataphractus',
    speciesPl: 'Krokodyl wąskopyski (zachodnioafrykański)',
    commonEn: 'West African Slender-snouted Crocodile',
    familyLatin: 'Crocodylidae',
    genusLatin: 'Mecistops',
    speciesGroup: 'krokodyle',
    worldRegions: ['Afryka', 'Europa'],
    citesStatus: 'IUCN CR',
    iucnCategory: 'CR',
    iucnTrend: 'Krytycznie zagrożony',
    maxLengthCm: 400,
    maxWeightKg: 230,
    lifespanYears: 55,
    distinctiveFeatures:
      'Bardzo smukły, długi pysk wyspecjalizowany do polowania na ryby oraz charakterystyczne oddzielenie dużych łusek karkowych ułożonych w dwa lub trzy rzędy.',
    habitatSummary:
      'Gęsto zalesione rzeki i laguny Afryki Zachodniej (Wybrzeże Kości Słoniowej, Liberia, Gwinea, Ghana).',
    inSituDescription:
      'Jeden z najrzadszych krokodyli Afryki — szacuje się, że w lasach deszczowych Afryki Zachodniej przetrwało mniej niż 1000 dorosłych osobników, głównie w Parku Narodowym Taï i Cestos-Senkwehn.',
    exSituDescription:
      'Kluczowe kolonie rozrodcze prowadzą Zoo Praha, La Ferme aux Crocodiles, St. Augustine Alligator Farm oraz program Abidjan National Zoo na Wybrzeżu Kości Słoniowej.',
    dietSummary: 'Prawie wyłącznie ryby, kraby słodkowodne, węże wodne i płazy.',
    behaviorSummary:
      'Płochliwy samotnik polujący z zasadzki wśród zatopionych konarów drzew o zmierzchu.',
    reproductionSummary:
      'Składa 13–27 wyjątkowo dużych jaj w kopcach z opadłych liści na samym początku pory deszczowej.',
    conservationNotes:
      'Krytycznie zagrożony (IUCN CR) od 2014 r. wskutek połowów sieciowych i degradacji rzek leśnych.',
    notableZoos: [
      'Zoo Praha (Czechy)',
      'La Ferme aux Crocodiles (Pierrelatte)',
      'St. Augustine Alligator Farm (USA)',
    ],
  },
  {
    id: 'sp-mecistops-leptorhynchus',
    chapterNumber: 'Rozdział XVII',
    speciesLatin: 'Mecistops leptorhynchus',
    speciesPl: 'Krokodyl wąskopyski środkowoafrykański',
    commonEn: 'Central African Slender-snouted Crocodile',
    familyLatin: 'Crocodylidae',
    genusLatin: 'Mecistops',
    speciesGroup: 'krokodyle',
    worldRegions: ['Afryka', 'Europa'],
    citesStatus: 'CITES I',
    iucnCategory: 'EN',
    iucnTrend: 'Zagrożony',
    maxLengthCm: 420,
    maxWeightKg: 250,
    lifespanYears: 55,
    distinctiveFeatures:
      'Wyodrębniony naukowo w 2018 r. na podstawie czaszki i DNA; ma gładszy pysk bez kostnych zgrubień charakterystycznych dla zachodnioafrykańskiego M. cataphractus.',
    habitatSummary:
      'Dorzecze rzeki Kongo, Gabon, Kamerun oraz Jezioro Tanganika (Afryka Środkowa).',
    inSituDescription:
      'Zasiedla rozległe rzeki i zalewowe sawanny Konga, Gabonu, Gwinei Równikowej i południowego Kamerunu, gdzie pozostaje lepiej zachowany niż jego zachodni odpowiednik.',
    exSituDescription:
      'Utrzymywany w czołowych ogrodach ZOO współpracujących przy genetycznym rozdzielaniu linii Mecistops (Zoo Berlin, St. Augustine Alligator Farm).',
    dietSummary: 'Sumy, mormyrydy, raki i drobne ssaki przybrzeżne.',
    behaviorSummary:
      'Szybkie boczne ruchy długiego pyska umożliwiają skuteczne chwytanie ryb w mętnych rzekach równikowych.',
    reproductionSummary:
      'Samica buduje kopiec w gęstym lesie zalewowym w pobliżu głębokich koryt.',
    conservationNotes:
      'Wymaga ochrony korytarzy rzecznych w dorzeczu Ogowe i Konga.',
    notableZoos: ['St. Augustine Alligator Farm (USA)', 'Zoo Berlin & Aquarium (Niemcy)'],
  },

  // =========================================================================
  // RODZINA: ALLIGATORIDAE — PODRODZINA ALLIGATORINAE (ALIGATORY)
  // =========================================================================
  {
    id: 'sp-alligator-miss',
    chapterNumber: 'Rozdział XVIII',
    speciesLatin: 'Alligator mississippiensis',
    speciesPl: 'Aligator amerykański',
    commonEn: 'American Alligator',
    familyLatin: 'Alligatoridae',
    genusLatin: 'Alligator',
    speciesGroup: 'aligatory',
    worldRegions: ['Ameryka Północna', 'Polska', 'Europa'],
    citesStatus: 'IUCN LC',
    iucnCategory: 'LC',
    iucnTrend: 'Wzrostowy / Odbudowany',
    maxLengthCm: 450,
    maxWeightKg: 450,
    lifespanYears: 65,
    distinctiveFeatures:
      'Szeroki, U-kształtny zaokrąglony pysk; przy zamkniętych szczękach zęby dolne chowają się w gniazdach górnej szczęki i pozostają niewidoczne. Ciemnoszary lub niemal czarny pancerz.',
    habitatSummary:
      'Mokradła, bagna cyprysowe, jeziora i rzeki południowo-wschodnich stanów USA (od Karoliny Północnej po Teksas i Florydę).',
    inSituDescription:
      'Gatunek inżynier ekosystemów mokradeł Ameryki Północnej (Everglades, Delta Missisipi, Okefenokee). Wykopuje tzw. „gator holes” — głębokie sadzawki, które w porze suchej stają się schronieniem dla ryb, żółwi i ptaków.',
    exSituDescription:
      'Jeden z najchętniej podziwianych gatunków w polskich i światowych ZOO: ZOO Płock (słynna ponad 50-letnia Marta z Tumskiej), ZOO Gdańsk Oliwa, St. Augustine Alligator Farm (Floryda), San Diego Zoo.',
    dietSummary: 'Ryby, żółwie, raki, ptaki wodne, nutrie, szopy i jelenie.',
    behaviorSummary:
      'Doskonale znosi chłodne zimy (potrafi przetrwać pod zamarzniętą powierzchnią wody z wysuniętymi nozdrzami). Wiosną samce wydają głośne, niskie ryki słyszalne z setek metrów.',
    reproductionSummary:
      'Samica składa 20–50 jaj w kopcu z błota i sitowia; w niższych temperaturach wykluwają się samice, w wyższych samce.',
    conservationNotes:
      'Jeden z największych sukcesów ochrony przyrody XX wieku — po objęciu ochroną federalną w USA populacja przekroczyła 3 miliony osobników.',
    notableZoos: [
      'ZOO Płock · Pawilon Herpetarium (Polska)',
      'ZOO Gdańsk Oliwa (Polska)',
      'St. Augustine Alligator Farm (USA)',
      'San Diego Zoo (USA)',
      'La Ferme aux Crocodiles (Pierrelatte)',
    ],
  },
  {
    id: 'sp-alligator-sinensis',
    chapterNumber: 'Rozdział XIX',
    speciesLatin: 'Alligator sinensis',
    speciesPl: 'Aligator chiński',
    commonEn: 'Chinese Alligator',
    familyLatin: 'Alligatoridae',
    genusLatin: 'Alligator',
    speciesGroup: 'aligatory',
    worldRegions: ['Azja', 'Polska', 'Europa', 'Ameryka Północna'],
    citesStatus: 'IUCN CR',
    iucnCategory: 'CR',
    iucnTrend: 'Krytycznie zagrożony (program reintrodukcji)',
    maxLengthCm: 210,
    maxWeightKg: 45,
    lifespanYears: 55,
    distinctiveFeatures:
      'Niewielki aligator o kompletnym pancerzu obejmującym również łuski na brzuchu oraz charakterystycznych płytkach na powiekach. Jako jedyny z aligatorów zimuje w wielopoziomowych systemach nor.',
    habitatSummary:
      'Dolny bieg rzeki Jangcy we wschodnich Chinach (prowincja Anhui) oraz ośrodki ochrony EEP/SSP.',
    inSituDescription:
      'Historycznie występował w rozległych rozlewiskach dolnej Jangcy; dziś w naturze na niewielkich rezerwatach stawowych w prowincji Anhui oraz na wyspie Chongming po wieloletnich reintrodukcjach żyje kilkaset osobników.',
    exSituDescription:
      'Chociaż w naturze jest krytycznie rzadki, ponad 15 000 osobników żyje w programach hodowlanych. W Polsce opiekę nad nim sprawuje ZOO Kraków (Las Wolski), a na świecie m.in. Zoo Berlin, Bronx Zoo i San Diego Zoo.',
    dietSummary: 'Ślimaki wodne, małże (rozgniatane tępymi tylnymi zębami), ryby, raki i drobne gryzonie.',
    behaviorSummary:
      'Spokojny, półziemny gatunek spędzający niemal pół roku (październik–kwiecień) w głębokiej hibernacji w podziemnych norach chroniących przed mrozem.',
    reproductionSummary:
      'Składa 10–40 stosunkowo drobnych jaj w lipcu w kopcu ze słomy ryżowej i błota.',
    conservationNotes:
      'Symbol współpracy ogrodów zoologicznych: osobniki wyklute w Bronx Zoo i St. Augustine wróciły samolotem do Chin na wyspę Chongming w Szanghaju.',
    notableZoos: [
      'ZOO Kraków · Egzotarium (Polska)',
      'Zoo Berlin & Aquarium (Niemcy)',
      'Bronx Zoo · World of Reptiles (USA)',
      'San Diego Zoo (USA)',
      'St. Augustine Alligator Farm (USA)',
    ],
  },

  // =========================================================================
  // RODZINA: ALLIGATORIDAE — PODRODZINA CAIMANINAE (KAJMANY)
  // =========================================================================
  {
    id: 'sp-caiman-crocodilus',
    chapterNumber: 'Rozdział XX',
    speciesLatin: 'Caiman crocodilus',
    speciesPl: 'Kajman okularowy',
    commonEn: 'Spectacled Caiman',
    familyLatin: 'Alligatoridae',
    genusLatin: 'Caiman',
    speciesGroup: 'kajmany',
    worldRegions: ['Ameryka Południowa', 'Ameryka Północna', 'Polska', 'Europa'],
    citesStatus: 'CITES II',
    iucnCategory: 'LC',
    iucnTrend: 'Stabilny',
    maxLengthCm: 250,
    maxWeightKg: 58,
    lifespanYears: 40,
    distinctiveFeatures:
      'Wyrazista kostna listwa między przednimi krawędziami oczu przypominająca oprawki okularów oraz oliwkowo-żółte ubarwienie z ciemnymi pręgami na ogonie.',
    habitatSummary:
      'Rzeki, bagna, mokradła i zbiorniki od południowego Meksyku przez Amerykę Środkową po Amazonkę i Orinoko.',
    inSituDescription:
      'Najliczniejszy i najbardziej plastyczny ekologicznie krokodylowaty Nowego Świata. Występuje w wolno płynących rzekach, zalewach Llanos, namorzynach i stawach hodowlanych Ameryki Środkowej i Południowej.',
    exSituDescription:
      'Regularnie obserwowany w polskich ogrodach zoologicznych (ZOO Chorzów Śląski Ogród Zoologiczny, ZOO Gdańsk Oliwa) oraz na całym świecie (Zoo de Cali, St. Augustine).',
    dietSummary: 'Ślimaki, kraby, ryby (w tym piranie), żaby oraz małe ptaki.',
    behaviorSummary:
      'Zimą lub w długiej suszy potrafi zakopywać się w błocie na wiele tygodni; bardzo wokalny w grupie młodych.',
    reproductionSummary:
      'Składa 15–40 jaj; nierzadko kilka samic dzieli jeden duży kopiec lęgowy dla lepszej ochrony.',
    conservationNotes:
      'Licebność przekracza milion osobników; objęty kontrolą handlu międzynarodowego CITES II.',
    notableZoos: [
      'ZOO Chorzów · Śląski Ogród Zoologiczny (Polska)',
      'ZOO Gdańsk Oliwa (Polska)',
      'Zoológico de Cali (Kolumbia)',
      'St. Augustine Alligator Farm (USA)',
    ],
  },
  {
    id: 'sp-caiman-latirostris',
    chapterNumber: 'Rozdział XXI',
    speciesLatin: 'Caiman latirostris',
    speciesPl: 'Kajman szerokopyski',
    commonEn: 'Broad-snouted Caiman',
    familyLatin: 'Alligatoridae',
    genusLatin: 'Caiman',
    speciesGroup: 'kajmany',
    worldRegions: ['Ameryka Południowa', 'Europa'],
    citesStatus: 'CITES II',
    iucnCategory: 'LC',
    iucnTrend: 'Odbudowa w Argentynie',
    maxLengthCm: 300,
    maxWeightKg: 90,
    lifespanYears: 50,
    distinctiveFeatures:
      'Najszerszy i najbardziej zaokrąglony pysk w całym rzędzie Crocodilia (szerokość bywa niemal równa długości pyska), umożliwiający rozgniatanie twardych skorup.',
    habitatSummary:
      'Bagna, mangrowce i zarastające rzeki wschodniej Brazylii, Urugwaju, Paragwaju, Boliwii i północnej Argentyny.',
    inSituDescription:
      'Zasiedla atlantyckie lasy namorzynowe Brazylii, rozlewiska rzeki Paraná oraz bagna prowincji Santa Fe w Argentynie, tolerując chłodniejszy klimat podzwrotnikowy niż większość kajmanów.',
    exSituDescription:
      'Chętnie hodowany w europejskich i amerykańskich parkach (St. Augustine Alligator Farm, La Ferme aux Crocodiles, Bioparque Pantanal).',
    dietSummary: 'Wielkie ślimaki wodne (Pomacea), małże, kraby, żółwie i ryby.',
    behaviorSummary:
      'Wykorzystuje szerokie szczęki jak dziadek do orzechów do miażdżenia muszli mięczaków w gęstych trzcinowiskach.',
    reproductionSummary:
      'Buduje dwuwarstwowy kopiec w gęstych szuwarach (20–60 jaj); wykazuje troskliwą opiekę nad młodymi.',
    conservationNotes:
      'Program „Proyecto Yacaré” w Argentynie jest wzorem zrównoważonej ochrony poprzez zbieranie i inkubację jaj z natury.',
    notableZoos: [
      'Bioparque Pantanal (Brazylia)',
      'La Ferme aux Crocodiles (Pierrelatte)',
      'St. Augustine Alligator Farm (USA)',
    ],
  },
  {
    id: 'sp-caiman-yacare',
    chapterNumber: 'Rozdział XXII',
    speciesLatin: 'Caiman yacare',
    speciesPl: 'Kajman żakare (jacare)',
    commonEn: 'Yacare Caiman',
    familyLatin: 'Alligatoridae',
    genusLatin: 'Caiman',
    speciesGroup: 'kajmany',
    worldRegions: ['Ameryka Południowa', 'Europa'],
    citesStatus: 'CITES II',
    iucnCategory: 'LC',
    iucnTrend: 'Stabilny (miliony w Pantanalu)',
    maxLengthCm: 280,
    maxWeightKg: 65,
    lifespanYears: 45,
    distinctiveFeatures:
      'Wyraźne ciemne plamy na żuchwie oraz bardzo gęsto stłoczone zęby dolnej szczęki, które często przerastają górną szczękę („piraniowy uśmiech”).',
    habitatSummary:
      'Pantanal, dorzecze Paragwaju, Parany, Boliwii oraz południowo-zachodnia Amazonia.',
    inSituDescription:
      'Ikoniczny mieszkaniec brazylijskiego Pantanalu — największych mokradeł słodkowodnych świata, gdzie w porze suchej gromadzi się w setkach sztuk na brzegach pojedynczych lagun.',
    exSituDescription:
      'Reprezentowany w Bioparque Pantanal (Campo Grande w Brazylii), San Diego Zoo oraz St. Augustine Alligator Farm.',
    dietSummary: 'Piranie i inne ryby słodkowodne, ślimaki oraz wodne kręgowce.',
    behaviorSummary:
      'Główne ogniwo kontroli populacji piranii na równinach zalewowych Pantanalu; często wygrzewa się gromadnie.',
    reproductionSummary:
      'Składa 25–40 jaj na wyspach roślinnych i wałach leśnych otaczających laguny.',
    conservationNotes:
      'Dawniej nazywany „krokodylem piraniożernym”; dziś jedna z najliczniejszych populacji Crocodilia na Ziemi.',
    notableZoos: [
      'Bioparque Pantanal (Brazylia)',
      'St. Augustine Alligator Farm (USA)',
      'San Diego Zoo (USA)',
    ],
  },
  {
    id: 'sp-melanosuchus-niger',
    chapterNumber: 'Rozdział XXIII',
    speciesLatin: 'Melanosuchus niger',
    speciesPl: 'Kajman czarny',
    commonEn: 'Black Caiman',
    familyLatin: 'Alligatoridae',
    genusLatin: 'Melanosuchus',
    speciesGroup: 'kajmany',
    worldRegions: ['Ameryka Południowa', 'Ameryka Północna', 'Europa'],
    citesStatus: 'CITES I',
    iucnCategory: 'CD',
    iucnTrend: 'Odbudowa populacji',
    maxLengthCm: 500,
    maxWeightKg: 400,
    lifespanYears: 60,
    distinctiveFeatures:
      'Największy przedstawiciel rodziny aligatorowatych. Głęboko czarny, błyszczący pancerz grzbietowy z jaśniejszymi pasami na bokach u osobników dorastających i dużymi oczami o nocnej adaptacji.',
    habitatSummary:
      'Starorzecza, czarne rzeki i zalewowe lasy Igapó oraz Várzea w dorzeczu Amazonki i Guianie.',
    inSituDescription:
      'Szczytowy drapieżnik dorzecza Amazonki i Gujany (Brazylia, Peru, Ekwador, Kolumbia, Gujana Francuska). Zamieszkuje spokojne starorzecza (cochas) i rozległe rozlewiska lasów deszczowych.',
    exSituDescription:
      'Wymagający przestrzeni gigant hodowany tylko w największych pawilonach tropikalnych: Bronx Zoo (Nowy Jork), Bioparque Pantanal, Zoo de Cali oraz St. Augustine Alligator Farm.',
    dietSummary: 'Duże sumy amazońskie, kapibary, żółwie rzeczne, anakondy i tapiry.',
    behaviorSummary:
      'Poluje głównie nocą za pomocą wyjątkowo rozwiniętego wzroku i wrażliwych receptorów ciśnienia wzdłuż szczęk.',
    reproductionSummary:
      'Samica buduje ogromny kopiec z liści o średnicy do 1,5 m i składa 30–60 dużych jaj, pilnując gniazda przed drapieżnikami lądowymi.',
    conservationNotes:
      'Po krytycznym wyniszczeniu w połowie XX w. objęty CITES I; świetnie odradza się m.in. w rezerwacie Mamirauá w Brazylii.',
    notableZoos: [
      'Bronx Zoo · World of Reptiles (USA)',
      'Bioparque Pantanal (Brazylia)',
      'Zoológico de Cali (Kolumbia)',
      'St. Augustine Alligator Farm (USA)',
    ],
  },
  {
    id: 'sp-paleosuchus-palpebrosus',
    chapterNumber: 'Rozdział XXIV',
    speciesLatin: 'Paleosuchus palpebrosus',
    speciesPl: 'Kajman karłowaty (Cuviera)',
    commonEn: "Cuvier's Dwarf Caiman",
    familyLatin: 'Alligatoridae',
    genusLatin: 'Paleosuchus',
    speciesGroup: 'kajmany',
    worldRegions: ['Ameryka Południowa', 'Polska', 'Europa'],
    citesStatus: 'CITES II',
    iucnCategory: 'LC',
    iucnTrend: 'Stabilny',
    maxLengthCm: 160,
    maxWeightKg: 10,
    lifespanYears: 40,
    distinctiveFeatures:
      'Najmniejszy istniejący gatunek z całego rzędu Crocodilia! Głowa ma wyraźny kształt pudełkowaty z gładką czaszką, brązowym okiem i niesłychanie twardym opancerzeniem brzusznym i grzbietowym.',
    habitatSummary:
      'Szybko płynące chłodniejsze strumienie leśne, bystrza i zalane lasy Amazonki, Orinoko oraz Pantanalu.',
    inSituDescription:
      'Występuje w niemal całej tropikalnej Ameryce Południowej od Kolumbii po Paragwaj, wybierając dobrze natlenione, wartkie potoki leśne pod gęstym okapem drzew — tam, gdzie nie docierają większe kajmany.',
    exSituDescription:
      'Bardzo ceniony w polskich ogrodach zoologicznych dzięki kompaktowym rozmiarom i ciekawemu zachowaniu: ZOO Warszawa, ZOO Opole (Wyspa Bolko), Zoo Berlin, Chester Zoo i Bioparque Pantanal.',
    dietSummary: 'Kraby, krewetki, owady lądowe, małe ryby oraz żaby.',
    behaviorSummary:
      'Zamiast wygrzewać się na brzegach, w dzień chowa się w głębokich norach między korzeniami; nocą pokonuje spore dystanse lądem między potokami.',
    reproductionSummary:
      'Składa 10–25 jaj w ukrytym kopcu z liści często w pobliżu kopców termitów zapewniających stabilne ciepło.',
    conservationNotes:
      'Szeroki zasięg w dzikich strumieniach leśnych chroni go przed presją kłusowniczą dzięki wyjątkowo grubemu kostnemu pancerzowi skóry.',
    notableZoos: [
      'ZOO Warszawa · Herpetarium (Polska)',
      'ZOO Opole · Wyspa Bolko (Polska)',
      'Zoo Berlin & Aquarium (Niemcy)',
      'Bioparque Pantanal (Brazylia)',
      'St. Augustine Alligator Farm (USA)',
    ],
  },
  {
    id: 'sp-paleosuchus-trigonatus',
    chapterNumber: 'Rozdział XXV',
    speciesLatin: 'Paleosuchus trigonatus',
    speciesPl: 'Kajman gładkoczelny (Schneidera)',
    commonEn: "Schneider's Smooth-fronted Caiman",
    familyLatin: 'Alligatoridae',
    genusLatin: 'Paleosuchus',
    speciesGroup: 'kajmany',
    worldRegions: ['Ameryka Południowa', 'Polska', 'Europa'],
    citesStatus: 'CITES II',
    iucnCategory: 'LC',
    iucnTrend: 'Stabilny',
    maxLengthCm: 210,
    maxWeightKg: 20,
    lifespanYears: 40,
    distinctiveFeatures:
      'Smuklejszy pysk i bardzo wysokie, ostre grzebienie łuskowe na ogonie przypominające smoczy grzbiet; brak kostnej listwy między oczami (stąd nazwa „gładkoczelny”).',
    habitatSummary:
      'Małe, płytkie strumienie wewnątrz gęstych nizinnych lasów deszczowych dorzecza Amazonki i Orinoko.',
    inSituDescription:
      'Najbardziej lądowy spośród kajmanów — często spotykany daleko od dużych rzek w płytkich leśnych ciekach, w których woda zaledwie zakrywa ciało.',
    exSituDescription:
      'Utrzymywany m.in. w ZOO Poznań (Nowe ZOO), Zoo Zürich, La Ferme aux Crocodiles oraz St. Augustine Alligator Farm.',
    dietSummary: 'Jeżozwierze drzewne, węże, żaby, kraby oraz duże chrząszcze leśne.',
    behaviorSummary:
      'Terytorialne samce patrolują kilkusetmetrowe odcinki strumienia w całkowitym cieniu korony lasu równikowego.',
    reproductionSummary:
      'Wyjątkowa strategia rozrodcza: samice często budują gniazdo przy czynnej termitierze, która grzeje jaja w chłodnym lesie przez ponad 100 dni.',
    conservationNotes:
      'Kluczowy wskaźnik zdrowia dziewiczych strumieni puszczy amazońskiej.',
    notableZoos: [
      'ZOO Poznań · Nowe ZOO (Polska)',
      'La Ferme aux Crocodiles (Pierrelatte)',
      'St. Augustine Alligator Farm (USA)',
    ],
  },

  // =========================================================================
  // RODZINA: GAVIALIDAE (GAWIALE)
  // =========================================================================
  {
    id: 'sp-gavialis-gangeticus',
    chapterNumber: 'Rozdział XXVI',
    speciesLatin: 'Gavialis gangeticus',
    speciesPl: 'Gawial gangesowy',
    commonEn: 'Gharial',
    familyLatin: 'Gavialidae',
    genusLatin: 'Gavialis',
    speciesGroup: 'gawiale',
    worldRegions: ['Azja', 'Polska', 'Europa', 'Ameryka Północna'],
    citesStatus: 'IUCN CR',
    iucnCategory: 'CR',
    iucnTrend: 'Krytycznie zagrożony',
    maxLengthCm: 600,
    maxWeightKg: 250,
    lifespanYears: 60,
    distinctiveFeatures:
      'Niepowtarzalny, ekstremalnie wąski i długi pysk uzbrojony w ponad 100 ostrych zębów. Dojrzałe samce mają na czubku pyska mięsistą narośl przypominającą gliniany dzbanek (ghara), która służy jako rezonator dźwięku i magnes dla samic.',
    habitatSummary:
      'Bystre, głębokie i czyste rzeki z wysokimi piaszczystymi łachami w Indiach i Nepalu (głównie rezerwat Chambal oraz Narayani/Rapti).',
    inSituDescription:
      'Nie potrafi unieść się na wyprostowanych łapach na lądzie tak sprawnie jak krokodyle, dlatego jest ściśle związany z bystrymi rzekami Subkontynentu Indyjskiego. Ponad 80% światowej populacji żyje dziś w jednej rzece — Chambal.',
    exSituDescription:
      'Polska posiada jeden z najwspanialszych sukcesów hodowlano-ekspozycyjnych gawiali w Europie: **ZOO Łódź Orientarium** (słynny Kraken o długości ponad 5 m!), a także czeskie **Zoo Praha (Pavilon Čambal)**, La Ferme aux Crocodiles, Madras Crocodile Bank Trust i San Diego Zoo.',
    dietSummary:
      'Wyspecjalizowany ichtiofag: poluje niemal wyłącznie na ryby szybkim ruchem bocznym wąskiego pyska o znikomym oporze wody.',
    behaviorSummary:
      'Wyjątkowy model opieki społecznej: samice tworzą „żłobki”, w których jeden lub dwóch dorosłych samców z naroślą ghara strzeże jednocześnie nawet kilkuset małych gawiali.',
    reproductionSummary:
      'Samica kopie głęboką komorę w wysokich piaszczystych łachach rzecznych (20–90 dużych jaj o wadze do 160 g każde).',
    conservationNotes:
      'Gatunek skrajnie zagrożony wyginięciem (IUCN CR) wskutek regulacji rzek, poboru piasku i sieci skrzelowych; międzynarodowe wsparcie ZOO i projektów nad rzeką Chambal ratuje gatunek przed wyginięciem.',
    notableZoos: [
      'ZOO Łódź Orientarium (Polska)',
      'Zoo Praha · Pavilon Čambal (Czechy)',
      'Madras Crocodile Bank Trust (Indie)',
      'La Ferme aux Crocodiles (Pierrelatte)',
      'San Diego Zoo (USA)',
      'St. Augustine Alligator Farm (USA)',
    ],
  },
  {
    id: 'sp-tomistoma-schlegelii',
    chapterNumber: 'Rozdział XXVII',
    speciesLatin: 'Tomistoma schlegelii',
    speciesPl: 'Krokodyl gawialowy (krokodyl Sunda)',
    commonEn: 'False Gharial / Tomistoma',
    familyLatin: 'Gavialidae',
    genusLatin: 'Tomistoma',
    speciesGroup: 'gawiale',
    worldRegions: ['Azja', 'Polska', 'Europa', 'Ameryka Północna'],
    citesStatus: 'IUCN VU',
    iucnCategory: 'EN',
    iucnTrend: 'Zagrożony (utrata torfowisk)',
    maxLengthCm: 500,
    maxWeightKg: 300,
    lifespanYears: 60,
    distinctiveFeatures:
      'Bardzo wąski, stopniowo zwężający się pysk w barwach rudo-brązowych z czarnym pręgowaniem na ogonie i grzbiecie. Współczesne badania genetyczne zaliczają go do rodziny gawialowatych (Gavialidae) jako najbliższego krewnego gawiala gangesowego.',
    habitatSummary:
      'Lasy bagienne na torfowiskach (peat swamp forests), czarne rzeki i jeziora Półwyspu Malajskiego, Sumatry oraz Borneo.',
    inSituDescription:
      'Zasiedla kwaśne, ciemne od garbników leśnych rzeki torfowiskowe Indonezji (Sumatra, Kalimantan) i Malezji (Sarawak, Półwysep Malajski) w rezerwatach takich jak Tanjung Puting i Berbak.',
    exSituDescription:
      'Utrzymywany w wiodących azjatyckich i europejskich ośrodkach: ZOO Łódź Orientarium, Zoo Praha, Zoo Berlin & Aquarium, Chester Zoo, Singapore Zoo i St. Augustine Alligator Farm.',
    dietSummary: 'Wbrew dawniejszym opiniom zjada nie tylko ryby, lecz także makaki, kanczyle, żółwie i ptaki wodne.',
    behaviorSummary:
      'Samotniczy, skryty drapieżnik wód torfowych; młode mają niezwykle żywe rudo-pomarańczowe pręgi maskujące wśród opadłych liści.',
    reproductionSummary:
      'Buduje duże kopce lęgowe (15–35 wielkich jaj — największych wśród współczesnych krokodylowatych) w cieniu bagiennego lasu.',
    conservationNotes:
      'Zagrożony (IUCN EN) przez osuszanie torfowisk Sumatry i Borneo pod plantacje palmy olejowej oraz pożary torfu.',
    notableZoos: [
      'ZOO Łódź Orientarium (Polska)',
      'Singapore Zoo · Reptopia',
      'Zoo Praha (Czechy)',
      'Zoo Berlin & Aquarium (Niemcy)',
      'Chester Zoo (Wielka Brytania)',
      'St. Augustine Alligator Farm (USA)',
    ],
  },
];

async function fetchWithTimeout<T>(url: string, timeoutMs = 4200): Promise<T | null> {
  const controller = new AbortController();
  const id = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    window.clearTimeout(id);
  }
}

async function fetchGbifForSpecies(latinName: string): Promise<{
  taxonKey?: number;
  count?: number;
  occurrences: CrocodiliaOccurrencePoint[];
}> {
  const match = await fetchWithTimeout<{ usageKey?: number }>(
    `https://api.gbif.org/v1/species/match?name=${encodeURIComponent(latinName)}`
  );
  const taxonKey = match?.usageKey;
  if (!taxonKey) return { occurrences: [] };

  const occ = await fetchWithTimeout<{
    count?: number;
    results?: Array<{ decimalLatitude?: number; decimalLongitude?: number; country?: string; year?: number }>;
  }>(
    `https://api.gbif.org/v1/occurrence/search?taxonKey=${taxonKey}&hasCoordinate=true&limit=6`
  );

  const occurrences: CrocodiliaOccurrencePoint[] = (occ?.results || [])
    .filter((r) => typeof r.decimalLatitude === 'number' && typeof r.decimalLongitude === 'number')
    .map((r) => ({
      lat: Number(r.decimalLatitude),
      lng: Number(r.decimalLongitude),
      country: r.country || 'Obszar naturalny',
      year: r.year,
    }));

  return {
    taxonKey,
    count: occ?.count,
    occurrences,
  };
}

async function fetchINatPhotos(latinName: string): Promise<CrocodiliaMediaPhoto[]> {
  const data = await fetchWithTimeout<{
    results?: Array<{
      user?: { name?: string; login?: string };
      license_code?: string;
      photos?: Array<{ url?: string; license_code?: string; attribution?: string }>;
    }>;
  }>(
    `https://api.inaturalist.org/v1/observations?taxon_name=${encodeURIComponent(latinName)}&license=cc-by,cc0&quality_grade=research&photos=true&per_page=3`
  );

  const out: CrocodiliaMediaPhoto[] = [];
  for (const obs of data?.results || []) {
    const photo = obs.photos?.[0];
    if (!photo?.url) continue;
    const lic = (photo.license_code || obs.license_code || 'cc-by').toUpperCase();
    const author = obs.user?.name || obs.user?.login || 'Obserwator iNaturalist';
    out.push({
      url: photo.url.replace('square.', 'medium.'),
      license: lic,
      author,
      source: 'iNaturalist',
    });
  }
  return out;
}

async function fetchWikimediaPhotos(latinName: string): Promise<CrocodiliaMediaPhoto[]> {
  const data = await fetchWithTimeout<{
    query?: {
      pages?: Record<
        string,
        {
          imageinfo?: Array<{
            url?: string;
            extmetadata?: {
              LicenseShortName?: { value?: string };
              Artist?: { value?: string };
            };
          }>;
        }
      >;
    };
  }>(
    `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(latinName)}&gsrlimit=2&prop=imageinfo&iiprop=url|extmetadata&format=json&origin=*`
  );

  const out: CrocodiliaMediaPhoto[] = [];
  const pages = data?.query?.pages ? Object.values(data.query.pages) : [];
  for (const page of pages) {
    const info = page.imageinfo?.[0];
    if (!info?.url || !/\.(jpe?g|png|webp)$/i.test(info.url)) continue;
    const rawAuthor = info.extmetadata?.Artist?.value?.replace(/<[^>]+>/g, '').trim() || 'Wikimedia Commons';
    const lic = info.extmetadata?.LicenseShortName?.value || 'CC BY-SA';
    out.push({
      url: info.url,
      license: lic,
      author: rawAuthor.slice(0, 80),
      source: 'Wikimedia',
    });
  }
  return out;
}

const FALLBACK_STUDIO_PHOTO: CrocodiliaMediaPhoto = {
  url: '/src./assets/images/hero_dillocrocodillo_1796556535354.jpg',
  license: 'Studio DCD / Własność MTC Grupa',
  author: 'DilloCrocodillo Archive',
  source: 'Studio DCD',
};

export function getFallbackSpeciesAtlas(): CrocodiliaSpeciesCard[] {
  const now = new Date().toISOString();
  return BASE_CROCODILIA_SPECIES.map((base) => ({
    ...base,
    occurrences: [],
    photos: [FALLBACK_STUDIO_PHOTO],
    lastSyncedAt: now,
    syncSource: 'fallback_cache',
  }));
}

async function hydrateSpeciesEntry(base: BaseSpeciesEntry): Promise<CrocodiliaSpeciesCard> {
  const [gbif, inatPhotos, wikiPhotos, iucnRes] = await Promise.all([
    fetchGbifForSpecies(base.speciesLatin),
    fetchINatPhotos(base.speciesLatin),
    fetchWikimediaPhotos(base.speciesLatin),
    fetchWithTimeout<{
      ok: boolean;
      mode?: string;
      data?: { category?: string; trend?: string };
    }>(`/api/species/iucn?species=${encodeURIComponent(base.speciesLatin)}`, 3200),
  ]);

  const combinedPhotos = [...inatPhotos, ...wikiPhotos];
  const hasLive = Boolean(gbif.taxonKey || combinedPhotos.length > 0 || iucnRes?.ok);

  return {
    ...base,
    iucnCategory: iucnRes?.data?.category || base.iucnCategory,
    iucnTrend: iucnRes?.data?.trend || base.iucnTrend,
    gbifTaxonKey: gbif.taxonKey,
    gbifOccurrenceCount: gbif.count,
    occurrences: gbif.occurrences,
    photos: combinedPhotos.length > 0 ? combinedPhotos.slice(0, 4) : [FALLBACK_STUDIO_PHOTO],
    lastSyncedAt: new Date().toISOString(),
    syncSource: hasLive ? ('live_open_api' as const) : ('fallback_cache' as const),
  };
}

export async function syncSingleCrocodiliaSpecies(
  speciesLatin: string
): Promise<CrocodiliaSpeciesCard | null> {
  const base = BASE_CROCODILIA_SPECIES.find(
    (s) => s.speciesLatin.toLowerCase() === speciesLatin.toLowerCase()
  );
  if (!base) return null;
  return hydrateSpeciesEntry(base);
}

export async function syncCrocodiliaSpeciesAtlas(
  prioritizeLatinNames?: string[]
): Promise<CrocodiliaSpeciesCard[]> {
  const fallback = getFallbackSpeciesAtlas();
  const targetList = prioritizeLatinNames?.length
    ? BASE_CROCODILIA_SPECIES.filter((s) =>
        prioritizeLatinNames.some((n) => n.toLowerCase() === s.speciesLatin.toLowerCase())
      )
    : BASE_CROCODILIA_SPECIES;

  const hydratedMap = new Map<string, CrocodiliaSpeciesCard>();
  const batchSize = 5;
  for (let i = 0; i < targetList.length; i += batchSize) {
    const chunk = targetList.slice(i, i + batchSize);
    const res = await Promise.all(chunk.map((item) => hydrateSpeciesEntry(item)));
    for (const card of res) {
      hydratedMap.set(card.id, card);
    }
  }

  return fallback.map((baseCard) => hydratedMap.get(baseCard.id) || baseCard);
}
