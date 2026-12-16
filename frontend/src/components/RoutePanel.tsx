import { Bike, Car, Footprints, Navigation, X, Zap } from 'lucide-react';
import { useCallback, useState } from 'react';
import { useApp } from '../state/AppState';
import type { RankedFacility, RouteInfo, TravelModeId } from '../types';

const MODES: { id: TravelModeId; label: string; Icon: typeof Car }[] = [
  { id: 'DRIVING', label: 'Mobil', Icon: Car },
  { id: 'TWO_WHEELER', label: 'Motor', Icon: Bike },
  { id: 'WALKING', label: 'Jalan kaki', Icon: Footprints },
];

/** Status rute yang dipakai halaman: tujuan, moda kendaraan, jalur terpilih, dan hasil dari peta. */
export function useRoute() {
  const [target, setTarget] = useState<string | null>(null);
  const [mode, setModeState] = useState<TravelModeId>('DRIVING');
  const [index, setIndex] = useState<number | null>(null);
  const [info, setInfo] = useState<RouteInfo | null>(null);
  const clear = useCallback(() => { setTarget(null); setInfo(null); setIndex(null); }, []);
  const toggle = useCallback((id: string) => {
    setInfo(null);
    setIndex(null);
    setTarget((current) => (current === id ? null : id));
  }, []);
  const setMode = useCallback((next: TravelModeId) => { setModeState(next); setInfo(null); setIndex(null); }, []);
  return { target, mode, index, info, setInfo, setIndex, clear, toggle, setMode };
}

interface Props {
  facility: RankedFacility | null;
  info: RouteInfo | null;
  mode: TravelModeId;
  onMode: (mode: TravelModeId) => void;
  onIndex: (index: number) => void;
  onClose: () => void;
}

/** Ringkasan rute di atas peta. Rutenya digambar di dalam peta, bukan di tab lain. */
export function RoutePanel({ facility, info, mode, onMode, onIndex, onClose }: Props) {
  const { location, setLocationDialogOpen } = useApp();
  if (!facility) return null;
  const options = info?.options ?? [];
  return (
    <div className="route-panel" role="status">
      <div className="route-panel-head">
        <Navigation size={18} aria-hidden />
        <strong>Rute ke {facility.name}</strong>
        <button type="button" className="icon-button" onClick={onClose} aria-label="Tutup rute">
          <X size={18} aria-hidden />
        </button>
      </div>

      <div className="mode-picker" role="group" aria-label="Pilih kendaraan">
        {MODES.map(({ id, label, Icon }) => (
          <button key={id} type="button" aria-pressed={mode === id} onClick={() => onMode(id)}>
            <Icon size={16} aria-hidden /> {label}
          </button>
        ))}
      </div>

      {!location ? (
        <p>
          <button type="button" className="text-button" onClick={() => setLocationDialogOpen(true)}>Atur lokasi</button>{' '}
          agar rute bisa digambar.
        </p>
      ) : !info ? (
        <p className="muted">Menghitung rute…</p>
      ) : info.kind === 'tidak tersedia' ? (
        <p>Tidak ada rute untuk kendaraan ini. Coba pilih kendaraan lain.</p>
      ) : info.kind === 'garis lurus' ? (
        <p>{info.km} km, garis lurus <span className="muted">(rute jalan belum tersedia)</span></p>
      ) : (
        <ul className="route-options">
          {options.map((o, i) => (
            <li key={`${o.summary}-${i}`}>
              <button type="button" aria-pressed={i === info.selected} onClick={() => onIndex(i)}>
                <span className="route-option-time">{o.minutes} menit</span>
                <span className="route-option-meta">{o.km} km · via {o.summary}</span>
                {i === info.fastest && <span className="route-fast"><Zap size={12} aria-hidden /> Tercepat</span>}
              </button>
            </li>
          ))}
          <li className="muted route-note">
            {mode === 'WALKING' ? 'Perkiraan berjalan kaki.' : 'Waktu memperhitungkan lalu lintas saat ini.'}
          </li>
        </ul>
      )}
    </div>
  );
}
