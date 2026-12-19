/**
 * Simple Social Media Preferences System - JavaScript Version
 * No caching, direct storage access for reliability
 */

const DEFAULT_PREFERENCES = {
  showTwitterButtons: false,
  showInstagramButtons: false,
  showYouTubeButtons: false,
};

/**
 * Get preferences directly from storage - no caching
 */
export async function getPreferences() {
  return new Promise((resolve) => {
    if (!chrome?.storage?.local) {
      console.log("[SimplePrefs] Chrome storage not available, using defaults");
      resolve(DEFAULT_PREFERENCES);
      return;
    }

    chrome.storage.local.get(["linknest-social-preferences"], (result) => {
      if (chrome.runtime.lastError) {
        console.log(
          "[SimplePrefs] Storage error, using defaults:",
          chrome.runtime.lastError
        );
        resolve(DEFAULT_PREFERENCES);
        return;
      }

      let preferences = DEFAULT_PREFERENCES;

      if (result["linknest-social-preferences"]) {
        try {
          const stored = JSON.parse(result["linknest-social-preferences"]);
          preferences = { ...DEFAULT_PREFERENCES, ...stored };
          console.log("[SimplePrefs] Loaded preferences:", preferences);
        } catch (error) {
          console.log(
            "[SimplePrefs] Error parsing preferences, using defaults:",
            error
          );
        }
      } else {
        console.log("[SimplePrefs] No preferences found, using defaults");
      }

      resolve(preferences);
    });
  });
}

/**
 * Check if Twitter buttons should be shown
 */
export async function shouldShowTwitterButtons() {
  const prefs = await getPreferences();
  const result = prefs.showTwitterButtons;
  console.log("[SimplePrefs] Twitter buttons enabled:", result);
  return result;
}

/**
 * Check if Instagram buttons should be shown
 */
export async function shouldShowInstagramButtons() {
  const prefs = await getPreferences();
  const result = prefs.showInstagramButtons;
  console.log("[SimplePrefs] Instagram buttons enabled:", result);
  return result;
}

/**
 * Check if YouTube buttons should be shown
 */
export async function shouldShowYouTubeButtons() {
  const prefs = await getPreferences();
  const result = prefs.showYouTubeButtons;
  console.log("[SimplePrefs] YouTube buttons enabled:", result);
  return result;
}

/**
 * Set up listener for preference changes
 */
export function onPreferencesChanged(callback) {
  if (!chrome?.storage?.onChanged) {
    console.log("[SimplePrefs] Storage change listener not available");
    return;
  }

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === "local" && changes["linknest-social-preferences"]) {
      console.log("[SimplePrefs] Preferences changed, notifying callback");
      if (callback) {
        callback();
      }
    }
  });
}
