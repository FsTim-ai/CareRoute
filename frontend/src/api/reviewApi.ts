import type { Review, ReviewList } from '../types';
import { hasKeys, request } from './client';

const path = (id: string) => `/facilities/${encodeURIComponent(id)}/reviews`;

export const reviewApi = {
  list: (id: string, signal?: AbortSignal) => request<ReviewList>(path(id), hasKeys('unverified'), { signal }),
  add: (id: string, body: { rating: number; comment: string; author_token: string }) =>
    request<Review>(path(id), hasKeys('id', 'comment'), { body }),
};
