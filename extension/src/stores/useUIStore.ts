import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { USER_EVENTS } from "./useUserStore";
import { universalStorage } from "@/lib/storage-adapter";

// Create a custom hook for adding event listeners for user state changes
const setupUserEventListeners = (resetStore: () => void) => {
  // Setup event listeners when the store is created
  if (typeof window !== "undefined") {
    // Reset UI state when user logs out, except theme
    window.addEventListener(USER_EVENTS.LOGOUT, () => {
      resetStore();
    });

    // Reset UI state when user changes, except theme
    window.addEventListener(USER_EVENTS.USER_CHANGED, () => {
      resetStore();
    });
  }
};

interface UIState {
  // Toast state
  toasts: {
    id: string;
    title: string;
    message: string;
    type: "success" | "error" | "info";
    duration?: number;
  }[];

  // Theme state
  theme: "light" | "dark" | "system";

  // UI Feedback state
  isLoading: { [key: string]: boolean };

  // Actions
  addToast: (toast: {
    title: string;
    message: string;
    type: "success" | "error" | "info";
    duration?: number;
  }) => void;
  removeToast: (id: string) => void;
  setTheme: (theme: "light" | "dark" | "system") => void;
  setIsLoading: (operationKey: string, isLoading: boolean) => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set, get) => {
      // Define a function to reset the store state but keep theme
      const resetStore = () => {
        const currentTheme = get().theme;
        set({
          toasts: [],
          isLoading: {},
          theme: currentTheme, // Preserve theme setting
        });
      };

      // Setup event listeners
      setupUserEventListeners(resetStore);

      return {
        // Initial states
        toasts: [],
        theme: "system",
        isLoading: {},

        // Actions
        addToast: (toast) =>
          set((state) => ({
            toasts: [
              ...state.toasts,
              {
                id: Math.random().toString(36).substring(2, 9),
                ...toast,
              },
            ],
          })),

        removeToast: (id) =>
          set((state) => ({
            toasts: state.toasts.filter((toast) => toast.id !== id),
          })),

        setTheme: (theme) => set({ theme }),

        setIsLoading: (operationKey, isLoading) =>
          set((state) => ({
            isLoading: {
              ...state.isLoading,
              [operationKey]: isLoading,
            },
          })),
      };
    },
    {
      name: "linknest-ui-storage",
      partialize: (state) => ({ theme: state.theme }), // Only persist theme
      storage: createJSONStorage(() => universalStorage),
    }
  )
);
