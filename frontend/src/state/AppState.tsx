import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { facilityApi } from '../api/facilityApi';
import { config } from '../config';
import { readJson, writeJson } from '../lib/storage';
import type { ChatResponse, ChatTurn, Meta, UserLocation } from '../types';

export interface ChatEntry extends ChatTurn {
  response?: ChatResponse;
}

interface AppState {
  meta: Meta | null;
  emergencyNumbers: string[];
  serviceLabel: (id: string) => string;
  location: UserLocation | null;
  /** True selama browser menunggu izin atau hasil lokasi saat pertama masuk. */
  locating: boolean;
  setLocation: (location: UserLocation | null) => void;
  saved: string[];
  toggleSaved: (id: string) => void;
  saveFailed: boolean;
  locationDialogOpen: boolean;
  setLocationDialogOpen: (open: boolean) => void;
  chat: ChatEntry[];
  setChat: React.Dispatch<React.SetStateAction<ChatEntry[]>>;
}

const Context = createContext<AppState | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [meta, setMeta] = useState<Meta | null>(null);
  const [location, setLocationState] = useState(() => readJson<UserLocation | null>('session', 'careroute.location', null));
  const [saved, setSaved] = useState(() => readJson<string[]>('local', 'careroute.saved', []));
  const [saveFailed, setSaveFailed] = useState(false);
  const [locationDialogOpen, setLocationDialogOpen] = useState(false);
  // Menunggu izin lokasi sejak render pertama bila belum ada lokasi tersimpan, agar tidak berkedip.
  const [locating, setLocating] = useState(() => !readJson<UserLocation | null>('session', 'careroute.location', null) && 'geolocation' in navigator);
  const asked = useRef(false);
  // Percakapan hanya di memori, jadi keluhan kesehatan tidak ditulis ke penyimpanan.
  const [chat, setChat] = useState<ChatEntry[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    // Halaman melaporkan error API sendiri; meta hanya memperhalus label dan pilihan.
    facilityApi.meta(controller.signal).then(setMeta, () => undefined);
    return () => controller.abort();
  }, []);

  // Pertama kali masuk: minta lokasi perangkat otomatis. Bila ditolak, tawarkan pilihan manual satu kali.
  useEffect(() => {
    if (asked.current || location) return;
    asked.current = true;
    const fallback = () => {
      setLocating(false);
      if (readJson<boolean>('session', 'careroute.geoAsked', false)) return;
      writeJson('session', 'careroute.geoAsked', true);
      setLocationDialogOpen(true);
    };
    if (!('geolocation' in navigator)) {
      fallback();
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        const next: UserLocation = { lat: coords.latitude, lon: coords.longitude, label: 'Lokasi Anda saat ini', source: 'device' };
        setLocationState(next);
        writeJson('session', 'careroute.location', next);
      },
      fallback,
      { timeout: 15_000, maximumAge: 60_000, enableHighAccuracy: true },
    );
  }, [location]);

  const setLocation = useCallback((next: UserLocation | null) => {
    setLocationState(next);
    writeJson('session', 'careroute.location', next);
  }, []);

  const toggleSaved = useCallback(
    (id: string) => {
      const next = saved.includes(id) ? saved.filter((x) => x !== id) : [...saved, id];
      setSaved(next);
      setSaveFailed(!writeJson('local', 'careroute.saved', next));
    },
    [saved],
  );

  const value = useMemo<AppState>(
    () => ({
      meta,
      emergencyNumbers: meta?.emergency_numbers ?? config.defaultEmergencyNumbers,
      serviceLabel: (id) =>
        meta?.services.find((s) => s.id === id)?.label ??
        id.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()),
      location,
      locating,
      setLocation,
      saved,
      toggleSaved,
      saveFailed,
      locationDialogOpen,
      setLocationDialogOpen,
      chat,
      setChat,
    }),
    [meta, location, locating, setLocation, saved, toggleSaved, saveFailed, locationDialogOpen, chat],
  );

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useApp(): AppState {
  const state = useContext(Context);
  if (!state) throw new Error('useApp must be used inside AppStateProvider');
  return state;
}
