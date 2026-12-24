import { useEffect, useRef, useState } from 'react';
import type { Nav } from '../App';
import { api, inApp, message, type Goal, type Settings as S } from '../api';
import { plural } from '../format';
import { SCHEMES, UpdateSection, type ThemeMode } from '@primus-fixer/kit/ui';
import { Cut, Seg } from '../ui';
import { bookCovers, setBookCovers } from '../look';
import BackupSection from './Backup';
import BookFilesSection from './BookFiles';
import ClaudeSection from './Claude';
import CloudSection from './Cloud';
import SecuritySection, { type Security } from './Security';
import WifiSection from './Wifi';

type Props = {
  scheme: string;
  setScheme: (s: string) => void;
  mode: ThemeMode;
  setMode: (m: ThemeMode) => void;
  goal: Goal;
  year: number;
  onGoal: () => void;
  /** Пришли записи с другого устройства — перечитать полку. */
  onSynced: () => void;
  nav: Nav;
  /** Вход по PIN-коду и отпечатку. */
  security: Security;
  /** Раздел, к которому перешли из другого экрана: он открыт, показан, поле — в фокусе. */
  open?: string;
};

const METHOD: Record<string, string> = {
  dpapi: 'ключ базы защищён учётной записью Windows',
  'android-keystore': 'ключ базы — в хранилище ключей Android',
  file: 'ключ базы — в файле рядом с базой (режим разработки)',
  demo: 'демо в браузере: данные не сохраняются',
};

/** «24 книги» или «не задана». */
function goalHint(g: Goal): string {
  return g.books ? plural(g.books, 'книга', 'книги', 'книг') : 'не задана';
}

export default function Settings({ scheme, setScheme, mode, setMode, goal, year, onGoal, onSynced, nav, security, open }: Props) {
  const [info, setInfo] = useState<S | null>(null);
  const [books, setBooks] = useState(goal.books ? String(goal.books) : '');
  const [google, setGoogle] = useState('');
  const dark = mode === 'dark' || (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);

  const goalInput = useRef<HTMLInputElement>(null);
  const [bookLook, setBookLook] = useState(bookCovers);

  const load = () => api.settings(year).then(setInfo).catch((e) => nav.toast(message(e)));
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Переход «в настройки» из «Итогов»: раздел цели открыт (его открыла ссылка), здесь — показать и поставить курсор.
  useEffect(() => {
    if (!open) return;
    document.getElementById(open)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    if (open === 'goal') goalInput.current?.focus({ preventScroll: true });
  }, [open]);

  const saveGoal = async () => {
    const n = (s: string) => (s.trim() && Number(s) > 0 ? Math.min(1000, Math.round(Number(s))) : null);
    try {
      await api.setGoal(year, { books: n(books) });
      onGoal();
      nav.toast('Цель сохранена');
    } catch (e) {
      nav.toast(message(e));
    }
  };

  const saveKey = async (name: 'google', value: string, clear: () => void) => {
    try {
      await api.setKey(name, value.trim());
      clear();
      await load();
      nav.toast(value.trim() ? 'Ключ сохранён на этом устройстве' : 'Ключ удалён');
    } catch (e) {
      nav.toast(message(e));
    }
  };

  return (
    <div className="stack settings">
      <h1 className="screen-title">Настройки</h1>

      <div className="set-groups">
        <section className="set-group">
          <h2 className="label">Книги и вид</h2>
          <Cut id="look" title="Вид" hint={`${SCHEMES[scheme]?.name ?? ''}, ${mode === 'dark' ? 'тёмная' : mode === 'light' ? 'светлая' : 'как в системе'}`}>
            <div className="schemes" role="group" aria-label="Расцветка">
              {Object.entries(SCHEMES).map(([id, s]) => {
                const t = dark ? s.dark : s.light;
                return (
                  <button key={id} type="button" className={`scheme${id === scheme ? ' on' : ''}`} aria-pressed={id === scheme} onClick={() => setScheme(id)}>
                    <span className="swatch" style={{ background: `linear-gradient(90deg, ${t.own} 50%, ${t.work} 50%)` }} />
                    <span>{s.name}</span>
                  </button>
                );
              })}
            </div>
            <Seg
              cols
              small
              label="Тема"
              value={mode}
              options={[
                ['light', 'Светлая'],
                ['dark', 'Тёмная'],
                ['system', 'Как в системе'],
              ]}
              onChange={setMode}
            />
            <label className="cloud-check">
              <input
                type="checkbox"
                role="switch"
                aria-label="Обложки как у настоящих книг"
                checked={bookLook}
                onChange={(e) => {
                  setBookLook(e.target.checked);
                  setBookCovers(e.target.checked);
                }}
              />
              <span className="row-label">
                <span>Обложки как у настоящих книг</span>
                <span className="small muted">Слева — корешок: вмятина переплёта, тень и блик. И на картинках для «Поделиться»</span>
              </span>
            </label>
          </Cut>

          <Cut id="goal" title={`Цель на ${year} год`} hint={goalHint(goal)}>
            <label className="field">
              <span>Сколько книг прочитать</span>
              <input ref={goalInput} inputMode="numeric" value={books} onChange={(e) => setBooks(e.target.value)} placeholder="без цели" />
            </label>
            <button type="button" className="btn line" onClick={saveGoal}>
              Сохранить цель
            </button>
          </Cut>

          <Cut id="catalogs" title="Каталоги" hint="три каталога книг">
            <p className="small muted">Книги ищутся сразу в Open Library, Google Books и FantLab — без ключей.</p>
            <form
              className="key-form"
              onSubmit={(e) => {
                e.preventDefault();
                saveKey('google', google, () => setGoogle(''));
              }}
            >
              <label className="field">
                <span>Google Books — ключ</span>
                <input value={google} onChange={(e) => setGoogle(e.target.value)} placeholder={info?.has_google ? 'ключ указан — введите новый, чтобы заменить' : 'нужен, если Google пишет «без ключа не отвечает»'} autoComplete="off" spellCheck={false} />
              </label>
              <div className="key-actions">
                <button type="submit" className="btn line small" disabled={!google.trim()}>
                  Сохранить
                </button>
                {info?.has_google && (
                  <button type="button" className="link-btn warn-text" onClick={() => saveKey('google', '', () => setGoogle(''))}>
                    Удалить ключ
                  </button>
                )}
              </div>
              <p className="small muted">{info?.has_google ? 'Ключ указан. Бесплатно — до 1000 запросов в день.' : 'Без ключа Google отвечает не из всех сетей. С ключом — до 1000 запросов в день.'}</p>
            </form>
            <p className="small muted">Ключи хранятся только на этом устройстве, в зашифрованном виде.</p>
          </Cut>
        </section>

        <section className="set-group">
          <h2 className="label">Устройства и копии</h2>
          <WifiSection onSynced={onSynced} />
          <CloudSection />
          <BookFilesSection nav={nav} onChange={onSynced} />
          <BackupSection nav={nav} />
        </section>

        <section className="set-group">
          <h2 className="label">Доступ</h2>
          <SecuritySection sec={security} />
          <ClaudeSection nav={nav} onChange={onSynced} />
        </section>

        <section className="set-group">
          <h2 className="label">О программе</h2>
          <UpdateSection api={api} />
          <Cut id="data" title="Данные">
            <p className="small muted">
              Записи и обложки — в зашифрованной базе на устройстве{info ? `; ${METHOD[info.key_method] ?? info.key_method}` : ''}. На другие устройства они уходят только по Wi-Fi или через облако — зашифрованными.
            </p>
            {!inApp && <p className="small warn-text">Это демо в браузере: изменения пропадут после перезагрузки.</p>}
          </Cut>
        </section>
      </div>

      <p className="small muted3">Полка {__APP_VERSION__}</p>
    </div>
  );
}
