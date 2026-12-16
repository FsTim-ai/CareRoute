import { useState, type FormEvent } from 'react';
import { reviewApi } from '../api/reviewApi';
import { dateTime } from '../lib/format';
import { browserToken } from '../lib/storage';
import { useAsync } from '../state/useAsync';

export function Reviews({ facilityId }: { facilityId: string }) {
  const reviews = useAsync(`reviews:${facilityId}`, (signal) => reviewApi.list(facilityId, signal));
  const [rating, setRating] = useState('');
  const [comment, setComment] = useState('');
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!rating || comment.trim().length < 10) {
      setFeedback({ ok: false, text: 'Pilih nilai dan tulis minimal 10 karakter.' });
      return;
    }
    setSending(true);
    setFeedback(null);
    try {
      await reviewApi.add(facilityId, { rating: Number(rating), comment: comment.trim(), author_token: browserToken() });
      setRating('');
      setComment('');
      setFeedback({ ok: true, text: 'Ulasan tersimpan.' });
      reviews.retry();
    } catch (error) {
      setFeedback({ ok: false, text: (error as Error).message });
    } finally {
      setSending(false);
    }
  };

  return (
    <section aria-labelledby="reviews-title">
      <h2 id="reviews-title">Ulasan</h2>
      <h3>Ulasan terverifikasi</h3>
      <p className="muted">Belum ada sumber ulasan terverifikasi yang terhubung.</p>

      <h3>Komentar pengunjung (belum diverifikasi)</h3>
      {reviews.loading && <p role="status">Memuat komentar…</p>}
      {reviews.error && (
        <p role="alert">
          {reviews.error.message} <button type="button" className="text-button" onClick={reviews.retry}>Coba lagi</button>
        </p>
      )}
      {reviews.data?.unverified.length === 0 && <p className="muted">Belum ada komentar.</p>}
      <ul className="review-list">
        {reviews.data?.unverified.map((r) => (
          <li key={r.id}>
            <p><strong>{r.rating} dari 5</strong> <span className="muted">{dateTime(r.created_at)}</span></p>
            <p>{r.comment}</p>
          </li>
        ))}
      </ul>

      <form className="review-form" onSubmit={submit} noValidate>
        <h3>Tulis komentar</h3>
        <p className="muted">Bersifat publik dan anonim. Jangan tulis nama atau data medis. Komentar tidak mengubah rating maupun urutan saran AI.</p>
        <label>
          Nilai
          <select value={rating} onChange={(e) => setRating(e.target.value)}>
            <option value="">Pilih</option>
            {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} dari 5</option>)}
          </select>
        </label>
        <label>
          Komentar
          <textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={600} rows={3} />
        </label>
        <button type="submit" className="button" disabled={sending}>{sending ? 'Menyimpan…' : 'Kirim komentar'}</button>
        <p className={feedback?.ok ? 'form-success' : 'form-error'} role="status">{feedback?.text}</p>
      </form>
    </section>
  );
}
