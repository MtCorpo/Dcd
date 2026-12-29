// Galeria gatunków krokodyli / aligatorów / kajmanów / gawiali — Dillo Crocodillo.
//
// Zdjęcia pochodzą wyłącznie z Wikimedia Commons (domena publiczna, CC0,
// CC BY albo CC BY-SA; licencje niekomercyjne NC odrzucono). Metadane
// (autor, licencja, adres strony pliku) pobrano 2026-12-29 przez Commons API
// (https://commons.wikimedia.org/w/api.php, prop=imageinfo, extmetadata),
// a każdy imageUrl zweryfikowano zapytaniem HEAD — wszystkie odpowiadają
// HTTP 200 (image/jpeg).
//
// Uwaga o rozmiarze miniatury: Wikimedia nie serwuje już dowolnych szerokości
// miniaturek (800 px zwraca HTTP 400 „Use thumbnail sizes listed on
// https://w.wiki/GHai”), dlatego użyto najbliższego dozwolonego rozmiaru
// standardowego 960 px na hoście upload.wikimedia.org.
//
// Przy wyświetlaniu zdjęcia należy podać autora i licencję (pola author /
// license) oraz link do strony pliku (sourceUrl) — wymagają tego licencje
// CC BY i CC BY-SA; przy CC0 i domenie publicznej jest to dobrowolne.

export interface CrocodileSpeciesGalleryItem {
  id: string;
  namePl: string;
  latin: string;
  family: string;
  iucn: string;
  region: string;
  descriptionPl: string;
  imageUrl: string;
  sourceUrl: string;
  author: string;
  license: string;
}

export const CROCODILE_SPECIES_GALLERY: CrocodileSpeciesGalleryItem[] = [
  {
    id: 'krokodyl-nilowy',
    namePl: 'Krokodyl nilowy',
    latin: 'Crocodylus niloticus',
    family: 'Krokodylowate (Crocodylidae)',
    iucn: 'LC (najmniejszej troski)',
    region: 'Afryka subsaharyjska',
    descriptionPl:
      'Jeden z największych gadów Afryki, zamieszkujący rzeki, jeziora i mokradła na południe od Sahary. Dorosłe samce osiągają zwykle 3,5–5 m długości.',
    imageUrl:
      'https://upload.wikimedia.org/wikipedia/commons/thumb/6/6b/Cocodrilo_del_Nilo_%28Crocodylus_niloticus%29%2C_reserva_natural_Mas%C3%A1i_Mara%2C_Kenia%2C_2024-05-20%2C_DD_70.jpg/960px-Cocodrilo_del_Nilo_%28Crocodylus_niloticus%29%2C_reserva_natural_Mas%C3%A1i_Mara%2C_Kenia%2C_2024-05-20%2C_DD_70.jpg',
    sourceUrl:
      'https://commons.wikimedia.org/wiki/File:Cocodrilo_del_Nilo_(Crocodylus_niloticus),_reserva_natural_Mas%C3%A1i_Mara,_Kenia,_2024-05-20,_DD_70.jpg',
    author: 'Diego Delso',
    license: 'CC BY-SA 4.0',
  },
  {
    id: 'krokodyl-rozancowy',
    namePl: 'Krokodyl różańcowy',
    latin: 'Crocodylus porosus',
    family: 'Krokodylowate (Crocodylidae)',
    iucn: 'LC (najmniejszej troski)',
    region: 'Azja Południowo-Wschodnia, północna Australia i Oceania',
    descriptionPl:
      'Największy żyjący gad świata; samce mogą przekraczać 6 m długości. Żyje w ujściach rzek i na wybrzeżach, dobrze pływa także w wodzie morskiej.',
    imageUrl:
      'https://upload.wikimedia.org/wikipedia/commons/thumb/8/85/Salzwasserkrokodil_Crocodylus_porosus.jpg/960px-Salzwasserkrokodil_Crocodylus_porosus.jpg',
    sourceUrl:
      'https://commons.wikimedia.org/wiki/File:Salzwasserkrokodil_Crocodylus_porosus.jpg',
    author: 'Holger Krisp',
    license: 'CC BY 3.0',
  },
  {
    id: 'aligator-amerykanski',
    namePl: 'Aligator amerykański',
    latin: 'Alligator mississippiensis',
    family: 'Aligatorowate (Alligatoridae)',
    iucn: 'LC (najmniejszej troski)',
    region: 'Południowo-wschodnie Stany Zjednoczone',
    descriptionPl:
      'Mieszkaniec mokradeł, rzek i jezior południowo-wschodnich USA, rozpoznawalny po szerokim, zaokrąglonym pysku. Samice opiekują się gniazdem i młodymi po wykluciu.',
    imageUrl:
      'https://upload.wikimedia.org/wikipedia/commons/thumb/5/54/Alligator_mississippiensis_113744549.jpg/960px-Alligator_mississippiensis_113744549.jpg',
    sourceUrl:
      'https://commons.wikimedia.org/wiki/File:Alligator_mississippiensis_113744549.jpg',
    author: 'Zygy',
    license: 'CC0 1.0',
  },
  {
    id: 'aligator-chinski',
    namePl: 'Aligator chiński',
    latin: 'Alligator sinensis',
    family: 'Aligatorowate (Alligatoridae)',
    iucn: 'CR (krytycznie zagrożony)',
    region: 'Wschodnie Chiny (dorzecze dolnego Jangcy)',
    descriptionPl:
      'Niewielki aligator o długości zwykle do ok. 2 m, występujący dziko tylko w niewielkim obszarze wschodnich Chin. Zimę spędza w norach wykopanych w brzegach zbiorników.',
    imageUrl:
      'https://upload.wikimedia.org/wikipedia/commons/thumb/7/7f/Crocodile_at_river_safari.jpg/960px-Crocodile_at_river_safari.jpg',
    sourceUrl:
      'https://commons.wikimedia.org/wiki/File:Crocodile_at_river_safari.jpg',
    author: 'ProjectManhattan',
    license: 'CC0 1.0',
  },
  {
    id: 'kajman-okularowy',
    namePl: 'Kajman okularowy',
    latin: 'Caiman crocodilus',
    family: 'Aligatorowate (Alligatoridae)',
    iucn: 'LC (najmniejszej troski)',
    region: 'Ameryka Środkowa i północna część Ameryki Południowej',
    descriptionPl:
      'Nazwę zawdzięcza kostnej listwie między oczami, przypominającej oprawki okularów. To jeden z najpospolitszych kajmanów Ameryki Łacińskiej, długości zwykle 1,5–2,5 m.',
    imageUrl:
      'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c1/Caiman_crocodilus_%28eyes%29.jpg/960px-Caiman_crocodilus_%28eyes%29.jpg',
    sourceUrl:
      'https://commons.wikimedia.org/wiki/File:Caiman_crocodilus_(eyes).jpg',
    author: 'Hans Hillewaert',
    license: 'CC BY-SA 3.0',
  },
  {
    id: 'kajman-czarny',
    namePl: 'Kajman czarny',
    latin: 'Melanosuchus niger',
    family: 'Aligatorowate (Alligatoridae)',
    iucn: 'LC (najmniejszej troski)',
    region: 'Amazonia (dorzecze Amazonki)',
    descriptionPl:
      'Największy przedstawiciel aligatorowatych, osiągający 4–5 m długości. Zamieszkuje powolne rzeki, jeziora i zalewane lasy Amazonii.',
    imageUrl:
      'https://upload.wikimedia.org/wikipedia/commons/thumb/7/72/Melanosuchus_niger_in_Moscow_zoo.jpg/960px-Melanosuchus_niger_in_Moscow_zoo.jpg',
    sourceUrl:
      'https://commons.wikimedia.org/wiki/File:Melanosuchus_niger_in_Moscow_zoo.jpg',
    author: 'Rigelus',
    license: 'CC BY-SA 3.0',
  },
  {
    id: 'gawial-gangesowy',
    namePl: 'Gawial gangesowy',
    latin: 'Gavialis gangeticus',
    family: 'Gawialowate (Gavialidae)',
    iucn: 'CR (krytycznie zagrożony)',
    region: 'Północne Indie i Nepal (m.in. rzeki Ganges i Chambal)',
    descriptionPl:
      'Rozpoznawalny po bardzo długim, wąskim pysku przystosowanym do chwytania ryb. Dorosłe samce mają na końcu pyska charakterystyczną narośl.',
    imageUrl:
      'https://upload.wikimedia.org/wikipedia/commons/thumb/6/60/Gharial_%2850750544666%29.jpg/960px-Gharial_%2850750544666%29.jpg',
    sourceUrl:
      'https://commons.wikimedia.org/wiki/File:Gharial_(50750544666).jpg',
    author: 'Mike Prince',
    license: 'CC BY 2.0',
  },
  {
    id: 'krokodyl-kubanski',
    namePl: 'Krokodyl kubański',
    latin: 'Crocodylus rhombifer',
    family: 'Krokodylowate (Crocodylidae)',
    iucn: 'CR (krytycznie zagrożony)',
    region: 'Kuba (m.in. bagna Zapata i Isla de la Juventud)',
    descriptionPl:
      'Endemit Kuby o stosunkowo krótkim, szerokim pysku i silnych nogach; dobrze porusza się na lądzie. Dzika populacja ogranicza się do kilku obszarów bagiennych.',
    imageUrl:
      'https://upload.wikimedia.org/wikipedia/commons/thumb/6/60/Cuban_crocodile.jpg/960px-Cuban_crocodile.jpg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Cuban_crocodile.jpg',
    author: 'Zanbog',
    license: 'CC BY-SA 2.0',
  },
  {
    id: 'krokodyl-syjamski',
    namePl: 'Krokodyl syjamski',
    latin: 'Crocodylus siamensis',
    family: 'Krokodylowate (Crocodylidae)',
    iucn: 'CR (krytycznie zagrożony)',
    region: 'Azja Południowo-Wschodnia',
    descriptionPl:
      'Średniej wielkości krokodyl słodkowodny, dawniej pospolity w Azji Południowo-Wschodniej. Dziś dzikie populacje są nieliczne i rozproszone.',
    imageUrl:
      'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1d/Siamese_Crocodile.jpg/960px-Siamese_Crocodile.jpg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Siamese_Crocodile.jpg',
    author: 'Rlevse',
    license: 'Public domain',
  },
  {
    id: 'krokodyl-orinokanski',
    namePl: 'Krokodyl orinokański',
    latin: 'Crocodylus intermedius',
    family: 'Krokodylowate (Crocodylidae)',
    iucn: 'CR (krytycznie zagrożony)',
    region: 'Dorzecze Orinoko (Wenezuela i Kolumbia)',
    descriptionPl:
      'Duży krokodyl z dorzecza Orinoko, o wydłużonym pysku. Należy do najrzadszych krokodyli Ameryki Południowej.',
    imageUrl:
      'https://upload.wikimedia.org/wikipedia/commons/thumb/0/0c/OrinocoCrocodile.jpg/960px-OrinocoCrocodile.jpg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:OrinocoCrocodile.jpg',
    author: 'Greg Hume',
    license: 'CC BY-SA 3.0',
  },
  {
    id: 'krokodyl-filipinski',
    namePl: 'Krokodyl filipiński',
    latin: 'Crocodylus mindorensis',
    family: 'Krokodylowate (Crocodylidae)',
    iucn: 'CR (krytycznie zagrożony)',
    region: 'Filipiny',
    descriptionPl:
      'Niewielki krokodyl endemiczny dla Filipin, osiągający zwykle ok. 3 m długości. Występuje w rzekach, jeziorach i na mokradłach kilku wysp archipelagu.',
    imageUrl:
      'https://upload.wikimedia.org/wikipedia/commons/thumb/0/0a/Crocodylidae_Crocodylus_mindorensis_1.1.jpg/960px-Crocodylidae_Crocodylus_mindorensis_1.1.jpg',
    sourceUrl:
      'https://commons.wikimedia.org/wiki/File:Crocodylidae_Crocodylus_mindorensis_1.1.jpg',
    author: 'NasserHalaweh',
    license: 'CC BY-SA 4.0',
  },
  {
    id: 'krokodyl-slodkowodny',
    namePl: 'Krokodyl słodkowodny',
    latin: 'Crocodylus johnsoni',
    family: 'Krokodylowate (Crocodylidae)',
    iucn: 'LC (najmniejszej troski)',
    region: 'Północna Australia',
    descriptionPl:
      'Australijski krokodyl o wąskim pysku, zamieszkujący rzeki, billabongi i mokradła północy kontynentu. Jest wyraźnie mniejszy od krokodyla różańcowego.',
    imageUrl:
      'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d6/Freshwater_Crocodile_%28Crocodylus_johnstoni%29_%288851272319%29.jpg/960px-Freshwater_Crocodile_%28Crocodylus_johnstoni%29_%288851272319%29.jpg',
    sourceUrl:
      'https://commons.wikimedia.org/wiki/File:Freshwater_Crocodile_(Crocodylus_johnstoni)_(8851272319).jpg',
    author: 'Matt from Melbourne, Australia',
    license: 'CC BY 2.0',
  },
];
