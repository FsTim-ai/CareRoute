import { Phone, Siren } from 'lucide-react';
import type { ReactNode } from 'react';
import { useApp } from '../state/AppState';

export function EmergencyBanner() {
  const { emergencyNumbers } = useApp();
  return (
    <div className="emergency-banner" role="alert">
      <Siren size={26} aria-hidden />
      <div>
        <strong>Bila ini mengancam nyawa, segera minta bantuan.</strong>
        <p>Jangan menunggu hasil pencarian atau balasan chat. Pergi ke IGD terdekat bila aman untuk dilakukan.</p>
      </div>
      <div className="emergency-calls">
        {emergencyNumbers.map((number) => (
          <a key={number} className="button button-call" href={`tel:${number}`}>
            <Phone size={16} aria-hidden /> Telepon {number}
          </a>
        ))}
      </div>
    </div>
  );
}

export function Skeletons({ label }: { label: string }) {
  return (
    <div role="status">
      <span className="visually-hidden">{label}</span>
      {[0, 1, 2].map((i) => (
        <div key={i} className="skeleton" aria-hidden>
          <span /><span /><span />
        </div>
      ))}
    </div>
  );
}

export function Message({ title, children, tone }: { title: string; children?: ReactNode; tone?: 'error' }) {
  return (
    <div className={tone === 'error' ? 'message message-error' : 'message'} role={tone === 'error' ? 'alert' : undefined}>
      <h2>{title}</h2>
      {children}
    </div>
  );
}
