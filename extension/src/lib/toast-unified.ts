/**
 * Unified toast notification system for LinkNest
 * Provides consistent toast messages across the application
 */
import { toast } from "sonner";

// Toast types
type ToastType = "success" | "error" | "info" | "warning";

// Toast options
interface ToastOptions {
  duration?: number;
  icon?: React.ReactNode;
  description?: string;
  action?: {
    label: string;
    onClick: () => void;
  };
}

/**
 * Show a toast notification with consistent styling
 */
function showToast(
  message: string,
  type: ToastType = "success",
  options: ToastOptions = {}
) {
  // Skip showing limit-related toasts as they will be handled by redirects
  if (isLimitError(message)) {
    return;
  }

  const { duration = 3000, description, action } = options;

  // Use the appropriate toast method based on type
  switch (type) {
    case "success":
      toast.success(message, {
        duration,
        description,
        action,
      });
      break;
    case "error":
      toast.error(message, {
        duration,
        description,
        action,
      });
      break;
    case "info":
      toast.info(message, {
        duration,
        description,
        action,
      });
      break;
    case "warning":
      toast.warning(message, {
        duration,
        description,
        action,
      });
      break;
    default:
      toast(message, {
        duration,
        description,
        action,
      });
  }
}

// Pre-defined toast notifications for common actions
const toasts = {
  // Link actions
  linkSaved: (title?: string) => {
    showToast("Link saved", "success", {
      duration: 3000,
    });
  },

  linkDeleted: () => {
    showToast("Link deleted", "success");
  },

  // Collection actions
  collectionCreated: (name?: string) => {
    showToast("Collection created", "success", {
      duration: 3000,
    });
  },

  collectionDeleted: (name?: string) => {
    showToast("Collection deleted", "info", {
      duration: 3000,
    });
  },

  // Screenshot actions
  screenshotSaved: (title?: string) => {
    showToast("Screenshot saved", "success", {
      duration: 3000,
    });
  },

  screenshotDeleted: () => {
    showToast("Screenshot deleted", "success");
  },

  collectionUpdated: (name?: string) => {
    showToast("Collection updated", "success");
  },

  itemAddedToCollection: (collectionName?: string) => {
    showToast("Added to collection", "success");
  },

  itemRemovedFromCollection: () => {
    showToast("Removed from collection", "success");
  },

  // Error handling
  error: (message: string) => {
    showToast(message, "error");
  },

  // Authentication
  loginSuccess: (username?: string) => {
    showToast("Welcome back!", "success");
  },

  registerSuccess: () => {
    showToast("Account created successfully", "success");
  },

  logoutSuccess: () => {
    showToast("Logged out", "info");
  },
};

/**
 * Check if an error message indicates a free limit error
 */
function isLimitError(message: string): boolean {
  if (!message) return false;

  const lowerMessage = message.toLowerCase();
  return (
    lowerMessage.includes("free_limit_") ||
    lowerMessage.includes("_limit_exceeded") ||
    lowerMessage.includes("limit reached") ||
    lowerMessage.includes("limit exceeded") ||
    lowerMessage.includes("upgrade to pro")
  );
}

/**
 * Show a toast notification in the web page
 * This is used for cross-context communication (e.g., from background script to web page)
 */
function showToastInWebPage(
  message: string,
  type: ToastType = "success",
  title?: string,
  duration: number = 4000
) {
  // Check for limit errors - don't show toast for these
  if (type === "error" && isLimitError(message)) {
    return;
  }

  // If we're in a browser extension context, use the messaging system
  if (typeof chrome !== "undefined" && chrome.runtime) {
    try {
      // Send a message to the content script
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0]?.id) {
          chrome.tabs.sendMessage(tabs[0].id, {
            type: "SHOW_TOAST",
            payload: { message, toastType: type, title, duration },
          });
        }
      });
    } catch (error) {
      // Fallback to regular toast if messaging fails
      showToast(message, type, { duration });
    }
  } else {
    // If not in extension context, just use the regular toast
    showToast(message, type, { duration });
  }
}

export { showToast, showToastInWebPage, toasts };
