const COMMON_TYPOS: Record<string, string[]> = {
  teh: ['the'],
  recieve: ['receive'],
  seperate: ['separate'],
  occured: ['occurred'],
  definately: ['definitely'],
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
  adn: ['and'],
  taht: ['that'],
  waht: ['what'],
  wiht: ['with'],
  fro: ['for', 'from'],
  becuase: ['because'],
  beleive: ['believe'],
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
  occurr: ['occur'],
  persistance: ['persistence'],
  refered: ['referred'],
  relavant: ['relevant'],
  succesful: ['successful'],
  tommorow: ['tomorrow'],
  untill: ['until'],
  wich: ['which'],
};

const CORE_WORDS = [
  'about', 'above', 'across', 'action', 'active', 'after', 'again', 'against', 'all', 'allow',
  'almost', 'alone', 'along', 'already', 'also', 'always', 'among', 'anchor', 'another', 'answer',
  'anyone', 'anything', 'app', 'apply', 'archive', 'architecture', 'area', 'around', 'article',
  'attach', 'attachment', 'available', 'away', 'back', 'backend', 'backup', 'balance', 'based',
  'basic', 'because', 'become', 'before', 'begin', 'behind', 'below', 'best', 'better', 'between',
  'block', 'blocks', 'body', 'bold', 'book', 'both', 'browser', 'build', 'bullet', 'button',
  'callout', 'cancel', 'canvas', 'card', 'cards', 'center', 'change', 'changes', 'check',
  'checkbox', 'clean', 'clear', 'click', 'close', 'code', 'collapse', 'color', 'column',
  'command', 'commands', 'compact', 'complete', 'content', 'control', 'copy', 'core', 'cover',
  'create', 'created', 'custom', 'dark', 'data', 'date', 'default', 'delete', 'design', 'desktop',
  'detail', 'details', 'dialog', 'different', 'direct', 'directory', 'disk', 'display', 'divider',
  'document', 'documents', 'done', 'down', 'draft', 'drag', 'drop', 'dropdown', 'each', 'edit',
  'edited', 'editor', 'editorial', 'element', 'empty', 'enable', 'end', 'enter', 'entry',
  'error', 'every', 'example', 'excerpt', 'exit', 'expand', 'export', 'external', 'fast',
  'feature', 'features', 'file', 'files', 'filter', 'find', 'first', 'fix', 'fixed', 'floating',
  'flow', 'focus', 'folder', 'folders', 'font', 'fonts', 'footer', 'format', 'formatting', 'from',
  'front', 'full', 'function', 'functional', 'goal', 'goals', 'good', 'great', 'grid', 'group',
  'header', 'heading', 'headings', 'height', 'help', 'here', 'hide', 'highlight', 'history',
  'home', 'homescreen', 'hover', 'html', 'icon', 'idea', 'ideas', 'image', 'images', 'import',
  'include', 'index', 'inline', 'input', 'insert', 'inspect', 'installed', 'into', 'italic',
  'item', 'items', 'json', 'jump', 'keep', 'key', 'keyboard', 'label', 'large', 'last', 'layout',
  'left', 'letter', 'light', 'line', 'lines', 'link', 'list', 'lists', 'local', 'lock', 'logic',
  'long', 'look', 'main', 'make', 'manage', 'manager', 'markdown', 'mark', 'match', 'menu',
  'merge', 'meta', 'minimal', 'mode', 'model', 'modified', 'module', 'mono', 'monospace', 'more',
  'mouse', 'move', 'multi', 'multiple', 'name', 'names', 'native', 'navigation', 'need', 'nested',
  'new', 'newest', 'next', 'node', 'none', 'normal', 'note', 'notebook', 'notes', 'notice',
  'number', 'numbered', 'offline', 'old', 'oldest', 'only', 'open', 'option', 'options', 'order',
  'other', 'our', 'out', 'outline', 'over', 'page', 'pages', 'panel', 'panels', 'paper',
  'paragraph', 'paste', 'path', 'pdf', 'persist', 'picker', 'pin', 'pinned', 'plain', 'plan',
  'please', 'point', 'popover', 'preview', 'previous', 'print', 'process', 'project', 'prompt',
  'quick', 'quote', 'read', 'reading', 'record', 'redo', 'reduce', 'reference', 'refresh',
  'remove', 'rename', 'reopen', 'replace', 'reset', 'restore', 'result', 'return', 'review',
  'rich', 'right', 'root', 'row', 'rows', 'rule', 'run', 'rust', 'same', 'save', 'saved',
  'screen', 'script', 'scroll', 'search', 'section', 'select', 'selection', 'serif', 'server',
  'session', 'set', 'setting', 'settings', 'share', 'shift', 'shortcut', 'shortcuts', 'should',
  'show', 'shutdown', 'side', 'sidebar', 'simple', 'single', 'size', 'slash', 'small', 'smooth',
  'snapshot', 'snapshots', 'some', 'sort', 'source', 'space', 'spell', 'split', 'start', 'state',
  'status', 'step', 'steps', 'still', 'stop', 'storage', 'store', 'stored', 'strikethrough',
  'style', 'subtle', 'suggest', 'suggestion', 'suggestions', 'support', 'switch', 'sync', 'system',
  'tab', 'table', 'tabs', 'take', 'target', 'task', 'tasks', 'tauri', 'text', 'than', 'that',
  'the', 'their', 'them', 'theme', 'then', 'there', 'these', 'they', 'thing', 'this', 'those',
  'thought', 'thoughts', 'three', 'through', 'time', 'timestamp', 'title', 'titles', 'today',
  'todo', 'toggle', 'toolbar', 'top', 'trash', 'tree', 'trigger', 'true', 'try', 'two', 'type',
  'typing', 'underline', 'undo', 'until', 'update', 'updated', 'upload', 'use', 'user', 'using',
  'valid', 'value', 'vault', 'version', 'vertical', 'view', 'visible', 'wait', 'want', 'warm',
  'watch', 'watcher', 'way', 'web', 'welcome', 'what', 'when', 'where', 'which', 'while', 'white',
  'who', 'whole', 'wide', 'width', 'will', 'window', 'with', 'without', 'word', 'words', 'work',
  'workspace', 'write', 'writing', 'written', 'yesterday', 'your', 'zero',
];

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

function editDistance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 3;
  const dp: number[] = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    let prev = i - 1;
    dp[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const temp = dp[j];
      dp[j] =
        a[i - 1] === b[j - 1]
          ? prev
          : 1 + Math.min(prev, dp[j], dp[j - 1]);
      prev = temp;
    }
  }
  return dp[b.length];
}

export interface WordSuggestion {
  word: string;
  suggestions: string[];
}

export function getWordSuggestions(word: string): string[] {
  const lower = word.toLowerCase();
  if (COMMON_TYPOS[lower]) return COMMON_TYPOS[lower];

  const scored: { w: string; d: number }[] = [];
  for (const candidate of CORE_WORDS) {
    const d = editDistance(lower, candidate);
    if (d > 0 && d <= 2) {
      scored.push({ w: candidate, d });
    }
  }
  scored.sort((a, b) => a.d - b.d || a.w.localeCompare(b.w));
  return scored.slice(0, 4).map((s) => s.w);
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

    if (COMMON_TYPOS[lower]) {
      results.push({ word: raw, suggestions: COMMON_TYPOS[lower] });
      continue;
    }

    // Flag words that are 1 edit away from a known word and not themselves in CORE_WORDS
    if (!CORE_WORDS.includes(lower) && raw === lower) {
      const near = CORE_WORDS.filter((w) => editDistance(lower, w) === 1).slice(0, 3);
      if (near.length > 0) {
        results.push({ word: raw, suggestions: near });
      }
    }
  }
  return results;
}
