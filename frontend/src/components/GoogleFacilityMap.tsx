import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { config, MAP_CENTER } from '../config';
import { focusPoints, haversineKm } from '../lib/geo';
import { loadGoogleMaps, onGoogleAuthFailure } from '../lib/googleMaps';
import { useTheme } from '../state/Theme';
import type { RouteOption } from '../types';
import type { MapProps } from './FacilityMap';

/** Sembunyikan semua tempat bawaan Google (toko, restoran, klinik, apotek) dan transit.
 *  Yang tampil hanya rumah sakit dari data CareRoute sendiri. */
const BASE_STYLE: google.maps.MapTypeStyle[] = [
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
];

const DARK_STYLE: google.maps.MapTypeStyle[] = [
  { elementType: 'geometry', stylers: [{ color: '#1b2133' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#a5adbd' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#101421' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#2b3450' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0b1220' }] },
];

const TEAL = '#0b7f7e';
const VIOLET = '#7357d4';

const markerIcon = (selected: boolean): google.maps.Symbol => ({
  path: google.maps.SymbolPath.CIRCLE,
  scale: selected ? 17 : 14,
  fillColor: selected ? VIOLET : TEAL,
  fillOpacity: 1,
  strokeColor: '#ffffff',
  strokeWeight: 2,
});

interface Props extends MapProps {
  /** Dipanggil bila Google gagal dimuat atau menolak kunci, supaya pemanggil beralih ke peta lain. */
  onFail: (reason: string) => void;
}

interface ComputedRoute {
  path: { lat: number; lng: number }[];
  distanceMeters: number;
  durationMillis: number;
  description?: string;
}
interface RoutesLibrary {
  Route: { computeRoutes(request: Record<string, unknown>): Promise<{ routes: ComputedRoute[] }> };
}
interface RouteData {
  options: RouteOption[];
  paths: { lat: number; lng: number }[][];
  fastest: number;
  straight?: boolean;
  none?: boolean;
}

export default function GoogleFacilityMap({
  facilities, origin, selectedId, onSelect, routeTo, onRoute, travelMode: mode = 'DRIVING', routeIndex = null, onRouteIndex, onFail,
}: Props) {
  const element = useRef<HTMLDivElement>(null);
  const map = useRef<google.maps.Map | null>(null);
  const info = useRef<google.maps.InfoWindow | null>(null);
  const markers = useRef(new Map<string, google.maps.Marker>());
  const extras = useRef<google.maps.Marker[]>([]);
  const [routeData, setRouteData] = useState<RouteData | null>(null);
  const pick = useRef(onRouteIndex);
  const select = useRef(onSelect);
  const fail = useRef(onFail);
  const report = useRef(onRoute);
  const navigate = useNavigate();
  const go = useRef(navigate);
  const { theme } = useTheme();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    select.current = onSelect;
    fail.current = onFail;
    report.current = onRoute;
    pick.current = onRouteIndex;
    go.current = navigate;
  });

  useEffect(() => {
    let cancelled = false;
    const registry = markers.current;
    const off = onGoogleAuthFailure(() => fail.current('Google menolak kunci API. Periksa pembatasan referrer dan penagihan.'));
    loadGoogleMaps(config.googleMapsKey).then(
      () => {
        if (cancelled || !element.current) return;
        map.current = new google.maps.Map(element.current, {
          center: MAP_CENTER,
          zoom: 12,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: true,
          gestureHandling: 'cooperative',
        });
        info.current = new google.maps.InfoWindow();
        setReady(true);
      },
      (error: Error) => !cancelled && fail.current(error.message),
    );
    return () => {
      cancelled = true;
      off();
      registry.forEach((marker) => marker.setMap(null));
      extras.current.forEach((marker) => marker.setMap(null));
      registry.clear();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    map.current?.setOptions({ styles: theme === 'dark' ? [...DARK_STYLE, ...BASE_STYLE] : BASE_STYLE });
  }, [theme, ready]);

  const signature = JSON.stringify([facilities.map((f) => f.id), origin?.lat, origin?.lon]);

  useEffect(() => {
    if (!ready || !map.current) return;
    markers.current.forEach((marker) => marker.setMap(null));
    extras.current.forEach((marker) => marker.setMap(null));
    markers.current.clear();
    extras.current = [];
    const bounds = new google.maps.LatLngBounds();

    facilities.forEach((f, index) => {
      const marker = new google.maps.Marker({
        map: map.current,
        position: { lat: f.lat, lng: f.lon },
        title: f.name,
        icon: markerIcon(false),
        label: { text: String(index + 1), color: '#ffffff', fontWeight: '700', fontSize: '12px' },
      });
      marker.addListener('click', () => {
        select.current?.(f.id);
        const link = document.createElement('a'); // textContent: nama adalah data, bukan HTML
        link.href = `/rumah-sakit/${encodeURIComponent(f.id)}`;
        link.textContent = f.name;
        link.addEventListener('click', (event) => {
          event.preventDefault();
          void go.current(link.getAttribute('href')!);
        });
        info.current?.setContent(link);
        info.current?.open({ map: map.current!, anchor: marker });
      });
      markers.current.set(f.id, marker);
    });

    if (origin) {
      const start = new google.maps.Marker({
        map: map.current,
        position: { lat: origin.lat, lng: origin.lon },
        title: 'Lokasi Anda',
        icon: { path: google.maps.SymbolPath.CIRCLE, scale: 8, fillColor: '#ffffff', fillOpacity: 1, strokeColor: '#2563eb', strokeWeight: 5 },
      });
      extras.current.push(start);
    }
    focusPoints(facilities, origin, { lat: MAP_CENTER.lat, lon: MAP_CENTER.lng }).forEach((p) => bounds.extend({ lat: p.lat, lng: p.lon }));

    if (!bounds.isEmpty()) {
      map.current.fitBounds(bounds, 40);
      google.maps.event.addListenerOnce(map.current, 'idle', () => {
        if ((map.current?.getZoom() ?? 0) > 14) map.current?.setZoom(14);
      });
    }
    // Gambar ulang hanya saat himpunan titik berubah, bukan di setiap render induk.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, ready]);

  useEffect(() => {
    markers.current.forEach((marker, id) => {
      const on = id === selectedId;
      marker.setIcon(markerIcon(on));
      marker.setZIndex(on ? 1000 : 0);
    });
  }, [selectedId, signature, ready]);

  // Rute dihitung dengan Routes API (baru). Directions API lama tidak aktif di proyek baru Google.
  // Hasilnya: beberapa jalur alternatif; yang tercepat dipilih otomatis dan bisa diganti pengguna.
  useEffect(() => {
    if (!ready || !map.current) return;
    setRouteData(null);
    if (!routeTo || !origin) {
      report.current?.(null);
      return;
    }
    let cancelled = false;
    const from = { lat: origin.lat, lng: origin.lon };
    const to = { lat: routeTo.lat, lng: routeTo.lon };

    const straight = () => {
      if (cancelled || !map.current) return;
      setRouteData({ options: [], paths: [], fastest: 0, straight: true });
    };

    void (async () => {
      try {
        const { Route } = (await google.maps.importLibrary('routes')) as unknown as RoutesLibrary;
        const base = {
          origin: from,
          destination: to,
          travelMode: mode,
          computeAlternativeRoutes: true,
          fields: ['path', 'distanceMeters', 'durationMillis', 'description'],
        };
        let routes: ComputedRoute[];
        try {
          // Waktu tempuh memperhitungkan lalu lintas saat ini (tidak tersedia untuk jalan kaki).
          ({ routes } = await Route.computeRoutes(mode === 'WALKING' ? base : { ...base, routingPreference: 'TRAFFIC_AWARE' }));
        } catch {
          ({ routes } = await Route.computeRoutes(base));
        }
        if (cancelled) return;
        if (!routes?.length) {
          setRouteData({ options: [], paths: [], fastest: 0, none: true });
          return;
        }
        const options: RouteOption[] = routes.map((r) => ({
          summary: r.description ?? 'Rute',
          km: Math.round(r.distanceMeters / 100) / 10,
          minutes: Math.max(1, Math.round(r.durationMillis / 60_000)),
        }));
        const fastest = options.reduce((best, o, i) => (o.minutes < options[best].minutes ? i : best), 0);
        setRouteData({ options, paths: routes.map((r) => r.path.map((p) => ({ lat: p.lat, lng: p.lng }))), fastest });
      } catch {
        straight();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [routeTo?.lat, routeTo?.lon, origin?.lat, origin?.lon, mode, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  // Menggambar jalur: yang dipilih ungu tebal, alternatif abu-abu (klik untuk memilih).
  useEffect(() => {
    if (!ready || !map.current || !routeData || !routeTo || !origin) return;
    const gmap = map.current;
    const lines: google.maps.Polyline[] = [];
    const bounds = new google.maps.LatLngBounds();

    if (routeData.straight || routeData.none) {
      const from = { lat: origin.lat, lng: origin.lon };
      const to = { lat: routeTo.lat, lng: routeTo.lon };
      if (routeData.straight) {
        lines.push(new google.maps.Polyline({
          map: gmap, path: [from, to], strokeColor: VIOLET, strokeOpacity: 0,
          icons: [{ icon: { path: 'M 0,-1 0,1', strokeOpacity: 1, scale: 3 }, offset: '0', repeat: '14px' }],
        }));
      }
      bounds.extend(from);
      bounds.extend(to);
      gmap.fitBounds(bounds, 60);
      report.current?.(routeData.straight
        ? { km: Math.round(haversineKm(origin, routeTo) * 10) / 10, minutes: null, kind: 'garis lurus' }
        : { km: 0, minutes: null, kind: 'tidak tersedia' });
      return () => lines.forEach((l) => l.setMap(null));
    }

    const selected = Math.min(routeIndex ?? routeData.fastest, routeData.paths.length - 1);
    routeData.paths.forEach((path, i) => {
      const on = i === selected;
      const line = new google.maps.Polyline({
        map: gmap, path, zIndex: on ? 2 : 1, clickable: !on,
        strokeColor: on ? VIOLET : '#94a3b8', strokeOpacity: on ? 0.95 : 0.85, strokeWeight: on ? 7 : 5,
      });
      line.addListener('click', () => pick.current?.(i));
      lines.push(line);
      path.forEach((p) => bounds.extend(p));
    });
    gmap.fitBounds(bounds, 60);
    const chosen = routeData.options[selected];
    report.current?.({ km: chosen.km, minutes: chosen.minutes, kind: 'jalan', options: routeData.options, selected, fastest: routeData.fastest });
    return () => lines.forEach((l) => l.setMap(null));
  }, [routeData, routeIndex, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="map-shell">
      <div ref={element} className="map" role="region" aria-label="Peta rumah sakit" />
    </div>
  );
}
