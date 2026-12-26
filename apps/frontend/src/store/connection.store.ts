import { create } from "zustand";

interface ConnectionState {
  /** true after a request got no answer at all (server down, network lost, timeout). */
  offline: boolean;
  setOffline: (offline: boolean) => void;
}

/** Whether the backend is reachable. Set by the axios interceptor, read by ConnectionBanner. */
export const useConnectionStore = create<ConnectionState>((set, get) => ({
  offline: false,
  setOffline: (offline) => {
    if (get().offline !== offline) set({ offline });
  },
}));
