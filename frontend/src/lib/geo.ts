import type { Point } from '../types';

export function haversineKm(a: Point, b: Point): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** Titik yang dipakai untuk menentukan zoom awal: rumah sakit dalam 40 km dari lokasi Anda (atau pusat Medan),
 *  supaya peta tidak melebar ke seluruh Indonesia hanya karena ada rumah sakit di kota lain. */
export function focusPoints<T extends Point>(facilities: T[], origin: Point | null, fallback: Point): Point[] {
  const center = origin ?? fallback;
  const near = facilities.filter((f) => haversineKm(center, f) <= 40);
  const shown = near.length > 0 ? near : facilities;
  return origin ? [...shown, origin] : shown;
}
