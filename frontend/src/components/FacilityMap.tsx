import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MAP_CENTER } from '../config';
import { focusPoints, haversineKm } from '../lib/geo';
import type { Point, RankedFacility, RouteInfo, TravelModeId } from '../types';

export interface MapProps {
  facilities: RankedFacility[];
  origin: Point | null;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  /** Rumah sakit tujuan rute. Rute digambar di dalam peta ini, tanpa membuka tab baru. */
  routeTo?: Point | null;
  onRoute?: (info: RouteInfo | null) => void;
  /** Moda kendaraan dan jalur terpilih (null = otomatis jalur tercepat). Hanya dipakai peta Google. */
  travelMode?: TravelModeId;
  routeIndex?: number | null;
  onRouteIndex?: (index: number) => void;
}

const pin = (text: string, className: string) =>
  L.divIcon({ html: `<span>${text}</span>`, className: `pin ${className}`, iconSize: [30, 30], iconAnchor: [15, 15] });

/** Peta OpenStreetMap, dipakai bila kunci Google Maps belum diisi. */
export default function FacilityMap({ facilities, origin, selectedId, onSelect, routeTo, onRoute }: MapProps) {
  const element = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const routeLayer = useRef<L.LayerGroup | null>(null);
  const markers = useRef(new Map<string, L.Marker>());
  const select = useRef(onSelect);
  const report = useRef(onRoute);
  const navigate = useNavigate();
  const go = useRef(navigate);
  const [tilesFailed, setTilesFailed] = useState(false);

  useEffect(() => {
    select.current = onSelect;
    report.current = onRoute;
    go.current = navigate;
  });

  useEffect(() => {
    // zoomAnimation off: Leaflet melempar error bila peta dilepas saat zoom.
    const instance = L.map(element.current!, { scrollWheelZoom: false, zoomAnimation: false }).setView([3.5952, 98.6722], 12);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    })
      .on('tileerror', () => setTilesFailed(true))
      .addTo(instance);
    map.current = instance;
    layer.current = L.layerGroup().addTo(instance);
    routeLayer.current = L.layerGroup().addTo(instance);
    const observer = new ResizeObserver(() => instance.invalidateSize());
    observer.observe(element.current!);
    return () => {
      observer.disconnect();
      instance.remove();
      map.current = null;
    };
  }, []);

  const signature = JSON.stringify([facilities.map((f) => f.id), origin?.lat, origin?.lon]);

  useEffect(() => {
    if (!map.current || !layer.current) return;
    layer.current.clearLayers();
    markers.current.clear();
    facilities.forEach((f, index) => {
      const marker = L.marker([f.lat, f.lon], {
        icon: pin(String(index + 1), 'pin-facility'),
        title: f.name,
        alt: `${index + 1}. ${f.name}`,
      })
        .on('click', () => select.current?.(f.id))
        .addTo(layer.current!);
      const label = document.createElement('a'); // textContent: nama adalah data, bukan HTML
      label.href = `/rumah-sakit/${encodeURIComponent(f.id)}`;
      label.textContent = f.name;
      label.addEventListener('click', (event) => {
        event.preventDefault();
        void go.current(label.getAttribute('href')!);
      });
      marker.bindPopup(label);
      markers.current.set(f.id, marker);
    });
    if (origin) {
      L.marker([origin.lat, origin.lon], { icon: pin('', 'pin-origin'), alt: 'Lokasi Anda', keyboard: false }).addTo(layer.current);
    }
    const points = focusPoints(facilities, origin, { lat: MAP_CENTER.lat, lon: MAP_CENTER.lng }).map((p): L.LatLngTuple => [p.lat, p.lon]);
    if (points.length) map.current.fitBounds(L.latLngBounds(points), { padding: [36, 36], maxZoom: 14 });
    // Gambar ulang hanya saat himpunan titik berubah, bukan di setiap render induk.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  useEffect(() => {
    markers.current.forEach((marker, id) => {
      marker.getElement()?.classList.toggle('pin-selected', id === selectedId);
      marker.setZIndexOffset(id === selectedId ? 1000 : 0);
    });
  }, [selectedId, signature]);

  // Rute: garis putus-putus asal ke tujuan (OpenStreetMap tidak punya layanan rute bawaan).
  useEffect(() => {
    routeLayer.current?.clearLayers();
    if (!map.current || !routeTo || !origin) {
      report.current?.(null);
      return;
    }
    const line = L.polyline([[origin.lat, origin.lon], [routeTo.lat, routeTo.lon]], { color: '#7357d4', weight: 5, dashArray: '8 8' });
    line.addTo(routeLayer.current!);
    map.current.fitBounds(line.getBounds(), { padding: [48, 48], maxZoom: 15 });
    report.current?.({ km: Math.round(haversineKm(origin, routeTo) * 10) / 10, minutes: null, kind: 'garis lurus' });
  }, [routeTo?.lat, routeTo?.lon, origin?.lat, origin?.lon]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="map-shell">
      {tilesFailed && <p className="map-warning" role="status">Sebagian gambar peta gagal dimuat. Daftar tetap bisa dipakai.</p>}
      <div ref={element} className="map" role="region" aria-label="Peta rumah sakit" />
    </div>
  );
}
