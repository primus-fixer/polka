import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Library, Nav } from '../App';
import { api, isMobileApp, message, photoToDataUrl, type BookFormat, type Mark, type Status, type Title } from '../api';
import { dayMonth, plural } from '../format';
import { Bar, Cover, Header, Icon, RatingPicker, Row, Seg, TagPicker } from '../ui';
import CardPicture from './CardPicture';
import QuotePicture from './QuotePicture';
import { addReadingFonts } from '../reader/fonts';

export const STATUS: [Status, string][] = [
  ['want', 'Хочу'],
  ['doing', 'Читаю'],
  ['done', 'Прочитано'],
  ['dropped', 'Брошено'],
];

export const FORMATS: [BookFormat, string][] = [
  ['paper', 'Бумажная'],
  ['ebook', 'Электронная'],
  ['audio', 'Аудио'],
];

function metaLine(t: Title): string {
  const parts: string[] = [];
  if (t.year) parts.push(t.year);
  if (t.format !== 'audio' && t.pages) parts.push(plural(t.pages, 'страница', 'страницы', 'страниц'));
  if (t.format === 'audio') parts.push(t.minutes ? `аудиокнига, ${Math.round(t.minutes / 6) / 10} ч`.replace('.', ',') : 'аудиокнига');
  if (t.genres.length) parts.push(t.genres.join(', '));
  return parts.join(' · ');
}

/** Какие файлы предлагать в окне выбора. На Android формат FB2 системе не знаком — там без отбора. */
export const BOOK_ACCEPT = isMobileApp ? undefined : '.epub,.fb2,.zip,.pdf,application/epub+zip,application/x-fictionbook+xml,application/pdf';

/** «45 %», «4,5 %». */
export function readPct(p: number): string {
  return p > 0 && p < 10 ? `${(Math.round(p * 10) / 10).toString().replace('.', ',')} %` : `${Math.round(p)} %`;
}

function readTime(minutes: number): string {
  if (minutes < 60) return plural(Math.max(1, minutes), 'минута', 'минуты', 'минут');
  const h = Math.round(minutes / 6) / 10;
  return `${h.toString().replace('.', ',')} ч`;
}

/** День из секунд Unix по местному времени: «2026-11-14». */
function isoDay(secs: number): string {
  const d = new Date(secs * 1000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function fileSize(bytes: number): string {
  return bytes >= 1 << 20 ? `${(Math.round(bytes / 104857.6) / 10).toString().replace('.', ',')} МБ` : `${Math.max(1, Math.round(bytes / 1024))} КБ`;
}

/** Частые жанры — пока своих на полке мало; с заглавной, как в каталогах книг. */
const GENRES = ['Проза', 'Классика', 'Фантастика', 'Фэнтези', 'Детектив', 'Триллер', 'Нон-фикшн', 'История', 'Биография', 'Психология', 'Философия', 'Наука', 'Поэзия', 'Детская'];

/** Жанры на выбор: что уже есть на полке — сначала частые, — и обычные, всего не меньше 12. */
function genresFor(t: Title, titles: Title[]): string[] {
  const counts = new Map<string, number>();
  for (const x of titles) for (const g of x.genres) counts.set(g, (counts.get(g) ?? 0) + 1);
  const own = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([g]) => g);
  const seen = (g: string) => own.some((x) => x.toLowerCase() === g.toLowerCase()) || t.genres.some((x) => x.toLowerCase() === g.toLowerCase());
  const extra = GENRES.filter((g) => !seen(g));
  return [...own, ...extra].slice(0, Math.max(12, Math.min(own.length, 24)));
}

type Props = { t: Title; titles: Title[]; nav: Nav; library: Library; rate?: boolean; onForget: () => void };

/** Карточка книги: оценка, даты, заметка и цитаты — сразу; название, жанр, метки, обложка — по карандашу. */
export default function Card({ t, titles, nav, library, rate = false, onForget }: Props) {
  const [note, setNote] = useState(t.note ?? '');
  const [edit, setEdit] = useState(false);
  const [picture, setPicture] = useState(false);
  // Только что дочитали: карточка сама просит оценку.
  const [asking, setAsking] = useState(rate && !t.rating);
  const ratingBox = useRef<HTMLElement>(null);
  const bookInput = useRef<HTMLInputElement>(null);
  const bookFile = library.files.find((f) => f.title === t.id);
  // Файла здесь нет, но он есть на другом устройстве.
  const remote = !bookFile ? library.elsewhere.find((f) => f.title === t.id) : undefined;
  const reading = library.readings.find((r) => r.title === t.id);
  const readable = t.format !== 'audio';
  const [quotes, setQuotes] = useState<Mark[]>([]);
  const [quotePic, setQuotePic] = useState<Mark | null>(null);
  const [confirmQuote, setConfirmQuote] = useState<string | null>(null);
  useEffect(() => {
    api
      .marks(t.id)
      .then((list) => {
        const found = list.filter((m) => m.kind === 'quote');
        // Цитаты — шрифтом читалки.
        if (found.length) addReadingFonts();
        setQuotes(found);
      })
      .catch(() => undefined);
  }, [t.id]);
  useEffect(() => {
    if (asking) ratingBox.current?.scrollIntoView({ block: 'nearest' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const removeQuote = async (m: Mark) => {
    if (confirmQuote !== m.id) return setConfirmQuote(m.id);
    setConfirmQuote(null);
    try {
      await api.markDelete(m.id);
      setQuotes((l) => l.filter((x) => x.id !== m.id));
    } catch (e) {
      nav.toast(message(e));
    }
  };

  const run = async (p: () => Promise<Title>) => {
    try {
      nav.update(await p());
    } catch (e) {
      nav.toast(message(e));
    }
  };
  const save = (patch: Partial<Title>) => run(() => api.save({ ...t, ...patch }));

  if (edit) return <Edit t={t} titles={titles} nav={nav} onClose={() => setEdit(false)} />;

  const finished = t.status === 'done' || t.status === 'dropped';
  const format = FORMATS.find(([k]) => k === (t.format ?? 'paper'))?.[1];

  return (
    <div className="stack">
      <Header
        onBack={nav.back}
        right={
          <span className="topbar-tools">
            <button type="button" className="icon-btn" aria-label="Поделиться карточкой" title="Поделиться карточкой" onClick={() => setPicture(true)}>
              <Icon name="share" />
            </button>
            <button type="button" className="icon-btn" aria-label="Изменить запись" title="Изменить запись" onClick={() => setEdit(true)}>
              <Icon name="pencil" />
            </button>
          </span>
        }
      />
      {picture && <CardPicture t={t} nav={nav} onClose={() => setPicture(false)} />}

      <div className="card-cols">
        <div className="card-top">
          <Cover t={t} size="hero" />
          <div className="hero-info">
            <h1 className="card-title">{t.title}</h1>
            {t.original && <p className="small muted">{t.original}</p>}
            {t.creators.length > 0 && <p className="muted">{t.creators.join(', ')}</p>}
            {metaLine(t) && <p className="small muted">{metaLine(t)}</p>}
            {t.tags.length > 0 && (
              <p className="tags">
                {t.tags.map((x) => (
                  <span key={x} className="tag">
                    {x}
                  </span>
                ))}
              </p>
            )}
          </div>

          <div className="stack card-acts">
            {readable && (
              <section className="read-box">
                {bookFile ? (
                  <button type="button" className="btn primary big" onClick={() => nav.read(bookFile.hash)}>
                    <Icon name="read" stroke={2} />
                    <span>{reading && reading.percent >= 0.5 && reading.percent < 99.5 ? `Продолжить · ${readPct(reading.percent)}` : 'Читать'}</span>
                  </button>
                ) : (
                  <button type="button" className="btn line big" onClick={() => bookInput.current?.click()}>
                    <Icon name="file" />
                    <span>Открыть файл книги</span>
                  </button>
                )}
                {reading && reading.percent >= 0.5 && (
                  <div className="read-progress">
                    <Bar pct={reading.percent} />
                    <span className="small muted">
                      Прочитано {readPct(reading.percent)}
                      {reading.minutes > 0 ? ` · ${readTime(reading.minutes)} за чтением` : ''}
                      {!bookFile && !remote ? ' · файл — на другом устройстве' : ''}
                    </span>
                  </div>
                )}
                {remote && (
                  <p className="small muted">
                    Файл «{remote.name || remote.format.toUpperCase()}» ({fileSize(remote.size)}) — на другом устройстве.{' '}
                    {remote.skipped ? (
                      <>
                        Он убран с этого устройства.{' '}
                        <button
                          type="button"
                          className="link-btn small"
                          onClick={async () => {
                            try {
                              await api.bookUnskip(remote.hash);
                              onForget();
                              nav.toast(library.filesSync ? 'Файл придёт при следующем обмене' : 'Файл придёт, когда включите «Файлы книг на всех устройствах» в настройках');
                            } catch (e) {
                              nav.toast(message(e));
                            }
                          }}
                        >
                          Вернуть
                        </button>
                      </>
                    ) : library.filesSync ? (
                      'Придёт сюда при следующем обмене по Wi-Fi или через облако.'
                    ) : (
                      'Чтобы он пришёл сюда, включите «Файлы книг на всех устройствах» в настройках — здесь и там, где файл.'
                    )}
                  </p>
                )}
                {!bookFile && !remote && <p className="small muted">EPUB, FB2 или PDF откроется в читалке «Полки».</p>}
                <input
                  ref={bookInput}
                  type="file"
                  accept={BOOK_ACCEPT}
                  hidden
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) nav.importBook(f, t.id);
                  }}
                />
              </section>
            )}

            <section className="stack-s">
              <h2 className="label">Статус</h2>
              <Seg cols small label="Статус" value={t.status} options={STATUS} onChange={(s) => run(() => api.setStatus(t.id, s))} />
              {t.status !== 'want' && (
                <div className="dates">
                  <label className="field">
                    <span>Начато</span>
                    <input type="date" value={t.started ?? ''} onChange={(e) => save({ started: e.target.value || undefined })} />
                  </label>
                  {finished && (
                    <label className="field">
                      <span>{t.status === 'dropped' ? 'Брошено' : 'Прочитано'}</span>
                      <input type="date" value={t.finished ?? ''} onChange={(e) => save({ finished: e.target.value || undefined })} />
                    </label>
                  )}
                </div>
              )}
            </section>

            {finished && (
              <section ref={ratingBox} className={'stack-s rate-box' + (asking ? ' ask' : '')}>
                <div className="sec-head">
                  <h2 className="label">{asking ? 'Прочитано. Какую оценку поставите?' : 'Оценка'}</h2>
                  {!asking && <span className="small muted3">от 1 до 10</span>}
                </div>
                <RatingPicker
                  value={t.rating}
                  onChange={(r) => {
                    setAsking(false);
                    save({ rating: r ?? undefined });
                  }}
                />
              </section>
            )}
          </div>
        </div>

        <div className="stack">
          <section className="stack-s">
            <h2 className="label">Заметка</h2>
            <textarea
              className="note"
              value={note}
              placeholder="Пара строк для себя"
              rows={4}
              maxLength={20000}
              onChange={(e) => setNote(e.target.value)}
              onBlur={() => note !== (t.note ?? '') && save({ note })}
            />
          </section>

          {quotes.length > 0 && (
            <section className="stack-s">
              <div className="sec-head">
                <h2 className="label">Цитаты</h2>
                <span className="small muted3 num">{quotes.length}</span>
              </div>
              <ul className="quotes">
                {quotes.map((m) => (
                  <li key={m.id} className="quote-row">
                    <p className="quote-text">«{m.text}»</p>
                    <div className="quote-meta">
                      <span className="small muted">
                        {readPct(m.percent)} · {dayMonth(isoDay(m.created))}
                      </span>
                      <span className="topbar-tools">
                        {bookFile?.hash === m.book && (
                          <button type="button" className="icon-btn" aria-label="Открыть в книге" onClick={() => nav.read(m.book, { chapter: m.chapter, offset: m.offset, len: m.end - m.offset })}>
                            <Icon name="read" size={18} />
                          </button>
                        )}
                        <button type="button" className="icon-btn" aria-label="Цитата картинкой" onClick={() => setQuotePic(m)}>
                          <Icon name="share" size={18} />
                        </button>
                        <button type="button" className={confirmQuote === m.id ? 'link-btn warn-text small' : 'icon-btn'} aria-label="Удалить цитату" onClick={() => removeQuote(m)}>
                          {confirmQuote === m.id ? 'Удалить?' : <Icon name="trash" size={18} />}
                        </button>
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {quotePic && <QuotePicture t={t} mark={quotePic} nav={nav} onClose={() => setQuotePic(null)} />}

          <section className="stack-s">
            <h2 className="label">О книге</h2>
            {t.about && <p>{t.about}</p>}
            <div>
              <Row label="Формат">{format}</Row>
              <Row label="Добавлено">{dayMonth(t.added)}</Row>
              {t.publisher && <Row label="Издательство">{t.publisher}</Row>}
              {t.isbn && <Row label="ISBN">{t.isbn}</Row>}
              {t.cover_source && <Row label="Обложка">{t.cover_source}</Row>}
              {bookFile && (
                <Row label="Файл книги">
                  <span className="file-row">
                    <span className="small">
                      {bookFile.name || bookFile.format.toUpperCase()} · {fileSize(bookFile.size)}
                    </span>
                    <button
                      type="button"
                      className="link-btn small"
                      onClick={async () => {
                        try {
                          await api.bookForget(bookFile.hash);
                          onForget();
                          nav.toast('Файл книги убран с этого устройства (на других он остался); место чтения сохранилось');
                        } catch (e) {
                          nav.toast(message(e));
                        }
                      }}
                    >
                      Убрать с устройства
                    </button>
                    <button type="button" className="link-btn small" onClick={() => bookInput.current?.click()}>
                      Другой файл
                    </button>
                  </span>
                </Row>
              )}
            </div>
          </section>

          <button type="button" className="btn line" onClick={() => setEdit(true)}>
            <Icon name="pencil" size={18} />
            <span>Изменить запись</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/** Правка записи: название, авторы, год, формат, страницы, жанр, метки, обложка — и удаление. */
function Edit({ t, titles, nav, onClose }: { t: Title; titles: Title[]; nav: Nav; onClose: () => void }) {
  const [draft, setDraft] = useState({
    title: t.title,
    creators: t.creators.join(', '),
    year: t.year ?? '',
    format: t.format ?? ('paper' as BookFormat),
    pages: t.pages ? String(t.pages) : '',
    minutes: t.minutes ? String(t.minutes) : '',
    genres: t.genres,
    tags: t.tags,
  });
  const [first] = useState(draft);
  const [busy, setBusy] = useState(false);
  // «Назад» с несохранёнными правками — сначала вопрос.
  const [leaving, setLeaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const knownTags = useMemo(() => [...new Set(titles.flatMap((x) => x.tags))].sort((a, b) => a.localeCompare(b)), [titles]);
  const knownGenres = useMemo(() => genresFor(t, titles), [t, titles]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(first);
  const set = (patch: Partial<typeof draft>) => {
    setLeaving(false);
    setDraft((d) => ({ ...d, ...patch }));
  };

  useLayoutEffect(() => {
    document.querySelector('.main')?.scrollTo(0, 0);
    return () => document.querySelector('.main')?.scrollTo(0, 0);
  }, []);

  /** Записать правки; `false` — не вышло (сообщение уже показано). */
  const save = async (): Promise<boolean> => {
    if (!dirty) return true;
    if (!draft.title.trim()) {
      nav.toast('Нужно название');
      return false;
    }
    const n = (x: string) => (Number(x) > 0 ? Math.round(Number(x)) : undefined);
    setBusy(true);
    try {
      nav.update(
        await api.save({
          ...t,
          title: draft.title,
          creators: draft.creators.split(',').map((x) => x.trim()).filter(Boolean),
          year: draft.year.trim() || undefined,
          format: draft.format,
          pages: n(draft.pages),
          minutes: n(draft.minutes),
          genres: draft.genres.slice(0, 10),
          tags: draft.tags,
        }),
      );
      return true;
    } catch (e) {
      nav.toast(message(e));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const photo = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true);
    try {
      nav.update(await api.setCoverPhoto(t.id, await photoToDataUrl(f)));
      nav.toast('Обложка заменена своим фото');
    } catch (e) {
      nav.toast(message(e));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    try {
      await api.remove(t.id);
      nav.removed(t.id);
      nav.toast(`«${t.title}» удалено`);
      nav.back();
    } catch (e) {
      nav.toast(message(e));
    }
  };

  return (
    <div className="stack">
      <Header title="Изменить запись" backLabel="Назад к карточке" onBack={() => (dirty && !leaving ? setLeaving(true) : onClose())} />
      <div className="stack card-edit">
        <div className="card-top">
          <Cover t={t} size="hero" />
          <div className="hero-info">
            <button type="button" className="btn soft" disabled={busy} onClick={() => save().then((ok) => ok && nav.go({ name: 'add', replace: t.id }))}>
              <Icon name="search" />
              <span>Другая обложка</span>
            </button>
            <button type="button" className="btn soft" disabled={busy} onClick={() => file.current?.click()}>
              <Icon name="camera" />
              <span>Своё фото</span>
            </button>
            <input ref={file} type="file" accept="image/*" hidden onChange={(e) => photo(e.target.files?.[0])} />
          </div>

          <div className="stack card-acts">
            <form
              id="card-form"
              className="stack-s"
              onSubmit={(e) => {
                e.preventDefault();
                save().then((ok) => ok && onClose());
              }}
            >
              <label className="field">
                <span>Название</span>
                <input value={draft.title} onChange={(e) => set({ title: e.target.value })} required maxLength={300} />
              </label>
              <label className="field">
                <span>Авторы, через запятую</span>
                <input value={draft.creators} onChange={(e) => set({ creators: e.target.value })} />
              </label>
              <div className="two">
                <label className="field">
                  <span>Год</span>
                  <input value={draft.year} onChange={(e) => set({ year: e.target.value })} inputMode="numeric" maxLength={9} />
                </label>
                {draft.format === 'audio' ? (
                  <label className="field">
                    <span>Длительность, мин</span>
                    <input value={draft.minutes} onChange={(e) => set({ minutes: e.target.value.replace(/\D/g, '') })} inputMode="numeric" maxLength={6} />
                  </label>
                ) : (
                  <label className="field">
                    <span>Страниц</span>
                    <input value={draft.pages} onChange={(e) => set({ pages: e.target.value.replace(/\D/g, '') })} inputMode="numeric" maxLength={6} />
                  </label>
                )}
              </div>
            </form>

            <section className="stack-s">
              <h2 className="label">Формат</h2>
              <Seg cols small label="Формат" value={draft.format} options={FORMATS} onChange={(format) => set({ format })} />
            </section>

            <section className="stack-s">
              <h2 className="label">Жанр</h2>
              <TagPicker value={draft.genres} known={knownGenres} onChange={(genres) => set({ genres })} placeholder="+ жанр" addLabel="Новый жанр" />
            </section>

            <section className="stack-s">
              <h2 className="label">Метки</h2>
              <TagPicker value={draft.tags} known={knownTags} onChange={(tags) => set({ tags })} />
            </section>

            <div className="danger">
              {confirmDelete ? (
                <>
                  <button type="button" className="btn warn" onClick={remove}>
                    Точно удалить
                  </button>
                  <button type="button" className="btn line" onClick={() => setConfirmDelete(false)}>
                    Оставить
                  </button>
                </>
              ) : (
                <button type="button" className="link-btn warn-text" onClick={() => setConfirmDelete(true)}>
                  <Icon name="trash" size={18} />
                  <span>Удалить запись</span>
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="save-bar">
          {leaving && (
            <p className="leave" role="alert">
              Правки не сохранены.{' '}
              <button type="button" className="link-btn inline" onClick={onClose}>
                Выйти без сохранения
              </button>
            </p>
          )}
          <button type="submit" form="card-form" className="btn primary big" disabled={busy || !dirty}>
            {busy ? 'Сохраняю…' : 'Сохранить'}
          </button>
        </div>
      </div>
    </div>
  );
}
