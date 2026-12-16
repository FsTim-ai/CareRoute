import { ArrowUpRight, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useApp } from '../state/AppState';

/** Pengenalan singkat asisten. Tidak mengklaim apa pun tentang kesehatan siapa pun dan tidak menjalankan analisis sendiri. */
export function AnalysisCard() {
  const { meta } = useApp();
  return (
    <aside className="glass analysis-card" aria-label="Tentang asisten kesehatan">
      <p className="analysis-label"><Sparkles size={14} aria-hidden /> ASISTEN KESEHATAN AI</p>
      <h2>Tanya soal kesehatan</h2>
      <p className="analysis-text">
        Ceritakan keluhan Anda, lalu asisten menunjukkan layanan dan rumah sakit yang cocok.
      </p>
      <svg className="analysis-wave" viewBox="0 0 200 28" aria-hidden="true" focusable="false">
        <path d="M0 14h46l8-10 12 22 12-18 8 6h114" pathLength={1} />
      </svg>
      <p className="analysis-status">
        <span className={meta?.ai_available ? 'dot dot-on' : 'dot'} aria-hidden />
        {meta === null ? 'Memeriksa status…' : meta.ai_available ? 'Gemini terhubung' : 'Mode kata kunci (Gemini belum diisi)'}
      </p>
      <Link to="/asisten" className="btn-accent btn-small">
        Tanya asisten <ArrowUpRight size={15} aria-hidden />
      </Link>
    </aside>
  );
}
