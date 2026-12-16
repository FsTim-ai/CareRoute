import { Search, SlidersHorizontal } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { recommendationApi } from '../api/recommendationApi';
import { FacilityRow, scaleFor } from '../components/FacilityRow';
import { EmergencyBanner, Message, Skeletons } from '../components/Feedback';
import { MapPanel } from '../components/MapPanel';
import { RoutePanel, useRoute } from '../components/RoutePanel';
import { DISTANCES } from '../components/SearchForm';
import { isEmergencyText } from '../lib/emergency';
import { STATUS_LABELS } from '../lib/format';
import { writeJson } from '../lib/storage';
import { useApp } from '../state/AppState';
import { useAsync } from '../state/useAsync';
import type { RecommendRequest, SortKey, Status } from '../types';

function QueryBox({ initial, onSearch }: { initial: string; onSearch: (q: string) => void }) {
  const [value, setValue] = useState(initial);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSearch(value.trim());
  };
  return (
    <form className="query-box" role="search" onSubmit={submit}>
      <label htmlFor="query" className="visually-hidden">Layanan, keluhan, atau nama rumah sakit</label>
      <input id="query" value={value} maxLength={160} onChange={(e) => setValue(e.target.value)}
        placeholder="Layanan, keluhan, atau nama rumah sakit" />
      <button type="submit" className="button button-primary"><Search size={16} aria-hidden /> Cari</button>
    </form>
  );
}

export function Results() {
  const [params, setParams] = useSearchParams();
  const { meta, location, locating, setLocationDialogOpen, serviceLabel, saveFailed } = useApp();
  const [selected, setSelected] = useState<string | null>(null);
  const route = useRoute();
  const [showFilters, setShowFilters] = useState(false);

  const query = params.get('q') ?? '';
  const service = params.get('service') ?? '';
  const distance = params.get('distance') ?? '';
  const status = params.get('status') ?? '';
  const rating = params.get('rating') ?? '';
  const sort = (params.get('sort') ?? 'recommended') as SortKey;

  useEffect(() => {
    writeJson('session', 'careroute.lastSearch', params.toString() ? `?${params}` : '');
  }, [params]);

  const body: RecommendRequest = {
    query: query || undefined,
    service: service || undefined,
    facility_type: 'hospital',
    origin: location ? { lat: location.lat, lon: location.lon } : undefined,
    max_distance_km: location && distance ? Number(distance) : undefined,
    availability: status ? [status as Status] : undefined,
    min_rating: rating ? Number(rating) : undefined,
    sort,
  };
  const search = useAsync(JSON.stringify(body), (signal) => recommendationApi.search(body, signal));
  const data = search.data;

  const update = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setParams(next, { replace: true });
  };

  const emergency = data?.emergency || service === 'emergency' || isEmergencyText(query);
  const activeService = data?.matched_service ?? service;
  const heading = activeService ? serviceLabel(activeService) : query ? `Hasil untuk “${query}”` : 'Semua rumah sakit';
  const results = data?.results ?? [];
  const alternatives = data?.alternatives ?? [];
  const mapped = results.length ? results : alternatives;
  const scale = scaleFor([...results, ...alternatives]);
  const filtered = !!(distance || status || rating);
  const routeTarget = mapped.find((f) => f.id === route.target) ?? null;

  const toggleRoute = (id: string) => {
    route.toggle(id);
    setSelected(id);
  };

  return (
    <div className="wrap results-page">
      <div className="results-head">
        <h1>{heading}</h1>
        <QueryBox key={query} initial={query} onSearch={(q) => update({ q, service: '' })} />
      </div>

      {emergency && <EmergencyBanner />}

      {!location && (
        <p className="notice">
          {locating ? 'Menunggu izin lokasi dari browser…' : 'Jarak dan saran AI paling akurat bila lokasi Anda diketahui.'}{' '}
          {!locating && <button type="button" className="text-button" onClick={() => setLocationDialogOpen(true)}>Atur lokasi</button>}
        </p>
      )}

      {!emergency && (
        <div className="view-toggles">
          <button type="button" className="button filter-toggle" aria-expanded={showFilters} aria-controls="filters"
            onClick={() => setShowFilters((v) => !v)}>
            <SlidersHorizontal size={16} aria-hidden /> Filter dan urutan
          </button>
        </div>
      )}

      {!emergency && (
        <fieldset id="filters" className={showFilters ? 'filters filters-open' : 'filters'}>
          <legend className="visually-hidden">Filter dan urutan</legend>
          <label>Layanan
            <select value={activeService} onChange={(e) => update({ service: e.target.value, q: '' })}>
              <option value="">Semua layanan</option>
              {meta?.services.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </label>
          <label>Jarak
            <select value={distance} disabled={!location} onChange={(e) => update({ distance: e.target.value })}>
              <option value="">Berapa pun</option>
              {DISTANCES.map((km) => <option key={km} value={km}>Dalam {km} km</option>)}
            </select>
          </label>
          {meta?.has_availability && (
            <label>Tempat tidur
              <select value={status} onChange={(e) => update({ status: e.target.value })}>
                <option value="">Semua</option>
                {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
          )}
          {meta?.has_ratings && (
            <label>Rating
              <select value={rating} onChange={(e) => update({ rating: e.target.value })}>
                <option value="">Semua</option>
                <option value="4">4,0 ke atas</option>
                <option value="4.5">4,5 ke atas</option>
              </select>
            </label>
          )}
          <label>Urutkan
            <select value={sort} onChange={(e) => update({ sort: e.target.value === 'recommended' ? '' : e.target.value })}>
              <option value="recommended">Saran AI (terbaik dulu)</option>
              <option value="nearest" disabled={!location}>Terdekat</option>
              {meta?.has_ratings && <option value="rating">Rating tertinggi</option>}
            </select>
          </label>
          {filtered && (
            <button type="button" className="text-button" onClick={() => update({ distance: '', status: '', rating: '' })}>
              Hapus filter
            </button>
          )}
        </fieldset>
      )}

      <div className="results-grid">
        <aside className="results-map" aria-label="Peta">
          <RoutePanel facility={routeTarget} info={route.info} mode={route.mode} onMode={route.setMode}
            onIndex={route.setIndex} onClose={route.clear} />
          <div className="results-map-frame">
            <MapPanel facilities={mapped} origin={location} selectedId={selected} onSelect={setSelected}
              routeTo={routeTarget ? { lat: routeTarget.lat, lon: routeTarget.lon } : null} onRoute={route.setInfo}
              travelMode={route.mode} routeIndex={route.index} onRouteIndex={route.setIndex} />
          </div>
        </aside>

        <div className="results-list">
          <p className="result-count" aria-live="polite">
            {data ? `${results.length} rumah sakit` : ''}
            {data && sort === 'recommended' && results.length > 1 && <span className="muted"> · diurutkan oleh model AI CareRoute</span>}
          </p>
          {data?.notices.map((notice) => <p key={notice} className="notice">{notice}</p>)}
          {saveFailed && <p className="notice" role="alert">Browser memblokir penyimpanan, jadi rumah sakit tersimpan akan hilang saat dimuat ulang.</p>}

          {search.loading && <Skeletons label="Mencari rumah sakit" />}
          {search.error && (
            <Message title="Pencarian belum selesai" tone="error">
              <p>{search.error.message}</p>
              <button type="button" className="button button-primary" onClick={search.retry}>Coba lagi</button>
            </Message>
          )}
          {data && results.length === 0 && (
            <Message title="Tidak ada rumah sakit yang cocok">
              <p>{filtered ? 'Perluas jarak atau hapus filter.' : 'Coba pilih salah satu layanan pada filter.'}</p>
              {filtered && (
                <button type="button" className="button" onClick={() => update({ distance: '', status: '', rating: '' })}>
                  Hapus filter
                </button>
              )}
            </Message>
          )}
          <ol className="facility-list">
            {results.map((f, i) => (
              <FacilityRow key={f.id} facility={f} number={i + 1} scaleKm={scale} highlight={activeService}
                selected={selected === f.id} onSelect={setSelected} onRoute={toggleRoute} routing={route.target === f.id} />
            ))}
          </ol>

          {alternatives.length > 0 && (
            <section className="alternatives">
              <h2>Alternatif yang bisa dipertimbangkan</h2>
              <p className="muted">Rumah sakit ini menyediakan layanan yang sama tetapi di luar filter Anda, atau pilihan di atas melapor penuh.</p>
              <ol className="facility-list">
                {alternatives.map((f, i) => (
                  <FacilityRow key={f.id} facility={f} number={results.length ? undefined : i + 1} scaleKm={scale}
                    highlight={activeService} selected={selected === f.id} onSelect={setSelected}
                    onRoute={toggleRoute} routing={route.target === f.id} />
                ))}
              </ol>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
