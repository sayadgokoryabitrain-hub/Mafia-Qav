import { useState } from 'react';
import { useI18n } from '../i18n/I18nProvider.jsx';
import { useDemo } from '../demo/DemoStore.jsx';
import { SHOP, VIP_PERKS } from '../demo/data.js';
import { Icon } from '../components/Icon.jsx';
import { Balance, Modal, Segmented, fmt } from '../components/ui.jsx';

export const CATEGORIES = ['coins', 'diamonds', 'vip'];
const CAT_ICON = { coins: 'coin', diamonds: 'diamond', vip: 'crown' };

export function itemTitle(item, t) {
  if (item.kind === 'vip') return t('shop.vipDays').replace('{n}', item.days);
  return fmt(item.amount) + ' ' + t('cur.' + item.kind);
}

function Price({ price }) {
  const { t } = useI18n();
  if (price.diamonds) return <><Icon name="diamond" size={16} />{fmt(price.diamonds)}</>;
  return <>{price.money} <span className="price-demo">{t('common.demo')}</span></>;
}

export function Shop({ category = 'coins' }) {
  const { t } = useI18n();
  const { profile, purchase, notify, vip } = useDemo();
  const cat = CATEGORIES.includes(category) ? category : 'coins';
  const [pending, setPending] = useState(null);

  function confirm() {
    const item = pending;
    setPending(null);
    const r = purchase(item);
    if (r.ok) notify(t('shop.success').replace('{item}', itemTitle(item, t)), 'success');
    else notify(t('shop.' + r.error), 'error');
  }

  return (
    <main className="page shop">
      <div className="page-head">
        <h1 className="page-title">{t('shop.title')}</h1>
        <Balance coins={profile.coins} diamonds={profile.diamonds} />
      </div>
      <div className="notice"><Icon name="lock" size={18} />{t('shop.demoNotice')}</div>

      <Segmented value={cat} label={t('shop.categories')} onChange={(v) => { window.location.hash = '#/shop/' + v; }}
        options={CATEGORIES.map((c) => ({ value: c, label: t('shop.cat.' + c), icon: CAT_ICON[c] }))} />

      {cat === 'vip' && (
        <div className={'vip-banner' + (vip ? ' is-active' : '')}>
          <Icon name="crown" size={34} />
          <div>
            <b>{vip ? t('vip.youAre') : t('vip.title')}</b>
            <ul className="perks perks--inline">{VIP_PERKS.map((k) => <li key={k}><Icon name="check" size={14} />{t(k)}</li>)}</ul>
          </div>
        </div>
      )}

      <div className="products">
        {SHOP[cat].map((item) => (
          <article key={item.id} className={'product product--' + item.kind + (item.tag ? ' product--' + item.tag : '')} data-testid="product">
            {item.tag && <span className="product__ribbon">{t('shop.tag.' + item.tag)}</span>}
            <div className="product__icon"><Icon name={CAT_ICON[item.kind]} size={item.kind === 'vip' ? 44 : 40} /></div>
            <h3 className="product__title">{itemTitle(item, t)}</h3>
            {item.bonus > 0 && <span className="product__bonus">+{item.bonus}% {t('shop.bonus')}</span>}
            <button type="button" className="btn btn--primary btn--block" onClick={() => setPending(item)} aria-label={t('shop.buy') + ': ' + itemTitle(item, t)}>
              <Price price={item.price} />
            </button>
          </article>
        ))}
      </div>

      <Modal open={!!pending} title={t('shop.confirmTitle')} onClose={() => setPending(null)}>
        {pending && (
          <div className="confirm">
            <div className="confirm__item"><Icon name={CAT_ICON[pending.kind]} size={36} /><b>{itemTitle(pending, t)}</b></div>
            <p className="muted">{pending.price.money ? t('shop.confirmMoney') : t('shop.confirmDiamonds').replace('{n}', pending.price.diamonds)}</p>
            <div className="row">
              <button type="button" className="btn btn--ghost" onClick={() => setPending(null)}>{t('common.cancel')}</button>
              <button type="button" className="btn btn--primary" onClick={confirm} data-testid="confirm-buy">{t('shop.confirmBtn')}</button>
            </div>
          </div>
        )}
      </Modal>
    </main>
  );
}
