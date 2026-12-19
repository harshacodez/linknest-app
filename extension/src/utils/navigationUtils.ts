/**
 * Navigation utilities for consistent redirection handling
 * Works in both browser extension and web app contexts
 */

/**
 * Chrome extension-safe navigation to home/dashboard
 * Handles the proper URL construction for Chrome extensions with HashRouter
 */
export function navigateToHome(): boolean {

  try {
    // In Chrome extension context
    if (typeof chrome !== "undefined" && chrome.runtime) {

      const homeUrl = chrome.runtime.getURL("viewer.html") + "#/";

      // Check if we have chrome.tabs API available
      if (chrome.tabs) {
        // We're in a background script or popup context
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
          if (chrome.runtime.lastError) {
            // Fallback to direct location change
            window.location.href = homeUrl;
            return;
          }

          if (tabs[0]?.id) {
            chrome.tabs.update(tabs[0].id, { url: homeUrl }, () => {
              if (chrome.runtime.lastError) {
                // Fallback to direct location change
                window.location.href = homeUrl;
              } else {
              }
            });
          } else {
            window.location.href = homeUrl;
          }
        });
      } else {
        // We're in a viewer context without tabs API - can use direct navigation
        window.location.href = homeUrl;
      }

      return true;
    }

    // Regular web app navigation
    window.location.href = "/";
    return true;
  } catch (error) {

    // Ultimate fallback
    try {
      if (typeof chrome !== "undefined" && chrome.runtime) {
        window.location.href = chrome.runtime.getURL("viewer.html") + "#/";
      } else {
        window.location.href = "/";
      }
      return true;
    } catch (fallbackError) {
      return false;
    }
  }
}

/**
 * Navigate to the pricing page with appropriate parameters
 * Handles both web app and extension contexts
 */
export function navigateToPricing(
  source:
    | "link_limit_exceeded"
    | "collection_limit"
    | "auto_collection"
    | "nested_collection_limit"
    | "nested_under_nested_not_allowed",
  params?: { collectionName?: string; [key: string]: string | undefined }
): boolean {

  // Build query parameters
  const searchParams = new URLSearchParams();
  searchParams.append("source", source);

  // Add any additional parameters
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value) searchParams.append(key, encodeURIComponent(value));
    });
  }

  const queryString = searchParams.toString();

  // Try multiple navigation strategies to ensure one works
  try {
    // 1. Chrome extension context
    if (typeof chrome !== "undefined" && chrome.tabs && chrome.runtime) {

      // Get the current tab and update its URL
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0]?.id) {
          chrome.tabs.update(tabs[0].id, {
            url: chrome.runtime.getURL(`viewer.html#/pricing?${queryString}`),
          });
          return true;
        } else {
          // Fallback if we can't get the current tab
          window.location.href = chrome.runtime.getURL(
            `viewer.html#/pricing?${queryString}`
          );
          return true;
        }
      });

      // Return true to indicate we attempted navigation
      return true;
    }

    // 2. Direct location change - most reliable method
    window.location.href = `/pricing?${queryString}`;
    return true;
  } catch (error) {
    // Last resort fallback
    try {
      window.location.href = `/pricing?source=${source}`;
      return true;
    } catch {
      return false;
    }
  }
}

/**
 * Handle limit errors by redirecting to pricing
 * @param error The error object
 * @param collectionName Optional collection name for context
 * @returns true if handled, false otherwise
 */
export function handleLimitError(error: any, collectionName?: string): boolean {
  if (!error) return false;

  // Get error message from various possible locations
  const errorMessage =
    error?.response?.data?.detail ||
    error?.message ||
    (typeof error === "string" ? error : "");

  if (!errorMessage) return false;

  // Check what type of limit error we have
  if (errorMessage.includes("FREE_LIMIT_LINKS_EXCEEDED")) {
    navigateToPricing("link_limit_exceeded", { collectionName });
    return true;
  } else if (
    errorMessage.includes("FREE_LIMIT_COLLECTIONS_EXCEEDED") ||
    errorMessage.includes("COLLECTION_LIMIT")
  ) {
    navigateToPricing("collection_limit");
    return true;
  } else if (errorMessage.includes("FREE_LIMIT_NESTED_COLLECTIONS_EXCEEDED")) {
    navigateToPricing("nested_collection_limit");
    return true;
  } else if (errorMessage.includes("FREE_NESTED_UNDER_NESTED_NOT_ALLOWED")) {
    navigateToPricing("nested_under_nested_not_allowed");
    return true;
  } else if (
    errorMessage.includes("FREE_AUTO_COLLECTION") ||
    errorMessage.includes("AUTO_CATEGORIZE")
  ) {
    navigateToPricing("auto_collection");
    return true;
  }

  return false;
}
