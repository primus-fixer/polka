import { useState } from 'react';
import { Icon } from '../ui';

/**
 * Прошлый раз «Полка» упала или в ней случилась ошибка: текст ошибки с кнопкой «Скопировать» — чтобы
 * прислать разработчику. Записей и книг в тексте нет, только где сломалось.
 */
export default function CrashSheet({ text, onClose }: { text: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      // Буфер обмена недоступен — текст можно выделить в поле и скопировать руками.
      const area = document.querySelector<HTMLTextAreaElement>('.crash-text');
      area?.select();
    }
  };
  return (
    <div className="sheet-back" role="dialog" aria-modal="true" aria-label="Ошибка в прошлый раз">
      <div className="sheet">
        <div className="sheet-head">
          <h2 className="sec">В прошлый раз «Полка» споткнулась</h2>
          <button type="button" className="icon-btn" aria-label="Закрыть" onClick={onClose}>
            <Icon name="x" stroke={2} />
          </button>
        </div>
        <p className="small muted">Пришлите этот текст разработчику: по нему видно, что сломалось. Ваших книг и записей в нём нет.</p>
        <textarea className="crash-text" readOnly value={text} aria-label="Текст ошибки" />
        <div className="key-actions sheet-actions">
          <button type="button" className="btn primary small" onClick={copy}>
            {copied ? 'Скопировано' : 'Скопировать'}
          </button>
          <button type="button" className="btn line small" onClick={onClose}>
            Закрыть
          </button>
        </div>
      </div>
    </div>
  );
}
