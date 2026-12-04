import {
  CATEGORIES_UPDATED_EVENT,
  readCustomCategories,
} from '../icons/categories';
import type { BuiltInCategoryId, ExpenseCategoryId } from '../types/models';

const KEYWORD_OVERRIDES_KEY = 'equisplit_category_keywords_v1';

interface CategoryRule {
  category: BuiltInCategoryId;
  stems: string[];
  phrases?: string[];
}

export const DEFAULT_CATEGORY_RULES: CategoryRule[] = [
  {
    category: 'groceries',
    phrases: ['acqua e sapone', 'spesa alimentare'],
    stems: [
      'spesa',
      'supermercato',
      'supermarket',
      'grocer',
      'alimentari',
      'esselunga',
      'conad',
      'coop',
      'carrefour',
      'lidl',
      'eurospin',
      'despar',
      'penny',
      'aldi',
      'bennet',
      'tigros',
      'pam',
      'unes',
      'crai',
      'naturasi',
      'ortofrutta',
      'fruttivendolo',
      'macelleria',
      'panificio',
      'forno',
      'mercato',
      'verdura',
      'frutta',
      'latte',
    ],
  },
  {
    category: 'food',
    phrases: ['just eat', 'uber eats', 'mc donald'],
    stems: [
      'pizz',
      'ristorante',
      'restaurant',
      'trattoria',
      'osteria',
      'locanda',
      'agriturismo',
      'cena',
      'dinner',
      'pranzo',
      'lunch',
      'colazione',
      'breakfast',
      'brunch',
      'bar',
      'caff',
      'coffee',
      'cornetto',
      'brioche',
      'pasticceria',
      'gelat',
      'aperitiv',
      'spritz',
      'birr',
      'beer',
      'vino',
      'wine',
      'enoteca',
      'pub',
      'cocktail',
      'drink',
      'sushi',
      'ramen',
      'poke',
      'burger',
      'hamburger',
      'panin',
      'piadin',
      'kebab',
      'mcdonald',
      'kfc',
      'deliveroo',
      'glovo',
      'justeat',
      'rosticceria',
      'mensa',
      'taverna',
      'bistro',
    ],
  },
  {
    category: 'travel',
    phrases: ['ita airways', 'air france', 'british airways'],
    stems: [
      'volo',
      'voli',
      'flight',
      'aereo',
      'aeroporto',
      'airport',
      'ryanair',
      'easyjet',
      'wizz',
      'vueling',
      'lufthansa',
      'klm',
      'emirates',
      'bagaglio',
      'luggage',
      'passaporto',
      'visto',
      'crociera',
      'escursion',
    ],
  },
  {
    category: 'transport',
    phrases: ['car sharing', 'share now', 'strisce blu', 'noleggio auto'],
    stems: [
      'benzin',
      'diesel',
      'gasolio',
      'carburant',
      'gpl',
      'metano',
      'fuel',
      'tamoil',
      'autostrad',
      'telepass',
      'unipolmove',
      'pedaggi',
      'toll',
      'parcheggi',
      'parking',
      'easypark',
      'garage',
      'taxi',
      'uber',
      'freenow',
      'metro',
      'autobus',
      'bus',
      'tram',
      'pullman',
      'flixbus',
      'treno',
      'train',
      'trenitalia',
      'italo',
      'frecciarossa',
      'trenord',
      'traghett',
      'aliscaf',
      'ferry',
      'hydrofoil',
      'vaporetto',
      'monopattin',
      'lime',
      'enjoy',
      'meccanico',
      'gommista',
    ],
  },
  {
    category: 'accommodation',
    phrases: ['tassa di soggiorno', 'b&b', 'bed and breakfast', 'leroy merlin'],
    stems: [
      'hotel',
      'alberg',
      'airbnb',
      'booking',
      'ostell',
      'hostel',
      'villa',
      'appartament',
      'apartment',
      'resort',
      'affitt',
      'rent',
      'caparra',
      'cauzion',
      'condomini',
      'soggiorn',
      'alloggi',
      'lodging',
      'pulizi',
      'mutuo',
    ],
  },
  {
    category: 'utilities',
    phrases: ['eni plenitude', 'a2a', 'wind tre'],
    stems: [
      'bollett',
      'utenze',
      'luce',
      'corrente',
      'elettric',
      'electric',
      'enel',
      'sorgenia',
      'edison',
      'iren',
      'hera',
      'octopus',
      'gas',
      'riscaldament',
      'heating',
      'tari',
      'rifiuti',
      'internet',
      'fibra',
      'wifi',
      'broadband',
      'fastweb',
      'vodafone',
      'windtre',
      'iliad',
      'tim',
      'telefon',
      'ricarica',
    ],
  },
  {
    category: 'entertainment',
    phrases: ['prime video', 'apple tv', 'escape room'],
    stems: [
      'cinema',
      'movie',
      'film',
      'concert',
      'teatro',
      'museo',
      'museum',
      'mostra',
      'galleria',
      'uffizi',
      'colosseo',
      'bigliett',
      'ticket',
      'discotec',
      'club',
      'stadio',
      'partita',
      'padel',
      'tennis',
      'calcett',
      'bowling',
      'piscina',
      'sci',
      'skipass',
      'netflix',
      'spotify',
      'disney',
      'dazn',
      'youtube',
      'playstation',
      'steam',
      'nintendo',
      'xbox',
      'gardaland',
      'terme',
      'spa',
    ],
  },
  {
    category: 'health',
    stems: [
      'farmaci',
      'pharmac',
      'medicin',
      'tachipirin',
      'medico',
      'doctor',
      'visita',
      'dentist',
      'analisi',
      'ospedal',
      'ottic',
      'occhial',
      'lenti',
      'palestr',
      'gym',
      'fisioterapi',
      'veterinari',
      'salute',
      'health',
    ],
  },
  {
    category: 'education',
    stems: [
      'libr',
      'book',
      'feltrinelli',
      'mondadori',
      'universit',
      'scuola',
      'school',
      'corso',
      'course',
      'lezion',
      'ripetizion',
      'dispens',
      'fotocopi',
      'esam',
      'udemy',
      'coursera',
    ],
  },
  {
    category: 'gifts',
    stems: [
      'regal',
      'gift',
      'present',
      'compleann',
      'birthday',
      'laurea',
      'matrimoni',
      'fiori',
      'fiorai',
      'flower',
      'torta',
      'festa',
      'party',
      'anniversari',
      'natale',
      'pasqua',
      'bombonier',
    ],
  },
  {
    category: 'shopping',
    stems: [
      'amazon',
      'zara',
      'uniqlo',
      'zalando',
      'vinted',
      'ikea',
      'decathlon',
      'mediaworld',
      'unieuro',
      'vestit',
      'scarp',
      'abbigliament',
      'cloth',
      'shoe',
      'zaino',
      'valigia',
      'sephora',
      'profumeri',
      'cartoleri',
      'ferrament',
      'detersiv',
      'detergent',
      'tigot',
      'shopping',
      'acquist',
    ],
  },
];

function stripAccents(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function readBuiltInKeywordOverrides(): Record<string, string[]> {
  try {
    const raw = localStorage.getItem(KEYWORD_OVERRIDES_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, string[]>;
  } catch {
    return {};
  }
}

export function saveBuiltInKeywordOverride(categoryId: string, keywords: string[]): void {
  try {
    const map = readBuiltInKeywordOverrides();
    const cleaned = keywords.map((k) => k.trim().toLowerCase()).filter(Boolean);
    map[categoryId] = Array.from(new Set(cleaned));
    localStorage.setItem(KEYWORD_OVERRIDES_KEY, JSON.stringify(map));
    window.dispatchEvent(new Event(CATEGORIES_UPDATED_EVENT));
  } catch {
    // ignore
  }
}

export function resetBuiltInKeywordOverride(categoryId: string): void {
  try {
    const map = readBuiltInKeywordOverrides();
    delete map[categoryId];
    localStorage.setItem(KEYWORD_OVERRIDES_KEY, JSON.stringify(map));
    window.dispatchEvent(new Event(CATEGORIES_UPDATED_EVENT));
  } catch {
    // ignore
  }
}

export function getEffectiveBuiltInKeywords(categoryId: BuiltInCategoryId): {
  keywords: string[];
  isCustomized: boolean;
} {
  const overrides = readBuiltInKeywordOverrides();
  if (Array.isArray(overrides[categoryId])) {
    return { keywords: overrides[categoryId], isCustomized: true };
  }
  const rule = DEFAULT_CATEGORY_RULES.find((r) => r.category === categoryId);
  if (!rule) return { keywords: [], isCustomized: false };
  return {
    keywords: [...(rule.phrases ?? []), ...rule.stems],
    isCustomized: false,
  };
}

function matchesKeywordList(normalizedText: string, tokens: string[], keywords: string[]): boolean {
  for (const rawKw of keywords) {
    const kw = stripAccents(rawKw);
    if (!kw) continue;

    if (kw.includes(' ')) {
      if (normalizedText.includes(kw)) return true;
    } else {
      for (const token of tokens) {
        if (kw.length <= 3) {
          if (token === kw) return true;
        } else if (token.startsWith(kw) || kw.startsWith(token) && token.length >= 4) {
          if (token.startsWith(kw)) return true;
        }
      }
    }
  }
  return false;
}

/**
 * Infers the most likely ExpenseCategoryId from a free-text expense description.
 * Priority:
 * 1) User-created custom categories & their keywords
 * 2) User-customized keyword overrides on built-in categories
 * 3) Default built-in category rules
 */
export function inferCategoryFromDescription(description: string): ExpenseCategoryId {
  const normalized = stripAccents(description);
  if (!normalized) return 'other';

  const tokens = normalized.split(/[^a-z0-9&]+/).filter(Boolean);

  // 1. Custom user-created categories first
  const customCategories = readCustomCategories();
  for (const custom of customCategories) {
    if (matchesKeywordList(normalized, tokens, custom.keywords)) {
      return custom.id;
    }
  }

  // 2. User-overridden built-in categories
  const overrides = readBuiltInKeywordOverrides();
  for (const [catId, kwList] of Object.entries(overrides)) {
    if (matchesKeywordList(normalized, tokens, kwList)) {
      return catId;
    }
  }

  // 3. Default built-in rules (for categories without overrides)
  for (const rule of DEFAULT_CATEGORY_RULES) {
    if (Array.isArray(overrides[rule.category])) continue;

    if (rule.phrases?.some((phrase) => normalized.includes(phrase))) {
      return rule.category;
    }

    for (const token of tokens) {
      if (token.length < 2) continue;
      for (const stem of rule.stems) {
        if (stem.length <= 3) {
          if (token === stem) return rule.category;
        } else if (token.startsWith(stem)) {
          return rule.category;
        }
      }
    }
  }

  return 'other';
}
