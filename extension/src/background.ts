import { BACKEND_URL } from "./constants";
import { useLinksStore } from "./stores/useLinksStore";
import { useCollectionsStore } from "./stores/useCollectionsStore";
import { useChromeStore, ExtendedTab } from "./stores/useChromeStore";
import { extractErrorMessage } from "./utils/errors";
import { isYouTubeUrl } from "@/components/youtube/youtube-player";
import { v4 as uuidv4 } from "uuid";
import { linkService } from "./services/linkService";
import { SavedItem } from "@/types";
import { captureAndSaveScreenshot } from "./background/screenshot-handler";

/**
 * Ensure offscreen document exists for DOM operations
 */
async function ensureOffscreenDocument() {
  try {
    // Check if offscreen document already exists
    const existingContexts = await chrome.runtime.getContexts({
      contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],
    });

    if (existingContexts.length > 0) {
      return;
    }

    // Create offscreen document
    await chrome.offscreen.createDocument({
      url: chrome.runtime.getURL("offscreen.html"),
      reasons: [chrome.offscreen.Reason.DOM_SCRAPING],
      justification: "Image processing for area screenshots",
    });
  } catch (error) {
    throw error;
  }
}

/**
 * Enhanced function to show toast in web page using our improved toast system
 * with guaranteed notification delivery even if content script isn't ready
 */
// Import helper functions from our toast library
import { showToastInWebPage } from "./lib/toast-unified";

/**
 * Enhanced function to show toast in web page using Shadcn UI styling
 * with guaranteed notification delivery even if content script isn't ready
 */
// Track recently shown toasts to prevent duplicates
const recentToasts = new Map<string, number>();

/**
 * Interface for screenshot capture options
 */
interface ScreenshotOptions {
  visibleAreaOnly?: boolean;
  customDataUrl?: string;
  isAreaScreenshot?: boolean;
}

async function showToastInTab(
  tabId: number,
  message: string,
  type: "success" | "error" | "info" = "success",
  title?: string
) {
  try {
    // Create a unique key for this toast to prevent duplicates
    const toastKey = `${tabId}-${message}-${type}`;
    const now = Date.now();

    // Check if we've shown this exact toast in the last 2 seconds
    if (recentToasts.has(toastKey)) {
      const lastShown = recentToasts.get(toastKey);
      if (lastShown && now - lastShown < 2000) {
        return; // Skip showing duplicate toast
      }
    }

    // Mark this toast as recently shown
    recentToasts.set(toastKey, now);

    // Clean up old entries every 10 seconds
    if (recentToasts.size > 50) {
      for (const [key, timestamp] of recentToasts.entries()) {
        if (now - timestamp > 10000) {
          recentToasts.delete(key);
        }
      }
    }

    // First check if tab exists and is valid
    const tab = await chrome.tabs.get(tabId);
    if (!tab || !tab.url) {
      return;
    }

    // Special handling for viewer.html (our own extension page)
    if (tab.url.includes("viewer.html")) {
      await tryDirectToastInViewer(tabId, message, type, title);
      return;
    }

    // First attempt: Try using the content script's showToast function
    try {
      const response = await chrome.tabs.sendMessage(tabId, {
        action: "showToast",
        text: message,
        type: type,
        title: title,
      });

      if (response && response.success) {
        return;
      }
    } catch (err) {
      // Continue to script injection method if content script isn't ready
    }

    // DIRECT INJECTION: Primary method using script injection with literal parameters
    try {
      const toastMessage = message || "Action completed";
      const toastType = type || "success";
      const toastTitle =
        title ||
        (toastType === "success"
          ? "Success"
          : toastType === "error"
          ? "Error"
          : "Information");

      // Create a script string with all parameters as literal values embedded directly in the code
      // This avoids all serialization issues that can occur with message passing
      const script = `
        (function() {
          try {
            
            // Create container if needed
            let container = document.getElementById("linknest-toast-container");
            if (!container) {
              container = document.createElement("div");
              container.id = "linknest-toast-container";
              container.style.position = "fixed";
              container.style.bottom = "24px";
              container.style.right = "24px";
              container.style.zIndex = "2147483647";
              container.style.display = "flex";
              container.style.flexDirection = "column";
              container.style.gap = "12px";
              container.style.pointerEvents = "none";
              document.body.appendChild(container);
            }
            
            // Remove any existing toasts with the same message to prevent duplicates
            const existingToasts = container.querySelectorAll('.linknest-toast');
            existingToasts.forEach(toast => {
              const msgEl = toast.querySelector('.linknest-toast-message');
              if (msgEl && msgEl.textContent === "${toastMessage}") {
                toast.remove();
              }
            });
            
            // Create toast element with styling based on type
            const toast = document.createElement("div");
            toast.setAttribute("role", "alert");
            toast.className = "linknest-toast";
            
            // Set color based on message type (hardcoded as string literals)
            const messageType = "${toastType}";
            toast.style.backgroundColor = messageType === "error" ? "#ef4444" : 
                                         messageType === "success" ? "#10b981" : 
                                         "#3b82f6";
            toast.style.color = "white";
            toast.style.borderRadius = "6px";
            toast.style.padding = "12px 16px";
            toast.style.boxShadow = "0 4px 12px rgba(0,0,0,0.15), 0 0 0 1px rgba(255,255,255,0.1)";
            toast.style.maxWidth = "400px";
            toast.style.minWidth = "280px";
            toast.style.fontFamily = "system-ui, -apple-system, sans-serif";
            toast.style.display = "flex";
            toast.style.alignItems = "center";
            toast.style.pointerEvents = "auto";
            toast.style.fontSize = "14px";
            toast.style.opacity = "0";
            toast.style.transform = "translateY(10px)";
            toast.style.transition = "opacity 0.3s ease, transform 0.3s ease";
            
            // Add appropriate icon based on type (using inline SVG)
            const icon = document.createElement("div");
            if (messageType === "error") {
              icon.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>';
            } else if (messageType === "success") {
              icon.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>';
            } else {
              icon.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>';
            }
            icon.style.marginRight = "8px";
            toast.appendChild(icon);
            
            // Create message container
            const messageContainer = document.createElement("div");
            messageContainer.style.display = "flex";
            messageContainer.style.flexDirection = "column";
            
            // Add title if provided - use the hardcoded string value
            const titleValue = "${toastTitle}";
            if (titleValue && titleValue !== "undefined" && titleValue !== "null") {
              const titleEl = document.createElement("div");
              titleEl.textContent = titleValue;
              titleEl.style.fontWeight = "600";
              messageContainer.appendChild(titleEl);
            }
            
            // Add message - use the hardcoded string value
            const messageValue = "${toastMessage}";
            const messageEl = document.createElement("div");
            messageEl.className = "linknest-toast-message";
            messageEl.textContent = messageValue;
            messageEl.style.wordBreak = "break-word";
            messageContainer.appendChild(messageEl);
            toast.appendChild(messageContainer);
            
            // Add to container
            container.appendChild(toast);
            
            // Animate in
            setTimeout(function() {
              toast.style.opacity = "1";
              toast.style.transform = "translateY(0)";
            }, 10);
            
            // Auto remove after longer duration (8 seconds)
            setTimeout(function() {
              toast.style.opacity = "0";
              toast.style.transform = "translateY(-10px)";
              setTimeout(function() {
                if (toast.parentNode) {
                  toast.parentNode.removeChild(toast);
                }
              }, 300);
            }, 8000);
            
            // Add a subtle animation to make it more noticeable
            setTimeout(function() {
              toast.style.transform = "translateY(-3px)";
              setTimeout(function() {
                toast.style.transform = "translateY(0)";
              }, 150);
            }, 1000);
            
            return true;
          } catch (innerErr) {
            return false;
          }
        })();
      `;

      // Execute the script directly in the page context
      await chrome.scripting.executeScript({
        target: { tabId },
        func: (scriptToExecute) => {
          try {
            // Create script element to execute our code with full privileges
            const scriptEl = document.createElement("script");
            scriptEl.textContent = scriptToExecute;

            // Make sure document.body exists
            if (!document.body) {
              document.addEventListener("DOMContentLoaded", () => {
                document.documentElement.appendChild(scriptEl);
                document.documentElement.removeChild(scriptEl);
              });
              return true;
            }

            document.documentElement.appendChild(scriptEl);
            document.documentElement.removeChild(scriptEl);
            return true;
          } catch (err) {
            return false;
          }
        },
        args: [script],
      });

      // Successfully injected, no need for fallbacks
      return;
    } catch (err) {}

    // Fallback 1: Try to use content script messaging
    try {
      const response = await chrome.tabs
        .sendMessage(tabId, {
          action: "showToast",
          message,
          type,
          title: title || null, // Use null instead of undefined for compatibility
        })
        .catch(() => null);

      if (response?.success) {
        return;
      }
    } catch (err) {}

    // Fallback 2: Last resort simple toast with minimal styling
    try {
      await chrome.scripting.executeScript({
        target: { tabId },
        func: (messageContent, messageType, messageTitle) => {
          const toast = document.createElement("div");
          // Ensure we always pass string or null to textContent, never undefined
          toast.textContent =
            messageTitle && messageContent
              ? `${messageTitle}: ${messageContent}`
              : messageContent
              ? messageContent
              : messageTitle
              ? messageTitle
              : "Action completed";
          toast.style.position = "fixed";
          toast.style.bottom = "20px";
          toast.style.right = "20px";
          toast.style.padding = "12px 20px";
          toast.style.background =
            messageType === "error"
              ? "#f43f5e"
              : messageType === "success"
              ? "#10b981"
              : "#3b82f6";
          toast.style.color = "white";
          toast.style.borderRadius = "6px";
          toast.style.boxShadow = "0 4px 12px rgba(0, 0, 0, 0.15)";
          toast.style.zIndex = "2147483647";
          toast.style.maxWidth = "400px";
          toast.style.fontFamily = "system-ui, -apple-system, sans-serif";
          document.body.appendChild(toast);

          setTimeout(() => {
            toast.style.opacity = "0";
            toast.style.transition = "opacity 0.3s";
            setTimeout(() => {
              if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
              }
            }, 300);
          }, 3000);
        },
        args: [message, type, title],
      });
    } catch (err) {}
  } catch (err) {}
}

/**
 * Helper specifically for showing toasts in our viewer page using window.toast
 */
async function tryDirectToastInViewer(
  tabId: number,
  message: string,
  type: "success" | "error" | "info",
  title?: string
) {
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      func: (messageContent, toastType, toastTitle) => {
        // In our viewer page, we have a global toast function
        // @ts-ignore
        if (window.toast) {
          const variant =
            toastType === "error"
              ? "destructive"
              : toastType === "success"
              ? "success"
              : toastType === "info"
              ? "info"
              : "default";
          // @ts-ignore
          window.toast({
            title: toastTitle,
            description: messageContent,
            variant,
          });
          return true;
        }
        return false;
      },
      args: [message, type, title],
    });
    return true;
  } catch (err) {
    return false;
  }
}

/**
 * Utility function to detect source platform from URL
 */
function detectSourcePlatform(url: string): "twitter" | "instagram" | "other" {
  const normalizedUrl = url.toLowerCase();
  if (
    normalizedUrl.includes("twitter.com") ||
    normalizedUrl.includes("x.com")
  ) {
    return "twitter";
  } else if (normalizedUrl.includes("instagram.com")) {
    return "instagram";
  }
  return "other";
}

// Initialize stores
const linksStore = useLinksStore.getState();
const collectionsStore = useCollectionsStore.getState();

// Initialize the sync service to keep local storage and backend in sync
collectionsStore.fetchCollections();

/**
 * Helper to normalize URLs for consistent comparison
 */
function normalizeUrl(url: string): string {
  try {
    const urlObj = new URL(url);
    return (
      urlObj.hostname +
      urlObj.pathname.replace(/\/$/, "") +
      urlObj.search
    ).toLowerCase();
  } catch {
    return url.toLowerCase();
  }
}

// Import user store
import { useUserStore } from "./stores/useUserStore";

/**
 * Listen for messages from content scripts and extension UI
 */
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  // Track if we need to respond asynchronously
  let willRespondAsync = false;

  // Handle getCollections immediately without sending acknowledgment first
  if (message.action === "getCollections") {
    willRespondAsync = true;

    (async () => {
      try {
        // Extract pagination and search parameters
        const page = message.page || 1;
        const pageSize = message.pageSize || 20;
        const searchQuery = message.searchQuery || "";

        // Build query parameters
        const params = new URLSearchParams();
        params.append("skip", ((page - 1) * pageSize).toString());
        params.append("limit", pageSize.toString());
        params.append("sort_by", "updated_at");
        params.append("sort_order", "desc");

        if (searchQuery.trim()) {
          params.append("name", searchQuery.trim());
        }

        const apiUrl = `${BACKEND_URL}/collections?${params.toString()}`;

        // Make direct fetch call with cookies for authentication
        const response = await fetch(apiUrl, {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include", // Include cookies for authentication
        });

        if (!response.ok) {
          throw new Error(
            `API request failed: ${response.status} ${response.statusText}`
          );
        }

        const collections = await response.json();

        // Get total count from headers if available
        const totalCountHeader = response.headers.get("x-total-count");
        const total = totalCountHeader
          ? parseInt(totalCountHeader, 10)
          : collections.length;

        sendResponse({
          success: true,
          collections: collections,
          total: total,
          page: page,
          pageSize: pageSize,
          hasMore: collections.length === pageSize,
        });
      } catch (error) {
        sendResponse({
          success: false,
          error:
            error instanceof Error
              ? error.message
              : "Failed to fetch collections",
          collections: [],
          total: 0,
        });
      }
    })();

    return willRespondAsync;
  }

  // Handle async actions that need proper responses
  if (
    (message.action === "savePage" || message.action === "saveLink") &&
    message.tab
  ) {
    willRespondAsync = true;
    const tabWithId = {
      ...message.tab,
      id: sender.tab?.id,
    };
    // Check for the showToast flag from the message
    const showToastPreference =
      typeof message.showToast === "boolean" ? message.showToast : true;

    handleSaveRequest(tabWithId, showToastPreference)
      .then((result) => {
        sendResponse(result);
      })
      .catch((error) => {
        sendResponse({
          success: false,
          error: error instanceof Error ? error.message : String(error),
        });
      });
  } else if (message.action === "saveLink" && message.data) {
    willRespondAsync = true;
    const linkTab: ExtendedTab = {
      url: message.data.url,
      title: message.data.title || "Saved from content",
      id: sender.tab?.id,
      favIconUrl: message.data.favIconUrl || sender.tab?.favIconUrl || "",
      source: message.data.source || detectSourcePlatform(message.data.url),
      contentType: message.data.contentType || "link",
      targetCollectionId: message.data.collection_id, // Add this line to pass collection_id
      index: 0,
      pinned: false,
      highlighted: false,
      windowId: 0,
      active: true,
      incognito: false,
      selected: false,
      discarded: false,
      autoDiscardable: false,
      groupId: -1,
      frozen: false,
    };
    // Check for the showToast flag from the message
    const showToastPreference =
      typeof message.showToast === "boolean" ? message.showToast : true;

    handleSaveRequest(linkTab, showToastPreference)
      .then((result) => {
        sendResponse(result);
      })
      .catch((error) => {
        sendResponse({
          success: false,
          error: error instanceof Error ? error.message : String(error),
        });
      });
  } else if (message.action === "createLink" && message.data) {
    willRespondAsync = true;

    (async () => {
      try {
        const linkData = {
          url: message.data.url,
          title: message.data.title || "Untitled",
          description: message.data.description || "",
        };

        try {
          // Try using the linksStore's saveLink method first
          const savedItem = await linksStore.saveLink(linkData);

          sendResponse({
            success: true,
            link: {
              id: savedItem.id,
              url: savedItem.url,
              title: savedItem.title,
              description: savedItem.description || "",
            },
          });
          return;
        } catch (storeError) {
          // Fallback to direct API call
          const response = await fetch(`${BACKEND_URL}/links`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            credentials: "include",
            body: JSON.stringify(linkData),
          });

          if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`HTTP ${response.status}: ${errorText}`);
          }

          const link = await response.json();

          sendResponse({
            success: true,
            link: link,
          });
        }
      } catch (error) {
        sendResponse({
          success: false,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    })();
  } else if (message.action === "addLinkToCollection" && message.data) {
    willRespondAsync = true;

    (async () => {
      const { link_id, collection_id } = message.data;

      if (!link_id || !collection_id) {
        sendResponse({
          success: false,
          error: "Missing link_id or collection_id",
        });
        return;
      }

      try {
        // Use the existing collectionLinkService instead of direct fetch
        const { collectionLinkService } = await import(
          "./services/collectionLinkService"
        );

        const result = await collectionLinkService.addLinkToCollection(
          link_id,
          collection_id
        );

        sendResponse({
          success: true,
          collection: result,
        });
      } catch (error) {
        sendResponse({
          success: false,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    })();
  } else {
    // For non-async actions, send the acknowledgment response
    sendResponse({ received: true });

    // Handle different action types that don't need proper responses
    if (message.action === "save-current-page") {
      saveCurrentPage().catch(() => {
        // Error handled silently in production
      });
    } else if (message.action === "save-to-collection") {
      openSaveToCollectionDialog().catch(() => {
        // Error handled silently in production
      });
    } else if (message.action === "take-screenshot") {
      // Execute the keyboard shortcut command directly using takeCurrentScreenshot
      takeCurrentScreenshot()
        .then((result) => {
          if (result.success) {
            // We don't need to send a message to content script as the screenshot-handler.ts
            // already handles showing the toast notification
          }
        })
        .catch(() => {
          // Error handled silently in production
        });
    } else if (message.action === "take-area-screenshot") {
      // Directly handle area screenshot
      handleAreaScreenshot();
    } else if (message.action === "show_toast" && message.tabId) {
      showToastInTab(
        message.tabId,
        message.message || "Action completed",
        message.type || "success",
        message.title
      ).catch(() => {
        // Error handled silently in production
      });
    }
  }

  return willRespondAsync;
});

/**
 * Handler for save requests from popup and content scripts
 */
async function handleSaveRequest(tab: ExtendedTab, showToast: boolean = true) {
  // Added showToast parameter with default true
  if (!tab.url || tab.url.startsWith("chrome://")) {
    // For these critical errors, we might still want to show a toast if showToast is true,
    // or at least log it clearly if no toast is shown.
    const errorMsg = "Cannot save this page type";
    if (showToast && tab.id) {
      await showToastInTab(tab.id, errorMsg, "error", "Save Error");
    }
    return { success: false, error: errorMsg };
  }

  try {
    // CRITICAL FIX: Set collection_id directly in the link data if specified
    // This is the PRIMARY method - let the backend handle the many-to-many relationship
    const linkData = {
      url: tab.url,
      title: tab.title || "",
      description: "",
      collection_id: tab.targetCollectionId || null, // Set collection_id directly
      is_screenshot: false,
    };

    const savedItem = await linksStore.saveLink(linkData);

    // CRITICAL FIX: Remove the redundant collection assignment logic
    // The backend create_link function already handles the many-to-many relationship
    // when collection_id is provided. No need for additional API calls.

    // Only verify the collection assignment if targetCollectionId was specified
    if (tab.targetCollectionId && savedItem.id) {
      // Update the collections store to reflect the change
      try {
        const collectionsStore = useCollectionsStore.getState();
        await collectionsStore.fetchCollections();
      } catch (storeError) {
        // Don't fail the entire operation for store update issues
      }
    }

    // Show a success toast in the tab only if showToast is true
    if (showToast && tab.id) {
      const successMessage = tab.targetCollectionId
        ? "Link saved to collection successfully!"
        : "Link saved successfully!";

      // Use unified toast system for consistency
      try {
        await chrome.tabs.sendMessage(tab.id, {
          action: "showUnifiedToast",
          options: {
            message: successMessage,
            type: "success",
            title: "Success",
          },
        });
      } catch (e) {
        await showToastInTab(tab.id, successMessage, "success");
      }
    }

    return {
      success: true,
      id: savedItem.id,
    };
  } catch (error) {
    const errorMsg = extractErrorMessage(error);

    // CRITICAL FIX: Show specific error messages for collection issues
    let userFriendlyError = errorMsg;
    if (errorMsg?.includes("collection") || errorMsg?.includes("Collection")) {
      userFriendlyError =
        "Failed to save link to collection. Please try again.";
    } else if (errorMsg?.includes("Invalid") && errorMsg?.includes("UUID")) {
      userFriendlyError = "Invalid collection selected. Please try again.";
    } else if (!userFriendlyError) {
      userFriendlyError = "Failed to save link";
    }

    // Show an error toast in the tab only if showToast is true
    if (showToast && tab.id) {
      // Use unified toast system for consistency
      try {
        await chrome.tabs.sendMessage(tab.id, {
          action: "showUnifiedToast",
          options: {
            message: userFriendlyError,
            type: "error",
            title: "Error",
          },
        });
      } catch (e) {
        await showToastInTab(tab.id, userFriendlyError, "error");
      }
    }

    return {
      success: false,
      error: userFriendlyError,
    };
  }
}

/**
 * Function to capture and save a screenshot of the current page
 */
async function takeCurrentScreenshot(): Promise<{
  success: boolean;
  screenshotId?: string;
  error?: string;
}> {
  try {
    // Get the current tab to validate we can take a screenshot
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tabs || !tabs[0]) {
      return {
        success: false,
        error: "No active tab found to capture",
      };
    }

    // Check if we can take screenshots of this page type
    const currentTab = tabs[0];
    if (
      !currentTab.url ||
      currentTab.url.startsWith("chrome://") ||
      currentTab.url.startsWith("about:") ||
      currentTab.url.startsWith("chrome-extension://")
    ) {
      return {
        success: false,
        error: "Cannot take screenshot of this page type",
      };
    }

    // Use the simplified screenshot capture function
    const result = await captureAndSaveScreenshot({ visibleAreaOnly: true });
    return result;
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * Function to handle area screenshot capture
 */
async function handleAreaScreenshot(): Promise<void> {
  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tabs[0]?.id) {
      return;
    }

    const activeTabId = tabs[0].id;

    // First inject a script to show a toast notifying the user to select an area
    await chrome.scripting.executeScript({
      target: { tabId: activeTabId },
      func: () => {
        // Create toast container if needed
        let container = document.getElementById("linknest-toast-container");
        if (!container) {
          container = document.createElement("div");
          container.id = "linknest-toast-container";
          container.style.position = "fixed";
          container.style.bottom = "24px";
          container.style.right = "24px";
          container.style.zIndex = "2147483647";
          container.style.display = "flex";
          container.style.flexDirection = "column";
          container.style.gap = "12px";
          document.body.appendChild(container);
        }

        // Create info toast
        const toast = document.createElement("div");
        toast.style.backgroundColor = "#3b82f6"; // info blue
        toast.style.color = "white";
        toast.style.padding = "12px 16px";
        toast.style.borderRadius = "6px";
        toast.style.display = "flex";
        toast.style.alignItems = "center";
        toast.style.gap = "8px";
        toast.style.boxShadow = "0 4px 12px rgba(0,0,0,0.15)";
        toast.style.transition = "all 0.3s ease";
        toast.style.opacity = "0";
        toast.style.transform = "translateY(10px)";

        // Add info icon
        const icon = document.createElement("div");
        icon.innerHTML =
          '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>';
        toast.appendChild(icon);

        const message = document.createElement("span");
        message.textContent = "Select an area for screenshot...";
        toast.appendChild(message);

        container.appendChild(toast);

        requestAnimationFrame(() => {
          toast.style.opacity = "1";
          toast.style.transform = "translateY(0)";
        });

        // Auto-hide after 3 seconds
        setTimeout(() => {
          toast.style.opacity = "0";
          toast.style.transform = "translateY(10px)";
          setTimeout(() => {
            if (toast.parentNode) {
              toast.parentNode.removeChild(toast);
            }
            if (container.children.length === 0 && container.parentNode) {
              container.parentNode.removeChild(container);
            }
          }, 300);
        }, 3000);
      },
    });

    // Capture the full-page screenshot
    const dataUrl = await chrome.tabs.captureVisibleTab({
      format: "png",
      quality: 100,
    });

    // Execute script in the tab to handle area selection
    const injectionResults = await chrome.scripting.executeScript({
      target: { tabId: activeTabId },
      func: (fullPageDataUrl) => {
        return new Promise((resolve, reject) => {
          // Create UI overlay for selection
          const overlay = document.createElement("div");
          overlay.style.position = "fixed";
          overlay.style.top = "0";
          overlay.style.left = "0";
          overlay.style.width = "100%";
          overlay.style.height = "100%";
          overlay.style.backgroundColor = "rgba(0,0,0,0.3)";
          overlay.style.zIndex = "2147483647";
          overlay.style.cursor = "crosshair";

          const selection = document.createElement("div");
          selection.style.position = "absolute";
          selection.style.border = "2px dashed white";
          selection.style.backgroundColor = "rgba(0,123,255,0.2)";
          selection.style.display = "none";
          selection.style.boxShadow = "0 0 0 9999px rgba(0, 0, 0, 0.5)";

          const instructions = document.createElement("div");
          instructions.style.position = "fixed";
          instructions.style.top = "20px";
          instructions.style.left = "50%";
          instructions.style.transform = "translateX(-50%)";
          instructions.style.backgroundColor = "rgba(0,0,0,0.7)";
          instructions.style.color = "white";
          instructions.style.padding = "10px 15px";
          instructions.style.borderRadius = "4px";
          instructions.style.fontSize = "14px";
          instructions.textContent =
            "Click and drag to select an area. Press ESC to cancel.";

          overlay.appendChild(selection);
          document.body.appendChild(overlay);
          document.body.appendChild(instructions);

          let startX = 0;
          let startY = 0;
          let isSelecting = false;

          overlay.addEventListener("mousedown", (e) => {
            isSelecting = true;
            startX = e.clientX;
            startY = e.clientY;
          });

          document.addEventListener("mousemove", (e) => {
            if (!isSelecting) return;

            const currentX = e.clientX;
            const currentY = e.clientY;

            const left = Math.min(startX, currentX);
            const top = Math.min(startY, currentY);
            const width = Math.abs(startX - currentX);
            const height = Math.abs(startY - currentY);

            selection.style.display = "block";
            selection.style.left = `${left}px`;
            selection.style.top = `${top}px`;
            selection.style.width = `${width}px`;
            selection.style.height = `${height}px`;
          });

          document.addEventListener("mouseup", (e) => {
            if (!isSelecting) return;
            isSelecting = false;

            const endX = e.clientX;
            const endY = e.clientY;

            // Calculate final selection
            const left = Math.min(startX, endX);
            const top = Math.min(startY, endY);
            const width = Math.abs(startX - endX);
            const height = Math.abs(startY - endY);

            // Clean up
            document.body.removeChild(overlay);
            document.body.removeChild(instructions);

            // Return the selection coordinates with device pixel ratio
            if (width > 10 && height > 10) {
              resolve({
                x: left,
                y: top,
                width,
                height,
                devicePixelRatio: window.devicePixelRatio || 1,
              });
            } else {
              reject(new Error("Selection too small"));
            }
          });

          document.addEventListener("keydown", (e) => {
            if (e.key === "Escape") {
              document.body.removeChild(overlay);
              document.body.removeChild(instructions);
              reject(new Error("Selection cancelled"));
            }
          });
        });
      },
      args: [dataUrl],
    });

    // Process the selection result
    const selection = injectionResults[0].result as any;

    if (selection) {
      // Use offscreen document to crop the image instead of trying to use DOM APIs in service worker
      try {
        // Ensure offscreen document exists
        await ensureOffscreenDocument();

        // Send cropping request to offscreen document
        const response = await chrome.runtime.sendMessage({
          action: "cropScreenshot",
          fullScreenshotUrl: dataUrl,
          selectionData: {
            rect: {
              x: selection.x,
              y: selection.y,
              width: selection.width,
              height: selection.height,
            },
            devicePixelRatio: selection.devicePixelRatio || 1,
          },
        });

        if (response.status === "success" && response.croppedDataUrl) {
          // Now save the cropped image using the existing function
          await captureAndSaveScreenshot({
            visibleAreaOnly: true,
            customDataUrl: response.croppedDataUrl,
            isAreaScreenshot: true,
          });
        } else {
          throw new Error(response.error || "Failed to crop screenshot");
        }
      } catch (cropError) {
        throw cropError;
      }
    }
  } catch (error) {
    // Show error toast directly
    try {
      const tabs = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });
      if (tabs[0]?.id) {
        await chrome.scripting.executeScript({
          target: { tabId: tabs[0].id },
          func: (errorMsg) => {
            // Create toast container if needed
            let container = document.getElementById("linknest-toast-container");
            if (!container) {
              container = document.createElement("div");
              container.id = "linknest-toast-container";
              container.style.position = "fixed";
              container.style.bottom = "24px";
              container.style.right = "24px";
              container.style.zIndex = "2147483647";
              container.style.display = "flex";
              container.style.flexDirection = "column";
              container.style.gap = "12px";
              document.body.appendChild(container);
            }

            // Create error toast
            const toast = document.createElement("div");
            toast.style.backgroundColor = "#ef4444"; // error red
            toast.style.color = "white";
            toast.style.padding = "12px 16px";
            toast.style.borderRadius = "6px";
            toast.style.display = "flex";
            toast.style.alignItems = "center";
            toast.style.gap = "8px";
            toast.style.boxShadow = "0 4px 12px rgba(0,0,0,0.15)";
            toast.style.transition = "all 0.3s ease";
            toast.style.opacity = "0";
            toast.style.transform = "translateY(10px)";

            // Add error icon
            const icon = document.createElement("div");
            icon.innerHTML =
              '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>';
            toast.appendChild(icon);

            // Add message
            const message = document.createElement("span");
            message.textContent = errorMsg || "Failed to take area screenshot";
            toast.appendChild(message);

            container.appendChild(toast);

            // Animate in
            requestAnimationFrame(() => {
              toast.style.opacity = "1";
              toast.style.transform = "translateY(0)";
            });

            // Auto remove after delay
            setTimeout(() => {
              toast.style.opacity = "0";
              toast.style.transform = "translateY(10px)";
              setTimeout(() => {
                if (toast.parentNode) {
                  toast.parentNode.removeChild(toast);
                }
                if (container.children.length === 0 && container.parentNode) {
                  container.parentNode.removeChild(container);
                }
              }, 300);
            }, 4000);
          },
          args: [error instanceof Error ? error.message : "Unknown error"],
        });
      }
    } catch (scriptError) {}
  }
}

// Initialize default social preferences for content scripts
async function initializeSocialPreferences() {
  try {
    const defaultPreferences = {
      showTwitterButtons: false,
      showInstagramButtons: false,
      showYouTubeButtons: false,
    };

    // Check if preferences already exist using Promise wrapper
    const existing = await new Promise<{ [key: string]: any }>((resolve) => {
      chrome.storage.local.get(
        {
          showTwitterButtons: undefined,
          showInstagramButtons: undefined,
          showYouTubeButtons: undefined,
          "social-preferences": undefined,
        },
        resolve
      );
    });

    // More robust check - set defaults if any key is missing or undefined
    const needsInitialization =
      existing.showTwitterButtons === undefined ||
      existing.showInstagramButtons === undefined ||
      existing.showYouTubeButtons === undefined ||
      !existing["social-preferences"];

    if (needsInitialization) {
      await new Promise<void>((resolve) => {
        chrome.storage.local.set(
          {
            // Simple direct access format
            showTwitterButtons: defaultPreferences.showTwitterButtons,
            showInstagramButtons: defaultPreferences.showInstagramButtons,
            showYouTubeButtons: defaultPreferences.showYouTubeButtons,

            // Alternative JSON format
            "social-preferences": JSON.stringify(defaultPreferences),

            // Timestamp for debugging
            "social-preferences-updated": Date.now(),
          },
          resolve
        );
      });
    }

    // Always log the final state for debugging
    const final = await new Promise<{ [key: string]: any }>((resolve) => {
      chrome.storage.local.get(
        {
          showTwitterButtons: undefined,
          showInstagramButtons: undefined,
          showYouTubeButtons: undefined,
          "social-preferences": undefined,
        },
        resolve
      );
    });
  } catch (error) {
    // Handle error silently
  }
}

// Initialize when extension starts
chrome.runtime.onStartup.addListener(() => {
  initializeSocialPreferences();
});

chrome.runtime.onInstalled.addListener(() => {
  initializeSocialPreferences();
});

/**
 * Handle keyboard shortcut commands
 */
chrome.commands.onCommand.addListener(async (command) => {
  try {
    switch (command) {
      case "save-current-page":
        await saveCurrentPage();
        break;
      case "save-to-collection":
        await openSaveToCollectionDialog();
        break;
      case "take-screenshot":
        await takeCurrentScreenshot();
        break;
      case "take-area-screenshot":
        // Directly handle area screenshot
        await handleAreaScreenshot();
        break;
      default:
    }
  } catch (error) {}
});

/**
 * Function to save the current page
 */
async function saveCurrentPage() {
  let activeTabId: number | undefined;
  try {
    // Get the current active tab
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    const currentTab = tabs[0];

    if (!currentTab || !currentTab.id) {
      return;
    }
    activeTabId = currentTab.id;

    if (
      !currentTab.url ||
      currentTab.url.startsWith("chrome://") ||
      currentTab.url.startsWith("about:")
    ) {
      // Use unified toast system for consistency
      try {
        await chrome.tabs.sendMessage(activeTabId, {
          action: "showUnifiedToast",
          options: {
            message: "Cannot save this page type",
            type: "error",
            title: "Error",
          },
        });
      } catch (e) {
        await showToastInTab(
          activeTabId,
          "Cannot save this page type",
          "error"
        );
      }
      return;
    }

    // Cast to ExtendedTab to use our interface
    const extendedTab = currentTab as ExtendedTab;

    // Save the page using handleSaveRequest
    const result = await handleSaveRequest(extendedTab, true);

    if (!result.success) {
      throw new Error(result.error || "Failed to save page");
    }
  } catch (error) {
    const message = "Failed to save page";
    if (activeTabId) {
      // Use unified toast system for consistency
      try {
        await chrome.tabs.sendMessage(activeTabId, {
          action: "showUnifiedToast",
          options: {
            message: message,
            type: "error",
            title: "Error",
          },
        });
      } catch (e) {
        await showToastInTab(activeTabId, message, "error");
      }
    } else {
    }
  }
}

/**
 * Function to open save to collection dialog
 */
async function openSaveToCollectionDialog() {
  try {
    // Get the current active tab
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    const currentTab = tabs[0];

    if (!currentTab || !currentTab.id) {
      return;
    }

    if (
      !currentTab.url ||
      currentTab.url.startsWith("chrome://") ||
      currentTab.url.startsWith("about:")
    ) {
      await showToastInTab(
        currentTab.id,
        "Cannot save this page type",
        "error"
      );
      return;
    }

    // Send message to content script to show the new modal system
    await chrome.tabs.sendMessage(currentTab.id, {
      action: "SHOW_SAVE_TO_COLLECTION_DIALOG",
    });
  } catch (error) {
    // Try to show error in current tab if possible
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tabs[0]?.id) {
      await showToastInTab(tabs[0].id, "Failed to open save modal", "error");
    }
  }
}
