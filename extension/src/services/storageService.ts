/**
 * Storage service that works in both browser and Chrome extension environments
 * This handles the differences between localStorage and chrome.storage.local
 */

// Check if we're in a Chrome extension environment
// In service workers, localStorage is not available, so we need to use chrome.storage
const isExtensionEnvironment =
  typeof chrome !== "undefined" &&
  chrome.storage &&
  chrome.storage.local &&
  (typeof localStorage === "undefined" || typeof window === "undefined");

/**
 * Get an item from storage
 * @param key The key to get
 * @returns Promise that resolves with the value or null if not found
 */
export const getItem = async (key: string): Promise<string | null> => {
  if (isExtensionEnvironment) {
    return new Promise((resolve) => {
      chrome.storage.local.get([key], (result) => {
        resolve(result[key] || null);
      });
    });
  } else {
    try {
      return localStorage.getItem(key);
    } catch (error) {
      return null;
    }
  }
};

/**
 * Set an item in storage
 * @param key The key to set
 * @param value The value to set
 * @returns Promise that resolves when the operation is complete
 */
export const setItem = async (key: string, value: string): Promise<void> => {
  if (isExtensionEnvironment) {
    return new Promise((resolve) => {
      chrome.storage.local.set({ [key]: value }, () => {
        resolve();
      });
    });
  } else {
    try {
      localStorage.setItem(key, value);
    } catch (error) {
    }
  }
};

/**
 * Remove an item from storage
 * @param key The key to remove
 * @returns Promise that resolves when the operation is complete
 */
export const removeItem = async (key: string): Promise<void> => {
  if (isExtensionEnvironment) {
    return new Promise((resolve) => {
      chrome.storage.local.remove(key, () => {
        resolve();
      });
    });
  } else {
    try {
      localStorage.removeItem(key);
    } catch (error) {
    }
  }
};

/**
 * Check if storage is available
 * @returns Promise that resolves with true if storage is available
 */
export const isStorageAvailable = async (): Promise<boolean> => {
  if (isExtensionEnvironment) {
    return true; // Chrome storage API should always be available in extension context
  } else {
    try {
      const testKey = "__storage_test__";
      localStorage.setItem(testKey, testKey);
      localStorage.removeItem(testKey);
      return true;
    } catch (e) {
      return false;
    }
  }
};

const storageService = {
  getItem,
  setItem,
  removeItem,
  isStorageAvailable,
  isExtensionEnvironment,
};

export default storageService;
