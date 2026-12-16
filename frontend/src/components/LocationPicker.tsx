import { LocateFixed, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AREAS } from '../config';
import { useApp } from '../state/AppState';

const GEO_ERRORS: Record<number, string> = {
  1: 'Izin lokasi ditolak. Pilih wilayah di bawah ini, atau izinkan lokasi di pengaturan browser.',
  2: 'Perangkat tidak bisa menentukan lokasi. Pilih wilayah di bawah ini.',
  3: 'Mencari lokasi terlalu lama. Coba lagi atau pilih wilayah di bawah ini.',
};

/** Jendela pilihan lokasi. Dibuka otomatis bila izin lokasi browser ditolak, dan bisa dibuka lagi dari tombol lokasi. */
export function LocationDialog() {
  const { location, setLocation, locationDialogOpen, setLocationDialogOpen } = useApp();
  const ref = useRef<HTMLDialogElement>(null);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');
  const [coords, setCoords] = useState('');

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (locationDialogOpen && !dialog.open) dialog.showModal();
    if (!locationDialogOpen && dialog.open) dialog.close();
  }, [locationDialogOpen]);

  const close = () => {
    setError('');
    setLocationDialogOpen(false);
  };

  const useDevice = () => {
    setError('');
    if (!('geolocation' in navigator)) {
      setError('Browser ini tidak bisa membagikan lokasi. Pilih wilayah di bawah ini.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords: c }) => {
        setLocating(false);
        setLocation({ lat: c.latitude, lon: c.longitude, label: 'Lokasi Anda saat ini', source: 'device' });
        close();
      },
      (failure) => {
        setLocating(false);
        setError(GEO_ERRORS[failure.code] ?? GEO_ERRORS[2]);
      },
      { timeout: 15_000, maximumAge: 60_000, enableHighAccuracy: true },
    );
  };

  const submitCoords = (event: FormEvent) => {
    event.preventDefault();
    const match = coords.trim().match(/^(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)$/);
    const lat = Number(match?.[1]);
    const lon = Number(match?.[2]);
    if (!match || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
      setError('Isi lintang lalu bujur, contoh 3.5952, 98.6722.');
      return;
    }
    setLocation({ lat, lon, label: `${lat.toFixed(3)}, ${lon.toFixed(3)}`, source: 'manual' });
    setCoords('');
    close();
  };

  return (
    <dialog ref={ref} className="dialog" onClose={close} aria-labelledby="location-title">
      <div className="dialog-head">
        <h2 id="location-title">Dari mana Anda berangkat?</h2>
        <button type="button" className="icon-button" onClick={close} aria-label="Tutup">
          <X size={20} aria-hidden />
        </button>
      </div>
      <p className="muted">Dipakai untuk menghitung jarak, waktu tempuh, dan menyarankan rumah sakit terdekat. Hanya disimpan di tab browser ini.</p>

      <button type="button" className="button button-primary button-block" onClick={useDevice} disabled={locating}>
        <LocateFixed size={18} aria-hidden />
        {locating ? 'Mencari lokasi Anda…' : 'Gunakan lokasi saya sekarang'}
      </button>

      <p className="form-error" role="alert">{error}</p>

      <fieldset className="area-list">
        <legend>Atau pilih wilayah</legend>
        {AREAS.map((area) => (
          <button
            key={area.label}
            type="button"
            className="area-option"
            aria-pressed={location?.label === area.label}
            onClick={() => {
              setLocation({ ...area, source: 'area' });
              close();
            }}
          >
            {area.label}
          </button>
        ))}
      </fieldset>

      <form className="inline-form" onSubmit={submitCoords}>
        <label htmlFor="coords">Atau isi koordinat</label>
        <div>
          <input id="coords" value={coords} onChange={(e) => setCoords(e.target.value)} placeholder="3.5952, 98.6722" />
          <button type="submit" className="button">Atur</button>
        </div>
      </form>

      {location && (
        <button type="button" className="text-button" onClick={() => { setLocation(null); close(); }}>
          Hapus lokasi saya
        </button>
      )}
    </dialog>
  );
}
