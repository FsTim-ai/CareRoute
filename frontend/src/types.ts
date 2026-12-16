/** Mirrors backend/app/schemas.py */
export type FacilityType = 'hospital' | 'clinic' | 'community_health' | 'laboratory' | 'pharmacy';
export type Status = 'available' | 'limited' | 'full' | 'unknown';
export type SortKey = 'recommended' | 'nearest' | 'fastest' | 'rating';
export type RoutingStatus = 'ok' | 'not_configured' | 'failed' | 'no_origin';

export type TravelModeId = 'DRIVING' | 'TWO_WHEELER' | 'WALKING';

export interface RouteOption {
  summary: string;
  km: number;
  minutes: number;
}

export interface RouteInfo {
  km: number;
  minutes: number | null;
  /** jalan: rute dari Google; garis lurus: cadangan; tidak tersedia: tidak ada rute untuk moda ini. */
  kind: 'jalan' | 'garis lurus' | 'tidak tersedia';
  /** Semua jalur yang ditemukan, dan indeks jalur yang ditampilkan dan yang tercepat. */
  options?: RouteOption[];
  selected?: number;
  fastest?: number;
}

export interface Point {
  lat: number;
  lon: number;
}

export interface UserLocation extends Point {
  label: string;
  source: 'device' | 'area' | 'manual';
}

export interface Availability {
  status: Status;
  reported_status: Status | null;
  updated_at: string | null;
  is_stale: boolean;
  source: string | null;
  beds_available: number | null;
  beds_total: number | null;
}

export interface Facility {
  id: string;
  name: string;
  type: FacilityType;
  address: string | null;
  area: string | null;
  city: string | null;
  kelas: string | null;
  lat: number;
  lon: number;
  services: string[];
  phone: string | null;
  website: string | null;
  hours: string | null;
  availability: Availability;
  rating: { value: number; count: number; source: string } | null;
}

export interface RankedFacility extends Facility {
  distance_km: number | null;
  distance_is_road: boolean;
  travel_minutes: number | null;
  estimated_minutes: number | null;
  ai_score: number | null;
  ai_rank: number | null;
  reasons: string[];
}

export interface Meta {
  data_mode: 'bundled' | 'file';
  ai_model: string;
  has_ratings: boolean;
  has_availability: boolean;
  services: { id: string; label: string }[];
  ai_available: boolean;
  routing_available: boolean;
  emergency_numbers: string[];
  stale_after_minutes: number;
}

export interface RecommendRequest {
  query?: string;
  service?: string;
  facility_type?: FacilityType;
  origin?: Point;
  max_distance_km?: number;
  availability?: Status[];
  min_rating?: number;
  sort?: SortKey;
}

export interface RecommendResponse {
  results: RankedFacility[];
  alternatives: RankedFacility[];
  matched_service: string | null;
  emergency: boolean;
  routing_status: RoutingStatus;
  data_mode: string;
  notices: string[];
}

export interface FacilityContext {
  facility: RankedFacility;
  alternatives: RankedFacility[];
  routing_status: RoutingStatus;
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatResponse {
  mode: 'ai' | 'fallback' | 'emergency' | 'off_topic';
  reply: string;
  intent: {
    service: string | null;
    facility_type: FacilityType | null;
    location_preference: string | null;
    max_distance_km: number | null;
    requirements: string[];
    next_action: 'search' | 'ask_location' | 'ask_clarification' | 'emergency' | 'none';
  };
  facilities: RankedFacility[];
  notice: string | null;
}

export interface Review {
  id: number;
  rating: number;
  comment: string;
  created_at: string;
}

export interface ReviewList {
  verified: Review[];
  unverified: Review[];
}
