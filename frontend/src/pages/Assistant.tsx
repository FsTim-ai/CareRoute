import { ShieldCheck } from 'lucide-react';
import { AssistantChat } from '../components/AssistantChat';
import { useApp } from '../state/AppState';

export function Assistant() {
  const { meta } = useApp();
  return (
    <div className="wrap assistant">
      <header>
        <h1>Asisten kesehatan</h1>
        <p className="lede">Tanyakan hal seputar kesehatan: keluhan, jenis dokter yang tepat, atau rumah sakit yang cocok untuk Anda.</p>
        <p className="muted">
          <ShieldCheck size={15} aria-hidden /> Asisten hanya menjawab topik kesehatan. Ia bukan dokter: tidak mendiagnosis dan tidak
          meresepkan obat, dan bisa keliru.{' '}
          {meta?.ai_available
            ? 'Pesan Anda dikirim ke Google Gemini. Jangan tulis nama atau data pribadi.'
            : meta && 'Gemini belum terhubung, jadi balasan memakai pencocokan kata kunci.'}
        </p>
      </header>
      <AssistantChat />
    </div>
  );
}
