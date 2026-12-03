import { Prisma } from '@prisma/client';

export interface PreprocessedSearchQuery {
  rawQuery: string;
  normalizedQuery: string;
  rawTokens: string[];
  meaningfulTokens: string[];
  correctedTokens: string[];
  expandedTerms: string[];
  shortTokens: string[];
  longTokens: string[];
  preferredCategories: string[];
  preferredSubcategories: string[];
  preferredEntityTypes: string[];
  suppressedCategories: Record<string, number>;
  isOnlyStopwords: boolean;
}

const CONVERSATIONAL_STOPWORDS = new Set([
  'a',
  'an',
  'the',
  'i',
  'me',
  'my',
  'we',
  'our',
  'you',
  'your',
  'need',
  'want',
  'looking',
  'look',
  'find',
  'search',
  'get',
  'give',
  'book',
  'buy',
  'order',
  'hire',
  'call',
  'help',
  'for',
  'to',
  'of',
  'in',
  'on',
  'at',
  'by',
  'with',
  'from',
  'near',
  'nearby',
  'around',
  'please',
  'some',
  'any',
  'best',
  'good',
  'top',
  'is',
  'are',
  'can',
  'do',
  'show',
  'list',
]);

interface IntentRule {
  pattern: RegExp;
  excludePattern?: RegExp;
  overrideTokens?: string[];
  expandedTerms: string[];
  categories: string[];
  subcategories?: string[];
  entityTypes?: string[];
  suppressedCategories?: Record<string, number>;
}

const INTENT_RULES: IntentRule[] = [
  {
    pattern:
      /\bshift(ing)?(\s+\w+)?\s*(house|home|flat|apartment|office|goods)\b|\b(house|home)\s+shift(ing)?\b|\brelocat(e|ing|ion)\b|\bmovers\b|\bpackers\b/,
    overrideTokens: ['packers', 'movers', 'relocation', 'shifting'],
    expandedTerms: ['packers', 'movers', 'relocation', 'shifting', 'logistics', 'courier'],
    categories: ['logistics'],
    subcategories: ['packers-movers'],
    entityTypes: ['SERVICE', 'LOCAL_BUSINESS'],
    suppressedCategories: { 'real-estate': 0.25 },
  },
  {
    pattern: /\b(auto\s*repair|car\s+(repair|service|servicing|garage|wash)|bike\s+repair|mechanic|garage|roadside|puncture)\b/,
    expandedTerms: ['automotive', 'repair', 'garage', 'mechanic', 'roadside', 'servicing'],
    categories: ['automotive'],
    subcategories: ['car-repair-servicing', 'roadside-assistance-rsa'],
    suppressedCategories: { insurance: 0.4, 'pet-care': 0.05, mobility: 0.35 },
  },
  {
    pattern: /\bcar\s+insurance\b/,
    expandedTerms: ['car', 'insurance', 'motor', 'vehicle', 'claim', 'policy'],
    categories: ['insurance'],
    subcategories: ['motor-travel-insurance'],
    suppressedCategories: { 'pet-care': 0.05 },
  },
  {
    pattern: /\b(need|want|book|rent|hire)?\s*(a\s+)?cars?\b|\bcabs?\b|\btaxi(s)?\b|\bself[\s-]?drive\b/,
    excludePattern: /\b(repair|servicing|service|mechanic|garage|roadside|towing|puncture|insurance)\b/,
    expandedTerms: [
      'car',
      'cab',
      'taxi',
      'self-drive',
      'car-rental',
      'automotive',
      'servicing',
      'garage',
      'sedan',
      'suv',
    ],
    categories: ['mobility', 'automotive'],
    subcategories: ['cabs-autos', 'car-rental-self-drive', 'car-repair-servicing'],
    suppressedCategories: {
      'pet-care': 0.05,
      healthcare: 0.1,
      insurance: 0.25,
    },
  },
  {
    pattern: /\b(food|hungry|dinner|lunch|breakfast|thali|biryani|restaurant|dining|cafe|tiffin|pizza|dosa|gujarati|mithai)\b/,
    expandedTerms: ['food', 'restaurant', 'dining', 'thali', 'biryani', 'tiffin', 'cafe', 'mithai'],
    categories: ['food'],
    suppressedCategories: { 'pet-care': 0.08 },
  },
  {
    pattern: /\b(movie|movies|cinema|film|imax|multiplex|theatre|theater|showtime)\b/,
    expandedTerms: ['movie', 'movies', 'cinema', 'imax', 'multiplex', 'ticket', 'film', 'events'],
    categories: ['entertainment'],
    suppressedCategories: { 'ott-entertainment': 0.65 },
  },
  {
    pattern: /\b(plumb(er|ing)|pipe|tap|leakage|drain)\b/,
    expandedTerms: ['plumber', 'plumbing', 'pipe', 'tap', 'leak', 'bathroom'],
    categories: ['home-services'],
    subcategories: ['plumbing-electrical'],
  },
  {
    pattern: /\b(electrician|electrical|wiring|switchboard|mcb|inverter|fuse)\b/,
    expandedTerms: ['electrician', 'electrical', 'wiring', 'mcb', 'switch', 'fan'],
    categories: ['home-services'],
    subcategories: ['plumbing-electrical'],
  },
  {
    pattern: /\b(carpenter|woodwork|furniture\s+repair|door\s+lock)\b/,
    expandedTerms: ['carpenter', 'woodwork', 'furniture', 'repair'],
    categories: ['home-services'],
    subcategories: ['carpentry-painting'],
  },
  {
    pattern: /\b(doctor|physician|cardiologist|dermatologist|pediatrician|dentist|consult|telemedicine)\b/,
    expandedTerms: ['doctor', 'physician', 'clinic', 'consult', 'telemedicine', 'cardiologist'],
    categories: ['healthcare'],
    subcategories: ['doctor-consultation'],
    entityTypes: ['DOCTOR', 'SERVICE'],
  },
  {
    pattern: /\b(hospital|ambulance|emergency|108|112|icu|trauma)\b/,
    expandedTerms: ['hospital', 'ambulance', 'emergency', '108', '112', 'clinic', 'nursing'],
    categories: ['healthcare'],
    subcategories: ['hospitals-clinics', 'emergency-help'],
  },
  {
    pattern: /\b(medicine|pharmacy|tablet|paracetamol|chemist|rx|prescription)\b/,
    expandedTerms: ['medicine', 'pharmacy', 'tablets', 'prescription', 'otc'],
    categories: ['healthcare'],
    subcategories: ['online-pharmacy'],
    entityTypes: ['MEDICINE', 'PRODUCT'],
  },
  {
    pattern: /\b(grocery|groceries|vegetables|fruits|kirana|supermarket|dairy|milk)\b/,
    expandedTerms: ['grocery', 'vegetables', 'fruits', 'dairy', 'milk', 'mart', 'supermarket'],
    categories: ['grocery'],
  },
  {
    pattern: /\b(hotel|hotels|resort|resorts|stay|homestay|room|holiday|flight|train|bus)\b/,
    expandedTerms: ['hotel', 'resort', 'stay', 'holiday', 'travel', 'room', 'flight', 'train'],
    categories: ['travel'],
    entityTypes: ['TRAVEL', 'LOCAL_BUSINESS'],
  },
  {
    pattern: /\b(tutor|coaching|course|courses|tuition|training|certification|exam)\b/,
    expandedTerms: ['tutor', 'coaching', 'course', 'training', 'education', 'certification'],
    categories: ['education'],
  },
  {
    pattern: /\b(real\s+estate|flat|apartment|2bhk|3bhk|pg|hostel|rent\s+flat|buy\s+house|property)\b/,
    expandedTerms: ['real', 'estate', 'flat', 'apartment', '2bhk', '3bhk', 'property', 'pg', 'rent'],
    categories: ['real-estate'],
    entityTypes: ['PROPERTY', 'LOCAL_BUSINESS'],
  },
  {
    pattern: /\b(salon|haircut|beauty|parlour|spa|grooming)\b/,
    expandedTerms: ['salon', 'haircut', 'beauty', 'spa', 'grooming'],
    categories: ['home-services', 'fashion'],
  },
];

// Canonical domain lexicon for edit-distance typo correction (length >= 4)
const DOMAIN_CANONICAL_LEXICON = [
  'restaurant',
  'ambulance',
  'plumber',
  'electrician',
  'carpenter',
  'grocery',
  'doctor',
  'hospital',
  'medicine',
  'pharmacy',
  'hotel',
  'movie',
  'cinema',
  'taxi',
  'automotive',
  'garage',
  'mechanic',
  'packers',
  'movers',
  'relocation',
  'education',
  'tutor',
  'coaching',
  'property',
  'apartment',
  'salon',
  'insurance',
  'banking',
  'investment',
  'mutual',
  'stocks',
  'netflix',
  'spotify',
  'fitness',
  'veterinary',
  'agriculture',
  'tractor',
  'wedding',
  'lawyer',
  'government',
  'passport',
  'biryani',
  'thali',
  'ahmedabad',
  'gandhinagar',
  'surat',
  'vadodara',
  'rajkot',
  'anand',
  'bhavnagar',
];

const EXPLICIT_TYPO_MAP: Record<string, string> = {
  resturant: 'restaurant',
  restuarant: 'restaurant',
  restorant: 'restaurant',
  ambulence: 'ambulance',
  ambulanze: 'ambulance',
  amulance: 'ambulance',
  plumer: 'plumber',
  plummber: 'plumber',
  plumbr: 'plumber',
  electrcian: 'electrician',
  eletrician: 'electrician',
  electrition: 'electrician',
  grocerry: 'grocery',
  grocrey: 'grocery',
  grossery: 'grocery',
  docter: 'doctor',
  doktor: 'doctor',
  hospitl: 'hospital',
  hosptial: 'hospital',
  medicne: 'medicine',
  medcine: 'medicine',
  pharmcy: 'pharmacy',
  taxy: 'taxi',
  taxii: 'taxi',
  movi: 'movie',
  moive: 'movie',
  hotl: 'hotel',
  hoteel: 'hotel',
  carpentar: 'carpenter',
  carpanter: 'carpenter',
  insurence: 'insurance',
  insuranc: 'insurance',
  proprty: 'property',
};

function damerauLevenshtein(a: string, b: string): number {
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > 2) return 99;
  const dp: number[][] = Array.from({ length: la + 1 }, () => Array<number>(lb + 1).fill(0));
  for (let i = 0; i <= la; i++) dp[i][0] = i;
  for (let j = 0; j <= lb; j++) dp[0][j] = j;
  for (let i = 1; i <= la; i++) {
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1);
      }
    }
  }
  return dp[la][lb];
}

function correctSpellingToken(token: string): string {
  if (EXPLICIT_TYPO_MAP[token]) {
    return EXPLICIT_TYPO_MAP[token];
  }
  if (token.length < 4 || DOMAIN_CANONICAL_LEXICON.includes(token)) {
    return token;
  }
  const maxDist = token.length >= 6 ? 2 : 1;
  let bestMatch = token;
  let bestDist = maxDist + 1;

  for (const candidate of DOMAIN_CANONICAL_LEXICON) {
    if (candidate[0] !== token[0] && Math.abs(candidate.length - token.length) > 1) {
      continue;
    }
    const dist = damerauLevenshtein(token, candidate);
    if (dist <= maxDist && dist < bestDist) {
      bestDist = dist;
      bestMatch = candidate;
    }
  }
  return bestMatch;
}

export function preprocessSearchQuery(rawInput: string): PreprocessedSearchQuery {
  const rawQuery = rawInput.trim();
  const normalizedQuery = rawQuery
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!normalizedQuery) {
    return {
      rawQuery,
      normalizedQuery: '',
      rawTokens: [],
      meaningfulTokens: [],
      correctedTokens: [],
      expandedTerms: [],
      shortTokens: [],
      longTokens: [],
      preferredCategories: [],
      preferredSubcategories: [],
      preferredEntityTypes: [],
      suppressedCategories: {},
      isOnlyStopwords: false,
    };
  }

  const rawTokens = normalizedQuery.split(' ').filter(Boolean);
  const filteredTokens = rawTokens.filter((token) => !CONVERSATIONAL_STOPWORDS.has(token));
  const isOnlyStopwords = rawTokens.length > 0 && filteredTokens.length === 0;
  const meaningfulTokens = filteredTokens.length > 0 ? filteredTokens : rawTokens;

  const correctedTokens = meaningfulTokens.map(correctSpellingToken);
  const correctedPhrase = correctedTokens.join(' ');
  const combinedCheckText = `${normalizedQuery} ${correctedPhrase}`;

  let effectiveCorrectedTokens = [...correctedTokens];
  const expandedSet = new Set<string>(effectiveCorrectedTokens);
  const preferredCatSet = new Set<string>();
  const preferredSubSet = new Set<string>();
  const preferredEntitySet = new Set<string>();
  const suppressedCategories: Record<string, number> = {};

  for (const rule of INTENT_RULES) {
    if (rule.excludePattern && rule.excludePattern.test(combinedCheckText)) {
      continue;
    }
    if (rule.pattern.test(combinedCheckText)) {
      if (rule.overrideTokens?.length) {
        effectiveCorrectedTokens = [...rule.overrideTokens];
        expandedSet.clear();
        effectiveCorrectedTokens.forEach((t) => expandedSet.add(t));
      }
      rule.expandedTerms.forEach((t) => expandedSet.add(t));
      rule.categories.forEach((c) => preferredCatSet.add(c));
      rule.subcategories?.forEach((s) => preferredSubSet.add(s));
      rule.entityTypes?.forEach((e) => preferredEntitySet.add(e));
      if (rule.suppressedCategories) {
        for (const [cat, weight] of Object.entries(rule.suppressedCategories)) {
          if (!preferredCatSet.has(cat)) {
            suppressedCategories[cat] = Math.min(suppressedCategories[cat] ?? weight, weight);
          }
        }
      }
    }
  }

  // Never suppress categories that the user explicitly named in the query
  for (const token of effectiveCorrectedTokens) {
    if (token.startsWith('insur')) delete suppressedCategories.insurance;
    if (token === 'pet' || token === 'vet' || token === 'dog' || token === 'cat') {
      delete suppressedCategories['pet-care'];
    }
    if (token === 'ott' || token === 'netflix' || token === 'spotify') {
      delete suppressedCategories['ott-entertainment'];
    }
  }

  const expandedTerms = [...expandedSet];
  const shortTokens = effectiveCorrectedTokens.filter((t) => t.length <= 3);
  const longTokens = [
    ...new Set(
      (expandedSet.size > 0 && effectiveCorrectedTokens === correctedTokens
        ? [...meaningfulTokens, ...effectiveCorrectedTokens]
        : effectiveCorrectedTokens
      ).filter((t) => t.length >= 4),
    ),
  ];

  return {
    rawQuery,
    normalizedQuery,
    rawTokens,
    meaningfulTokens,
    correctedTokens: effectiveCorrectedTokens,
    expandedTerms,
    shortTokens,
    longTokens,
    preferredCategories: [...preferredCatSet],
    preferredSubcategories: [...preferredSubSet],
    preferredEntityTypes: [...preferredEntitySet],
    suppressedCategories,
    isOnlyStopwords,
  };
}

export interface SqlSearchParameters {
  hasQuery: boolean;
  prefixMode: boolean;
  normalizedTerm: string;
  primaryTsExpr: string | null;
  expandedTsExpr: string | null;
  shortWordRegex: string | null;
  primaryWordRegex: string | null;
  longTokens: string[];
  preferredCategories: string[];
  suppressedCategoryKeys: string[];
  suppressedCategoryWeights: number[];
}

function sanitizeSqlWord(token: string): string {
  return token.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function buildSqlSearchParameters(
  preprocessed: PreprocessedSearchQuery,
  prefixMode = false,
): SqlSearchParameters {
  const safeShort = [...new Set(preprocessed.shortTokens.map(sanitizeSqlWord).filter(Boolean))];
  const safeCorrected = [
    ...new Set(preprocessed.correctedTokens.map(sanitizeSqlWord).filter(Boolean)),
  ];
  const safeExpanded = [
    ...new Set(
      preprocessed.expandedTerms
        .flatMap((term) => term.split(/[\s-]+/))
        .map(sanitizeSqlWord)
        .filter((t) => t.length >= 2),
    ),
  ];

  const minPrefixLength = prefixMode ? 2 : 4;
  const buildOrExpr = (tokens: string[]): string | null => {
    const parts = tokens
      .filter(Boolean)
      .map((t) => (t.length >= minPrefixLength ? `(${t} | ${t}:*)` : t));
    return parts.length > 0 ? parts.join(' | ') : null;
  };

  const safeLong = [
    ...new Set(preprocessed.longTokens.map(sanitizeSqlWord).filter((t) => t.length >= 4)),
  ];

  const suppressedEntries = Object.entries(preprocessed.suppressedCategories);
  const shortWordRegex =
    safeShort.length > 0
      ? prefixMode
        ? `\\y(${safeShort.join('|')})`
        : `\\y(${safeShort.join('|')})\\y`
      : null;

  return {
    hasQuery: preprocessed.normalizedQuery.length > 0,
    prefixMode,
    normalizedTerm: preprocessed.normalizedQuery,
    primaryTsExpr: buildOrExpr(safeCorrected),
    expandedTsExpr: buildOrExpr(safeExpanded.length > 0 ? safeExpanded : safeCorrected),
    shortWordRegex,
    primaryWordRegex: safeCorrected.length > 0 ? `\\y(${safeCorrected.join('|')})\\y` : null,
    longTokens: safeLong,
    preferredCategories: preprocessed.preferredCategories,
    suppressedCategoryKeys: suppressedEntries.map(([key]) => key),
    suppressedCategoryWeights: suppressedEntries.map(([, weight]) => weight),
  };
}

export function hasWholeWordMatch(text: string, term: string): boolean {
  const clean = term.toLowerCase().replace(/[^a-z0-9\s-]/g, '').trim();
  if (!clean) return false;
  const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`, 'i').test(text);
}

export function hasWordPrefixMatch(text: string, term: string): boolean {
  const clean = term.toLowerCase().replace(/[^a-z0-9\s-]/g, '').trim();
  if (!clean) return false;
  const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}`, 'i').test(text);
}

export function scoreCategoryMatch(
  cat: { name: string; slug: string; parentSlug?: string | null; description: string; keywords?: string[] },
  prep: PreprocessedSearchQuery,
  prefixMode = false,
): number {
  if (!prep.normalizedQuery) return 1;

  const nameLower = cat.name.toLowerCase();
  const descLower = cat.description.toLowerCase();
  const slugWords = cat.slug.toLowerCase().replace(/-/g, ' ');
  const keywordsLower = (cat.keywords ?? []).map((k) => k.toLowerCase());
  let score = 0;

  if (prep.preferredCategories.includes(cat.slug)) score += 75;
  else if (cat.parentSlug && prep.preferredCategories.includes(cat.parentSlug)) score += 50;

  for (const token of prep.correctedTokens) {
    if (nameLower === token) score += 120;
    else if (hasWholeWordMatch(nameLower, token)) score += 90;
    else if (prefixMode && hasWordPrefixMatch(nameLower, token)) score += 55;
    else if (token.length >= 4 && nameLower.includes(token)) score += 45;

    if (hasWholeWordMatch(slugWords, token)) score += 75;
    else if (prefixMode && hasWordPrefixMatch(slugWords, token)) score += 45;
    else if (token.length >= 4 && cat.slug.toLowerCase().includes(token)) score += 40;

    if (keywordsLower.some((k) => hasWholeWordMatch(k, token))) score += 60;
    else if (prefixMode && keywordsLower.some((k) => hasWordPrefixMatch(k, token))) score += 30;
    else if (token.length >= 4 && keywordsLower.some((k) => k.includes(token))) score += 25;

    if (token.length >= 4 && descLower.includes(token)) score += 15;
  }

  return score;
}

export function buildSqlRankFragments(
  alias: 'b' | 'c',
  useTrigram: boolean,
  sqlParams: SqlSearchParameters,
) {
  const col = (name: string) => Prisma.raw(`${alias}."${name}"`);
  const tagsExpr = Prisma.raw(`coalesce(array_to_string(${alias}."tags", ' '), '')`);

  const trigramRankExpr =
    useTrigram && sqlParams.longTokens.length > 0
      ? Prisma.sql`COALESCE((
          SELECT MAX(GREATEST(
            word_similarity(tok, lower(${col('title')})),
            word_similarity(tok, lower(${col('badge')})) * 0.90,
            word_similarity(tok, lower(coalesce(${col('categorySlug')}, ''))) * 0.85,
            word_similarity(tok, lower(${tagsExpr})) * 0.85,
            word_similarity(tok, lower(${col('subtitle')})) * 0.60
          ))
          FROM unnest(${sqlParams.longTokens}::text[]) AS tok
        ), 0::real)`
      : Prisma.sql`0::real`;

  const trigramWhereExpr =
    useTrigram && sqlParams.longTokens.length > 0
      ? Prisma.sql`OR EXISTS (
          SELECT 1
          FROM unnest(${sqlParams.longTokens}::text[]) AS tok
          WHERE word_similarity(tok, lower(${col('title')})) >= (CASE WHEN length(tok) >= 6 THEN 0.48 ELSE 0.60 END)
             OR word_similarity(tok, lower(${col('badge')})) >= (CASE WHEN length(tok) >= 6 THEN 0.50 ELSE 0.62 END)
             OR word_similarity(tok, lower(${tagsExpr})) >= (CASE WHEN length(tok) >= 6 THEN 0.50 ELSE 0.62 END)
             OR word_similarity(tok, lower(${col('subtitle')})) >= (CASE WHEN length(tok) >= 6 THEN 0.52 ELSE 0.64 END)
        )`
      : Prisma.empty;

  const shortWordWhereExpr = sqlParams.shortWordRegex
    ? sqlParams.prefixMode
      ? Prisma.sql`OR (
          coalesce(${col('title')}, '') ~* ${sqlParams.shortWordRegex}
          OR coalesce(${col('badge')}, '') ~* ${sqlParams.shortWordRegex}
          OR ${tagsExpr} ~* ${sqlParams.shortWordRegex}
        )`
      : Prisma.sql`OR (
          coalesce(${col('title')}, '') ~* ${sqlParams.shortWordRegex}
          OR coalesce(${col('badge')}, '') ~* ${sqlParams.shortWordRegex}
          OR coalesce(${col('subtitle')}, '') ~* ${sqlParams.shortWordRegex}
          OR coalesce(${col('description')}, '') ~* ${sqlParams.shortWordRegex}
          OR ${tagsExpr} ~* ${sqlParams.shortWordRegex}
        )`
    : Prisma.empty;

  const shortTitleCase = sqlParams.shortWordRegex
    ? Prisma.sql`WHEN coalesce(${col('title')}, '') ~* ${sqlParams.shortWordRegex} THEN 65
        WHEN ${tagsExpr} ~* ${sqlParams.shortWordRegex} THEN 40`
    : Prisma.sql`WHEN false THEN 0`;

  const primaryWordBoostExpr = sqlParams.primaryWordRegex
    ? Prisma.sql`(CASE
        WHEN coalesce(${col('title')}, '') ~* ${sqlParams.primaryWordRegex} THEN 70
        WHEN coalesce(${col('badge')}, '') ~* ${sqlParams.primaryWordRegex}
          OR ${tagsExpr} ~* ${sqlParams.primaryWordRegex} THEN 42
        ELSE 0
      END)`
    : Prisma.sql`0`;

  const preferredCatBoostExpr =
    sqlParams.preferredCategories.length > 0
      ? Prisma.sql`(CASE
          WHEN ${col('categorySlug')} = ANY(${sqlParams.preferredCategories}::text[]) THEN 55
          ELSE 0
        END)`
      : Prisma.sql`0`;

  return {
    trigramRankExpr,
    trigramWhereExpr,
    shortWordWhereExpr,
    shortTitleCase,
    primaryWordBoostExpr,
    preferredCatBoostExpr,
  };
}


