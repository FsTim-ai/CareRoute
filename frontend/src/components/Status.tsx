import { CircleAlert, CircleCheck, CircleHelp, CircleX } from 'lucide-react';
import { availabilityNote, STATUS_LABELS } from '../lib/format';
import type { Availability, Status } from '../types';

const ICONS: Record<Status, typeof CircleCheck> = {
  available: CircleCheck,
  limited: CircleAlert,
  full: CircleX,
  unknown: CircleHelp,
};

export function StatusLine({ availability }: { availability: Availability }) {
  const Icon = ICONS[availability.status];
  const beds =
    availability.beds_available !== null && availability.beds_total !== null && !availability.is_stale
      ? ` · ${availability.beds_available} dari ${availability.beds_total} tempat tidur kosong`
      : '';
  return (
    <p className="status-line">
      <span className={`status status-${availability.status}`}>
        <Icon size={15} aria-hidden />
        {STATUS_LABELS[availability.status]}
      </span>
      <span className="muted">{availabilityNote(availability)}{beds}</span>
    </p>
  );
}
