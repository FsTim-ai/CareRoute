import { MapPin, Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../state/AppState';

export const DISTANCES = [3, 5, 10, 25];

/** Kolom pencarian di beranda. Mengirim akan membuka halaman hasil, yang memanggil model rekomendasi. */
export function SearchForm() {
  const navigate = useNavigate();
  const { meta, location, locating, setLocationDialogOpen } = useApp();
  const [need, setNeed] = useState('');
  const [error, setError] = useState('');

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const query = need.trim();
    if (query.length < 2) {
      setError('Tulis layanan atau keluhan yang dicari, misalnya "dokter anak" atau "cek darah".');
      document.getElementById('need')?.focus();
      return;
    }
    navigate(`/cari?${new URLSearchParams({ q: query })}`);
  };

  return (
    <form className="search-form" onSubmit={submit} noValidate role="search" aria-label="Cari rumah sakit">
      <div className="search-row">
        <label className="search-cell search-cell-wide" htmlFor="need">
          <Search size={18} aria-hidden />
          <span className="search-text">
            <span className="field-label">Layanan atau keluhan</span>
            <input
              id="need"
              value={need}
              maxLength={160}
              list="service-suggestions"
              placeholder="Contoh: dokter anak, cek darah, jantung"
              aria-invalid={!!error}
              aria-describedby="need-error"
              onChange={(e) => { setNeed(e.target.value); setError(''); }}
            />
          </span>
        </label>
        <datalist id="service-suggestions">
          {meta?.services.map((s) => <option key={s.id} value={s.label} />)}
        </datalist>

        <div className="search-cell">
          <MapPin size={18} aria-hidden />
          <span className="search-text">
            <span className="field-label">Lokasi Anda</span>
            <button type="button" className="field-button" onClick={() => setLocationDialogOpen(true)}>
              <span>{locating ? 'Mencari lokasi…' : (location?.label ?? 'Atur lokasi')}</span>
            </button>
          </span>
        </div>

        <button type="submit" className="search-submit">
          <Search size={18} aria-hidden /> Cari rumah sakit
        </button>
      </div>
      <p id="need-error" className="form-error" role="alert">{error}</p>
    </form>
  );
}
