import type { Availability, FacilityType, Status } from '../types';

export const TYPE_LABELS: Record<FacilityType, string> = {
  hospital: 'Rumah sakit',
  clinic: 'Klinik',
  community_health: 'Puskesmas',
  laboratory: 'Laboratorium',
  pharmacy: 'Apotek',
};

export const STATUS_LABELS: Record<Status, string> = {
  available: 'Tersedia',
  limited: 'Terbatas',
  full: 'Penuh',
  unknown: 'Belum diketahui',
};

export function timeAgo(iso: string): string {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return 'baru saja';
  if (minutes < 60) return `${minutes} menit lalu`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} jam lalu`;
  return `${Math.round(hours / 24)} hari lalu`;
}

export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

export function availabilityNote(a: Availability): string {
  if (!a.reported_status) return 'Belum ada data kapasitas';
  if (!a.updated_at) return 'Laporan tanpa waktu';
  if (a.is_stale) {
    return `Laporan lama (${timeAgo(a.updated_at)}, tertulis "${STATUS_LABELS[a.reported_status].toLowerCase()}")`;
  }
  return `Diperbarui ${timeAgo(a.updated_at)}`;
}

/** Daftar dengan kata hubung: "a, b, dan c". */
export const sentence = (parts: string[]) =>
  parts.length > 1 ? `${parts.slice(0, -1).join(', ')} dan ${parts[parts.length - 1]}` : (parts[0] ?? '');
