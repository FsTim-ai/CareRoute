import { Link } from 'react-router-dom';
import type { ApiError } from '../api/client';
import { facilityApi } from '../api/facilityApi';
import { Message, Skeletons } from '../components/Feedback';
import { SaveButton } from '../components/FacilityRow';
import { StatusLine } from '../components/Status';
import { useApp } from '../state/AppState';
import { useAsync } from '../state/useAsync';

export function Saved() {
  const { saved, saveFailed } = useApp();
  const facilities = useAsync(saved.join(','), async (signal) => {
    const found = await Promise.all(
      saved.map((id) =>
        facilityApi.get(id, signal).catch((error: ApiError) => {
          if (error.status === 404) return { id, missing: true as const };
          throw error;
        }),
      ),
    );
    return found;
  });

  return (
    <div className="wrap page">
      <h1>Rumah sakit tersimpan</h1>
      <p className="muted">
        Disimpan di browser ini saja. Tidak ada akun, jadi daftar tidak tersinkron dan hilang bila data situs dihapus.
      </p>
      {saveFailed && <p className="notice" role="alert">Browser memblokir penyimpanan. Perubahan akan hilang saat halaman dimuat ulang.</p>}

      {saved.length === 0 ? (
        <Message title="Belum ada yang disimpan">
          <p>Tekan “Simpan” pada rumah sakit mana pun untuk menyimpannya di sini.</p>
          <Link to="/cari" className="button button-primary">Cari rumah sakit</Link>
        </Message>
      ) : facilities.loading ? (
        <Skeletons label="Memuat rumah sakit tersimpan" />
      ) : facilities.error ? (
        <Message title="Tidak bisa memuat daftar tersimpan" tone="error">
          <p>{facilities.error.message}</p>
          <button type="button" className="button button-primary" onClick={facilities.retry}>Coba lagi</button>
        </Message>
      ) : (
        <ul className="saved-list">
          {facilities.data?.map((f) =>
            'missing' in f ? (
              <li key={f.id}>
                <p>Salah satu rumah sakit tersimpan sudah tidak terdaftar.</p>
                <SaveButton id={f.id} name="rumah sakit yang tidak terdaftar" />
              </li>
            ) : (
              <li key={f.id}>
                <div>
                  <h2><Link to={`/rumah-sakit/${f.id}`}>{f.name}</Link></h2>
                  <p className="muted">{f.address ?? 'Alamat belum tersedia'}</p>
                  <StatusLine availability={f.availability} />
                </div>
                <SaveButton id={f.id} name={f.name} />
              </li>
            ),
          )}
        </ul>
      )}
    </div>
  );
}
