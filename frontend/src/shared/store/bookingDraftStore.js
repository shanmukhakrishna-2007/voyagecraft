import { create } from 'zustand';

export const useBookingDraftStore = create((set) => ({
  searchParams: {
    from: '',
    to: '',
    date: '',
    returnDate: '',
    tripType: 'ONE_WAY',
    travelers: 1,
    cabinClass: 'Economy',
    specialFare: 'Regular',
  },
  selectedItem: null,
  selectedUnits: [],
  passengers: [{ name: '', age: '', gender: '', idNumber: '' }],
  addons: [],
  promoCode: '',
  confirmedBooking: null,
  draft: {},

  setDraft: (draft) => set({ draft }),
  setSearchParams: (patch) =>
    set((s) => ({ searchParams: { ...s.searchParams, ...patch } })),
  setSelectedItem: (selectedItem) => set({ selectedItem }),
  setSelectedUnits: (selectedUnits) => set({ selectedUnits }),
  setPassengers: (passengers) => set({ passengers }),
  setAddons: (addons) => set({ addons }),
  setPromoCode: (promoCode) => set({ promoCode }),
  setConfirmedBooking: (confirmedBooking) => set({ confirmedBooking }),
  resetDraft: () =>
    set({
      selectedItem: null,
      selectedUnits: [],
      addons: [],
      promoCode: '',
      confirmedBooking: null,
      draft: {},
    }),
}));

if (typeof window !== 'undefined') {
  window.__draftStore = useBookingDraftStore;
}

export default useBookingDraftStore;
