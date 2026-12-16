import { ArrowUpRight, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useApp } from '../state/AppState';
import type { RankedFacility } from '../types';
import { AiBadge } from './FacilityRow';
import { StatusLine } from './Status';

/** Kartu ringkas rumah sakit. Semua nilai berasal dari API; tidak ada yang diisi sendiri. */
export function FacilityCard({ facility: f }: { facility: RankedFacility }) {
  const { serviceLabel } = useApp();
  const { distance_km: km, travel_minutes: routed, estimated_minutes: estimate } = f;
  const minutes = routed ?? estimate;
  return (
    <article className="fcard">
      <p className="fcard-type">Rumah sakit{f.kelas ? ` · Kelas ${f.kelas}` : ''} <AiBadge facility={f} /></p>
      <h3><Link to={`/rumah-sakit/${f.id}`}>{f.name}</Link></h3>
      <p className="fcard-place"><MapPin size={15} aria-hidden /> {f.area ?? f.address ?? 'Lokasi belum tersedia'}</p>
      <p className="fcard-route">
        {km === null ? (
          <span className="muted">Izinkan lokasi untuk melihat jarak dan waktu tempuh</span>
        ) : (
          <>
            <strong>{km} km</strong>
            {minutes !== null && <><span className="fcard-dot" aria-hidden>·</span><strong>{routed === null ? '≈ ' : ''}{minutes} menit</strong></>}
          </>
        )}
      </p>
      <StatusLine availability={f.availability} />
      <ul className="service-list" aria-label="Layanan">
        {f.services.slice(0, 3).map((s) => <li key={s}>{serviceLabel(s)}</li>)}
        {f.services.length > 3 && <li>+{f.services.length - 3} lainnya</li>}
      </ul>
      <div className="fcard-actions">
        <Link to={`/rumah-sakit/${f.id}`} className="fcard-details">
          Lihat detail <span className="find-care-arrow" aria-hidden><ArrowUpRight size={15} /></span>
        </Link>
        <Link to={`/rumah-sakit/${f.id}?rute=1`} className="button button-quiet">Rute</Link>
      </div>
    </article>
  );
}
