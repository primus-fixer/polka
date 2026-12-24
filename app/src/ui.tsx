import { useState } from 'react';
import { addIcons } from '@primus-fixer/kit/ui';
import { coverSrc, type Title } from './api';
import { ICONS } from './icons';

// Общие элементы экрана — из kit; значки «Полки» добавляются к значкам kit.
addIcons(ICONS);
export { Bar, Cut, Header, Icon, Row, Seg } from '@primus-fixer/kit/ui';

/** Значок «Полки» рядом с названием в боковом меню — тот же рисунок, что у приложения (app-icon.svg). */
export function Logo() {
  return (
    <svg className="logo" viewBox="0 0 1024 1024" aria-hidden="true">
      <rect width="1024" height="1024" rx="224" fill="#15232D" />
      <rect x="246" y="312" width="120" height="440" rx="18" fill="#F2A25C" />
      <rect x="382" y="232" width="136" height="520" rx="18" fill="#E7EEF1" />
      <rect x="534" y="352" width="104" height="400" rx="18" fill="#7DBDEB" />
      <rect x="654" y="282" width="124" height="470" rx="18" fill="#B4C2CA" />
      <rect x="206" y="752" width="612" height="36" rx="18" fill="#93A3AD" />
    </svg>
  );
}

// Обложка-заглушка: цвет — от названия, чтобы у книги он всегда был один и тот же.
const PALETTE: [string, string][] = [
  ['#9A4A2C', '#FFF4EA'],
  ['#1F3B5C', '#E8F0F7'],
  ['#C79A2B', '#1E1608'],
  ['#2B2B2B', '#F2F2F2'],
  ['#4A5560', '#F3F5F7'],
  ['#E6D9BC', '#2A2316'],
  ['#B9733A', '#1E1208'],
  ['#5E3F6E', '#F5EEF8'],
  ['#4E6B3A', '#EEF3E8'],
  ['#24555E', '#E8F4F2'],
  ['#7A2E46', '#FBEFF3'],
  ['#A9C6D8', '#14232E'],
  ['#3E5A6E', '#EEF4F8'],
  ['#B03A2E', '#FFF1EC'],
];

export function palette(key: string): [string, string] {
  let h = 0;
  for (const ch of key) h = (h * 31 + (ch.codePointAt(0) ?? 0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

/** Кто под названием: автор, у соавторов-однофамильцев — общая фамилия («Стругацкие»). */
export function shortBy(t: Pick<Title, 'creators'>): string {
  const a = t.creators[0] ?? '';
  if (t.creators.length > 1) {
    const last = a.split(' ').pop() ?? a;
    return t.creators.every((c) => c.split(' ').pop()?.slice(0, 5) === last.slice(0, 5)) ? `${last.replace(/ий$/, 'ие')}` : `${last} и др.`;
  }
  return a;
}

/** Автор на обложке-заглушке: длинное имя не влезает в строку — тогда только фамилия («Грегори Дэвид Робертс» → «Робертс»). */
export function coverBy(t: Pick<Title, 'creators'>): string {
  const by = shortBy(t);
  return by.length > 18 ? (by.split(' ').pop() ?? by) : by;
}

type CoverProps = { t: Pick<Title, 'title' | 'creators' | 'cover' | 'rating'>; size?: 'grid' | 'hero' | 'mini' | 'pick'; badge?: boolean; src?: string | null };

export function Cover({ t, size = 'grid', badge = false, src }: CoverProps) {
  const [broken, setBroken] = useState(false);
  const url = src ?? (t.cover ? coverSrc(t.cover) : null);
  const rating = badge && t.rating ? <span className="badge num">{t.rating}</span> : null;
  if (url && !broken) {
    return (
      <span className={`cover ${size}`}>
        <img src={url} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} />
        {rating}
      </span>
    );
  }
  // Без картинки — обложка-заглушка цвета названия, как у книги: автор мелко заглавными сверху,
  // ниже по центру название с засечками.
  const [bg, fg] = palette(t.title);
  return (
    <span className={`cover ph ${size}`} style={{ background: bg, color: fg }}>
      <span className="ph-face" aria-hidden="true">
        <span className="ph-in">
          <span className="ph-by">{coverBy(t)}</span>
          <span className="ph-title">{t.title}</span>
        </span>
      </span>
      {rating}
    </span>
  );
}

export function RatingPicker({ value, onChange }: { value: number | null | undefined; onChange: (v: number | null) => void }) {
  return (
    <div className="ratings" role="group" aria-label="Оценка от 1 до 10">
      {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
        <button key={n} type="button" className={`num${value === n ? ' on' : ''}`} aria-pressed={value === n} aria-label={`Оценка ${n}`} onClick={() => onChange(value === n ? null : n)}>
          {n}
        </button>
      ))}
    </div>
  );
}

export function TagPicker({ value, known, onChange, placeholder = '+ метка', addLabel = 'Новая метка' }: { value: string[]; known: string[]; onChange: (v: string[]) => void; placeholder?: string; addLabel?: string }) {
  const [draft, setDraft] = useState('');
  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
  const isOn = (t: string) => value.some((v) => same(v, t));
  // Порядок не прыгает при выборе; своё, которого нет среди известных, — в конце.
  const all = [...known, ...value.filter((v) => !known.some((k) => same(k, v)))];
  const toggle = (t: string) => onChange(isOn(t) ? value.filter((x) => !same(x, t)) : [...value, t]);
  const add = () => {
    const t = draft.trim();
    if (t && !isOn(t)) onChange([...value, t]);
    setDraft('');
  };
  return (
    <div className="chips">
      {all.map((t) => (
        <button key={t} type="button" className={`chip${isOn(t) ? ' sel' : ''}`} aria-pressed={isOn(t)} onClick={() => toggle(t)}>
          {t}
        </button>
      ))}
      <form
        className="chip-add"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <input value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={add} placeholder={placeholder} aria-label={addLabel} maxLength={40} />
      </form>
    </div>
  );
}
