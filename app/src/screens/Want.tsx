import { useState } from 'react';
import type { Nav } from '../App';
import { api, message, type Title } from '../api';
import { dayShort, plural } from '../format';
import { Cover } from '../ui';
import { subLine } from './Home';

export default function Want({ titles, nav }: { titles: Title[]; nav: Nav }) {
  const [busy, setBusy] = useState<string | null>(null);
  const list = titles.filter((t) => t.status === 'want').sort((a, b) => b.added.localeCompare(a.added));

  const start = async (t: Title) => {
    setBusy(t.id);
    try {
      nav.update(await api.setStatus(t.id, 'doing'));
      nav.toast(`«${t.title}» — читаю`);
    } catch (e) {
      nav.toast(message(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="stack">
      <div>
        <h1 className="screen-title">Хочу</h1>
        <p className="small muted">{list.length === 0 ? 'Список пуст — сюда попадают книги, которые хочется прочитать' : plural(list.length, 'книга', 'книги', 'книг')}</p>
      </div>
      <div className="rows">
        {list.map((t) => (
          <div key={t.id} className="now-row">
            <button type="button" className="now-open" onClick={() => nav.go({ name: 'card', id: t.id })}>
              <Cover t={t} size="mini" />
              <span className="lines">
                <span className="title">{t.title}</span>
                <span className="sub">{subLine(t)}</span>
                <span className="small muted3">добавлено {dayShort(t.added)}</span>
              </span>
            </button>
            <button type="button" className="btn line small" style={{ color: 'var(--own)' }} disabled={busy === t.id} onClick={() => start(t)}>
              Начать
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
