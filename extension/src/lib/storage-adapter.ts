/**
 * Storage adapter for Zustand that works in both browser and Chrome extension environments
 * This handles the differences between localStorage and chrome.storage.local
 */

import storageService from "@/services/storageService";
import { StateStorage } from "zustand/middleware";

export const createUniversalStorage = (): StateStorage => {
  return {
    getItem: async (name: string): Promise<string | null> => {
      try {
        return await storageService.getItem(name);
      } catch (error) {
        return null;
      }
    },
    setItem: async (name: string, value: string): Promise<void> => {
      try {
        await storageService.setItem(name, value);
      } catch (error) {
      }
    },
    removeItem: async (name: string): Promise<void> => {
      try {
        await storageService.removeItem(name);
      } catch (error) {
      }
    },
  };
};

// Export a default instance
export const universalStorage = createUniversalStorage();
