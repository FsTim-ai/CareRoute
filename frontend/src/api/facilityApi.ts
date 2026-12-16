import type { Facility, FacilityContext, Meta, Point } from '../types';
import { hasKeys, request } from './client';

const path = (id: string) => `/facilities/${encodeURIComponent(id)}`;

export const facilityApi = {
  meta: (signal?: AbortSignal) => request<Meta>('/meta', hasKeys('data_mode', 'services'), { signal }),
  get: (id: string, signal?: AbortSignal) => request<Facility>(path(id), hasKeys('id', 'availability'), { signal }),
  context: (id: string, origin: Point | undefined, signal?: AbortSignal) =>
    request<FacilityContext>(`${path(id)}/context`, hasKeys('facility', 'alternatives'), {
      body: { origin },
      signal,
    }),
};
