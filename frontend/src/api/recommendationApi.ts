import type { RecommendRequest, RecommendResponse } from '../types';
import { hasKeys, request } from './client';

/** POST keeps coordinates out of URLs and server access logs. */
export const recommendationApi = {
  search: (body: RecommendRequest, signal?: AbortSignal) =>
    request<RecommendResponse>('/facilities/recommend', hasKeys('results', 'alternatives'), { body, signal }),
};
