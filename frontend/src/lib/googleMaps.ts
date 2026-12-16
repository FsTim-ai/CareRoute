/** Memuat Maps JavaScript API satu kali. Google melaporkan kunci yang ditolak lewat callback global, bukan promise. */
declare global {
  interface Window {
    gm_authFailure?: () => void;
    __careRouteMapsReady?: () => void;
  }
}

let loading: Promise<void> | null = null;
const authListeners = new Set<() => void>();

/** Dipanggil saat Google menolak kunci (salah, referrer diblokir, tagihan mati). Mengembalikan fungsi berhenti. */
export function onGoogleAuthFailure(listener: () => void): () => void {
  authListeners.add(listener);
  return () => authListeners.delete(listener);
}

export function loadGoogleMaps(key: string): Promise<void> {
  if (loading) return loading;
  loading = new Promise<void>((resolve, reject) => {
    window.gm_authFailure = () => authListeners.forEach((listener) => listener());
    window.__careRouteMapsReady = () => {
      Promise.all([
        google.maps.importLibrary('maps'),
        google.maps.importLibrary('marker'),
        google.maps.importLibrary('routes'),
      ]).then(() => resolve(), reject);
    };
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly&loading=async&language=id&region=ID&callback=__careRouteMapsReady`;
    script.async = true;
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new Error('Skrip Google Maps tidak bisa dimuat.'));
    };
    document.head.append(script);
  });
  return loading;
}
