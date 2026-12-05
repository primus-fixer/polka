import { useEffect, useMemo, useRef, useState } from 'react';
import type { Nav } from '../App';
import { api, isMobileApp, message, photoToDataUrl, scanIsbn, type BookFormat, type Candidate, type CoverOption, type Found, type Status, type Title } from '../api';
import { plural, todayIso } from '../format';
import { parseShared } from '../share';
import { sameTitle } from '../translit';
import { Cover, Header, Icon, RatingPicker, Seg, TagPicker, palette } from '../ui';
import { BOOK_ACCEPT, FORMATS, STATUS } from './Card';

const coverLabel = (o: CoverOption) => [o.source, o.edition].filter(Boolean).join(' · ');

/** Уже на полке: то же название без регистра, «ё», знаков — и как бы ни было набрано, кириллицей или латиницей. */
export function onShelf(titles: Title[], c: Pick<Candidate, 'title' | 'original'>): Title | undefined {
  const names = [c.title, c.original].filter((x): x is string => !!x);
  return titles.find((t) => [t.title, t.original].some((x) => !!x && names.some((n) => sameTitle(x, n))));
}

export default function Add({ titles, nav, replace, shared }: { titles: Title[]; nav: Nav; replace?: Title; shared?: string }) {
  const [query, setQuery] = useState(replace ? [replace.title, replace.creators[0]].filter(Boolean).join(' ') : '');
  const [found, setFound] = useState<Found | null>(null);
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<'search' | 'link'>('search');
  const [url, setUrl] = useState('');
  const [pick, setPick] = useState<Candidate | null>(null);
  const [manual, setManual] = useState(false);
  const bookInput = useRef<HTMLInputElement>(null);

  const search = async (q = query) => {
    if (q.trim().length < 2) return;
    setBusy(true);
    setFound(null);
    try {
      setFound(await api.search(q));
    } catch (e) {
      nav.toast(message(e));
    } finally {
      setBusy(false);
    }
  };

  // Смена обложки: сразу ищем ту же книгу. «Поделиться»: сразу берём ссылку или ищем по названию;
  // ссылку на кино не открываем — название остаётся в поиске (вдруг нужна книга, по которой снят фильм).
  useEffect(() => {
    if (replace) search();
    if (shared) {
      const s = parseShared(shared);
      if (s.film) {
        setQuery(s.title);
        nav.toast('Это ссылка на кино, а в «Полке» — только книги');
      } else if (s.url) {
        setMode('link');
        setUrl(s.url);
        byLink(s.url, s.title);
      } else if (s.title) {
        setQuery(s.title);
        search(s.title);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const choose = async (c: Candidate) => {
    setBusy(true);
    try {
      setPick(await api.details(c));
    } catch (e) {
      nav.toast(message(e));
      setPick(c);
    } finally {
      setBusy(false);
    }
  };

  const scan = async () => {
    try {
      const code = await scanIsbn();
      setQuery(code);
      await search(code);
    } catch (e) {
      nav.toast(message(e));
    }
  };

  /** По ссылке; не открылась, а название известно (из «Поделиться») — ищем по нему в каталогах. */
  const byLink = async (u = url, fallback = '') => {
    setBusy(true);
    try {
      setPick(await api.fromLink(u));
      setBusy(false);
    } catch (e) {
      setBusy(false);
      if (fallback) {
        nav.toast(`${message(e)}. Ищу по названию «${fallback}»`);
        setMode('search');
        setQuery(fallback);
        await search(fallback);
      } else {
        nav.toast(message(e));
      }
    }
  };

  const startManual = () => {
    setManual(true);
    setPick({ title: query.trim(), creators: [], genres: [], covers: [], sources: [], refs: [] });
  };

  if (pick)
    return (
      <Pick
        candidate={pick}
        manual={manual}
        titles={titles}
        nav={nav}
        replace={replace}
        // Из «Поделиться» обычно добавляют на потом.
        status0={shared ? 'want' : 'done'}
        onBack={() => {
          setPick(null);
          setManual(false);
        }}
      />
    );

  return (
    <div className="stack">
      <Header title={replace ? 'Другая обложка' : 'Добавить книгу'} onBack={nav.back} backLabel="Закрыть" />

      {mode === 'search' ? (
        <form
          className="search"
          onSubmit={(e) => {
            e.preventDefault();
            search();
          }}
        >
          <Icon name="search" style={{ color: 'var(--ink2)', flex: 'none' }} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Название, автор или ISBN"
            aria-label="Поиск"
            enterKeyHint="search"
            autoFocus={!replace && !isMobileApp}
          />
          <button type="submit" className="btn primary small" disabled={busy || query.trim().length < 2}>
            Найти
          </button>
        </form>
      ) : (
        <form
          className="search"
          onSubmit={(e) => {
            e.preventDefault();
            byLink(url);
          }}
        >
          <Icon name="link" style={{ color: 'var(--ink2)', flex: 'none' }} />
          <input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://… страница книги" aria-label="Ссылка на страницу" />
          <button type="submit" className="btn primary small" disabled={busy || !url.trim()}>
            Взять
          </button>
        </form>
      )}

      {!replace && (
        <div className="methods">
          {isMobileApp && (
            <button type="button" onClick={scan}>
              <Icon name="barcode" />
              <span>Штрихкод</span>
            </button>
          )}
          <button type="button" onClick={() => setMode(mode === 'link' ? 'search' : 'link')}>
            <Icon name={mode === 'link' ? 'search' : 'link'} />
            <span>{mode === 'link' ? 'Поиск' : 'Ссылка'}</span>
          </button>
          <button type="button" onClick={startManual}>
            <Icon name="pencil" />
            <span>Вручную</span>
          </button>
          <button type="button" onClick={() => bookInput.current?.click()}>
            <Icon name="file" />
            <span>Файл книги</span>
          </button>
          <input
            ref={bookInput}
            type="file"
            accept={BOOK_ACCEPT}
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) nav.importBook(f);
            }}
          />
        </div>
      )}

      {busy && <p className="muted">{mode === 'link' ? 'Открываю страницу…' : 'Ищу в каталогах…'}</p>}

      {found && (
        <section>
          <h2 className="sec">{found.results.length ? 'Нашлось' : 'Ничего не нашлось'}</h2>
          {found.results.map((c, i) => (
            <button key={`${c.title}-${i}`} type="button" className="result-row" onClick={() => choose(c)} disabled={busy}>
              <Cover t={{ title: c.title, creators: c.creators }} size="mini" src={c.covers[0]?.url ?? null} />
              <span className="lines">
                <span className="title wrap">{c.title}</span>
                <span className="sub">{[c.creators.slice(0, 2).join(', '), c.year].filter(Boolean).join(' · ')}</span>
                <span className="small muted3">
                  {[c.covers.length ? plural(c.covers.length, 'обложка', 'обложки', 'обложек') : 'без обложки', c.sources.join(', ')].join(' · ')}
                </span>
                {onShelf(titles, c) && <span className="small warn-text">уже на полке</span>}
              </span>
              <Icon name="right" size={18} stroke={2} style={{ color: 'var(--ink3)' }} />
            </button>
          ))}
          {found.failed.length > 0 && <p className="small warn-text">{found.failed.map((f) => (f.message.startsWith(f.source) ? f.message : `${f.source}: ${f.message}`)).join(' · ')}</p>}
          <p className="small muted foot-note">Ищем сразу в Open Library, Google Books и FantLab. Не нашлось — добавьте по ссылке или вручную.</p>
        </section>
      )}
    </div>
  );
}

type PickProps = { candidate: Candidate; manual: boolean; titles: Title[]; nav: Nav; replace?: Title; status0?: Status; onBack: () => void };

function Pick({ candidate, manual, titles, nav, replace, status0 = 'done', onBack }: PickProps) {
  const [c, setC] = useState(candidate);
  const [broken, setBroken] = useState<string[]>([]);
  const options = c.covers.filter((o) => !broken.includes(o.url));
  const [sel, setSel] = useState<string | 'photo' | null>(candidate.covers[0]?.url ?? null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>(status0);
  const [date, setDate] = useState(todayIso());
  const [rating, setRating] = useState<number | null>(null);
  const [format, setFormat] = useState<BookFormat>('paper');
  const [tags, setTags] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const knownTags = useMemo(() => [...new Set(titles.flatMap((x) => x.tags))].sort((a, b) => a.localeCompare(b)), [titles]);
  const chosen = options.find((o) => o.url === sel) ?? null;
  // Выбранная обложка не загрузилась — берём следующую.
  useEffect(() => {
    if (sel && sel !== 'photo' && !options.some((o) => o.url === sel)) setSel(options[0]?.url ?? null);
  }, [sel, options]);

  const takePhoto = async (f: File | undefined) => {
    if (!f) return;
    try {
      setPhoto(await photoToDataUrl(f));
      setSel('photo');
    } catch (e) {
      nav.toast(message(e));
    }
  };

  const save = async () => {
    if (!c.title.trim()) return nav.toast('Нужно название');
    setBusy(true);
    try {
      if (replace) {
        let t: Title | null = null;
        if (sel === 'photo' && photo) t = await api.setCoverPhoto(replace.id, photo);
        else if (chosen) t = await api.setCoverUrl(replace.id, chosen.url, coverLabel(chosen));
        if (t) nav.update(t);
        nav.toast('Обложка заменена');
        nav.back();
        return;
      }
      let t = await api.add(
        c,
        sel !== 'photo' && chosen ? chosen.url : null,
        sel !== 'photo' && chosen ? coverLabel(chosen) : null,
        { status, date, rating: status === 'done' || status === 'dropped' ? rating : null, format, tags },
      );
      if (sel === 'photo' && photo) t = await api.setCoverPhoto(t.id, photo);
      nav.update(t);
      const lost = sel !== 'photo' && chosen && !t.cover;
      nav.toast(lost ? `«${t.title}» — на полке, но обложка не скачалась. Выберите другую в карточке` : `«${t.title}» — на полке`);
      nav.go({ name: 'card', id: t.id });
    } catch (e) {
      nav.toast(message(e));
    } finally {
      setBusy(false);
    }
  };

  const [bg, fg] = palette(c.title || 'Полка');
  const dateLabel = status === 'want' ? 'Добавлено' : status === 'doing' ? 'Начато' : status === 'dropped' ? 'Брошено' : 'Прочитано';

  return (
    <div className="stack pick">
      <Header title={replace ? 'Выбор обложки' : c.title || 'Новая книга'} onBack={onBack} backLabel="Назад к поиску" />

      {!replace && onShelf(titles, c) && <p className="small warn-text">Такая книга уже есть на полке — сохранится ещё одна.</p>}

      {manual ? (
        <div className="edit-box">
          <label className="field">
            <span>Название</span>
            <input value={c.title} onChange={(e) => setC({ ...c, title: e.target.value })} maxLength={300} required />
          </label>
          <label className="field">
            <span>Авторы, через запятую</span>
            <input value={c.creators.join(', ')} onChange={(e) => setC({ ...c, creators: e.target.value.split(',').map((x) => x.trimStart()) })} />
          </label>
          <label className="field">
            <span>Год</span>
            <input value={c.year ?? ''} onChange={(e) => setC({ ...c, year: e.target.value })} inputMode="numeric" maxLength={9} />
          </label>
        </div>
      ) : (
        <p className="small muted">{[c.creators.join(', '), c.year, c.sources.join(', ')].filter(Boolean).join(' · ')}</p>
      )}

      <section className="stack-s">
        <div className="sec-head">
          <h2 className="sec">Обложка</h2>
          <span className="small muted">{options.length ? plural(options.length, 'вариант', 'варианта', 'вариантов') : 'вариантов нет'}</span>
        </div>
        <div className="strip">
          {options.map((o) => (
            <button key={o.url} type="button" className={`pick-tile${sel === o.url ? ' sel' : ''}`} aria-pressed={sel === o.url} aria-label={`Обложка: ${coverLabel(o)}`} onClick={() => setSel(o.url)}>
              <span className="cover pick">
                <img src={o.url} alt="" referrerPolicy="no-referrer" onError={() => setBroken((b) => [...b, o.url])} />
                {sel === o.url && (
                  <span className="tick">
                    <Icon name="check" size={14} stroke={2.5} />
                  </span>
                )}
              </span>
              <span className="cap">{o.edition || o.source}</span>
              <span className="cap muted3">{o.edition ? o.source : ''}</span>
            </button>
          ))}
          {photo && (
            <button type="button" className={`pick-tile${sel === 'photo' ? ' sel' : ''}`} aria-pressed={sel === 'photo'} onClick={() => setSel('photo')}>
              <span className="cover pick">
                <img src={photo} alt="" />
              </span>
              <span className="cap">Своё фото</span>
            </button>
          )}
          {!options.length && !photo && (
            <span className="cover pick ph" style={{ background: bg, color: fg }}>
              <span className="ph-line" />
              <span className="ph-title">{c.title || 'Без названия'}</span>
              <span className="ph-by">обложка из названия</span>
            </span>
          )}
        </div>
        <div className="two">
          <button type="button" className="btn soft" onClick={() => file.current?.click()}>
            <Icon name="camera" />
            <span>Своё фото</span>
          </button>
          <button type="button" className="btn soft" onClick={() => setSel(null)} aria-pressed={sel === null}>
            <span>Без обложки</span>
          </button>
          <input ref={file} type="file" accept="image/*" capture={isMobileApp ? 'environment' : undefined} hidden onChange={(e) => takePhoto(e.target.files?.[0])} />
        </div>
      </section>

      {!replace && (
        <>
          <section className="stack-s">
            <h2 className="label">Статус</h2>
            <Seg cols small label="Статус" value={status} options={STATUS} onChange={setStatus} />
            <label className="field row-field">
              <span>{dateLabel}</span>
              <input type="date" value={date} max={todayIso()} onChange={(e) => setDate(e.target.value || todayIso())} />
            </label>
          </section>

          {(status === 'done' || status === 'dropped') && (
            <section className="stack-s">
              <div className="sec-head">
                <h2 className="label">Оценка</h2>
                <span className="small muted3">от 1 до 10</span>
              </div>
              <RatingPicker value={rating} onChange={setRating} />
            </section>
          )}

          <section className="stack-s">
            <h2 className="label">Формат</h2>
            <Seg cols small label="Формат" value={format} options={FORMATS} onChange={setFormat} />
          </section>

          <section className="stack-s">
            <h2 className="label">Метки</h2>
            <TagPicker value={tags} known={knownTags} onChange={setTags} />
          </section>
        </>
      )}

      <div className="save-bar">
        <button type="button" className="btn primary big" disabled={busy} onClick={save}>
          {busy ? 'Сохраняю…' : replace ? 'Сохранить обложку' : 'Сохранить на полку'}
        </button>
      </div>
    </div>
  );
}
