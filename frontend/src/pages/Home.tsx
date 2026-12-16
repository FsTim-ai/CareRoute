import {
  ArrowRight, ArrowUpRight, Baby, Brain, Check, FlaskConical, HeartHandshake, HeartPulse, MessageSquareText, Pill, Route,
  ScanLine, Search, Siren, Smile, Sparkles, Stethoscope, Syringe,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { recommendationApi } from '../api/recommendationApi';
import { AnalysisCard } from '../components/AnalysisCard';
import { AssistantChat } from '../components/AssistantChat';
import { FacilityCard } from '../components/FacilityCard';
import { Message, Skeletons } from '../components/Feedback';
import { HeartVisualization } from '../components/HeartVisualization';
import { MapPanel } from '../components/MapPanel';
import { Reveal } from '../components/Reveal';
import { SearchForm } from '../components/SearchForm';
import { useApp } from '../state/AppState';
import { useAsync } from '../state/useAsync';
import { useInView } from '../state/useInView';
import type { RecommendRequest } from '../types';

const SERVICES = [
  { id: 'emergency', label: 'Gawat darurat (IGD)', Icon: Siren, urgent: true },
  { id: 'general_consultation', label: 'Dokter umum', Icon: Stethoscope },
  { id: 'cardiology', label: 'Jantung', Icon: HeartPulse },
  { id: 'pediatrics', label: 'Dokter anak', Icon: Baby },
  { id: 'laboratory', label: 'Laboratorium', Icon: FlaskConical },
  { id: 'radiology', label: 'Rontgen dan USG', Icon: ScanLine },
  { id: 'maternity', label: 'Kandungan dan bersalin', Icon: HeartHandshake },
  { id: 'dental', label: 'Dokter gigi', Icon: Smile },
  { id: 'mental_health', label: 'Kesehatan jiwa', Icon: Brain },
  { id: 'vaccination', label: 'Vaksinasi', Icon: Syringe },
  { id: 'pharmacy', label: 'Apotek rumah sakit', Icon: Pill },
];

const STEPS = [
  { n: '1', title: 'Izinkan lokasi', text: 'Saat pertama membuka situs, browser meminta lokasi Anda. Bila menolak, pilih wilayah secara manual.' },
  { n: '2', title: 'Pilih layanan', text: 'Ketik keluhan atau pilih layanan, misalnya dokter anak atau cek darah.' },
  { n: '3', title: 'Lihat saran AI', text: 'Model AI mengurutkan rumah sakit dan menjelaskan alasannya. Rutenya digambar langsung di peta.' },
];

const TRUST = ['Tidak mendiagnosis', 'Data kosong tidak dianggap tersedia', 'Panduan darurat lebih dulu'];
const PROMPTS = ['Anak saya demam dua hari, sebaiknya ke dokter apa?', 'Di mana saya bisa cek darah?', 'Rumah sakit mana yang punya dokter jantung?'];
const FLOW = [
  { Icon: MessageSquareText, title: 'Anda bercerita', text: 'Dengan kata-kata sendiri.' },
  { Icon: Sparkles, title: 'Asisten memilih layanan', text: 'Frasa darurat dicek lebih dulu.' },
  { Icon: Route, title: 'Model AI memilih rumah sakit', text: 'Lengkap dengan jarak dan rute.' },
];

function Eyebrow({ children }: { children: string }) {
  return <p className="eyebrow">{children}</p>;
}

export function Home() {
  const { meta, location } = useApp();
  const body: RecommendRequest = {
    facility_type: 'hospital',
    sort: 'recommended',
    origin: location ? { lat: location.lat, lon: location.lon } : undefined,
  };
  const recs = useAsync(JSON.stringify(body), (signal) => recommendationApi.search(body, signal));
  const all = useMemo(() => recs.data?.results ?? [], [recs.data]);
  // Peta beranda: 8 rumah sakit teratas menurut model AI (terdekat bila lokasi diketahui).
  const top = useMemo(() => all.slice(0, 8), [all]);
  const [picked, setPicked] = useState<string | null>(null);
  const [mapRef, mapSeen] = useInView();
  const selected = top.find((f) => f.id === picked) ?? top[0] ?? null;
  const origin = location ? { lat: location.lat, lon: location.lon } : null;

  return (
    <>
      {/* ---------- Hero ---------- */}
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-glow" aria-hidden />
        <div className="hero-gridlines" aria-hidden />
        <div className="hero-grid">
          <div className="hero-copy">
            <p className="badge"><span className="badge-icon"><Sparkles size={13} aria-hidden /></span> RUMAH SAKIT DI MEDAN DAN INDONESIA</p>
            <h1 id="hero-title">
              <span className="h1-grad">Temukan rumah sakit</span>{' '}
              <span className="h1-line">yang tepat, lebih cepat</span>
            </h1>
            <p className="hero-lede">
              Pilih layanan yang Anda butuhkan. Model AI kami menyarankan rumah sakit terbaik berdasarkan jarak, tempat tidur, dan
              kelengkapan layanan, lalu menunjukkan rutenya di peta.
            </p>
            <div className="hero-actions">
              <Link to="/cari" className="btn-accent">Cari rumah sakit <ArrowUpRight size={18} aria-hidden /></Link>
              <Link to="/asisten" className="btn-ghost">Tanya asisten kesehatan</Link>
            </div>
            <ul className="hero-trust" aria-label="Prinsip CareRoute">
              {TRUST.map((t) => <li key={t}><Check size={14} aria-hidden />{t}</li>)}
            </ul>
          </div>

          <div className="hero-visual">
            <HeartVisualization />
            <AnalysisCard />
          </div>
        </div>

        <div className="hero-search"><SearchForm /></div>
      </section>

      {/* ---------- Cara pakai ---------- */}
      <section id="cara-pakai" className="block" aria-labelledby="how-title">
        <Reveal>
          <Eyebrow>CARA MEMAKAI</Eyebrow>
          <h2 id="how-title" className="display display-sm">Tiga langkah menuju rumah sakit</h2>
        </Reveal>
        <ol className="steps">
          {STEPS.map(({ n, title, text }, i) => (
            <Reveal as="li" key={n} delay={i * 90} className="step">
              <span className="step-n">{n}</span>
              <h3>{title}</h3>
              <p>{text}</p>
            </Reveal>
          ))}
        </ol>
        <ul className="chips" aria-label="Cari berdasarkan layanan">
          {SERVICES.map(({ id, label, Icon, ...rest }) => (
            <li key={id}>
              <Link to={`/cari?service=${id}`} className={'urgent' in rest ? 'chip-urgent' : undefined}>
                <Icon size={16} aria-hidden />{label}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* ---------- Peta dan saran ---------- */}
      <section id="peta" className="block" aria-labelledby="map-title">
        <div className="section-head">
          <div>
            <Eyebrow>{location ? 'DISARANKAN UNTUK ANDA' : 'RUMAH SAKIT DI PETA'}</Eyebrow>
            <h2 id="map-title" className="display display-sm">
              {location ? 'Rumah sakit di sekitar Anda' : 'Rumah sakit di Medan'}
            </h2>
          </div>
          <p>Peta ini tampil langsung di halaman. Pilih rumah sakit untuk melihat detail dan rutenya.</p>
        </div>

        {recs.loading && <Skeletons label="Memuat rumah sakit" />}
        {recs.error && (
          <Message title="Rumah sakit belum bisa dimuat" tone="error">
            <p>{recs.error.message}</p>
            <button type="button" className="button" onClick={recs.retry}>Coba lagi</button>
          </Message>
        )}
        {top.length > 0 && (
          <div className="map-board">
            <div ref={mapRef} className="map-frame">
              {mapSeen
                ? <MapPanel facilities={top} origin={origin} selectedId={selected?.id} onSelect={setPicked} />
                : <p className="map-fallback" role="status">Memuat peta…</p>}
            </div>
            <div className="map-detail" aria-live="polite">
              {selected && <FacilityCard facility={selected} />}
            </div>
          </div>
        )}
        {top.length > 0 && (
          <>
            <div className="fcard-grid">
              {top.slice(0, 3).map((f, i) => (
                <Reveal key={f.id} delay={i * 80}><FacilityCard facility={f} /></Reveal>
              ))}
            </div>
            <p className="center">
              <Link to="/cari" className="btn-accent">Lihat semua rumah sakit <ArrowRight size={18} aria-hidden /></Link>
            </p>
          </>
        )}
      </section>

      {/* ---------- Asisten AI ---------- */}
      <section id="asisten" className="block assistant-block" aria-labelledby="ai-title">
        <Reveal className="assistant-copy">
          <Eyebrow>ASISTEN KESEHATAN</Eyebrow>
          <h2 id="ai-title" className="display display-sm">Tanya dengan kata-kata Anda sendiri</h2>
          <p>
            Asisten hanya menjawab hal seputar kesehatan. Ia tidak mendiagnosis dan tidak menggantikan tenaga medis. Pesan yang
            terdengar darurat dijawab dengan panduan darurat lebih dulu.
          </p>
          <ol className="flow" aria-label="Cara kerja asisten">
            {FLOW.map(({ Icon, title, text }) => (
              <li key={title}>
                <span className="flow-icon"><Icon size={16} aria-hidden /></span>
                <span><strong>{title}</strong><small>{text}</small></span>
              </li>
            ))}
          </ol>
          <p className={meta?.ai_available ? 'ai-status ai-status-on' : 'ai-status'}>
            <span aria-hidden />
            {meta === null
              ? 'Memeriksa status asisten…'
              : meta.ai_available
                ? 'Gemini terhubung. Pesan dikirim ke Google.'
                : 'Gemini belum terhubung. Balasan memakai pencocokan kata kunci.'}
          </p>
          <Link to="/asisten" className="btn-ghost">Buka asisten penuh</Link>
        </Reveal>
        <Reveal className="assistant-card" delay={90}>
          <AssistantChat compact prompts={PROMPTS} />
        </Reveal>
      </section>

      {/* ---------- Ajakan akhir ---------- */}
      <section className="block" aria-labelledby="cta-title">
        <Reveal className="final-cta">
          <div className="final-cta-glow" aria-hidden />
          <p className="eyebrow">MULAI DARI KEBUTUHAN ANDA</p>
          <h2 id="cta-title" className="display display-sm">Pilih rumah sakit dengan informasi yang jelas</h2>
          <p>Cari layanan yang dibutuhkan, bandingkan, dan lihat rutenya langsung di peta.</p>
          <Link to="/cari" className="btn-accent"><Search size={18} aria-hidden /> Cari rumah sakit</Link>
        </Reveal>
      </section>
    </>
  );
}
