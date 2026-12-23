// Демо-данные для браузера: `npm run dev` и превью без приложения. Логика повторяет ядро в упрощённом виде.
import type { Api, BackupStatus, ClaudeStatus, LockStatus, Candidate, CloudStatus, FilesSettings, Found, Goal, LanView, LocalBook, Mark, Reading, RemoteBook, Status, Title, YearStats } from './api';
import { DEMO_BOOK, DEMO_TITLE, demoBookView, demoChapter, demoOffset, demoSearch } from './demoBook';
import demoPdfUrl from './assets/demo-train.pdf?url';

/** Демо-PDF «Ночной поезд»: запись полки и «файл на устройстве». */
const DEMO_PDF = 'd3e0' + 'f00d'.repeat(15);
const DEMO_PDF_TITLE = 'demo-pdf';
import { todayIso } from './format';

export { demoBookImageSrc as demoBookImage } from './demoBook';

const base = { creators: [] as string[], tags: [] as string[], genres: [] as string[], added: '2026-09-20' };
const T = (p: Partial<Title> & Pick<Title, 'id' | 'title' | 'status'>): Title => ({ ...base, ...p });

let titles: Title[] = [
  T({ id: 'piknik', title: 'Пикник на обочине', creators: ['Аркадий Стругацкий', 'Борис Стругацкий'], year: '1972', status: 'done', started: '2026-11-02', finished: '2026-11-12', rating: 9, tags: ['в командировке'], genres: ['Фантастика'], format: 'paper', publisher: 'АСТ', pages: 256, note: 'Перечитал в поездке. Финал по-прежнему держит.', cover: demoCover('Пикник на обочине', 'Стругацкие', '#1f3a4d', '#f2c14e', 0), cover_source: 'FantLab · АСТ, 2021' }),
  T({ id: 'master', title: 'Мастер и Маргарита', creators: ['Михаил Булгаков'], year: '1967', status: 'done', started: '2026-10-30', finished: '2026-11-09', rating: 10, genres: ['Классика'], format: 'paper', pages: 480, cover: demoCover('Мастер и Маргарита', 'Булгаков', '#1d1d1d', '#d9b45a', 1) }),
  T({ id: 'phm', title: 'Project Hail Mary', creators: ['Andy Weir'], year: '2021', status: 'done', started: '2026-10-22', finished: '2026-11-06', rating: 9, genres: ['Фантастика'], format: 'ebook', pages: 496, cover: demoCover('Project Hail Mary', 'Andy Weir', '#0f2a44', '#f4d35e', 3) }),
  T({ id: 'secret', title: 'Тайная история', creators: ['Донна Тартт'], year: '1992', status: 'done', started: '2026-10-25', finished: '2026-11-03', rating: 8, tags: ['в отпуске'], genres: ['Проза'], format: 'ebook', pages: 640, cover: demoCover('Тайная история', 'Донна Тартт', '#e8e1d0', '#2b2b2b', 2) }),
  T({ id: 'sapiens', title: 'Sapiens. Краткая история человечества', creators: ['Юваль Ной Харари'], year: '2011', status: 'done', started: '2026-10-16', finished: '2026-10-29', rating: 8, genres: ['Нон-фикшн'], format: 'audio', minutes: 900, cover: demoCover('Sapiens', 'Харари', '#f2efe6', '#b03a2e', 2) }),
  T({ id: 'lavr', title: 'Лавр', creators: ['Евгений Водолазкин'], year: '2012', status: 'done', started: '2026-10-10', finished: '2026-10-24', rating: 10, genres: ['Проза'], format: 'paper', pages: 440, cover: demoCover('Лавр', 'Водолазкин', '#5a3d2b', '#f1e3c6', 0) }),
  T({ id: 'dune', title: 'Дюна', creators: ['Фрэнк Герберт'], year: '1965', status: 'done', started: '2026-10-08', finished: '2026-10-19', rating: 8, tags: ['в отпуске'], genres: ['Фантастика'], format: 'paper', pages: 704, cover: demoCover('Дюна', 'Фрэнк Герберт', '#b8612a', '#fbeee0', 3) }),
  T({ id: 'habits', title: 'Atomic Habits', creators: ['James Clear'], year: '2018', status: 'done', started: '2026-10-05', finished: '2026-10-14', rating: 7, tags: ['по работе'], genres: ['Нон-фикшн'], format: 'audio', minutes: 335 }),
  T({ id: 'azazel', title: 'Азазель', creators: ['Борис Акунин'], year: '1998', status: 'done', started: '2026-10-01', finished: '2026-10-08', rating: 7, tags: ['в командировке'], genres: ['Детектив'], format: 'ebook', pages: 288, cover: demoCover('Азазель', 'Борис Акунин', '#2b2b3a', '#e3c77a', 1) }),
  T({ id: 'island', title: 'Обитаемый остров', creators: ['Аркадий Стругацкий', 'Борис Стругацкий'], year: '1969', status: 'done', started: '2026-09-21', finished: '2026-10-02', rating: 8, genres: ['Фантастика'], format: 'ebook', pages: 448 }),
  T({ id: 'goldfinch', title: 'Щегол', creators: ['Донна Тартт'], year: '2013', status: 'doing', started: '2026-11-04', format: 'paper', pages: 832, cover: demoCover('Щегол', 'Донна Тартт', '#d9c9a3', '#3a2f1f', 1) }),
  T({ id: 'cot', title: 'Children of Time', creators: ['Adrian Tchaikovsky'], year: '2015', status: 'doing', started: '2026-11-10', format: 'ebook', cover: demoCover('Children of Time', 'Tchaikovsky', '#0d3b2e', '#9be3b0', 3) }),
  T({ id: DEMO_TITLE, title: 'Смотритель маяка', creators: ['Полка'], year: '2026', status: 'doing', started: '2026-11-13', format: 'ebook', pages: 6, genres: ['Рассказ'], about: 'Короткий рассказ для проверки читалки: откройте его кнопкой «Читать».' }),
  T({ id: DEMO_PDF_TITLE, title: 'Ночной поезд', creators: ['Полка'], year: '2026', status: 'want', added: '2026-11-14', format: 'ebook', pages: 5, genres: ['Рассказ'], about: 'Пример PDF: страницы, оглавление, поиск, закладки и цитаты. Откройте кнопкой «Читать».' }),
  T({ id: 'zul', title: 'Зулейха открывает глаза', creators: ['Гузель Яхина'], year: '2015', status: 'want', added: '2026-11-11' }),
  T({ id: 'shantaram', title: 'Шантарам', creators: ['Грегори Дэвид Робертс'], year: '2003', status: 'want', added: '2026-11-10' }),
  T({ id: 'pir', title: 'Piranesi', creators: ['Susanna Clarke'], year: '2020', status: 'want', added: '2026-11-02', cover: demoCover('Piranesi', 'Susanna Clarke', '#16324f', '#e9f1f7', 0) }),
  T({ id: 'forest', title: 'Норвежский лес', creators: ['Харуки Мураками'], year: '1987', status: 'want', added: '2026-10-28' }),
];
// Демо с пустой полкой — как при первом запуске: адрес с «?empty».
if (typeof location !== 'undefined' && new URLSearchParams(location.search).has('empty')) titles = [];
let goal: Goal = { books: 24 };
let lan: LanView = { name: 'Демо', hosts: ['192.168.1.34'], code: null, note: null, peers: [], nearby: [] };
const QR_DEMO = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 29 29"><rect width="29" height="29" fill="#fff"/><path d="M1 1h7v7H1zM21 1h7v7h-7zM1 21h7v7H1z" fill="none" stroke="#15232D" stroke-width="2"/><path d="M11 3h2v2h-2zM14 6h3v2h-3zM10 10h4v3h-4zM16 12h3v4h-3zM12 17h2v5h-2zM20 18h4v2h-4zM17 23h3v3h-3zM23 22h3v4h-3z" fill="#15232D"/></svg>';
let backup: BackupStatus = { desktop: true, password: false, dir: 'C:\\Users\\Вы\\Documents\\Полка — копии', chosen: false, every: 'day', keep: 14, last: null, shared: null, error: null, running: false, cloud: false };
const CLOUD_OFF: CloudStatus = { desktop: true, providers: [{ code: 'yadisk', title: 'Яндекс Диск', kind: 'password' }, { code: 'webdav', title: 'Другой сервер WebDAV', kind: 'password' }], state: 'off', provider: null, title: null, login: null, dav: null, cloud_exists: false, backup_password: false, every: 'auto', running: false, progress: null, last: null, error: null, key_pending: false, notice: null };
let cloud: CloudStatus = { ...CLOUD_OFF };
// Вход в демо: PIN-код в памяти, отпечатка нет.
let demoPin: string | null = null;
let demoLocked = false;
let demoFails = 0;
let demoRecovering = false;
const lockView = (error: string | null = null): LockStatus => ({
  pin: !!demoPin,
  locked: demoLocked,
  bio: false,
  bio_ready: false,
  bio_kind: '',
  recover: 'device',
  wait: 0,
  left: Math.max(0, 5 - demoFails),
  recovery: false,
  key: 'demo',
  error,
});
/** Раздел копий в демо обновляется, когда облако меняет пароль копий. */
const backupListeners = new Set<() => void>();
const backupChanged = () => backupListeners.forEach((l) => l());
let next = 1;
// Читалка в демо: одна книга «на устройстве» и место, где её «читали».
let bookFiles: LocalBook[] = [
  { hash: DEMO_BOOK, title: DEMO_TITLE, name: 'smotritel.fb2', format: 'fb2', size: 48_000, added: 1_763_000_000 },
  { hash: DEMO_PDF, title: DEMO_PDF_TITLE, name: 'nochnoy-poezd.pdf', format: 'pdf', size: 80_288, added: 1_763_100_000 },
];
const demoView = demoBookView();
// Файл «Щегла» — на другом устройстве (запись о нём пришла с журналом), обмен файлами выключен.
let elsewhere: RemoteBook[] = [{ hash: 'e1' + 'a5'.repeat(31), title: 'goldfinch', name: 'Тартт — Щегол.epub', format: 'epub', size: 2_870_000, skipped: false }];
let filesState: FilesSettings = { sync: false, backup: false, count: 0, bytes: 0 };
let readings: Reading[] = [
  {
    title: DEMO_TITLE,
    book: DEMO_BOOK,
    chapter: 2,
    offset: 0,
    percent: Math.round(((demoView.chapters[0].size + demoView.chapters[1].size) / demoView.total) * 1000) / 10,
    at: Math.floor(Date.now() / 1000) - 20 * 3600,
    minutes: 9,
    years: { [String(new Date().getFullYear())]: 9 },
  },
];
// Цитата и закладка в демо-книге.
const POEM = 'Мой свет — простое «не напрасно» в конце неласковых морей.';
const poemAt = demoOffset(2, 'Мой свет — простое');
const poemEnd = demoOffset(2, 'в конце неласковых морей.') + 'в конце неласковых морей.'.length;
const pctAt = (chapter: number, offset: number) =>
  Math.round(((demoView.chapters.slice(0, chapter).reduce((a, c) => a + c.size, 0) + offset) / demoView.total) * 1000) / 10;
let marks: Mark[] = [
  { id: 'demoquote1', title: DEMO_TITLE, book: DEMO_BOOK, kind: 'quote', chapter: 2, offset: poemAt, end: poemEnd, text: POEM, percent: pctAt(2, poemAt), created: Math.floor(Date.now() / 1000) - 19 * 3600 },
  { id: 'demomark1', title: DEMO_TITLE, book: DEMO_BOOK, kind: 'bookmark', chapter: 1, offset: 0, end: 0, text: 'Остров был так мал, что его не каждая карта соглашалась показывать…', percent: 2, created: Math.floor(Date.now() / 1000) - 20 * 3600 },
];
let nextMark = 1;
const NO_FILES = 'В демо файлы книг не открываются — это работает в приложении. Попробуйте «Смотритель маяка» на полке.';
const clone = <X,>(x: X): X => JSON.parse(JSON.stringify(x));
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function find(id: string): Title {
  const t = titles.find((x) => x.id === id);
  if (!t) throw new Error('Запись не найдена');
  return t;
}

function setStatus(t: Title, s: Status, today: string) {
  if (s === 'want') {
    delete t.started;
    delete t.finished;
  } else if (s === 'doing') {
    t.started = t.started ?? today;
    delete t.finished;
  } else if (!t.finished || t.status !== s) {
    t.finished = today;
  }
  t.status = s;
}

/** Обложка-образец для превью: в браузере каталоги не опрашиваются, поэтому варианты рисуются здесь. */
function demoCover(title: string, by: string, bg: string, fg: string, style: 0 | 1 | 2 | 3): string {
  const esc = (x: string) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const lines: string[] = [];
  for (const w of title.split(' ')) {
    const last = lines[lines.length - 1];
    if (last && `${last} ${w}`.length <= 11) lines[lines.length - 1] = `${last} ${w}`;
    else lines.push(w);
  }
  const deco = [
    `<rect x="12" y="12" width="176" height="276" fill="none" stroke="${fg}" stroke-opacity=".55" stroke-width="2"/>`,
    `<circle cx="100" cy="222" r="50" fill="${fg}" fill-opacity=".2"/>`,
    `<rect y="226" width="200" height="74" fill="${fg}" fill-opacity=".16"/>`,
    `<path d="M0 244 L200 186 L200 300 L0 300 Z" fill="${fg}" fill-opacity=".14"/>`,
  ][style];
  const top = style === 2 ? 64 : 98;
  const text = lines
    .slice(0, 4)
    .map((l, i) => `<text x="100" y="${top + i * 27}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="23" font-weight="700" fill="${fg}">${esc(l)}</text>`)
    .join('');
  const author = `<text x="100" y="${style === 2 ? 268 : 54}" text-anchor="middle" font-family="Arial, sans-serif" font-size="11" letter-spacing="1.2" fill="${fg}" fill-opacity=".85">${esc(by.toUpperCase())}</text>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300"><rect width="200" height="300" fill="${bg}"/>${deco}${text}${author}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const results: Candidate[] = [
    { title: 'Пикник на обочине', creators: ['Аркадий Стругацкий', 'Борис Стругацкий'], year: '1972', publisher: 'АСТ', genres: ['Фантастика'], pages: 256, covers: [
      { url: demoCover('Пикник на обочине', 'Стругацкие', '#1f3a4d', '#f2c14e', 0), source: 'FantLab', edition: 'АСТ, 2021' }, { url: demoCover('Пикник на обочине', 'Стругацкие', '#7a2e2e', '#f4e9d8', 1), source: 'FantLab', edition: 'АСТ, 2017' }, { url: demoCover('Пикник на обочине', 'А. и Б. Стругацкие', '#e8e1d0', '#2b2b2b', 2), source: 'Google Books', edition: 'АСТ, 2015' }, { url: demoCover('Пикник на обочине', 'Стругацкие', '#2f4f3a', '#e9e4d4', 3), source: 'Open Library', edition: '' }],
      sources: ['FantLab', 'Google Books', 'Open Library'], refs: [] },
    { title: 'Roadside Picnic', creators: ['Arkady Strugatsky', 'Boris Strugatsky'], year: '1977', genres: [], covers: [{ url: demoCover('Roadside Picnic', 'Strugatsky', '#151515', '#e8b34a', 0), source: 'Open Library', edition: '' }], sources: ['Open Library', 'Google Books'], refs: [] },
];

function stats(year: number): YearStats {
  const s: YearStats = { year, goal, books: 0, pages: 0, audio_minutes: 0, dropped: 0, avg_rating: null, months: Array.from({ length: 12 }, () => ({ books: 0 })), genres: [], authors: [], best: null, books_left: null };
  const genres = new Map<string, number>();
  const authors = new Map<string, number>();
  const ratings: number[] = [];
  let best: Title | null = null;
  for (const t of titles) {
    if (!t.finished?.startsWith(String(year))) continue;
    if (t.status === 'dropped') { s.dropped++; continue; }
    if (t.status !== 'done') continue;
    const m = Number(t.finished.slice(5, 7)) - 1;
    if (t.rating) ratings.push(t.rating);
    s.books++;
    s.months[m].books++;
    if (t.format === 'audio') s.audio_minutes += t.minutes ?? 0; else s.pages += t.pages ?? 0;
    t.genres.forEach((g) => genres.set(g, (genres.get(g) ?? 0) + 1));
    t.creators.forEach((a) => authors.set(a, (authors.get(a) ?? 0) + 1));
    if ((t.rating ?? 0) > (best?.rating ?? 0)) best = t;
  }
  if (ratings.length) s.avg_rating = Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10;
  const top = (m: Map<string, number>, n: number) => [...m].map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)).slice(0, n);
  s.genres = top(genres, 6);
  s.authors = top(authors, 5).filter((a) => a.n > 1);
  s.best = best ? (best as Title).id : null;
  s.books_left = goal.books ? Math.max(0, goal.books - s.books) : null;
  return s;
}

// Коннектор для Claude в демо: переключатели в памяти и пример действий Claude.
const hourAgo = Math.floor(Date.now() / 1000) - 3600;
const claude: ClaudeStatus = {
  desktop: true,
  on: true,
  write: true,
  command: 'C:\\Users\\Вы\\AppData\\Local\\Polka\\polka.exe',
  dir: 'C:\\Users\\Вы\\AppData\\Roaming\\io.github.primusfixer.polka',
  config: '',
  actions: [
    { id: 2, at: hourAgo + 600, tool: 'update_title', text: 'Изменено: «Пикник на обочине» (Аркадий Стругацкий, Борис Стругацкий) — оценка 9 из 10', undone: false },
    { id: 1, at: hourAgo, tool: 'add_title', text: 'Добавлено: «Зулейха открывает глаза» (Гузель Яхина) — «Хочу»', undone: false },
  ],
};
claude.config = JSON.stringify({ mcpServers: { polka: { command: claude.command, args: ['--mcp'], env: { POLKA_DIR: claude.dir } } } }, null, 2);

export const demo: Api = {
  claudeStatus: async () => clone(claude),
  claudeSet: async (on, write) => {
    claude.on = on;
    claude.write = on && write;
    return clone(claude);
  },
  claudeUndo: async (id) => {
    const a = claude.actions.find((x) => x.id === id);
    if (!a) throw new Error('Это действие уже не найти — поправьте вручную');
    if (a.undone) throw new Error('Уже отменено');
    a.undone = true;
    return clone(claude);
  },
  claudeBundle: async () => {
    await wait(300);
    return 'C:\\Users\\Вы\\Downloads\\Полка для Claude.mcpb';
  },
  // Как выглядит сообщение о действии Claude: адрес демо с «?claude».
  onClaude: async (listener) => {
    if (typeof location === 'undefined' || !new URLSearchParams(location.search).has('claude')) return () => undefined;
    const id = window.setTimeout(() => listener({ id: 2, text: `Claude: ${claude.actions[0].text}` }), 1200);
    return () => window.clearTimeout(id);
  },
  lockStatus: async () => lockView(),
  pinUnlock: async (code) => {
    if (code === demoPin) {
      demoLocked = false;
      demoFails = 0;
      return lockView();
    }
    demoFails++;
    return lockView('Неверный PIN-код');
  },
  pinSet: async (code, current) => {
    if (demoPin && !demoRecovering && current !== demoPin) return lockView('Неверный PIN-код');
    demoPin = code;
    demoRecovering = false;
    return lockView();
  },
  pinOff: async (current) => {
    if (current !== demoPin) return lockView('Неверный PIN-код');
    demoPin = null;
    demoLocked = false;
    return lockView();
  },
  bioUnlock: async () => lockView('Отпечаток в демо недоступен'),
  bioSet: async () => lockView('Отпечаток в демо недоступен'),
  pinRecover: async () => {
    demoLocked = false;
    demoRecovering = true;
    return { ...lockView(), recovery: true };
  },
  lockNow: async () => {
    if (demoPin) demoLocked = true;
    return lockView();
  },
  appVisible: async () => lockView(),
  onLocked: async () => () => undefined,
  titles: async () => clone(titles),
  save: async (t) => {
    const x = clone(t);
    if (!x.id) x.id = `demo${next++}`;
    titles = titles.filter((y) => y.id !== x.id).concat(x);
    return clone(x);
  },
  remove: async (id) => {
    titles = titles.filter((t) => t.id !== id);
  },
  setStatus: async (id, status) => {
    const t = find(id);
    setStatus(t, status, todayIso());
    return clone(t);
  },
  takeCrash: async () => null,
  search: async (): Promise<Found> => {
    await wait(400);
    return { results: clone(results), failed: [{ source: 'Демо', message: 'В браузере каталоги не опрашиваются — показан пример' }] };
  },
  fromLink: async () => {
    throw new Error('В демо добавление по ссылке не работает');
  },
  details: async (c) => clone(c),
  add: async (c, url, label, form) => {
    const t: Title = {
      ...base,
      id: `demo${next++}`,
      cover: url ?? undefined,
      title: c.title,
      creators: c.creators,
      year: c.year ?? undefined,
      genres: c.genres,
      pages: c.pages ?? undefined,
      about: c.about ?? undefined,
      status: 'want',
      added: todayIso(),
      tags: form.tags,
      format: form.format ?? undefined,
      cover_source: label ?? undefined,
    };
    setStatus(t, form.status, form.date);
    if (form.rating && (form.status === 'done' || form.status === 'dropped')) t.rating = form.rating;
    titles.push(t);
    return clone(t);
  },
  setCoverUrl: async (id, url, label) => {
    const t = find(id);
    t.cover = url;
    t.cover_source = label || undefined;
    return clone(t);
  },
  setCoverPhoto: async (id, dataUrl) => {
    const t = find(id);
    t.cover = dataUrl;
    t.cover_source = 'своё фото';
    return clone(t);
  },
  stats: async (year) => stats(year),
  settings: async () => ({ goal, has_google: false, key_method: 'demo' }),
  setGoal: async (_year, g) => {
    goal = g;
  },
  setKey: async () => {},
  setTz: async () => {},
  backupStatus: async () => clone(backup),
  backupPassword: async (password) => {
    if ([...password].length < 8) throw new Error('Пароль копии — не короче 8 символов');
    backup = { ...backup, password: true };
    return clone(backup);
  },
  backupEvery: async (every) => {
    backup = { ...backup, every, keep: every === 'week' ? 8 : 14 };
    return clone(backup);
  },
  backupDir: async () => clone(backup),
  backupPickDir: async () => clone(backup),
  backupNow: async () => {
    await wait(700);
    const at = Math.floor(Date.now() / 1000);
    const last = { at, path: `${backup.dir}\\Полка копия.polka`, auto: false, bytes: 2_400_000, events: titles.length * 3, blobs: 4 };
    backup = { ...backup, last, shared: `${at}|Демо` };
    return clone(last);
  },
  backupUpload: async () => {
    throw new Error('В демо восстановление из копии не работает');
  },
  backupInspect: async () => {
    throw new Error('В демо восстановление из копии не работает');
  },
  backupRestore: async () => {
    throw new Error('В демо восстановление из копии не работает');
  },
  backupDiscard: async () => {},
  onBackup: async (listener) => {
    backupListeners.add(listener);
    return () => {
      backupListeners.delete(listener);
    };
  },
  lanStatus: async () => clone(lan),
  lanScan: async () => {
    await wait(400);
    return clone(lan);
  },
  lanCodeStart: async () => {
    lan = { ...lan, code: { code: '6WVG-HEWK', secs: 300, left: 5, wrong: 0, qr_svg: QR_DEMO, hosts: lan.hosts, port: 47510 } };
    return clone(lan);
  },
  lanCodeStop: async () => {
    lan = { ...lan, code: null };
    return clone(lan);
  },
  lanPair: async () => {
    throw new Error('В демо обмен по Wi-Fi не работает');
  },
  lanPairQr: async () => {
    throw new Error('В демо обмен по Wi-Fi не работает');
  },
  lanSyncNow: async () => {
    throw new Error('В демо обмен по Wi-Fi не работает');
  },
  lanUnpair: async () => clone(lan),
  lanFirewallAllow: async () => clone(lan),
  onLan: async () => () => undefined,
  coverBlob: async (id) => (await fetch(id)).blob(),
  saveImage: async (name, data) => {
    const a = document.createElement('a');
    a.href = `data:image/png;base64,${data}`;
    a.download = name;
    a.click();
    return name;
  },
  // Облако в демо — понарошку: вход и обмен только изображаются, файлы никуда не уходят.
  cloudStatus: async () => clone({ ...cloud, backup_password: backup.password, notice: null }),
  cloudDavLogin: async (kind, url, user, password) => {
    await wait(600);
    if (!user.trim()) throw new Error(kind === 'yadisk' ? 'Введите логин Яндекса' : 'Введите логин');
    if (!password) throw new Error(kind === 'yadisk' ? 'Введите пароль приложения' : 'Введите пароль');
    if (kind === 'webdav' && !/^https:\/\/\S+/i.test(url ?? '')) throw new Error('Адрес сервера начинается с https:// — без шифрования пароль ушёл бы по сети открытым');
    const host = kind === 'yadisk' ? 'webdav.yandex.ru' : (url ?? '').replace(/^https:\/\//i, '').split('/')[0];
    cloud = { ...cloud, state: 'password', provider: kind, title: kind === 'yadisk' ? 'Яндекс Диск' : 'Сервер WebDAV', dav: { url: url ?? 'https://webdav.yandex.ru', host, user: user.trim() }, error: null };
    return clone({ ...cloud, backup_password: backup.password, notice: null });
  },
  cloudAppPasswords: async () => {},
  cloudPassword: async (password) => {
    await wait(700);
    if ([...password].length < 8) throw new Error('Пароль копии — не короче 8 символов');
    const notice = backup.password ? null : 'Этот пароль теперь и пароль резервных копий на этом компьютере.';
    backup = { ...backup, password: true, cloud: true };
    backupChanged();
    const at = Math.floor(Date.now() / 1000);
    cloud = { ...cloud, state: 'ready', cloud_exists: true, last: { at, received: 0, sent: titles.length * 2, files_received: 0, files_sent: 4, files_waiting: 0, whole_received: 0, whole_sent: 0, whole_waiting: 0, problems: [] } };
    return clone({ ...cloud, backup_password: true, notice });
  },
  cloudSyncNow: async () => {
    await wait(500);
    cloud = { ...cloud, last: { at: Math.floor(Date.now() / 1000), received: 0, sent: 0, files_received: 0, files_sent: 0, files_waiting: 0, whole_received: 0, whole_sent: 0, whole_waiting: 0, problems: [] } };
    return clone({ ...cloud, backup_password: backup.password, notice: null });
  },
  cloudEvery: async (every) => {
    cloud = { ...cloud, every };
    return clone({ ...cloud, backup_password: backup.password, notice: null });
  },
  cloudDisconnect: async (wipe) => {
    await wait(400);
    const ya = cloud.provider === 'yadisk';
    cloud = { ...CLOUD_OFF };
    backup = { ...backup, cloud: false };
    backupChanged();
    let notice = wipe ? 'Облако отключено, данные «Полки» из него удалены.' : 'Облако отключено. Данные «Полки» в нём остались — его можно подключить снова.';
    if (ya) notice += ' Пароль приложения больше не нужен «Полке» — его можно удалить в Яндекс ID.';
    return clone({ ...cloud, backup_password: backup.password, notice });
  },
  onCloud: async () => () => undefined,
  updateCurrent: async () => __APP_VERSION__,
  updateCheck: async () => ({ current: __APP_VERSION__, update: null }),
  updateInstall: async () => {
    throw 'в демо обновлений нет';
  },
  onUpdateProgress: async () => () => undefined,
  bookImport: async () => {
    throw new Error(NO_FILES);
  },
  bookImportIncoming: async () => {
    throw new Error(NO_FILES);
  },
  bookOpen: async (hash) => {
    if (!bookFiles.some((b) => b.hash === hash)) throw new Error('Файла книги нет на этом устройстве');
    await wait(250);
    if (hash === DEMO_PDF) {
      const p = find(DEMO_PDF_TITLE);
      if (p.status === 'want') setStatus(p, 'doing', todayIso());
      return { hash, format: 'pdf', meta: { title: 'Ночной поезд', authors: ['Полка'], genres: [] }, chapters: [], toc: [], total: 5, title: clone(p) };
    }
    const t = find(DEMO_TITLE);
    if (t.status === 'want') setStatus(t, 'doing', todayIso());
    return { ...demoBookView(), title: clone(t) };
  },
  bookChapter: async (hash, index) => {
    if (hash !== DEMO_BOOK) throw new Error('нет такой книги');
    return demoChapter(index);
  },
  bookSearch: async (_hash, query) => {
    await wait(150);
    return demoSearch(query);
  },
  bookFiles: async () => clone(bookFiles.filter((b) => titles.some((t) => t.id === b.title))),
  bookData: async (hash) => {
    if (hash !== DEMO_PDF || !bookFiles.some((b) => b.hash === hash)) throw new Error('Файла книги нет на этом устройстве');
    return (await fetch(demoPdfUrl)).arrayBuffer();
  },
  bookElsewhere: async () => clone(elsewhere.filter((r) => titles.some((t) => t.id === r.title))),
  bookUnskip: async (hash) => {
    elsewhere = elsewhere.map((r) => (r.hash === hash ? { ...r, skipped: false } : r));
  },
  filesSettings: async () => clone({ ...filesState, count: bookFiles.length, bytes: bookFiles.reduce((a, b) => a + b.size, 0) }),
  filesSet: async (what, on) => {
    filesState = { ...filesState, [what]: on };
    return clone({ ...filesState, count: bookFiles.length, bytes: bookFiles.reduce((a, b) => a + b.size, 0) });
  },
  bookCover: async (hash, dataUrl) => {
    const b = bookFiles.find((x) => x.hash === hash);
    const t = b && titles.find((x) => x.id === b.title);
    if (!t || t.cover) return null;
    t.cover = dataUrl;
    t.cover_source = 'из файла книги';
    return clone(t);
  },
  bookForget: async (hash) => {
    const gone = bookFiles.find((b) => b.hash === hash);
    if (gone) elsewhere = [...elsewhere.filter((r) => r.hash !== hash), { hash, title: gone.title, name: gone.name, format: gone.format, size: gone.size, skipped: true }];
    bookFiles = bookFiles.filter((b) => b.hash !== hash);
  },
  readings: async () => clone(readings),
  readingSave: async (r) => {
    readings = readings.filter((x) => x.title !== r.title).concat(clone(r));
  },
  marks: async (title) => clone(marks.filter((m) => !title || m.title === title).sort((a, b) => a.chapter - b.chapter || a.offset - b.offset)),
  markSave: async (m) => {
    const x: Mark = { ...clone(m), id: m.id || `demomark${++nextMark}`, created: m.created || Math.floor(Date.now() / 1000) };
    if (x.kind === 'quote' && !(x.text ?? '').trim()) throw new Error('Цитата пустая — выделите текст');
    marks = marks.filter((y) => y.id !== x.id).concat(x);
    return clone(x);
  },
  markDelete: async (id) => {
    marks = marks.filter((m) => m.id !== id);
  },
  openLink: async (url) => {
    window.open(url, '_blank', 'noopener');
  },
  onBook: async () => () => undefined,
};
