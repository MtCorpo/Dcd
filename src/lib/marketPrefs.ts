import { useEffect, useState } from 'react';

// Waluty i języki marketplace. Ceny bazowe są w PLN (jedno źródło: seed);
// EUR/USD przeliczane kursem orientacyjnym demo, oznaczonym w UI.
export type MarketLang = 'pl' | 'en' | 'de' | 'ua';
export type MarketCurrency = 'PLN' | 'EUR' | 'USD';

export const DEMO_RATES: Record<MarketCurrency, number> = {
  PLN: 1,
  EUR: 4.3, // 1 EUR = 4,30 PLN (orientacyjnie, demo)
  USD: 3.95, // 1 USD = 3,95 PLN (orientacyjnie, demo)
};

export function formatPrice(pln: number, currency: MarketCurrency): string {
  if (currency === 'PLN') return `${pln} zł`;
  const converted = Math.round(pln / DEMO_RATES[currency]);
  return currency === 'EUR' ? `€${converted}` : `$${converted}`;
}

const LANG_KEY = 'dcd_market_lang';
const CUR_KEY = 'dcd_market_currency';
const EVENT = 'dcd-market-prefs';

function readLang(): MarketLang {
  try {
    const v = localStorage.getItem(LANG_KEY);
    if (v === 'en' || v === 'de' || v === 'ua' || v === 'pl') return v;
  } catch { /* ignore */ }
  return 'pl';
}
function readCurrency(): MarketCurrency {
  try {
    const v = localStorage.getItem(CUR_KEY);
    if (v === 'EUR' || v === 'USD' || v === 'PLN') return v;
  } catch { /* ignore */ }
  return 'PLN';
}

export function useMarketPrefs() {
  const [lang, setLangState] = useState<MarketLang>(readLang);
  const [currency, setCurrencyState] = useState<MarketCurrency>(readCurrency);
  useEffect(() => {
    const sync = () => {
      setLangState(readLang());
      setCurrencyState(readCurrency());
    };
    window.addEventListener(EVENT, sync);
    return () => window.removeEventListener(EVENT, sync);
  }, []);
  const setLang = (next: MarketLang) => {
    try { localStorage.setItem(LANG_KEY, next); } catch { /* ignore */ }
    window.dispatchEvent(new Event(EVENT));
  };
  const setCurrency = (next: MarketCurrency) => {
    try { localStorage.setItem(CUR_KEY, next); } catch { /* ignore */ }
    window.dispatchEvent(new Event(EVENT));
  };
  return { lang, currency, setLang, setCurrency };
}

type Dict = Record<string, string>;
export const T: Record<MarketLang, Dict> = {
  pl: {
    all: 'Wszystkie', addToCart: 'Do koszyka', addDemo: 'Dodaj · demo', spec: 'Specyfikacja',
    goShop: 'Przejdź do sklepu', cart: 'Koszyk', cartDemo: 'Koszyk demo', login: 'Zaloguj się',
    search: 'Szukaj produktu, SKU...', sortFeatured: 'Polecane', sortAsc: 'Cena: rosnąco', sortDesc: 'Cena: malejąco',
    winterCaps: 'Czapki zimowe', capsSnap: 'Czapki snapback / trucker', teesPrint: 'Koszulki nadruk / sitodruk',
    teesEmb: 'Koszulki haftowane', figurines: 'Figurki i trofea odmian 3D', clearSub: 'Wyczyść podkategorię',
    brandPreview: 'Podgląd brandu · logo / metki / zawieszki', logoVariants: 'Warianty logo DilloCrocodillo',
    hangtags: 'Zawieszki papierowe i metki EST. 2025 — element specyfikacji zamówienia, nie osobne ogłoszenie',
    descPl: 'Opisy produktów w języku polskim.', rateDemo: 'Kurs orientacyjny demo: 1 EUR = 4,30 zł, 1 USD = 3,95 zł. Ceny bazowe w PLN.',
    checkout: 'Przejdź do płatności', total: 'Razem do zapłaty', products: 'Produkty', shipping: 'Dostawa kurierska',
    emptyCart: 'Twój koszyk jest pusty.', variant: 'Wariant', showMore: 'Pokaż więcej produktów',
    cat_kurtki: 'Kurtki i Okrycia', cat_czapki: 'Czapki i Nakrycia Głowy', cat_bluzy: 'Bluzy Heavyweight',
    cat_koszulki: 'T-shirty Street & Tactical', cat_spodnie: 'Spodnie Cargo & Street', cat_akcesoria: 'Akcesoria Streetwearowe',
    cat_maskotki: 'Maskotki i Pluszaki', cat_figurki_3d: 'Figurki 3D i Kolekcjonerskie', cat_militaria: 'Militaria i Survival',
    cat_farby_spraye: 'Farby i Spraye', cat_akcesoria_palacze: 'Akcesoria dla Palaczy (18+)', cat_upominki: 'Upominki i Gadżety',
    cat_phygital: 'Karty Phygital NFC / DPP', cat_streetwear: 'Zestawy Streetwear',
  },
  en: {
    all: 'All', addToCart: 'Add to cart', addDemo: 'Add · demo', spec: 'Details',
    goShop: 'Go to shop', cart: 'Cart', cartDemo: 'Cart demo', login: 'Log in',
    search: 'Search product, SKU...', sortFeatured: 'Featured', sortAsc: 'Price: low to high', sortDesc: 'Price: high to low',
    winterCaps: 'Winter caps', capsSnap: 'Snapback / trucker caps', teesPrint: 'Printed / screen-print tees',
    teesEmb: 'Embroidered tees', figurines: '3D cultivar figurines & trophies', clearSub: 'Clear subcategory',
    brandPreview: 'Brand preview · logo / labels / hangtags', logoVariants: 'DilloCrocodillo logo variants',
    hangtags: 'Paper hangtags and EST. 2025 labels — part of the order specification, not a separate listing',
    descPl: 'Product descriptions in Polish.', rateDemo: 'Indicative demo rate: 1 EUR = 4.30 PLN, 1 USD = 3.95 PLN. Base prices in PLN.',
    checkout: 'Go to checkout', total: 'Total to pay', products: 'Products', shipping: 'Courier delivery',
    emptyCart: 'Your cart is empty.', variant: 'Variant', showMore: 'Show more products',
    cat_kurtki: 'Jackets & Outerwear', cat_czapki: 'Caps & Headwear', cat_bluzy: 'Heavyweight Hoodies',
    cat_koszulki: 'Street & Tactical T-shirts', cat_spodnie: 'Cargo & Street Trousers', cat_akcesoria: 'Streetwear Accessories',
    cat_maskotki: 'Mascots & Plush', cat_figurki_3d: '3D Figurines & Collectibles', cat_militaria: 'Militaria & Survival',
    cat_farby_spraye: 'Paints & Sprays', cat_akcesoria_palacze: 'Smoker Accessories (18+)', cat_upominki: 'Gifts & Gadgets',
    cat_phygital: 'Phygital NFC / DPP Cards', cat_streetwear: 'Streetwear Sets',
  },
  de: {
    all: 'Alle', addToCart: 'In den Warenkorb', addDemo: 'Hinzufügen · Demo', spec: 'Details',
    goShop: 'Zum Shop', cart: 'Warenkorb', cartDemo: 'Warenkorb Demo', login: 'Anmelden',
    search: 'Produkt, SKU suchen...', sortFeatured: 'Empfohlen', sortAsc: 'Preis: aufsteigend', sortDesc: 'Preis: absteigend',
    winterCaps: 'Wintermützen', capsSnap: 'Snapback- / Trucker-Caps', teesPrint: 'T-Shirts Druck / Siebdruck',
    teesEmb: 'T-Shirts bestickt', figurines: '3D-Figuren & Trophäen der Sorten', clearSub: 'Unterkategorie löschen',
    brandPreview: 'Markenvorschau · Logo / Etiketten / Anhänger', logoVariants: 'Logo-Varianten DilloCrocodillo',
    hangtags: 'Papieranhänger und Etiketten EST. 2025 — Teil der Bestellspezifikation, kein eigenes Angebot',
    descPl: 'Produktbeschreibungen auf Polnisch.', rateDemo: 'Orientierungskurs Demo: 1 EUR = 4,30 PLN, 1 USD = 3,95 PLN. Basispreise in PLN.',
    checkout: 'Zur Kasse', total: 'Gesamtbetrag', products: 'Produkte', shipping: 'Kurierversand',
    emptyCart: 'Ihr Warenkorb ist leer.', variant: 'Variante', showMore: 'Mehr Produkte anzeigen',
    cat_kurtki: 'Jacken & Oberbekleidung', cat_czapki: 'Caps & Kopfbedeckung', cat_bluzy: 'Heavyweight Hoodies',
    cat_koszulki: 'Street & Tactical T-Shirts', cat_spodnie: 'Cargo- & Street-Hosen', cat_akcesoria: 'Streetwear-Accessoires',
    cat_maskotki: 'Maskottchen & Plüsch', cat_figurki_3d: '3D-Figuren & Sammlerstücke', cat_militaria: 'Militaria & Survival',
    cat_farby_spraye: 'Farben & Sprays', cat_akcesoria_palacze: 'Raucherzubehör (18+)', cat_upominki: 'Geschenke & Gadgets',
    cat_phygital: 'Phygital NFC / DPP Karten', cat_streetwear: 'Streetwear-Sets',
  },
  ua: {
    all: 'Усі', addToCart: 'До кошика', addDemo: 'Додати · демо', spec: 'Деталі',
    goShop: 'Перейти до магазину', cart: 'Кошик', cartDemo: 'Кошик демо', login: 'Увійти',
    search: 'Шукати товар, SKU...', sortFeatured: 'Рекомендовані', sortAsc: 'Ціна: за зростанням', sortDesc: 'Ціна: за спаданням',
    winterCaps: 'Зимові шапки', capsSnap: 'Кепки snapback / trucker', teesPrint: 'Футболки друк / шовкографія',
    teesEmb: 'Футболки вишиті', figurines: 'Фігурки та трофеї сортів 3D', clearSub: 'Скинути підкатегорію',
    brandPreview: 'Попередній перегляд бренду · логотип / етикетки / бирки', logoVariants: 'Варіанти логотипа DilloCrocodillo',
    hangtags: 'Паперові бирки та етикетки EST. 2025 — елемент специфікації замовлення, не окреме оголошення',
    descPl: 'Описи товарів польською мовою.', rateDemo: 'Орієнтовний демо-курс: 1 EUR = 4,30 PLN, 1 USD = 3,95 PLN. Базові ціни в PLN.',
    checkout: 'Перейти до оплати', total: 'Разом до сплати', products: 'Товари', shipping: 'Кур’єрська доставка',
    emptyCart: 'Ваш кошик порожній.', variant: 'Варіант', showMore: 'Показати більше товарів',
    cat_kurtki: 'Куртки та верхній одяг', cat_czapki: 'Кепки та головні убори', cat_bluzy: 'Худі Heavyweight',
    cat_koszulki: 'Футболки Street & Tactical', cat_spodnie: 'Штани Cargo & Street', cat_akcesoria: 'Аксесуари Streetwear',
    cat_maskotki: 'Талісмани та плюш', cat_figurki_3d: 'Фігурки 3D та колекційні', cat_militaria: 'Мілітарія та виживання',
    cat_farby_spraye: 'Фарби та спреї', cat_akcesoria_palacze: 'Аксесуари для курців (18+)', cat_upominki: 'Подарунки та гаджети',
    cat_phygital: 'Картки Phygital NFC / DPP', cat_streetwear: 'Комплекти Streetwear',
  },
};

export function catLabel(lang: MarketLang, category: string, fallback: string): string {
  return T[lang][`cat_${category}`] || fallback;
}
