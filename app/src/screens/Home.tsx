import { useEffect, useRef, useState } from 'react';
import type { Library, Nav } from '../App';
import { api, message, type Goal, type Title } from '../api';
import { dayShort, monthTitle, plural } from '../format';
import { stored } from '@primus-fixer/kit/ui';
import { haystack, textMatches } from '../translit';
import { Bar, Cover, Icon, shortBy } from '../ui';
import { readPct } from './Card';

/** Подпись в списках: «Стругацкие», у аудиокниги — «Харари · аудио»; без автора — год. */
export function subLine(t: Title): string {
  return [shortBy(t) || t.year, t.format === 'audio' && 'аудио'].filter(Boolean).join(' · ');
}

/** Порядок полки: по автору, жанру, году выхода или оценке; без выбора — по дате чтения. Метка оставляет только записи с ней. */
export type Order = 'author' | 'genre' | 'year' | 'rating';
export type ShelfSort = { order: Order | null; tag: string | null };

export const ORDERS: [Order, string, string][] = [
  ['author', 'Автор', 'по автору'],
  ['genre', 'Жанр', 'по жанру'],
  ['year', 'Год выхода', 'по году выхода'],
  ['rating', 'Оценка', 'по оценке'],
];

/** Последний выбор порядка и метки на этом устройстве. */
export function readSort(): ShelfSort {
  const o = stored('polka.order', '');
  return { order: ORDERS.some(([k]) => k === o) ? (o as Order) : null, tag: stored('polka.tag', '') || null };
}

/** Поиск по полке: каждое слово запроса — в названии, авторе, метках или заметке; с транслитом. */
export function matches(t: Title, query: string): boolean {
  if (!query.trim()) return true;
  return textMatches(haystack([t.title, t.original ?? '', ...t.creators, ...t.tags, t.note ?? ''].join('\n')), query);
}

const collator = new Intl.Collator('ru', { sensitivity: 'base', numeric: true });
/** Фамилия первого автора: «Аркадий Стругацкий» → «Стругацкий». */
const surname = (t: Title) => (t.creators[0] ?? '').trim().split(/\s+/).pop() ?? '';
const yearNo = (t: Title) => Number(/\d{4}/.exec(t.year ?? '')?.[0] ?? 0);

/** Записи в выбранном порядке; у кого нет автора, жанра, года или оценки — в конце. */
export function ordered(list: Title[], order: Order): Title[] {
  const byTitle = (a: Title, b: Title) => collator.compare(a.title, b.title);
  const text = (key: (t: Title) => string) => (a: Title, b: Title) => {
    const [x, y] = [key(a), key(b)];
    if (!x !== !y) return x ? -1 : 1;
    return collator.compare(x, y) || byTitle(a, b);
  };
  const cmp =
    order === 'author'
      ? text(surname)
      : order === 'genre'
        ? text((t) => t.genres[0] ?? '')
        : order === 'rating'
          ? // С равной оценкой — недавно прочитанные раньше.
            (a: Title, b: Title) => (b.rating ?? 0) - (a.rating ?? 0) || (b.finished ?? b.added).localeCompare(a.finished ?? a.added)
          : (a: Title, b: Title) => {
              const [x, y] = [yearNo(a), yearNo(b)];
              if (!x !== !y) return x ? -1 : 1;
              return y - x || byTitle(a, b);
            };
  return [...list].sort(cmp);
}

/** Подпись под обложкой в выбранном порядке: автор, жанр или год. */
function orderLine(t: Title, order: Order): string {
  if (order === 'author') return shortBy(t) || 'автор не указан';
  if (order === 'rating') return shortBy(t) || (t.rating ? '' : 'без оценки');
  if (order === 'genre') return t.genres[0] || 'жанр не указан';
  return t.year || 'год не указан';
}

type Props = {
  titles: Title[];
  nav: Nav;
  view: 'shelf' | 'feed';
  setView: (v: 'shelf' | 'feed') => void;
  goal: Goal;
  year: number;
  /** Поиск по полке; null — поле убрано. */
  query: string | null;
  setQuery: (q: string | null) => void;
  sort: ShelfSort;
  setSort: (s: ShelfSort) => void;
  /** Раскрыты ли порядок и метки. */
  sorting: boolean;
  setSorting: (on: boolean) => void;
  library: Library;
};

export default function Home({ titles, nav, view, setView, goal, year, query, setQuery, sort, setSort, sorting, setSorting, library }: Props) {
  const [busy, setBusy] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const searching = query !== null;
  // Курсор — в поле, только когда поиск открыли сейчас, а не при возврате из карточки.
  const wasSearching = useRef(searching);
  useEffect(() => {
    if (searching && !wasSearching.current) input.current?.focus({ preventScroll: true });
    wasSearching.current = searching;
  }, [searching]);

  // Метки с полки — чаще встречающиеся первыми.
  const tagCount = new Map<string, number>();
  for (const t of titles) if (t.status !== 'want') for (const x of t.tags) tagCount.set(x, (tagCount.get(x) ?? 0) + 1);
  const tags = [...tagCount.keys()].sort((a, b) => (tagCount.get(b) ?? 0) - (tagCount.get(a) ?? 0) || collator.compare(a, b));
  // Запомненной метки на полке уже нет — не отбираем по ней.
  const tag = sort.tag && tagCount.has(sort.tag) ? sort.tag : null;
  const order = sort.order;
  const q = query?.trim() ?? '';
  const narrowed = q !== '' || tag !== null;

  const pass = (t: Title) => (!tag || t.tags.includes(tag)) && (!q || matches(t, q));
  const now = titles.filter((t) => t.status === 'doing' && pass(t)).sort((a, b) => (b.started ?? '').localeCompare(a.started ?? ''));
  const byDate = titles
    .filter((t) => (t.status === 'done' || (view === 'feed' && t.status === 'dropped')) && pass(t))
    .sort((a, b) => (b.finished ?? b.added).localeCompare(a.finished ?? a.added));
  const finished = order ? ordered(byDate, order) : byDate;
  // Поиск находит и то, что в списке «Хочу».
  const wanted = q ? titles.filter((t) => t.status === 'want' && pass(t)).sort((a, b) => b.added.localeCompare(a.added)) : [];
  const orderLabel = ORDERS.find(([k]) => k === order)?.[2];
  const booksThisYear = titles.filter((t) => t.status === 'done' && t.finished?.startsWith(String(year))).length;
  const open = (t: Title) => nav.go({ name: 'card', id: t.id });

  const quick = async (t: Title) => {
    setBusy(t.id);
    try {
      nav.update(await api.setStatus(t.id, 'done'));
      // Оценку карточка просит на месте: сообщение поверх, даже прежнее, закрыло бы кнопки.
      nav.toast('');
      nav.go({ name: 'card', id: t.id, rate: true });
    } catch (e) {
      nav.toast(message(e));
    } finally {
      setBusy(null);
    }
  };

  const groups: { key: string; title: string; rows: Title[] }[] = [];
  if (order) groups.push({ key: 'all', title: 'Прочитано', rows: finished });
  else for (const t of finished) {
    const d = t.finished ?? t.added;
    const key = d.slice(0, 7);
    const g = groups.find((x) => x.key === key);
    if (g) g.rows.push(t);
    else groups.push({ key, title: monthTitle(d, year), rows: [t] });
  }
  const summary = (rows: Title[]) => plural(rows.length, 'книга', 'книги', 'книг');

  const empty = titles.length === 0;
  const pick = (next: ShelfSort) => setSort(next);

  return (
    <div className="stack">
      {!empty && (
        <div className="shelf-top">
          <h1 className="screen-title">Полка</h1>
          <span className="shelf-tools">
            <span className="seg" role="group" aria-label="Вид">
              <button type="button" className={`icon-seg${view === 'shelf' ? ' on' : ''}`} aria-pressed={view === 'shelf'} aria-label="Обложками" title="Обложками" onClick={() => setView('shelf')}>
                <Icon name="grid" />
              </button>
              <button type="button" className={`icon-seg${view === 'feed' ? ' on' : ''}`} aria-pressed={view === 'feed'} aria-label="Лентой по датам" title="Лентой по датам" onClick={() => setView('feed')}>
                <Icon name="list" />
              </button>
            </span>
            <button
              type="button"
              className={'tool' + (searching ? ' on' : '')}
              aria-label={searching ? 'Убрать поиск' : 'Поиск по полке'}
              aria-expanded={searching}
              onClick={() => setQuery(searching ? null : '')}
            >
              <Icon name="search" />
            </button>
            <button
              type="button"
              className={'tool' + (sorting || order || tag ? ' on' : '')}
              aria-label="Порядок и метки"
              aria-expanded={sorting}
              onClick={() => setSorting(!sorting)}
            >
              <Icon name="sort" />
            </button>
          </span>
        </div>
      )}

      <div className={'slide' + (searching ? ' open' : '')} inert={!searching}>
        <div>
          <label className="search-field">
            <Icon name="search" />
            <input
              ref={input}
              type="search"
              enterKeyHint="search"
              placeholder="Название, автор, метка или заметка"
              aria-label="Поиск по полке"
              value={query ?? ''}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && setQuery(null)}
            />
            {q && (
              <button type="button" className="clear" aria-label="Очистить поиск" onClick={() => (setQuery(''), input.current?.focus())}>
                <Icon name="x" size={18} />
              </button>
            )}
          </label>
        </div>
      </div>

      <div className={'slide' + (sorting ? ' open' : '')} inert={!sorting}>
        <div>
          <div className="sort-panel">
            <section className="stack-s" role="group" aria-label="Порядок">
              <h2 className="label">Порядок</h2>
              <div className="chips">
                <button type="button" className={'chip' + (order ? '' : ' sel')} aria-pressed={!order} onClick={() => pick({ order: null, tag })}>
                  Дата чтения
                </button>
                {ORDERS.map(([k, label]) => (
                  <button key={k} type="button" className={'chip' + (order === k ? ' sel' : '')} aria-pressed={order === k} onClick={() => pick({ order: k, tag })}>
                    {label}
                  </button>
                ))}
              </div>
            </section>
            <section className="stack-s" role="group" aria-label="Показать только">
              <h2 className="label">Показать только</h2>
              {tags.length ? (
                <div className="chips">
                  {tags.map((x) => (
                    <button key={x} type="button" className={'chip' + (tag === x ? ' sel' : '')} aria-pressed={tag === x} onClick={() => pick({ order, tag: tag === x ? null : x })}>
                      {x}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="small muted">Здесь появятся ваши метки, когда вы добавите их в книги.</p>
              )}
            </section>
          </div>
        </div>
      </div>

      {!sorting && tag && (
        <p className="small muted only-tag">
          Только с меткой «{tag}» ·{' '}
          <button type="button" className="link-btn" onClick={() => pick({ order, tag: null })}>
            снять
          </button>
        </p>
      )}

      {empty && (
        <section className="empty">
          <span className="empty-icon" aria-hidden="true">
            <Icon name="shelf" size={34} />
          </span>
          <h1 className="screen-title">Полка пока пустая</h1>
          <p className="muted">Добавьте книгу: найдите по названию, отсканируйте штрихкод или вставьте ссылку на страницу книги — обложка подтянется сама. А файл EPUB, FB2 или PDF откроется в читалке.</p>
          <button type="button" className="btn primary" onClick={() => nav.go({ name: 'add' })}>
            <Icon name="plus" stroke={2} />
            <span>Добавить</span>
          </button>
        </section>
      )}

      {now.length > 0 && (
        <section>
          <h2 className="sec">Сейчас</h2>
          <div className="now">
            {now.map((t) => {
              const book = library.files.find((f) => f.title === t.id);
              const reading = library.readings.find((r) => r.title === t.id && r.percent >= 0.5);
              const line = [shortBy(t), reading ? `прочитано ${readPct(reading.percent)}` : t.started && `с ${dayShort(t.started)}`].filter(Boolean).join(' · ');
              return (
                <div key={t.id} className="now-row">
                  <button type="button" className="now-open" onClick={() => open(t)}>
                    <Cover t={t} size="mini" />
                    <span className="lines">
                      <span className="title">{t.title}</span>
                      <span className="sub">{line}</span>
                      {reading && <Bar pct={reading.percent} />}
                    </span>
                  </button>
                  {book ? (
                    <button type="button" className="btn line small" style={{ color: 'var(--own)' }} aria-label={`Читать: ${t.title}`} onClick={() => nav.read(book.hash)}>
                      Читать
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn line small"
                      style={{ color: 'var(--own)' }}
                      disabled={busy === t.id}
                      aria-label={`Отметить как прочитанную: ${t.title}`}
                      onClick={() => quick(t)}
                    >
                      Прочитано
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {view === 'shelf' && goal.books && !narrowed && !empty ? (
        <button type="button" className="goal-line" onClick={() => nav.go({ name: 'stats' })}>
          <span className="goal-text">
            <span>Цель на {year} год</span>
            <span className="num ink">
              {booksThisYear} из {plural(goal.books, 'книги', 'книг', 'книг')}
            </span>
          </span>
          <Bar pct={(booksThisYear / goal.books) * 100} thick />
        </button>
      ) : null}

      {view === 'shelf' && finished.length > 0 && (
        <section>
          <div className="sec-head">
            <h2 className="sec">Прочитано</h2>
            <span className="small muted3">{orderLabel ?? 'сначала новые'}</span>
          </div>
          <div className="shelf">
            {finished.map((t) => (
              <button key={t.id} type="button" className="shelf-item" onClick={() => open(t)}>
                <Cover t={t} badge />
                <span className="lines">
                  <span className="title">{t.title}</span>
                  <span className="sub small">{order ? orderLine(t, order) : shortBy(t) || (t.finished ? dayShort(t.finished) : '')}</span>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {view === 'feed' &&
        groups.map((g) => (
          <section key={g.key}>
            <div className="sec-head">
              <h2 className="sec">{g.title}</h2>
              <span className="small muted">{orderLabel ?? summary(g.rows)}</span>
            </div>
            <div className="rows">
              {g.rows.map((t) => (
                <button key={t.id} type="button" className="feed-row" onClick={() => open(t)}>
                  <Cover t={t} size="mini" />
                  <span className="lines">
                    <span className="title">{t.title}</span>
                    <span className="sub">{[subLine(t), t.status === 'dropped' && 'брошено'].filter(Boolean).join(' · ')}</span>
                    {t.tags.length > 0 && (
                      <span className="tags">
                        {t.tags.map((x) => (
                          <span key={x} className="tag">
                            {x}
                          </span>
                        ))}
                      </span>
                    )}
                  </span>
                  <span className="right">
                    {t.rating ? <span className="num rating">{t.rating}</span> : null}
                    <span className="small muted">{t.finished ? dayShort(t.finished) : ''}</span>
                  </span>
                </button>
              ))}
            </div>
          </section>
        ))}

      {wanted.length > 0 && (
        <section>
          <div className="sec-head">
            <h2 className="sec">В «Хочу»</h2>
            <span className="small muted3">{plural(wanted.length, 'книга', 'книги', 'книг')}</span>
          </div>
          <div className="rows">
            {wanted.map((t) => (
              <button key={t.id} type="button" className="feed-row" onClick={() => open(t)}>
                <Cover t={t} size="mini" />
                <span className="lines">
                  <span className="title">{t.title}</span>
                  <span className="sub">{subLine(t)}</span>
                </span>
                <span className="right">
                  <span className="small muted">добавлено {dayShort(t.added)}</span>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {!empty && finished.length === 0 && now.length === 0 && wanted.length === 0 && narrowed && (
        <div className="stack-s">
          <p className="muted">{q ? `Ничего не нашлось по «${q}»${tag ? ` с меткой «${tag}»` : ''}.` : `Книг с меткой «${tag}» здесь нет.`}</p>
          <div className="key-actions">
            {q && (
              <button type="button" className="btn line small" onClick={() => setQuery('')}>
                Очистить поиск
              </button>
            )}
            {tag && (
              <button type="button" className="btn line small" onClick={() => pick({ order, tag: null })}>
                Снять метку
              </button>
            )}
          </div>
        </div>
      )}
      {!empty && finished.length === 0 && now.length === 0 && !narrowed && <p className="muted">Здесь пока пусто — всё в списке «Хочу».</p>}
    </div>
  );
}
