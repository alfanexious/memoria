const COMMON_TYPOS: Record<string, string[]> = {
  teh: ['the'],
  hte: ['the'],
  taht: ['that'],
  waht: ['what'],
  wiht: ['with'],
  wih: ['with'],
  adn: ['and'],
  fro: ['for', 'from'],
  becuase: ['because'],
  beacuse: ['because'],
  beleive: ['believe'],
  belive: ['believe'],
  recieve: ['receive'],
  recieved: ['received'],
  seperate: ['separate'],
  seperated: ['separated'],
  occured: ['occurred'],
  occurr: ['occur'],
  ocurrence: ['occurrence'],
  definately: ['definitely'],
  definatly: ['definitely'],
  langauge: ['language'],
  architecure: ['architecture'],
  documnet: ['document'],
  documnets: ['documents'],
  fucntion: ['function'],
  tpying: ['typing'],
  wirte: ['write'],
  writting: ['writing'],
  notbook: ['notebook'],
  offine: ['offline'],
  foder: ['folder'],
  floder: ['folder'],
  headder: ['header'],
  tiitle: ['title'],
  shorcut: ['shortcut'],
  shorcuts: ['shortcuts'],
  histroy: ['history'],
  verison: ['version'],
  versoin: ['version'],
  delte: ['delete'],
  deelte: ['delete'],
  acheive: ['achieve'],
  adress: ['address'],
  calender: ['calendar'],
  enviroment: ['environment'],
  goverment: ['government'],
  independant: ['independent'],
  knowlege: ['knowledge'],
  managment: ['management'],
  necesary: ['necessary'],
  neccessary: ['necessary'],
  persistance: ['persistence'],
  refered: ['referred'],
  relavant: ['relevant'],
  succesful: ['successful'],
  tommorow: ['tomorrow'],
  untill: ['until'],
  wich: ['which'],
  refrence: ['reference'],
  refrences: ['references'],
  acommodate: ['accommodate'],
  begining: ['beginning'],
  bussiness: ['business'],
  collegue: ['colleague'],
  comming: ['coming'],
  concious: ['conscious'],
  embarass: ['embarrass'],
  existance: ['existence'],
  familar: ['familiar'],
  finaly: ['finally'],
  foriegn: ['foreign'],
  freind: ['friend'],
  happend: ['happened'],
  immediatly: ['immediately'],
  intresting: ['interesting'],
  libary: ['library'],
  mispell: ['misspell'],
  noticable: ['noticeable'],
  ocasion: ['occasion'],
  posession: ['possession'],
  prefered: ['preferred'],
  priviledge: ['privilege'],
  proffesional: ['professional'],
  pronounciation: ['pronunciation'],
  realy: ['really'],
  reccomend: ['recommend'],
  rediculous: ['ridiculous'],
  repitition: ['repetition'],
  resistence: ['resistance'],
  rythm: ['rhythm'],
  scedule: ['schedule'],
  similiar: ['similar'],
  sincerly: ['sincerely'],
  speach: ['speech'],
  strenght: ['strength'],
  suprise: ['surprise'],
  tendancy: ['tendency'],
  truely: ['truly'],
  unfortunatly: ['unfortunately'],
  usally: ['usually'],
  vacum: ['vacuum'],
  alright: ['all right'],
  alot: ['a lot'],
};

const IGNORED_STORAGE_KEY = 'memoria_ignored_words_v1';

export function getIgnoredWords(): Set<string> {
  try {
    const raw = localStorage.getItem(IGNORED_STORAGE_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

export function ignoreSpellWord(word: string): void {
  const set = getIgnoredWords();
  set.add(word.toLowerCase());
  try {
    localStorage.setItem(IGNORED_STORAGE_KEY, JSON.stringify(Array.from(set)));
  } catch {
    // ignore
  }
}

export interface WordSuggestion {
  word: string;
  suggestions: string[];
}

export function findFlaggedWords(
  plainText: string,
  ignored = getIgnoredWords()
): WordSuggestion[] {
  const words = plainText.match(/\b[A-Za-z]{3,}\b/g) || [];
  const seen = new Set<string>();
  const results: WordSuggestion[] = [];

  for (const raw of words) {
    const lower = raw.toLowerCase();
    if (seen.has(lower) || ignored.has(lower)) continue;
    seen.add(lower);

    const suggestions = COMMON_TYPOS[lower];
    if (suggestions) {
      results.push({ word: raw, suggestions });
    }
  }
  return results;
}
