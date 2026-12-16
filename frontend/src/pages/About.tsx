import { Link } from 'react-router-dom';
import { modelApi } from '../api/modelApi';
import { useApp } from '../state/AppState';
import { useAsync } from '../state/useAsync';

const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

export function About() {
  const { meta } = useApp();
  const model = useAsync('model', (signal) => modelApi.info(signal));
  const features = model.data?.features ?? [];
  const biggest = Math.max(0.01, ...features.map((f) => Math.abs(f.weight)));
  const hours = meta ? Math.round((meta.stale_after_minutes / 60) * 10) / 10 : null;

  return (
    <div className="wrap page prose">
      <h1>Cara kerja AI</h1>
      <p className="lede">
        Rumah sakit yang disarankan ditentukan oleh model AI buatan sendiri yang berjalan di server CareRoute. Model ini tidak
        memanggil API pihak ketiga.
      </p>

      <h2>Bagaimana urutannya ditentukan</h2>
      <ol>
        <li>Rumah sakit harus menyediakan layanan yang Anda cari. Aturan ini tidak bisa dikalahkan skor apa pun.</li>
        <li>Model AI menilai setiap rumah sakit dari jarak, waktu tempuh, tempat tidur kosong, status ketersediaan, rating, kelas rumah sakit, dan kelengkapan layanan.</li>
        <li>Saat darurat, waktu tempuh dan kemampuan IGD diberi bobot jauh lebih besar.</li>
        <li>Rumah sakit yang melapor penuh selalu ditaruh di belakang.</li>
      </ol>
      <p>
        Data yang kosong dianggap netral, bukan “penuh” atau “tersedia”. Persentase “cocok” adalah peluang di antara 5 pilihan teratas, bukan
        jaminan medis.
      </p>

      <h2>Bobot yang dipelajari model</h2>
      {model.loading && <p className="muted" role="status">Memuat bobot model…</p>}
      {model.error && <p className="muted">Bobot model tidak bisa dimuat.</p>}
      {features.length > 0 && (
        <>
          <p className="muted">Bobot positif membuat rumah sakit lebih disarankan; bobot negatif menurunkannya. Nilai dihitung pada fitur yang sudah distandarkan.</p>
          <ul className="weights">
            {features.map((f) => (
              <li key={f.name}>
                <span>{f.label}</span>
                <span className="weight-track" aria-hidden>
                  <span className={f.weight >= 0 ? 'weight-bar weight-pos' : 'weight-bar weight-neg'}
                    style={{ width: `${(Math.abs(f.weight) / biggest) * 100}%` }} />
                </span>
                <strong>{f.weight > 0 ? '+' : ''}{f.weight.toFixed(2)}</strong>
              </li>
            ))}
          </ul>
        </>
      )}
      {model.data?.metrics && (
        <p>
          Pada {model.data.metrics.scenarios.toLocaleString('id-ID')} skenario simulasi di Medan, pilihan teratas model cocok dengan
          pilihan yang benar di {pct(model.data.metrics.test.top1)} kasus uji, dan pilihan benar masuk 3 teratas di{' '}
          {pct(model.data.metrics.test.top3)}.
        </p>
      )}
      <p className="muted">
        Model dilatih pada data simulasi karena belum ada data pilihan pasien yang nyata. Penjelasan algoritma, alasan
        memilihnya, dan hasilnya ada di notebook <code>notebooks/Model_AI_Rekomendasi_RS.ipynb</code>.
      </p>

      <h2>Ketersediaan tempat tidur</h2>
      <p>
        Status ditampilkan hanya bila sumber data menyediakannya.{hours !== null && ` Laporan yang lebih tua dari ${hours} jam ditampilkan sebagai belum diketahui.`}{' '}
        Kapasitas dan rating pada data bawaan adalah angka simulasi. Selalu hubungi rumah sakit sebelum berangkat.
      </p>

      <h2>Yang terhubung saat ini</h2>
      {meta ? (
        <dl className="facts">
          <dt>Data rumah sakit</dt>
          <dd>{meta.data_mode === 'bundled' ? 'Daftar rumah sakit Medan dan kota besar lain (data bawaan, koordinat perkiraan)' : 'File data dari operator'}</dd>
          <dt>Kapasitas langsung dari rumah sakit</dt><dd>Belum terhubung</dd>
          <dt>Waktu tempuh</dt><dd>{meta.routing_available ? 'Server rute terpasang' : 'Perkiraan dari jarak (rute lengkap digambar Google Maps di peta)'}</dd>
          <dt>Chatbot kesehatan</dt><dd>{meta.ai_available ? 'Gemini terhubung' : 'Mode kata kunci (Gemini belum diisi)'}</dd>
          <dt>Ulasan terverifikasi</dt><dd>Belum terhubung</dd>
        </dl>
      ) : (
        <p className="muted">Status koneksi tidak tersedia.</p>
      )}

      <h2>Informasi Anda</h2>
      <p>
        Lokasi diminta saat pertama masuk dan hanya disimpan di tab browser ini. Rumah sakit tersimpan ada di browser ini. Percakapan
        dihapus saat halaman dimuat ulang. Selengkapnya di <Link to="/privasi">Kebijakan Privasi</Link>.
      </p>
    </div>
  );
}
