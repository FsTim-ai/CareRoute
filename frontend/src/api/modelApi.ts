import { hasKeys, request } from './client';

export interface ModelInfo {
  algorithm: string;
  features: { name: string; label: string; weight: number }[];
  metrics: { train: Metrics; test: Metrics; scenarios: number } | null;
  note: string | null;
}
export interface Metrics {
  top1: number;
  top3: number;
  mrr: number;
}

export const modelApi = {
  info: (signal?: AbortSignal) => request<ModelInfo>('/model', hasKeys('features', 'algorithm'), { signal }),
};
