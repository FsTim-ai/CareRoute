import type { RankedFacility } from '../types';

/** Jarak digambar sebanding dengan hasil terjauh, supaya baris mudah dibandingkan sekilas. */
export function RouteLine({ facility, scaleKm }: { facility: RankedFacility; scaleKm: number }) {
  const { distance_km: km, distance_is_road: road, travel_minutes: routed, estimated_minutes: estimate } = facility;
  if (km === null) return <p className="route-missing muted">Izinkan lokasi untuk melihat jarak</p>;
  const share = Math.max(0.08, Math.min(1, km / Math.max(scaleKm, 0.1)));
  const minutes = routed ?? estimate;
  return (
    <div className="route">
      <span className="route-track" aria-hidden>
        <span className="route-path" style={{ width: `${share * 100}%` }} />
      </span>
      <span className="route-text">
        <strong>{km} km</strong> {road ? 'lewat jalan' : 'garis lurus'}
        <span className={minutes === null ? 'muted' : 'route-time'}>
          {minutes === null ? 'Waktu tempuh belum tersedia' : `${routed === null ? '≈ ' : ''}${minutes} menit berkendara`}
        </span>
      </span>
    </div>
  );
}
