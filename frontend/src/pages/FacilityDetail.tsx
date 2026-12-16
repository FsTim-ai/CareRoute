import { ChevronLeft, Navigation } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type { ApiError } from '../api/client';
import { facilityApi } from '../api/facilityApi';
import { AiBadge, FacilityRow, RatingText, SaveButton, scaleFor } from '../components/FacilityRow';
import { Message, Skeletons } from '../components/Feedback';
import { MapPanel } from '../components/MapPanel';
import { Reviews } from '../components/Reviews';
import { RoutePanel, useRoute } from '../components/RoutePanel';
import { RouteLine } from '../components/RouteLine';
import { StatusLine } from '../components/Status';
import { dateTime } from '../lib/format';
import { useApp } from '../state/AppState';
import { useAsync } from '../state/useAsync';

const unavailable = <span className="muted">Data belum tersedia</span>;

export function FacilityDetail() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { location, serviceLabel, setLocationDialogOpen, emergencyNumbers } = useApp();
  const route = useRoute();
  const [showRoute, setShowRoute] = useState(params.get('rute') === '1');
  const origin = location ? { lat: location.lat, lon: location.lon } : undefined;
  const detail = useAsync(`${id}:${JSON.stringify(origin)}`, (signal) => facilityApi.context(id, origin, signal));
  const facility = detail.data?.facility;

  useEffect(() => {
    if (facility) document.title = `${facility.name} | CareRoute`;
  }, [facility]);

  if (detail.loading) {
    return <div className="wrap section"><Skeletons label="Memuat rumah sakit" /></div>;
  }
  if (detail.error || !facility || !detail.data) {
    const missing = (detail.error as ApiError | undefined)?.status === 404;
    return (
      <div className="wrap section">
        <Message title={missing ? 'Rumah sakit tidak ditemukan' : 'Tidak bisa memuat rumah sakit ini'} tone="error">
          <p>{detail.error?.message}</p>
          {!missing && <button type="button" className="button button-primary" onClick={detail.retry}>Coba lagi</button>}{' '}
          <Link to="/cari" className="button">Kembali ke pencarian</Link>
        </Message>
      </div>
    );
  }

  const a = facility.availability;
  const goBack = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/cari'));
  const point = { lat: facility.lat, lon: facility.lon };

  return (
    <div className="wrap detail">
      <button type="button" className="text-button back" onClick={goBack}>
        <ChevronLeft size={16} aria-hidden /> Kembali
      </button>

      <header className="detail-head">
        <div>
          <h1>{facility.name}</h1>
          <p className="facility-meta">
            <AiBadge facility={facility} />
            <span>Rumah sakit{facility.kelas ? ` kelas ${facility.kelas}` : ''}{facility.city ? ` · ${facility.city}` : ''}</span>
            <RatingText rating={facility.rating} />
          </p>
        </div>
        <div className="detail-actions">
          <button type="button" className="button button-primary button-large" aria-pressed={showRoute}
            onClick={() => { route.setMode(route.mode); setShowRoute((v) => !v); }}>
            <Navigation size={18} aria-hidden /> {showRoute ? 'Sembunyikan rute' : 'Tampilkan rute di peta'}
          </button>
          <SaveButton id={facility.id} name={facility.name} />
        </div>
      </header>

      {facility.services.includes('emergency') && (
        <p className="emergency-line">
          Keadaan darurat yang mengancam nyawa? Hubungi{' '}
          {emergencyNumbers.map((n, i) => <span key={n}>{i > 0 && ' atau '}<a href={`tel:${n}`}>{n}</a></span>)}{' '}
          sebelum berangkat.
        </p>
      )}

      <div className="detail-grid">
        <div>
          <section aria-labelledby="availability-title">
            <h2 id="availability-title">Ketersediaan tempat tidur</h2>
            <StatusLine availability={a} />
            <dl className="facts">
              <dt>Tempat tidur</dt>
              <dd>
                {a.beds_available !== null && a.beds_total !== null
                  ? `${a.beds_available} dari ${a.beds_total} ${a.is_stale ? 'pada laporan lama' : 'kosong'}`
                  : unavailable}
              </dd>
              <dt>Diperbarui</dt>
              <dd>{a.updated_at ? dateTime(a.updated_at) : unavailable}</dd>
              <dt>Sumber</dt>
              <dd>{a.source ?? unavailable}</dd>
            </dl>
            <p className="muted">Kapasitas bisa berubah cepat. Hubungi rumah sakit sebelum berangkat.</p>
          </section>

          {facility.reasons.length > 0 && (
            <section aria-labelledby="why-title">
              <h2 id="why-title">Mengapa AI menyarankan ini</h2>
              <ul className="why-list">{facility.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
              <p className="muted">Dibandingkan dengan rumah sakit lain yang punya layanan serupa. Lihat <Link to="/tentang">cara kerja AI</Link>.</p>
            </section>
          )}

          <section aria-labelledby="contact-title">
            <h2 id="contact-title">Kontak dan jam buka</h2>
            <dl className="facts">
              <dt>Alamat</dt><dd>{facility.address ?? unavailable}</dd>
              <dt>Telepon</dt>
              <dd>{facility.phone ? <a href={`tel:${facility.phone}`}>{facility.phone}</a> : unavailable}</dd>
              <dt>Situs web</dt>
              <dd>{facility.website ? <a href={facility.website} target="_blank" rel="noreferrer">{facility.website}</a> : unavailable}</dd>
              <dt>Jam buka</dt>
              <dd>{facility.hours ?? unavailable}</dd>
            </dl>
          </section>

          <section aria-labelledby="services-title">
            <h2 id="services-title">Layanan</h2>
            <ul className="service-list">
              {facility.services.map((s) => <li key={s}>{serviceLabel(s)}</li>)}
            </ul>
          </section>

          <Reviews key={facility.id} facilityId={facility.id} />
        </div>

        <aside>
          <h2>Menuju ke sini</h2>
          {location ? (
            <>
              <p className="muted">Dari {location.label}</p>
              <RouteLine facility={facility} scaleKm={facility.distance_km ?? 1} />
            </>
          ) : (
            <p>
              <button type="button" className="text-button" onClick={() => setLocationDialogOpen(true)}>Atur lokasi</button>{' '}
              untuk melihat jarak dan waktu tempuh.
            </p>
          )}
          {showRoute && (
            <RoutePanel facility={facility} info={route.info} mode={route.mode} onMode={route.setMode}
              onIndex={route.setIndex} onClose={() => setShowRoute(false)} />
          )}
          <div className="detail-map">
            <MapPanel facilities={[facility]} origin={location} selectedId={facility.id}
              routeTo={showRoute ? point : null} onRoute={route.setInfo}
              travelMode={route.mode} routeIndex={route.index} onRouteIndex={route.setIndex} />
          </div>
        </aside>
      </div>

      {detail.data.alternatives.length > 0 && (
        <section aria-labelledby="nearby-title" className="alternatives">
          <h2 id="nearby-title">Alternatif di sekitar</h2>
          <ol className="facility-list facility-list-columns">
            {detail.data.alternatives.map((f) => (
              <FacilityRow key={f.id} facility={f} scaleKm={scaleFor(detail.data!.alternatives)} />
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
