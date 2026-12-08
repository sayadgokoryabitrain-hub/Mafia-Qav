import { useEffect, useRef } from 'react';
import { Icon } from './Icon.jsx';
import { useI18n } from '../i18n/I18nProvider.jsx';

export const fmt = (n) => new Intl.NumberFormat('ru-RU').format(n);

export function Balance({ coins, diamonds, compact = false }) {
  const { t } = useI18n();
  return (
    <a className={'balance' + (compact ? ' balance--compact' : '')} href="#/shop" aria-label={t('balance.label')}>
      <span className="balance__item"><Icon name="coin" size={compact ? 16 : 18} /><b data-testid="coins">{fmt(coins)}</b></span>
      <span className="balance__item"><Icon name="diamond" size={compact ? 16 : 18} /><b data-testid="diamonds">{fmt(diamonds)}</b></span>
    </a>
  );
}

export function SectionHead({ title, action }) {
  return (
    <div className="section-head">
      <h2 className="section-head__title">{title}</h2>
      {action}
    </div>
  );
}

export function Segmented({ value, options, onChange, label }) {
  return (
    <div className="segmented" role="tablist" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" role="tab" aria-selected={value === o.value}
          className={'segmented__btn' + (value === o.value ? ' is-active' : '')} onClick={() => onChange(o.value)}>
          {o.icon && <Icon name={o.icon} size={16} />}{o.label}
        </button>
      ))}
    </div>
  );
}

// Модальное окно: на телефоне — шторка снизу, на компьютере — по центру.
export function Modal({ open, title, onClose, children }) {
  const { t } = useI18n();
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    ref.current?.querySelector('input, button')?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="modal" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal__sheet" role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div className="modal__head">
          <h2 className="modal__title">{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={t('common.close')}><Icon name="close" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Toast({ toast }) {
  if (!toast) return null;
  return <div key={toast.id} className={'toast toast--' + toast.kind} role="status">{toast.text}</div>;
}

export function DemoBadge() {
  const { t } = useI18n();
  return <span className="demo-badge">{t('common.demo')}</span>;
}
