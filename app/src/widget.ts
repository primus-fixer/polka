/**
 * Виджет «Сейчас читаю» на главном экране Android: до трёх книг «Читаю» — обложка, название,
 * автор и с какого дня, прогресс в читалке. Данные уходят в виджет, когда полка меняется,
 * пока «Полка» открыта; обложки — маленькими снимками из базы.
 */
import { api, type Reading, type Title } from './api';
import { dayShort } from './format';
import { canWidget, setWidget } from './share';
import { palette, shortBy } from './ui';
import { bookCovers } from './look';
import { drawCover, loadImage } from './yearImage';

const thumbs = new Map<string, string>();
let last = '';

/** Обложка 96 × 144 в JPEG (base64) — виджету хватает. */
async function thumb(id: string): Promise<string> {
  // Сменили вид обложек — снимки перерисовываются.
  const key = `${id}:${bookCovers() ? 1 : 0}`;
  const known = thumbs.get(key);
  if (known !== undefined) return known;
  const urls: string[] = [];
  let out = '';
  try {
    const img = await loadImage(await api.coverBlob(id), urls);
    const canvas = document.createElement('canvas');
    canvas.width = 96;
    canvas.height = 144;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      drawCover(ctx, img, 0, 0, 96, 144, 6);
      out = canvas.toDataURL('image/jpeg', 0.82).split(',')[1] ?? '';
    }
  } catch {
    out = '';
  } finally {
    urls.forEach((u) => URL.revokeObjectURL(u));
  }
  thumbs.set(key, out);
  return out;
}

/** Подпись под названием: автор и с какого дня. */
export function widgetLine(t: Title): string {
  return [shortBy(t), t.started && `с ${dayShort(t.started)}`].filter(Boolean).join(' · ');
}

/** Что сейчас читается — сначала начатое последним. */
export function nowTitles(titles: Title[]): Title[] {
  return titles
    .filter((t) => t.status === 'doing')
    .sort((a, b) => (b.started ?? '').localeCompare(a.started ?? ''))
    .slice(0, 3);
}

/** Прогресс в читалке — когда книгу начали читать в «Полке». */
function readPct(t: Title, readings: Reading[]): number | null {
  const r = readings.find((x) => x.title === t.id);
  return r && r.percent >= 0.5 ? Math.round(r.percent) : null;
}

export async function pushWidget(titles: Title[], readings: Reading[] = []): Promise<void> {
  if (!canWidget()) return;
  const items = await Promise.all(
    nowTitles(titles).map(async (t) => ({
      id: t.id,
      title: t.title,
      sub: widgetLine(t),
      pct: readPct(t, readings),
      bg: palette(t.title)[0],
      cover: t.cover ? await thumb(t.cover) : '',
    })),
  );
  const json = JSON.stringify({ items });
  if (json === last) return;
  last = json;
  setWidget(json);
}
