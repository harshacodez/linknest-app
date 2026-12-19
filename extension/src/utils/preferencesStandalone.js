/**
 * Standalone Social Media Preferences System
 * No imports, no exports - just global functions for content scripts
 */

// Only initialize if not already loaded
if (!window.LinkNestPreferences) {
  // Global preferences object
  window.LinkNestPreferences = {};

  const DEFAULT_PREFERENCES = {
    showTwitterButtons: false,
    showInstagramButtons: false,
    showYouTubeButtons: false,
  };

  // Cache for preferences to avoid repeated storage calls
  let preferencesCache = null;
  let cacheTimestamp = 0;
  const CACHE_DURATION = 5000; // 5 seconds

  /**
   * Get preferences directly from storage with caching and retry logic
   */
  window.LinkNestPreferences.getPreferences = function (forceRefresh = false) {
    return new Promise((resolve) => {
      // Use cache if available and not expired (unless force refresh)
      if (
        !forceRefresh &&
        preferencesCache &&
        Date.now() - cacheTimestamp < CACHE_DURATION
      ) {
        console.log(
          "[LinkNest Prefs] Using cached preferences:",
          preferencesCache
        );
        resolve(preferencesCache);
        return;
      }

      if (!chrome?.storage?.local) {
        console.log(
          "[LinkNest Prefs] Chrome storage not available, using defaults"
        );
        preferencesCache = DEFAULT_PREFERENCES;
        cacheTimestamp = Date.now();
        resolve(DEFAULT_PREFERENCES);
        return;
      }

      // Retry logic for storage access
      let retryCount = 0;
      const maxRetries = 3;

      function attemptStorageRead() {
        chrome.storage.local.get(
          [
            "showTwitterButtons",
            "showInstagramButtons",
            "showYouTubeButtons",
            "linknest-social-preferences", // Fallback to Zustand format
          ],
          (result) => {
            if (chrome.runtime.lastError) {
              console.log(
                "[LinkNest Prefs] Storage error (attempt " +
                  (retryCount + 1) +
                  "):",
                chrome.runtime.lastError
              );

              retryCount++;
              if (retryCount < maxRetries) {
                setTimeout(attemptStorageRead, 100 * retryCount); // Exponential backoff
                return;
              } else {
                console.log(
                  "[LinkNest Prefs] Max retries reached, using defaults"
                );
                preferencesCache = DEFAULT_PREFERENCES;
                cacheTimestamp = Date.now();
                resolve(DEFAULT_PREFERENCES);
                return;
              }
            }

            console.log("[LinkNest Prefs] Raw storage result:", result);

            // Start with defaults
            let preferences = { ...DEFAULT_PREFERENCES };

            // Check for direct storage keys first (preferred)
            if (typeof result.showTwitterButtons === "boolean") {
              preferences.showTwitterButtons = result.showTwitterButtons;
            }
            if (typeof result.showInstagramButtons === "boolean") {
              preferences.showInstagramButtons = result.showInstagramButtons;
            }
            if (typeof result.showYouTubeButtons === "boolean") {
              preferences.showYouTubeButtons = result.showYouTubeButtons;
            }

            // If any direct keys are missing, try to get from Zustand format
            if (
              result["linknest-social-preferences"] &&
              (result.showTwitterButtons === undefined ||
                result.showInstagramButtons === undefined ||
                result.showYouTubeButtons === undefined)
            ) {
              try {
                const stored = result["linknest-social-preferences"];
                let parsedData = stored;

                if (typeof stored === "string") {
                  parsedData = JSON.parse(stored);
                }

                // Handle Zustand persistence format
                if (parsedData?.state) {
                  const state = parsedData.state;
                  if (typeof state.showTwitterButtons === "boolean") {
                    preferences.showTwitterButtons = state.showTwitterButtons;
                  }
                  if (typeof state.showInstagramButtons === "boolean") {
                    preferences.showInstagramButtons =
                      state.showInstagramButtons;
                  }
                  if (typeof state.showYouTubeButtons === "boolean") {
                    preferences.showYouTubeButtons = state.showYouTubeButtons;
                  }
                } else if (parsedData && typeof parsedData === "object") {
                  // Handle direct object format
                  if (typeof parsedData.showTwitterButtons === "boolean") {
                    preferences.showTwitterButtons =
                      parsedData.showTwitterButtons;
                  }
                  if (typeof parsedData.showInstagramButtons === "boolean") {
                    preferences.showInstagramButtons =
                      parsedData.showInstagramButtons;
                  }
                  if (typeof parsedData.showYouTubeButtons === "boolean") {
                    preferences.showYouTubeButtons =
                      parsedData.showYouTubeButtons;
                  }
                }
              } catch (error) {
                console.log(
                  "[LinkNest Prefs] Error parsing Zustand preferences:",
                  error
                );
              }
            }

            console.log("[LinkNest Prefs] Retrieved preferences:", preferences);

            // Update cache
            preferencesCache = preferences;
            cacheTimestamp = Date.now();

            resolve(preferences);
          }
        );
      }

      attemptStorageRead();
    });
  };

  /**
   * Check if Twitter buttons should be shown
   */
  window.LinkNestPreferences.shouldShowTwitterButtons = async function (
    forceRefresh = false
  ) {
    try {
      const prefs = await window.LinkNestPreferences.getPreferences(
        forceRefresh
      );
      const result = prefs.showTwitterButtons;
      console.log("[LinkNest Prefs] Twitter buttons enabled:", result);
      return result;
    } catch (error) {
      console.error(
        "[LinkNest Prefs] Error checking Twitter preferences:",
        error
      );
      return true; // Default to enabled on error
    }
  };

  /**
   * Check if Instagram buttons should be shown
   */
  window.LinkNestPreferences.shouldShowInstagramButtons = async function (
    forceRefresh = false
  ) {
    try {
      const prefs = await window.LinkNestPreferences.getPreferences(
        forceRefresh
      );
      const result = prefs.showInstagramButtons;
      console.log("[LinkNest Prefs] Instagram buttons enabled:", result);
      return result;
    } catch (error) {
      console.error(
        "[LinkNest Prefs] Error checking Instagram preferences:",
        error
      );
      return true; // Default to enabled on error
    }
  };

  /**
   * Check if YouTube buttons should be shown
   */
  window.LinkNestPreferences.shouldShowYouTubeButtons = async function (
    forceRefresh = false
  ) {
    try {
      const prefs = await window.LinkNestPreferences.getPreferences(
        forceRefresh
      );
      const result = prefs.showYouTubeButtons;
      console.log("[LinkNest Prefs] YouTube buttons enabled:", result);
      return result;
    } catch (error) {
      console.error(
        "[LinkNest Prefs] Error checking YouTube preferences:",
        error
      );
      return true; // Default to enabled on error
    }
  };

  /**
   * Listen for preference changes
   */
  window.LinkNestPreferences.onPreferencesChanged = function (callback) {
    if (!chrome?.storage?.onChanged) {
      console.log("[LinkNest Prefs] Storage change listener not available");
      return;
    }

    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName === "local") {
        // Check for changes to direct keys or Zustand format
        const relevantChanges = [
          "showTwitterButtons",
          "showInstagramButtons",
          "showYouTubeButtons",
          "linknest-social-preferences",
        ];

        const hasRelevantChange = relevantChanges.some((key) => changes[key]);

        if (hasRelevantChange) {
          console.log(
            "[LinkNest Prefs] Preferences changed, clearing cache and triggering callback"
          );
          // console.log("[LinkNest Prefs] Changed keys:", Object.keys(changes));

          // Clear cache to force fresh read
          preferencesCache = null;
          cacheTimestamp = 0;

          callback();
        }
      }
    });
  };

  /**
   * Force refresh all preferences (for debugging)
   */
  window.LinkNestPreferences.refreshAllPreferences = async function () {
    console.log("[LinkNest Prefs] Force refreshing all preferences");
    preferencesCache = null;
    cacheTimestamp = 0;
    return await window.LinkNestPreferences.getPreferences(true);
  };

  console.log(
    "[LinkNest Prefs] Standalone preferences system loaded with retry logic"
  );
} else {
  console.log(
    "[LinkNest Prefs] Preferences system already loaded, skipping initialization"
  );
}
