// Обложки как у настоящих книг: слева корешок — тень, вмятина переплёта (петля, где сгибается крышка) и блик;
// справа углы скруглены сильнее. Настройка «Вид», запоминается на этом устройстве; по умолчанию включена.
// На экране — классом `book-covers` у <html> (стили — в styles.css), на холсте — `drawBinding`.
import { store, stored } from '@primus-fixer/kit/ui';

const KEY = 'polka.bookCovers';

export function bookCovers(): boolean {
  return stored(KEY, '1') === '1';
}

/** Класс у <html> — по настройке (или по переданному значению). */
export function applyBookCovers(on = bookCovers()) {
  document.documentElement.classList.toggle('book-covers', on);
}

/** Запомнить и сразу применить ко всем обложкам на экране. */
export function setBookCovers(on: boolean) {
  store(KEY, on ? '1' : '0');
  applyBookCovers(on);
}

/**
 * Полосы переплёта поверх обложки — доли ширины от корешка и непрозрачность: тень у корешка, блик,
 * вмятина, второй блик и на нет. Те же, что в styles.css (`.book-covers .cover::after`).
 */
export const BINDING: [number, string][] = [
  [0, 'rgba(0,0,0,0.30)'],
  [0.02, 'rgba(0,0,0,0.06)'],
  [0.036, 'rgba(255,255,255,0.20)'],
  [0.052, 'rgba(0,0,0,0.28)'],
  [0.065, 'rgba(0,0,0,0.06)'],
  [0.08, 'rgba(255,255,255,0.14)'],
  [0.13, 'rgba(255,255,255,0)'],
];

/** Скругление углов: у корешка почти прямые, у обреза — как раньше. */
export function coverRadii(r: number): number | number[] {
  return bookCovers() ? [r * 0.3, r, r, r * 0.3] : r;
}

/** Переплёт на холсте: рисовать внутри уже обрезанной по обложке области. */
export function drawBinding(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  if (!bookCovers()) return;
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  for (const [at, color] of BINDING) g.addColorStop(at, color);
  // Обрез: чуть темнее к правому краю — крышка не плоская.
  g.addColorStop(0.82, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.08)');
  ctx.save();
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}
