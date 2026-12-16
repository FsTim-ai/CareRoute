import { MapPinOff } from 'lucide-react';
import { Component, lazy, Suspense, useState, type ReactNode } from 'react';
import { config } from '../config';
import type { MapProps } from './FacilityMap';

const FacilityMap = lazy(() => import('./FacilityMap'));
const GoogleFacilityMap = lazy(() => import('./GoogleFacilityMap'));

function NoMap({ reason }: { reason: string }) {
  return (
    <div className="map-fallback">
      <MapPinOff size={24} aria-hidden />
      <p><strong>Peta tidak tersedia</strong></p>
      <p className="muted">{reason}</p>
    </div>
  );
}

class MapBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <NoMap reason="Peta tidak bisa dimuat. Daftar rumah sakit tetap bisa dipakai." /> : this.props.children;
  }
}

/** Peta selalu tampil di dalam halaman. Google Maps bila kunci diisi; bila gagal atau kosong, OpenStreetMap. */
export function MapPanel(props: MapProps) {
  const [googleFailure, setGoogleFailure] = useState('');
  const useGoogle = config.useGoogle && !googleFailure;
  return (
    <MapBoundary>
      <Suspense fallback={<div className="map-fallback" role="status">Memuat peta…</div>}>
        {useGoogle ? (
          <GoogleFacilityMap {...props} onFail={setGoogleFailure} />
        ) : (
          <>
            {googleFailure && <p className="map-warning" role="status">{googleFailure} Memakai OpenStreetMap.</p>}
            <FacilityMap {...props} />
          </>
        )}
      </Suspense>
    </MapBoundary>
  );
}
