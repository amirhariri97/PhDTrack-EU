import { ACTIVE_STATUSES, Position, PositionType, Priority } from '../types/phd';
import { diffDaysFromToday } from './urgency';

export interface InferredLocation {
  country: string;
  city: string;
}

interface UniversityEntry {
  patterns: string[];
  country: string;
  city: string;
}

/**
 * Curated directory of European universities, research institutes, and common
 * abbreviations / typos for fast offline location inference.
 */
const EU_UNIVERSITY_ENTRIES: UniversityEntry[] = [
  // Italy
  { patterns: ['polimi', 'politecnico di milano', 'polytechnic university of milan'], country: 'Italy', city: 'Milan' },
  { patterns: ['unimib', 'milan bio', 'milano-bicocca', 'bicocca'], country: 'Italy', city: 'Milan' },
  { patterns: ['unimi', 'university of milan', 'universita degli studi di milano'], country: 'Italy', city: 'Milan' },
  { patterns: ['unibo', 'university of bologna', 'universita di bologna'], country: 'Italy', city: 'Bologna' },
  { patterns: ['polito', 'politecnico di torino', 'polytechnic university of turin'], country: 'Italy', city: 'Turin' },
  { patterns: ['unito', 'university of turin', 'universita di torino'], country: 'Italy', city: 'Turin' },
  { patterns: ['unipd', 'university of padua', 'university of padova', 'universita di padova'], country: 'Italy', city: 'Padua' },
  { patterns: ['unimore', 'university of modena', 'modena and reggio'], country: 'Italy', city: 'Modena' },
  { patterns: ['unipr', 'university of parma', 'universita di parma'], country: 'Italy', city: 'Parma' },
  { patterns: ['unipv', 'university of pavia', 'pavia'], country: 'Italy', city: 'Pavia' },
  { patterns: ['unitn', 'university of trento', 'university of trnto', 'trento'], country: 'Italy', city: 'Trento' },
  { patterns: ['unibz', 'free university of bozen', 'bolzano'], country: 'Italy', city: 'Bolzano' },
  { patterns: ['unipi', 'university of pisa', 'pisa'], country: 'Italy', city: 'Pisa' },
  { patterns: ['unict', 'university of catania', 'catania'], country: 'Italy', city: 'Catania' },
  { patterns: ['unige', 'university of genoa', 'univeristy of genova', 'university of genova', 'genova'], country: 'Italy', city: 'Genoa' },
  { patterns: ['unica', 'university of cagliari', 'cagliari'], country: 'Italy', city: 'Cagliari' },
  { patterns: ['unife', 'university of ferrara', 'ferrara'], country: 'Italy', city: 'Ferrara' },
  { patterns: ['univaq', "l'aquila", 'laquila', 'aquila'], country: 'Italy', city: "L'Aquila" },
  { patterns: ['unime', 'university of messina', 'messina', 'mesina'], country: 'Italy', city: 'Messina' },
  { patterns: ['unisa', 'university of salerno', 'salerno'], country: 'Italy', city: 'Salerno' },
  { patterns: ['sapienza', 'university of rome', 'tor vergata', 'roma tre'], country: 'Italy', city: 'Rome' },
  { patterns: ['unifi', 'university of florence', 'firenze'], country: 'Italy', city: 'Florence' },
  { patterns: ['unina', 'federico ii', 'naples'], country: 'Italy', city: 'Naples' },
  { patterns: ['unive', 'ca foscari', 'venice'], country: 'Italy', city: 'Venice' },
  { patterns: ['fmach', 'fondazione edmund mach', 'san michele'], country: 'Italy', city: "San Michele all'Adige" },

  // Germany
  { patterns: ['forschungszentrum julich', 'forschungszentrum juelich', 'fz julich', 'fzj'], country: 'Germany', city: 'Jülich' },
  { patterns: ['technical university of munich', 'tu munich', 'tum'], country: 'Germany', city: 'Munich' },
  { patterns: ['lmu munich', 'ludwig-maximilians', 'ludwig maximilians'], country: 'Germany', city: 'Munich' },
  { patterns: ['friedrich-alexander', 'erlangen-nurnberg', 'erlangen-nuernberg', 'fau erlangen'], country: 'Germany', city: 'Erlangen' },
  { patterns: ['kit uni', 'karlsruhe institute of technology', 'karlsruhe'], country: 'Germany', city: 'Karlsruhe' },
  { patterns: ['ulm university', 'universitat ulm'], country: 'Germany', city: 'Ulm' },
  { patterns: ['university of tubingen', 'university of tuebingen', 'tubingen', 'imprs'], country: 'Germany', city: 'Tübingen' },
  { patterns: ['university of hohenheim', 'hohenheim'], country: 'Germany', city: 'Stuttgart' },
  { patterns: ['university of stuttgart', 'stuttgart'], country: 'Germany', city: 'Stuttgart' },
  { patterns: ['university of kassel', 'kassel'], country: 'Germany', city: 'Kassel' },
  { patterns: ['alexander von humboldt', 'humboldt-foundation', 'humboldt foundation'], country: 'Germany', city: 'Bonn' },
  { patterns: ['humboldt university', 'humboldt-universitat', 'tu berlin', 'freie universitat berlin'], country: 'Germany', city: 'Berlin' },
  { patterns: ['rwth aachen', 'aachen'], country: 'Germany', city: 'Aachen' },
  { patterns: ['heidelberg university', 'heidelberg'], country: 'Germany', city: 'Heidelberg' },
  { patterns: ['university of freiburg', 'freiburg'], country: 'Germany', city: 'Freiburg' },
  { patterns: ['university of bonn', 'bonn'], country: 'Germany', city: 'Bonn' },
  { patterns: ['tu dresden', 'dresden'], country: 'Germany', city: 'Dresden' },
  { patterns: ['university of hamburg', 'hamburg'], country: 'Germany', city: 'Hamburg' },
  { patterns: ['university of gottingen', 'gottingen'], country: 'Germany', city: 'Göttingen' },
  { patterns: ['max planck', 'helmholtz', 'fraunhofer', 'daad'], country: 'Germany', city: '' },

  // Netherlands
  { patterns: ['leiden university', 'universiteit leiden'], country: 'Netherlands', city: 'Leiden' },
  { patterns: ['amsterdam university', 'amesterdam university', 'university of amsterdam', 'uva', 'vu amsterdam'], country: 'Netherlands', city: 'Amsterdam' },
  { patterns: ['ihe delft', 'tu delft', 'delft university'], country: 'Netherlands', city: 'Delft' },
  { patterns: ['radboud university', 'radboud'], country: 'Netherlands', city: 'Nijmegen' },
  { patterns: ['utrecht university', 'universiteit utrecht'], country: 'Netherlands', city: 'Utrecht' },
  { patterns: ['wageningen university', 'wageningen', 'wur'], country: 'Netherlands', city: 'Wageningen' },
  { patterns: ['eindhoven university', 'tu/e', 'tu eindhoven'], country: 'Netherlands', city: 'Eindhoven' },
  { patterns: ['university of groningen', 'groningen'], country: 'Netherlands', city: 'Groningen' },
  { patterns: ['university of twente', 'twente'], country: 'Netherlands', city: 'Enschede' },
  { patterns: ['erasmus university rotterdam', 'rotterdam'], country: 'Netherlands', city: 'Rotterdam' },

  // Belgium
  { patterns: ['ghent university', 'ugent', 'universiteit gent'], country: 'Belgium', city: 'Ghent' },
  { patterns: ['ku leuven', 'catholic university of leuven', 'leuven'], country: 'Belgium', city: 'Leuven' },
  { patterns: ['uclouvain', 'louvain'], country: 'Belgium', city: 'Louvain-la-Neuve' },
  { patterns: ['vub', 'ulb', 'brussels'], country: 'Belgium', city: 'Brussels' },
  { patterns: ['university of antwerp', 'antwerp'], country: 'Belgium', city: 'Antwerp' },

  // Denmark
  { patterns: ['aarhus uni', 'aarhus university', 'aarhus'], country: 'Denmark', city: 'Aarhus' },
  { patterns: ['aalborg university', 'aalborg'], country: 'Denmark', city: 'Aalborg' },
  { patterns: ['dtu', 'technical university of denmark'], country: 'Denmark', city: 'Kongens Lyngby' },
  { patterns: ['university of copenhagen', 'copenhagen'], country: 'Denmark', city: 'Copenhagen' },

  // Finland
  { patterns: ['aalto uni', 'aalto university', 'aalto'], country: 'Finland', city: 'Espoo' },
  { patterns: ['university of helsinki', 'helsinki'], country: 'Finland', city: 'Helsinki' },
  { patterns: ['tampere university', 'tampere'], country: 'Finland', city: 'Tampere' },
  { patterns: ['university of oulu', 'oulu'], country: 'Finland', city: 'Oulu' },

  // Sweden
  { patterns: ['linnaeus university', 'linnaeus', 'lnu'], country: 'Sweden', city: 'Växjö' },
  { patterns: ['kth', 'royal institute of technology'], country: 'Sweden', city: 'Stockholm' },
  { patterns: ['stockholm university', 'karolinska'], country: 'Sweden', city: 'Stockholm' },
  { patterns: ['uppsala university', 'uppsala'], country: 'Sweden', city: 'Uppsala' },
  { patterns: ['lund university', 'lund'], country: 'Sweden', city: 'Lund' },
  { patterns: ['chalmers', 'gothenburg'], country: 'Sweden', city: 'Gothenburg' },

  // Norway
  { patterns: ['ntnu', 'norwegian university of science and technology'], country: 'Norway', city: 'Trondheim' },
  { patterns: ['university of oslo', 'uio'], country: 'Norway', city: 'Oslo' },
  { patterns: ['university of bergen', 'bergen'], country: 'Norway', city: 'Bergen' },

  // France
  { patterns: ['aix-marseille', 'aix marseille'], country: 'France', city: 'Marseille' },
  { patterns: ['paris cite', 'universite paris', 'sorbonne', 'psl', 'paris-saclay', 'ecole polytechnique', 'inria'], country: 'France', city: 'Paris' },
  { patterns: ['university of lyon', 'ens lyon'], country: 'France', city: 'Lyon' },
  { patterns: ['university of grenoble', 'grenoble'], country: 'France', city: 'Grenoble' },
  { patterns: ['university of strasbourg', 'strasbourg'], country: 'France', city: 'Strasbourg' },
  { patterns: ['university of toulouse', 'toulouse'], country: 'France', city: 'Toulouse' },

  // Spain
  { patterns: ['university of barcelona', 'barcelona', 'uab', 'upc', 'upf'], country: 'Spain', city: 'Barcelona' },
  { patterns: ['university of girona', 'girona'], country: 'Spain', city: 'Girona' },
  { patterns: ['balearic islands', 'uib', 'mallorca'], country: 'Spain', city: 'Palma' },
  { patterns: ['madrid', 'complutense', 'autonoma de madrid', 'carlos iii'], country: 'Spain', city: 'Madrid' },
  { patterns: ['valencia', 'upv'], country: 'Spain', city: 'Valencia' },

  // Portugal
  { patterns: ['portalegre', 'polytechnic university of portalegre'], country: 'Portugal', city: 'Portalegre' },
  { patterns: ['university of lisbon', 'tecnico lisboa', 'nova lisbon', 'lisbon'], country: 'Portugal', city: 'Lisbon' },
  { patterns: ['university of porto', 'porto'], country: 'Portugal', city: 'Porto' },
  { patterns: ['university of coimbra', 'coimbra'], country: 'Portugal', city: 'Coimbra' },

  // Ireland
  { patterns: ['trinity college dublin', 'university college dublin', 'ucd', 'dcu', 'dublin'], country: 'Ireland', city: 'Dublin' },
  { patterns: ['atlantic technological university', 'atu'], country: 'Ireland', city: 'Galway' },
  { patterns: ['university of galway', 'nuig', 'galway'], country: 'Ireland', city: 'Galway' },
  { patterns: ['university college cork', 'ucc', 'cork'], country: 'Ireland', city: 'Cork' },

  // Switzerland & Austria
  { patterns: ['eth zurich', 'ethz', 'university of zurich', 'uzh'], country: 'Switzerland', city: 'Zurich' },
  { patterns: ['epfl', 'ecole polytechnique federale de lausanne', 'university of lausanne'], country: 'Switzerland', city: 'Lausanne' },
  { patterns: ['university of basel', 'basel'], country: 'Switzerland', city: 'Basel' },
  { patterns: ['university of bern', 'bern'], country: 'Switzerland', city: 'Bern' },
  { patterns: ['university of geneva', 'geneva', 'cern'], country: 'Switzerland', city: 'Geneva' },
  { patterns: ['tu wien', 'university of vienna', 'vienna'], country: 'Austria', city: 'Vienna' },
  { patterns: ['tu graz', 'university of graz', 'graz'], country: 'Austria', city: 'Graz' },
  { patterns: ['ista', 'institute of science and technology austria'], country: 'Austria', city: 'Klosterneuburg' },

  // UK
  { patterns: ['oxford'], country: 'United Kingdom', city: 'Oxford' },
  { patterns: ['cambridge'], country: 'United Kingdom', city: 'Cambridge' },
  { patterns: ['imperial college', 'ucl', 'king\'s college london', 'lse'], country: 'United Kingdom', city: 'London' },
  { patterns: ['edinburgh'], country: 'United Kingdom', city: 'Edinburgh' },
  { patterns: ['manchester'], country: 'United Kingdom', city: 'Manchester' },
];

const CCTLD_COUNTRY: Record<string, string> = {
  it: 'Italy',
  de: 'Germany',
  nl: 'Netherlands',
  be: 'Belgium',
  dk: 'Denmark',
  se: 'Sweden',
  no: 'Norway',
  fi: 'Finland',
  fr: 'France',
  es: 'Spain',
  pt: 'Portugal',
  ie: 'Ireland',
  ch: 'Switzerland',
  at: 'Austria',
  uk: 'United Kingdom',
  pl: 'Poland',
  cz: 'Czechia',
  hu: 'Hungary',
  gr: 'Greece',
  lu: 'Luxembourg',
};

const COUNTRY_MENTIONS: Array<[string, string]> = [
  ['spain-france', 'Spain / France'],
  ['italy', 'Italy'],
  ['germany', 'Germany'],
  ['netherlands', 'Netherlands'],
  ['belgium', 'Belgium'],
  ['denmark', 'Denmark'],
  ['sweden', 'Sweden'],
  ['norway', 'Norway'],
  ['finland', 'Finland'],
  ['france', 'France'],
  ['spain', 'Spain'],
  ['portugal', 'Portugal'],
  ['ireland', 'Ireland'],
  ['switzerland', 'Switzerland'],
  ['austria', 'Austria'],
  ['united kingdom', 'United Kingdom'],
  ['poland', 'Poland'],
  ['czechia', 'Czechia'],
  ['czech republic', 'Czechia'],
];

function normalizeText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function extractDomain(raw: string): string | null {
  const match = /(?:https?:\/\/)?([a-z0-9.-]+\.[a-z]{2,})/i.exec(raw);
  return match ? match[1].toLowerCase() : null;
}

function matchesPattern(text: string, pattern: string): boolean {
  if (!text) return false;
  // Require word boundaries for single-word patterns (e.g., "unive" must not match "university")
  if (!pattern.includes(' ')) {
    const escaped = pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
    return re.test(text);
  }
  return text.includes(pattern);
}

/**
 * Infer EU country and city from a university name, URL, or title.
 */
export function inferLocation(
  university: string,
  url: string = '',
  title: string = ''
): InferredLocation | null {
  const uniNorm = normalizeText(university);
  const urlNorm = normalizeText(url);
  const titleNorm = normalizeText(title);
  const combined = `${uniNorm} ${urlNorm} ${titleNorm}`;

  // 1. Check multi-country explicit label first (e.g. "Erasmus (Spain-France)")
  if (uniNorm.includes('spain-france') || uniNorm.includes('spain / france')) {
    return { country: 'Spain / France', city: '' };
  }

  // 2. Match curated EU university & research institute directory against university + URL
  for (const entry of EU_UNIVERSITY_ENTRIES) {
    for (const pattern of entry.patterns) {
      if (matchesPattern(uniNorm, pattern) || matchesPattern(urlNorm, pattern)) {
        return { country: entry.country, city: entry.city };
      }
    }
  }

  // 3. Check explicit country name mentioned in university string
  for (const [needle, country] of COUNTRY_MENTIONS) {
    if (matchesPattern(uniNorm, needle)) {
      return { country, city: '' };
    }
  }

  // 4. Fallback to URL (or URL pasted inside title) ccTLD
  const domain = extractDomain(url) ?? extractDomain(title);
  if (domain) {
    const parts = domain.split('.');
    const tld = parts[parts.length - 1];
    if (CCTLD_COUNTRY[tld]) {
      return { country: CCTLD_COUNTRY[tld], city: '' };
    }
  }

  // 5. Last resort: check directory patterns against title
  for (const entry of EU_UNIVERSITY_ENTRIES) {
    for (const pattern of entry.patterns) {
      if (pattern.length > 4 && matchesPattern(combined, pattern)) {
        return { country: entry.country, city: entry.city };
      }
    }
  }

  return null;
}

export function inferPositionType(
  title: string,
  university: string,
  url: string = ''
): PositionType {
  const text = normalizeText(`${title} ${university} ${url}`);
  if (
    text.includes('humboldt') ||
    text.includes('daad') ||
    text.includes('erasmus') ||
    text.includes('fellowship') ||
    text.includes('scholarship') ||
    text.includes('grant')
  ) {
    return 'fellowship';
  }
  if (
    text.includes('imprs') ||
    text.includes('doctoral program') ||
    text.includes('doctoral school') ||
    text.includes('phd program') ||
    text.includes('dottorato') ||
    text.includes('graduate school') ||
    text.includes('cofund')
  ) {
    return 'doctoral_program';
  }
  return 'advertised_position';
}

export function looksLikeUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  return /^(https?:\/\/)?[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(trimmed);
}

/**
 * Computes clean enrichment patches for an existing Position:
 * - Cleans university whitespace/newlines/trailing periods
 * - Auto-fills missing/Unknown country & city
 * - Moves non-URL text out of `url` into `notes`, or extracts a URL mistakenly put in `title`
 * - Infers application type (`fellowship` / `doctoral_program`) if currently default
 * - Suggests deadline-based priority for active/overdue positions still at default `medium`
 */
export function computePositionEnrichment(
  pos: Position,
  today: Date = new Date()
): Partial<
  Omit<Position, 'id' | 'createdAt' | 'updatedAt' | 'checklist' | 'events'>
> | null {
  const patch: Partial<
    Omit<Position, 'id' | 'createdAt' | 'updatedAt' | 'checklist' | 'events'>
  > = {};

  // 1. Clean university formatting
  const cleanUni = pos.university.replace(/\s+/g, ' ').replace(/\.$/, '').trim();
  if (cleanUni && cleanUni !== pos.university) {
    patch.university = cleanUni;
  }

  // 2. URL & Notes hygiene
  let effectiveUrl = pos.url.trim();
  let effectiveTitle = pos.title.trim();

  if (effectiveUrl && !looksLikeUrl(effectiveUrl)) {
    // Non-URL note text stored in URL field
    patch.notes = pos.notes
      ? `${pos.notes}\n${effectiveUrl}`
      : effectiveUrl;
    patch.url = '';
    effectiveUrl = '';
  } else if (!effectiveUrl && /^https?:\/\//i.test(effectiveTitle)) {
    patch.url = effectiveTitle;
    patch.title = `PhD Position at ${cleanUni || pos.university}`;
    effectiveUrl = effectiveTitle;
    effectiveTitle = patch.title;
  }

  // 3. Infer Country & City when missing or Unknown
  const needsCountry = !pos.country || pos.country.toLowerCase() === 'unknown';
  const needsCity = !pos.city;
  if (needsCountry || needsCity) {
    const inferred = inferLocation(
      cleanUni || pos.university,
      effectiveUrl,
      effectiveTitle
    );
    if (inferred) {
      if (needsCountry && inferred.country) {
        patch.country = inferred.country;
      }
      if (needsCity && inferred.city) {
        patch.city = inferred.city;
      }
    }
  }

  // 4. Infer Application Type when still default
  if (pos.positionType === 'advertised_position') {
    const inferredType = inferPositionType(
      effectiveTitle,
      cleanUni || pos.university,
      effectiveUrl
    );
    if (inferredType !== pos.positionType) {
      patch.positionType = inferredType;
    }
  }

  // 5. Smart deadline-based Priority for active positions still at default `medium`
  if (
    pos.priority === 'medium' &&
    ACTIVE_STATUSES.has(pos.status) &&
    pos.deadline &&
    !pos.isRollingDeadline
  ) {
    const daysLeft = diffDaysFromToday(pos.deadline, today);
    if (daysLeft !== null) {
      let suggested: Priority | null = null;
      if (daysLeft >= 0 && daysLeft <= 14) {
        suggested = 'high';
      } else if (daysLeft < 0) {
        suggested = 'low';
      }
      if (suggested) {
        patch.priority = suggested;
      }
    }
  }

  return Object.keys(patch).length > 0 ? patch : null;
}
