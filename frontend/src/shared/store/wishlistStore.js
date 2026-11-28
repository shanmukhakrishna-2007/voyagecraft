import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const useWishlistStore = create(
  persist(
    (set, get) => ({
      items: [],
      toggleItem: (item) => {
        const exists = get().items.some((i) => i.id === item.id);
        set({
          items: exists
            ? get().items.filter((i) => i.id !== item.id)
            : [...get().items, item],
        });
      },
      isSaved: (id) => get().items.some((i) => i.id === id),
    }),
    { name: 'voyagecraft-wishlist' }
  )
);
export default useWishlistStore;
