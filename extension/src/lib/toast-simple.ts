// Enhanced toast utility for showing notifications in the active tab with theme support
import { toast as sonnerToast } from "sonner";

// Map of toast types to Shadcn variant names
type ToastType = "success" | "error" | "info" | "default";
type ShadcnVariant = "default" | "destructive" | "success" | "info";

const typeToVariantMap: Record<ToastType, ShadcnVariant> = {
  success: "success",
  error: "destructive",
  info: "info",
  default: "default",
};

// Simple function to show toast in the current tab - AVOID using this in the popup
function showToast(
  message: string,
  type: ToastType = "success",
  duration = 3000,
  title?: string
) {
  // Convert to shadcn variant
  const variant = typeToVariantMap[type];

  // Use the sonner toast with shadcn styling
  sonnerToast[
    type === "error" ? "error" : type === "info" ? "info" : "success"
  ](message, {
    duration,
    className: `toast-${variant}`,
    description: title,
  });
}

// Function to show toast in web page contexts with guaranteed delivery
async function showToastInWebPage(
  message: string,
  type: ToastType = "success",
  title?: string
) {
  try {
    // Log the toast intention for debugging

    // Get the active tab
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tabs.length === 0 || !tabs[0].id) {
      return false;
    }

    const tabId = tabs[0].id;

    // Check if the tab is a valid webpage (not extension or chrome:// page)
    if (
      !tabs[0].url ||
      tabs[0].url.startsWith("chrome://") ||
      tabs[0].url.startsWith("chrome-extension://")
    ) {
      // For restricted pages, check if it's our viewer page
      if (tabs[0].url?.includes("viewer.html")) {
        // Try to show toast in our own viewer page
        await tryShowToastInViewer(tabId, message, type, title);
        return true;
      } else {
        return false;
      }
    }

    // DIRECT INJECTION METHOD (guaranteed to work regardless of content script)
    try {
      // Create a script with parameters embedded directly to avoid serialization issues
      const toastMessage = message || "Action completed";
      const toastType = type || "success";
      const toastTitle =
        title ||
        (toastType === "success"
          ? "Success"
          : toastType === "error"
          ? "Error"
          : "Information");

      // Create a script string with all parameters hardcoded for reliability
      const script = `
        (function() {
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
          
          // Create toast element with styling based on type
          const toast = document.createElement("div");
          toast.setAttribute("role", "alert");
          
          // Set color based on message type
          const messageType = "${toastType}";
          toast.style.backgroundColor = messageType === "error" ? "#ef4444" : 
                                       messageType === "success" ? "#10b981" : 
                                       "#3b82f6";
          toast.style.color = "white";
          toast.style.borderRadius = "6px";
          toast.style.padding = "12px 16px";
          toast.style.boxShadow = "0 4px 12px rgba(0,0,0,0.15)";
          toast.style.maxWidth = "400px";
          toast.style.fontFamily = "system-ui, -apple-system, sans-serif";
          toast.style.display = "flex";
          toast.style.alignItems = "center";
          toast.style.pointerEvents = "auto";
          toast.style.opacity = "0";
          toast.style.transform = "translateY(10px)";
          toast.style.transition = "opacity 0.3s ease, transform 0.3s ease";
          
          // Add appropriate icon based on type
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
          
          // Add title if provided
          if ("${toastTitle}") {
            const titleEl = document.createElement("div");
            titleEl.textContent = "${toastTitle}";
            titleEl.style.fontWeight = "600";
            messageContainer.appendChild(titleEl);
          }
          
          // Add message
          const messageEl = document.createElement("div");
          messageEl.textContent = "${toastMessage}";
          messageContainer.appendChild(messageEl);
          toast.appendChild(messageContainer);
          
          // Add to container
          container.appendChild(toast);
          
          // Animate in
          setTimeout(function() {
            toast.style.opacity = "1";
            toast.style.transform = "translateY(0)";
          }, 10);
          
          // Auto remove
          setTimeout(function() {
            toast.style.opacity = "0";
            toast.style.transform = "translateY(-10px)";
            setTimeout(function() {
              if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
              }
            }, 300);
          }, 5000);
          
          return true;
        })();
      `;

      // Execute the script with hardcoded parameters
      await chrome.scripting.executeScript({
        target: { tabId },
        func: (scriptToExecute) => {
          const scriptEl = document.createElement("script");
          scriptEl.textContent = scriptToExecute;
          document.documentElement.appendChild(scriptEl);
          document.documentElement.removeChild(scriptEl);
          return true;
        },
        args: [script],
      });

      return true;
    } catch (directErr) {
    }

    // FALLBACK 1: Try to use the unified toast system through toast-bridge
    try {
      const bridgeResponse = await chrome.tabs
        .sendMessage(tabId, {
          action: "showUnifiedToast",
          options: {
            message,
            type,
            title: title || null, // Use null instead of undefined
            duration: 5000, // Longer duration for better visibility
            variant: typeToVariantMap[type], // Send shadcn variant
          },
        })
        .catch(() => null);

      if (bridgeResponse?.success) {
        return true;
      }
    } catch (err) {
    }

    // FALLBACK 2: Try simple content script messaging
    try {
      const response = await chrome.tabs
        .sendMessage(tabId, {
          action: "showToast",
          message,
          type,
          title: title || null, // Use null instead of undefined
        })
        .catch(() => null);

      if (response?.success) {
        return true;
      }

      return false;
    } catch (err) {
      return false;
    }
  } catch (err) {
    return false;
  }
}

// Helper to try showing toast in our viewer page
async function tryShowToastInViewer(
  tabId: number,
  message: string,
  type: ToastType,
  title?: string
) {
  try {
    // Execute a script in the viewer page to show the toast
    await chrome.scripting.executeScript({
      target: { tabId },
      func: (message, type, title) => {
        // @ts-ignore - Accessing window.toast which is defined in viewer
        if (window.toast) {
          const variant =
            type === "error"
              ? "destructive"
              : type === "success"
              ? "success"
              : type === "info"
              ? "info"
              : "default";
          // @ts-ignore
          window.toast({
            description: message,
            variant,
            title: title,
          });
          return true;
        }
        return false;
      },
      args: [message, type, title],
    });
  } catch (err) {
    return false;
  }
}

// Enhance with more toast functions for different events
const loginSuccess = (username?: string) => {
  return showToastInWebPage(
    `Welcome${username ? ` ${username}` : ""}! You've successfully logged in.`,
    "success",
    "Login Successful"
  );
};

const registerSuccess = (username?: string) => {
  return showToastInWebPage(
    `Account created successfully${username ? ` for ${username}` : ""}!`,
    "success",
    "Registration Complete"
  );
};

const linkSaved = (title?: string) => {
  return showToastInWebPage(
    `${title ? `"${title}"` : "Link"} saved successfully`,
    "success",
    "Link Saved"
  );
};

const collectionCreated = (name?: string) => {
  return showToastInWebPage(
    `${name ? `"${name}"` : "Collection"} created successfully`,
    "success",
    "Collection Created"
  );
};

const errorOccurred = (message: string) => {
  return showToastInWebPage(
    message || "An error occurred. Please try again.",
    "error",
    "Error"
  );
};

const screenshotSaved = (visibleAreaOnly?: boolean) => {
  return showToastInWebPage(
    `Screenshot${visibleAreaOnly ? " of visible area" : ""} saved successfully`,
    "success",
    "Screenshot Saved"
  );
};

// Export all functions
export {
  showToast,
  showToastInWebPage,
  loginSuccess,
  registerSuccess,
  linkSaved,
  collectionCreated,
  errorOccurred,
  screenshotSaved,
};
