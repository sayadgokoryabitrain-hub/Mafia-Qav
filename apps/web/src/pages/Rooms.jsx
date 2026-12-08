import { useMemo, useState } from 'react';
import { useI18n } from '../i18n/I18nProvider.jsx';
import { useDemo } from '../demo/DemoStore.jsx';
import { Icon } from '../components/Icon.jsx';
import { Segmented } from '../components/ui.jsx';
import { RoomCard, CreateRoomModal } from '../components/RoomCard.jsx';

export function filterRooms(rooms, filter, query) {
  const q = query.trim().toLowerCase();
  return rooms.filter((r) => {
    if (filter === 'waiting' && r.status !== 'waiting') return false;
    if (filter === 'playing' && r.status !== 'playing') return false;
    if (filter === 'vip' && !r.vip) return false;
    return !q || r.name.toLowerCase().includes(q);
  });
}

export function Rooms() {
  const { t } = useI18n();
  const { rooms } = useDemo();
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const list = useMemo(() => filterRooms(rooms, filter, query), [rooms, filter, query]);

  return (
    <main className="page">
      <div className="page-head">
        <h1 className="page-title">{t('rooms.title')}</h1>
        <button type="button" className="btn btn--primary" onClick={() => setCreating(true)}><Icon name="plus" />{t('home.create')}</button>
      </div>
      <label className="search">
        <Icon name="search" size={18} />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('rooms.search')} aria-label={t('rooms.search')} />
      </label>
      <Segmented value={filter} onChange={setFilter} label={t('rooms.filter')}
        options={['all', 'waiting', 'playing', 'vip'].map((v) => ({ value: v, label: t('rooms.f.' + v) }))} />
      <div className="room-list room-list--grid">
        {list.map((r) => <RoomCard key={r.id} room={r} />)}
        {!list.length && <p className="empty">{t('rooms.empty')}</p>}
      </div>
      <CreateRoomModal open={creating} onClose={() => setCreating(false)} />
    </main>
  );
}
