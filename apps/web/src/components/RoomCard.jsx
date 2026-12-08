import { useState } from 'react';
import { useI18n } from '../i18n/I18nProvider.jsx';
import { useDemo } from '../demo/DemoStore.jsx';
import { Icon } from './Icon.jsx';
import { Modal, fmt } from './ui.jsx';

export function RoomCard({ room }) {
  const { t } = useI18n();
  const full = room.players >= room.max;
  const playing = room.status === 'playing';
  return (
    <a className="room-card" href={'#/room/' + room.id} data-testid="room-card">
      <div className="room-card__top">
        <span className={'room-card__mode room-card__mode--' + room.mode}>{t('mode.' + room.mode)}</span>
        {room.vip && <span className="chip chip--gold"><Icon name="crown" size={14} />VIP</span>}
        {room.mine && <span className="chip chip--red">{t('rooms.mine')}</span>}
        {room.isPrivate && <Icon name="lock" size={16} className="muted" />}
      </div>
      <h3 className="room-card__name">{room.name}</h3>
      <div className="room-card__meta">
        <span><Icon name="users" size={16} />{room.players}/{room.max}</span>
        {room.camera && <span><Icon name="camera" size={16} />{t('rooms.camera')}</span>}
        <span>{room.fee ? <><Icon name="coin" size={16} />{fmt(room.fee)}</> : t('rooms.free')}</span>
      </div>
      <div className="room-card__foot">
        <span className={'status-pill status-pill--' + (playing ? 'playing' : 'waiting')}>{t(playing ? 'rooms.playing' : 'rooms.waiting')}</span>
        <span className="room-card__cta">{full || playing ? t('rooms.watch') : t('rooms.join')}<Icon name="back" size={16} className="flip" /></span>
      </div>
    </a>
  );
}

export function CreateRoomModal({ open, onClose }) {
  const { t } = useI18n();
  const { createRoom, notify } = useDemo();
  const [name, setName] = useState('');
  const [seats, setSeats] = useState(10);
  const [mode, setMode] = useState('classic');
  const [camera, setCamera] = useState(true);
  const [isPrivate, setPrivate] = useState(false);

  function submit(e) {
    e.preventDefault();
    const room = createRoom({ name: name.trim() || t('create.defaultName'), seats, mode, camera, isPrivate });
    notify(t('create.done'), 'success');
    onClose();
    window.location.hash = '#/room/' + room.id;
  }

  return (
    <Modal open={open} title={t('create.title')} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <label>{t('create.name')}
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={32} placeholder={t('create.defaultName')} />
        </label>
        <label>{t('create.mode')}
          <select value={mode} onChange={(e) => setMode(e.target.value)}>
            {['classic', 'sport', 'quick'].map((m) => <option key={m} value={m}>{t('mode.' + m)}</option>)}
          </select>
        </label>
        <label>{t('create.seats')}: <b className="gold">{seats}</b>
          <input type="range" min="6" max="12" value={seats} onChange={(e) => setSeats(Number(e.target.value))} />
        </label>
        <label className="switch"><input type="checkbox" checked={camera} onChange={(e) => setCamera(e.target.checked)} /><span>{t('create.camera')}</span></label>
        <label className="switch"><input type="checkbox" checked={isPrivate} onChange={(e) => setPrivate(e.target.checked)} /><span>{t('create.private')}</span></label>
        <p className="hint">{t('create.hint')}</p>
        <button className="btn btn--primary btn--block" type="submit"><Icon name="plus" />{t('create.submit')}</button>
      </form>
    </Modal>
  );
}
