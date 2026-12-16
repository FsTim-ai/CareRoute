import { MapPin, SendHorizontal } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { chatApi } from '../api/chatApi';
import { isEmergencyText } from '../lib/emergency';
import { useApp, type ChatEntry } from '../state/AppState';
import type { ChatResponse } from '../types';
import { FacilityRow, scaleFor } from './FacilityRow';
import { EmergencyBanner } from './Feedback';

const EXAMPLES = ['Anak saya demam dua hari, sebaiknya ke dokter apa?', 'Di mana saya bisa cek darah?', 'Rumah sakit mana yang punya dokter jantung?'];

function searchLink({ intent }: ChatResponse) {
  const params = new URLSearchParams({ service: intent.service! });
  if (intent.facility_type) params.set('type', intent.facility_type);
  return `/cari?${params}`;
}

interface Props {
  /** Tertanam di beranda: log percakapan bergulir di kotaknya sendiri, bukan di halaman. */
  compact?: boolean;
  prompts?: string[];
}

/** Percakapan, dipakai halaman asisten dan pratinjau di beranda. State ada di AppState. */
export function AssistantChat({ compact = false, prompts = EXAMPLES }: Props) {
  const { location, setLocationDialogOpen, chat, setChat, serviceLabel } = useApp();
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const banner = useRef<HTMLDivElement>(null);
  const emergency = chat.some((m) => (m.role === 'user' ? isEmergencyText(m.content) : m.response?.mode === 'emergency'));

  const last = chat[chat.length - 1];
  const urgent = !!last && (last.role === 'user' ? isEmergencyText(last.content) : last.response?.mode === 'emergency');

  // Panduan darurat harus tetap terlihat; selain itu tampilkan pesan terbaru dari awalnya.
  useEffect(() => {
    if (!chat.length) return;
    if (compact) {
      if (urgent) banner.current?.scrollIntoView({ block: 'nearest' });
      else if (log.current) log.current.scrollTop = log.current.scrollHeight;
      return;
    }
    if (urgent) window.scrollTo({ top: 0 });
    else end.current?.previousElementSibling?.scrollIntoView({ block: 'nearest' });
  }, [chat.length, sending, urgent, compact]);

  const deliver = async (history: ChatEntry[]) => {
    setSending(true);
    setError('');
    try {
      const response = await chatApi.send(
        history.slice(-10).map(({ role, content }) => ({ role, content: content.slice(0, 2000) })),
        location ? { lat: location.lat, lon: location.lon } : undefined,
      );
      setChat([...history, { role: 'assistant', content: response.reply, response }]);
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setSending(false);
    }
  };

  const send = (text: string) => {
    const content = text.trim();
    if (!content || sending) return;
    const history: ChatEntry[] = [...chat, { role: 'user', content }];
    setChat(history);
    setDraft('');
    void deliver(history);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    send(draft);
  };

  return (
    <>
      <div ref={banner}>{emergency && <EmergencyBanner />}</div>

      <div ref={log} className={compact ? 'chat chat-compact' : 'chat'} role="log" aria-live="polite" tabIndex={compact ? 0 : undefined}
        aria-label={compact ? 'Percakapan dengan asisten kesehatan' : undefined}>
        {chat.length === 0 && (
          <div className="chat-empty">
            <p>Coba salah satu pertanyaan ini</p>
            {prompts.map((text) => <button key={text} type="button" className="button" onClick={() => send(text)}>{text}</button>)}
          </div>
        )}
        {chat.map((entry, i) => (
          <div key={i} className={`turn turn-${entry.role}`}>
            <span className="visually-hidden">{entry.role === 'user' ? 'Anda menulis' : 'Asisten menjawab'}</span>
            <p className={entry.response?.mode === 'off_topic' ? 'bubble bubble-muted' : 'bubble'}>{entry.content}</p>
            {entry.response?.notice && <p className="turn-note">{entry.response.notice}</p>}
            {entry.response?.mode === 'ai' && <p className="turn-note">Dijawab oleh Gemini. Daftar rumah sakit diurutkan model AI CareRoute.</p>}
            {entry.response && entry.response.facilities.length > 0 && (
              <ol className="facility-list">
                {entry.response.facilities.map((f) => (
                  <FacilityRow key={f.id} facility={f} scaleKm={scaleFor(entry.response!.facilities)}
                    highlight={entry.response!.intent.service} />
                ))}
              </ol>
            )}
            {entry.response?.intent.service && (
              <p className="turn-actions">
                <Link to={searchLink(entry.response)} className="button">
                  Lihat semua hasil {serviceLabel(entry.response.intent.service).toLowerCase()}
                </Link>
                {!location && (
                  <button type="button" className="button button-quiet" onClick={() => setLocationDialogOpen(true)}>
                    <MapPin size={16} aria-hidden /> Atur lokasi
                  </button>
                )}
              </p>
            )}
          </div>
        ))}
        {sending && (
          <p className="typing" role="status">
            <span className="visually-hidden">Mengetik</span>
            <i aria-hidden /><i aria-hidden /><i aria-hidden />
          </p>
        )}
        {error && (
          <div className="message message-error" role="alert">
            <p>{error} Anda tetap bisa memakai <Link to="/cari">pencarian rumah sakit</Link>.</p>
            <button type="button" className="button" onClick={() => void deliver(chat)}>Kirim ulang</button>
          </div>
        )}
        <div ref={end} />
      </div>

      <form className="composer" onSubmit={submit}>
        <label htmlFor={compact ? 'message-home' : 'message'} className="visually-hidden">Pesan</label>
        <input id={compact ? 'message-home' : 'message'} value={draft} maxLength={1000} autoComplete="off"
          onChange={(e) => setDraft(e.target.value)} placeholder="Tanyakan seputar kesehatan…" />
        <button type="submit" className="button button-primary" disabled={sending || !draft.trim()}>
          <SendHorizontal size={18} aria-hidden /> Kirim
        </button>
      </form>
      {chat.length > 0 && (
        <button type="button" className="text-button" onClick={() => { setChat([]); setError(''); }}>Hapus percakapan</button>
      )}
    </>
  );
}
