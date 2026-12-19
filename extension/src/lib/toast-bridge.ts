// This file provides a unified toast notification system across React and non-React contexts
import { showContentToast } from "@/components/ui/content-toast";
import { type UnifiedToastProps } from "@/components/ui/toast";

// Expose toast functionality to window object for content scripts
declare global {
  interface Window {
    LinkNestToast: {
      show: (options: UnifiedToastProps) => { close: () => void };
    };
  }
}

// Helper to extract error message (duplicate from content.ts, consider moving to utils)
function extractErrorMessage(error: unknown): string {
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  try {
    return JSON.stringify(error);
  } catch {
    return "Unknown error";
  }
}

// Initialize the global toast function AND the message listener
export function initializeGlobalToast() {
  if (typeof window !== "undefined") {
    try {
      // 1. Expose the show function
      window.LinkNestToast = {
        show: (options: UnifiedToastProps) => {
          try {
            showContentToast({
              message: options.message,
              type: options.type as "success" | "error" | "info",
              duration: options.duration,
              title: options.title,
              position: "top-right",
            });
            return { close: () => {} }; // Return dummy close function
          } catch (error) {
            return { close: () => {} }; // Return dummy close function on error
          }
        },
      };

      // 2. Add the message listener if we're in a content script context
      if (chrome?.runtime?.onMessage) {
        const listener = (
          message: any,
          sender: chrome.runtime.MessageSender,
          sendResponse: (response?: any) => void
        ): boolean => {
          if (message.action === "showUnifiedToast" && message.options) {
            try {
              showContentToast({
                message: message.options.message,
                type: message.options.type as "success" | "error" | "info",
                duration: message.options.duration || 3000,
                title: message.options.title || "LinkNest",
                position: "top-right",
              });
              sendResponse({ success: true });
            } catch (error) {
              sendResponse({
                success: false,
                error: extractErrorMessage(error),
              });
            }
            return false; // Indicate synchronous response
          }
          return false; // Default to synchronous if not handled
        };

        // Check if listener is already added
        if (!chrome.runtime.onMessage.hasListener(listener)) {
          chrome.runtime.onMessage.addListener(listener);
        } else {
        }
      } else {
      }
    } catch (error) {
    }
  }
}

// Export a function that can be used from background scripts to trigger the toast
export function showToastInTab(
  tabId: number,
  options: UnifiedToastProps
): Promise<boolean> {
  return new Promise((resolve) => {
    if (!chrome.tabs) {
      return resolve(false);
    }

    // First check if the tab exists and is in a proper state for messaging
    chrome.tabs.get(tabId, (tab) => {
      if (chrome.runtime.lastError) {
        return resolve(false);
      }

      // Don't try to send messages to special Chrome pages
      if (
        tab.url?.startsWith("chrome:") ||
        tab.url?.startsWith("chrome-extension:")
      ) {
        return resolve(false);
      }

      try {
        chrome.tabs.sendMessage(
          tabId,
          {
            action: "showUnifiedToast",
            options,
          },
          (response) => {
            if (chrome.runtime.lastError) {

              // If this specific error occurs, the content script might not be injected
              if (
                chrome.runtime.lastError.message.includes(
                  "Receiving end does not exist"
                )
              ) {
                // Optionally inject the content script if needed (requires "scripting" permission)
                // This is a more advanced approach you might consider implementing
              }

              resolve(false);
            } else {
              resolve(response?.success || false);
            }
          }
        );
      } catch (error) {
        resolve(false);
      }
    });
  });
}
