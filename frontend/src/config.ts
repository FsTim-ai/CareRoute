const googleMapsKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim();

export const config = {
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL?.trim() || '/api').replace(/\/$/, ''),
  googleMapsKey,
  /** Kunci Google Maps diisi: pakai Google Maps. Kosong: pakai OpenStreetMap. */
  useGoogle: googleMapsKey !== '',
  defaultEmergencyNumbers: ['112', '119'],
};

/** Pilihan manual bila izin lokasi ditolak. Titik tengah perkiraan. */
export const AREAS = [
  { label: 'Medan Kota, Medan', lat: 3.585, lon: 98.687 },
  { label: 'Medan Petisah, Medan', lat: 3.59, lon: 98.668 },
  { label: 'Medan Baru, Medan', lat: 3.572, lon: 98.656 },
  { label: 'Medan Johor, Medan', lat: 3.54, lon: 98.66 },
  { label: 'Medan Helvetia, Medan', lat: 3.615, lon: 98.645 },
  { label: 'Medan Sunggal, Medan', lat: 3.595, lon: 98.615 },
  { label: 'Medan Tembung, Medan', lat: 3.595, lon: 98.73 },
  { label: 'Medan Amplas, Medan', lat: 3.545, lon: 98.705 },
  { label: 'Medan Belawan, Medan', lat: 3.78, lon: 98.69 },
  { label: 'Banda Aceh', lat: 5.5483, lon: 95.3238 },
  { label: 'Pekanbaru', lat: 0.5071, lon: 101.4478 },
  { label: 'Padang', lat: -0.9471, lon: 100.4172 },
  { label: 'Palembang', lat: -2.9761, lon: 104.7754 },
  { label: 'Jakarta Pusat', lat: -6.1862, lon: 106.8342 },
  { label: 'Bandung', lat: -6.9175, lon: 107.6191 },
  { label: 'Yogyakarta', lat: -7.7956, lon: 110.3695 },
  { label: 'Surabaya', lat: -7.2575, lon: 112.7521 },
  { label: 'Denpasar', lat: -8.65, lon: 115.2167 },
  { label: 'Makassar', lat: -5.1477, lon: 119.4327 },
];

/** Titik awal peta sebelum data dimuat: Kota Medan. */
export const MAP_CENTER = { lat: 3.5952, lng: 98.6722 };
