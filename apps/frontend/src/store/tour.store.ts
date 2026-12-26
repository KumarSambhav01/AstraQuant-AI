import { create } from "zustand";

interface TourState {
  /** The guided tour is on screen. */
  active: boolean;
  step: number;
  /** The first-login offer was answered (or the tour started) in this session. */
  offerHandled: boolean;
  /** The first-login voice welcome was closed in this session (the tour is offered after it). */
  welcomeClosed: boolean;
  closeWelcome: () => void;
  start: () => void;
  goTo: (step: number) => void;
  stop: () => void;
  handleOffer: () => void;
  /** "What's new" reopened from the ? menu (this session only). */
  whatsNewOpen: boolean;
  setWhatsNewOpen: (open: boolean) => void;
}

/** Client-only tour state; whether it was finished is saved on the user profile. */
export const useTourStore = create<TourState>()((set) => ({
  active: false,
  step: 0,
  offerHandled: false,
  welcomeClosed: false,
  closeWelcome: () => set({ welcomeClosed: true }),
  start: () => set({ active: true, step: 0, offerHandled: true }),
  goTo: (step) => set({ step }),
  stop: () => set({ active: false, step: 0 }),
  handleOffer: () => set({ offerHandled: true }),
  whatsNewOpen: false,
  setWhatsNewOpen: (whatsNewOpen) => set({ whatsNewOpen }),
}));
