import { Bookmark, Navigation, Sparkles, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { sentence } from '../lib/format';
import { useApp } from '../state/AppState';
import type { RankedFacility } from '../types';
import { RouteLine } from './RouteLine';
import { StatusLine } from './Status';

export function SaveButton({ id, name }: { id: string; name: string }) {
  const { saved, toggleSaved } = useApp();
  const on = saved.includes(id);
  return (
    <button type="button" className="button button-quiet" aria-pressed={on} onClick={() => toggleSaved(id)}>
      <Bookmark size={16} aria-hidden fill={on ? 'currentColor' : 'none'} />
      {on ? 'Tersimpan' : 'Simpan'}
      <span className="visually-hidden"> {name}</span>
    </button>
  );
}

export function RatingText({ rating }: { rating: RankedFacility['rating'] }) {
  if (!rating) return <span className="muted">Belum ada rating</span>;
  return (
    <span className="rating">
      <Star size={14} aria-hidden fill="currentColor" />
      {rating.value.toFixed(1)} <span className="muted">({rating.count} penilaian)</span>
    </span>
  );
}

/** Lencana hasil model AI: peringkat teratas diberi tanda, lima teratas diberi persen kecocokan. */
export function AiBadge({ facility: f }: { facility: RankedFacility }) {
  if (f.ai_score === null) return null;
  return (
    <span className={f.ai_rank === 1 ? 'ai-badge ai-badge-top' : 'ai-badge'} title="Kecocokan menurut model AI CareRoute, dibandingkan dengan 5 pilihan teratas">
      <Sparkles size={13} aria-hidden />
      {f.ai_rank === 1 ? 'Disarankan AI · ' : ''}{f.ai_score}% cocok
    </span>
  );
}

interface Props {
  facility: RankedFacility;
  scaleKm: number;
  number?: number;
  highlight?: string | null;
  selected?: boolean;
  onSelect?: (id: string) => void;
  /** Dipanggil saat tombol Rute ditekan; rute digambar di peta pada halaman yang sama. */
  onRoute?: (id: string) => void;
  routing?: boolean;
}

export function FacilityRow({ facility: f, scaleKm, number, highlight, selected, onSelect, onRoute, routing }: Props) {
  const { serviceLabel } = useApp();
  const services = [...f.services].sort((a, b) => Number(b === highlight) - Number(a === highlight));
  return (
    <li
      className={selected ? 'facility facility-selected' : 'facility'}
      onMouseEnter={() => onSelect?.(f.id)}
      onFocus={() => onSelect?.(f.id)}
    >
      {number !== undefined && <span className="facility-number" aria-hidden>{number}</span>}
      <div className="facility-body">
        <h3><Link to={`/rumah-sakit/${f.id}`}>{f.name}</Link></h3>
        <p className="facility-meta">
          <AiBadge facility={f} />
          {f.kelas && <span>Kelas {f.kelas}</span>}
          <RatingText rating={f.rating} />
        </p>
        <p className="muted">{f.address ?? 'Alamat belum tersedia'}</p>
        <StatusLine availability={f.availability} />
        <RouteLine facility={f} scaleKm={scaleKm} />
        <ul className="service-list" aria-label="Layanan">
          {services.slice(0, 4).map((s) => (
            <li key={s} className={s === highlight ? 'service-match' : undefined}>{serviceLabel(s)}</li>
          ))}
          {services.length > 4 && <li>+{services.length - 4} lainnya</li>}
        </ul>
        {f.reasons.length > 0 && (
          <p className="reason">
            {f.availability.status === 'full' ? 'Terdaftar karena ' : 'Disarankan karena '}{sentence(f.reasons)}.
          </p>
        )}
        <div className="facility-actions">
          <Link to={`/rumah-sakit/${f.id}`} className="button">Lihat detail</Link>
          {onRoute ? (
            <button type="button" className="button button-quiet" aria-pressed={routing} onClick={() => onRoute(f.id)}>
              <Navigation size={16} aria-hidden /> {routing ? 'Rute ditampilkan' : 'Tampilkan rute'}
            </button>
          ) : (
            <Link to={`/rumah-sakit/${f.id}?rute=1`} className="button button-quiet">
              <Navigation size={16} aria-hidden /> Rute
            </Link>
          )}
          <SaveButton id={f.id} name={f.name} />
        </div>
      </div>
    </li>
  );
}

export const scaleFor = (items: RankedFacility[]) => Math.max(1, ...items.map((f) => f.distance_km ?? 0));
