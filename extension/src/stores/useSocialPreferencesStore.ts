import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { universalStorage } from "@/lib/storage-adapter";

export interface SocialPreferences {
  showTwitterButtons: boolean;
  showInstagramButtons: boolean;
  showYouTubeButtons: boolean;
}

interface SocialPreferencesState extends SocialPreferences {
  // Actions
  setSocialPreference: (
    platform: keyof SocialPreferences,
    enabled: boolean
  ) => void;
  resetToDefaults: () => void;
}

const defaultPreferences: SocialPreferences = {
  showTwitterButtons: false,
  showInstagramButtons: false,
  showYouTubeButtons: false,
};

// Helper function to store preferences in a format content scripts can access
const storeForContentScripts = async (preferences: SocialPreferences) => {
  try {
    if (
      typeof chrome !== "undefined" &&
      chrome.storage &&
      chrome.storage.local
    ) {

      // Store in multiple formats for maximum compatibility
      const storageData = {
        // Simple direct access format
        showTwitterButtons: preferences.showTwitterButtons,
        showInstagramButtons: preferences.showInstagramButtons,
        showYouTubeButtons: preferences.showYouTubeButtons,

        // Alternative JSON format
        "social-preferences": JSON.stringify(preferences),

        // Timestamp for debugging
        "social-preferences-updated": Date.now(),
      };


      await chrome.storage.local.set(storageData);


      // Verify storage
      const verification = await chrome.storage.local.get([
        "showTwitterButtons",
        "showInstagramButtons",
        "showYouTubeButtons",
        "social-preferences",
      ]);
    }
  } catch (error) {
  }
};

export const useSocialPreferencesStore = create<SocialPreferencesState>()(
  persist(
    (set, get) => ({
      // Initial state - all platforms enabled by default
      ...defaultPreferences,

      // Actions
      setSocialPreference: (
        platform: keyof SocialPreferences,
        enabled: boolean
      ) => {
        set((state) => {
          const newState = {
            ...state,
            [platform]: enabled,
          };


          // Also store for content scripts
          const preferences: SocialPreferences = {
            showTwitterButtons: newState.showTwitterButtons,
            showInstagramButtons: newState.showInstagramButtons,
            showYouTubeButtons: newState.showYouTubeButtons,
          };

          storeForContentScripts(preferences);

          return newState;
        });
      },

      resetToDefaults: () => {
        set(defaultPreferences);
        storeForContentScripts(defaultPreferences);
      },
    }),
    {
      name: "linknest-social-preferences",
      storage: createJSONStorage(() => universalStorage),
      // Persist all preferences
      partialize: (state) => ({
        showTwitterButtons: state.showTwitterButtons,
        showInstagramButtons: state.showInstagramButtons,
        showYouTubeButtons: state.showYouTubeButtons,
      }),
      // Also store for content scripts when hydrating
      onRehydrateStorage: () => (state) => {
        if (state) {
          const preferences: SocialPreferences = {
            showTwitterButtons: state.showTwitterButtons,
            showInstagramButtons: state.showInstagramButtons,
            showYouTubeButtons: state.showYouTubeButtons,
          };
          storeForContentScripts(preferences);
        }
      },
    }
  )
);
