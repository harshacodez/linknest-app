/**
 * Simple Screenshot Handler for LinkNest
 *
 * Handles capturing screenshots and saving them as links with is_screenshot=true
 */
import { showToastInWebPage } from "../lib/toast-simple";
import { useLinksStore } from "../stores/useLinksStore";
import { BACKEND_URL } from "../constants";

/**
 * Resize image if it's too large to prevent 413 errors
 * This is specifically for Mac Retina displays that create huge screenshots
 */
async function resizeImageIfTooLarge(
  dataUrl: string,
  maxSizeMB: number
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");

      if (!ctx) {
        resolve(dataUrl); // Return original if can't process
        return;
      }

      // Calculate new dimensions - reduce by steps until under size limit
      let { width, height } = img;
      let quality = 0.9;

      // For very large images (Mac Retina), reduce dimensions significantly
      if (width > 2000 || height > 2000) {
        const scale = Math.min(2000 / width, 2000 / height);
        width = Math.floor(width * scale);
        height = Math.floor(height * scale);
      }

      canvas.width = width;
      canvas.height = height;

      // Draw the resized image
      ctx.drawImage(img, 0, 0, width, height);

      // Try different quality levels until we get under the size limit
      const tryQuality = (q: number) => {
        const resizedDataUrl = canvas.toDataURL("image/jpeg", q);

        // Check size by converting to blob
        fetch(resizedDataUrl)
          .then((response) => response.blob())
          .then((blob) => {
            const sizeMB = blob.size / (1024 * 1024);

            if (sizeMB <= maxSizeMB || q <= 0.3) {
              resolve(resizedDataUrl);
            } else {
              // Try lower quality
              tryQuality(q - 0.1);
            }
          })
          .catch(() => resolve(dataUrl)); // Fallback to original
      };

      tryQuality(quality);
    };

    img.onerror = () => resolve(dataUrl); // Return original on error
    img.src = dataUrl;
  });
}

/**
 * Captures a screenshot and saves it as a link with is_screenshot=true
 */
export async function captureAndSaveScreenshot(
  options: {
    visibleAreaOnly?: boolean;
    customDataUrl?: string;
    isAreaScreenshot?: boolean;
  } = {}
): Promise<{
  success: boolean;
  screenshotId?: string;
  error?: string;
}> {
  try {
    // Get the current tab
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    const tab = tabs[0];

    if (!tab || !tab.id) {
      throw new Error("No active tab found");
    }

    if (
      !tab.url ||
      tab.url.startsWith("chrome://") ||
      tab.url.startsWith("chrome-extension://")
    ) {
      throw new Error("Cannot take screenshots of this page type");
    }

    // Use custom data URL if provided (for area screenshots)
    let dataUrl;
    if (options.customDataUrl) {
      dataUrl = options.customDataUrl;
    } else {
      // Capture visible area
      try {
        dataUrl = await chrome.tabs.captureVisibleTab({
          format: "png",
          quality: 100,
        });
      } catch (captureError) {
        throw new Error(
          `Failed to capture tab: ${
            captureError instanceof Error
              ? captureError.message
              : String(captureError)
          }`
        );
      }
    }

    // Convert data URL to blob for file upload instead of base64
    let imageBlob: Blob;
    try {
      // Convert data URL to blob
      const response = await fetch(dataUrl);
      imageBlob = await response.blob();

      // Log the blob size for debugging
      const sizeInMB = (imageBlob.size / (1024 * 1024)).toFixed(2);
      const sizeInKB = (imageBlob.size / 1024).toFixed(2);
    } catch (blobError) {
      throw new Error("Failed to convert screenshot to uploadable format");
    }

    // Determine screenshot title based on options
    let screenshotTitle = `Screenshot of ${tab.title || "website"}`;
    if (options.isAreaScreenshot) {
      screenshotTitle = `Area screenshot of ${tab.title || "website"}`;
    } else if (options.visibleAreaOnly) {
      screenshotTitle = `Visible area screenshot of ${tab.title || "website"}`;
    }


    // Send the screenshot to the backend using multipart form data
    let response;
    try {

      // Create form data for file upload
      const formData = new FormData();
      formData.append("screenshot", imageBlob, "screenshot.png");
      formData.append("url", tab.url);
      formData.append("title", screenshotTitle);
      formData.append(
        "description",
        options.isAreaScreenshot
          ? "Selected area screenshot"
          : options.visibleAreaOnly
          ? "Visible area screenshot"
          : "Full page screenshot"
      );

      // Debug: Log all form data components

      // Calculate estimated total request size
      const estimatedSize =
        imageBlob.size + tab.url.length + screenshotTitle.length + 500; // +500 for form boundaries

      response = await fetch(`${BACKEND_URL}/links/screenshot`, {
        method: "POST",
        body: formData, // No Content-Type header needed - browser sets it automatically for FormData
        credentials: "include", // Include cookies for authentication
      });
    } catch (fetchError) {
      throw new Error("Failed to upload screenshot file");
    }

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(
        `Failed to upload screenshot: ${response.status} ${errorText}`
      );
    }

    // Get the saved link details
    let savedScreenshot;
    try {
      savedScreenshot = await response.json();
    } catch (jsonError) {
      throw new Error("Failed to parse server response");
    }

    // Update the store with the new screenshot
    const linksStore = useLinksStore.getState();
    if (linksStore && savedScreenshot) {
      linksStore.links = [savedScreenshot, ...linksStore.links];
      await updateBadgeCounter();
    }

    // Show success toast in the active tab
    try {
      chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
        if (tabs[0] && tabs[0].id && tabs[0].url) {
          // Skip toast injection for chrome:// and chrome-extension:// URLs
          if (
            tabs[0].url.startsWith("chrome://") ||
            tabs[0].url.startsWith("chrome-extension://")
          ) {
            return;
          }

          try {
            // Show toast directly via script injection - doesn't require content script
            await chrome.scripting.executeScript({
              target: { tabId: tabs[0].id },
              func: () => {
                // Create toast container if needed
                let container = document.getElementById(
                  "linknest-toast-container"
                );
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

                // Create success toast
                const toast = document.createElement("div");
                toast.style.backgroundColor = "#10b981"; // success green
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

                // Add success icon
                const icon = document.createElement("div");
                icon.innerHTML =
                  '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>';
                toast.appendChild(icon);

                // Add message
                const message = document.createElement("span");
                message.textContent = "Screenshot saved successfully!";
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
                    if (
                      container.children.length === 0 &&
                      container.parentNode
                    ) {
                      container.parentNode.removeChild(container);
                    }
                  }, 300);
                }, 4000);
              },
            });
          } catch (toastError) {
            // Continue - don't throw here as the screenshot was still saved successfully
          }
        }
      });
    } catch (toastError) {
      // Continue - don't throw here as the screenshot was still saved successfully
    }

    return {
      success: true,
      screenshotId: savedScreenshot.id,
    };
  } catch (error) {

    // Try to show error toast in the active tab
    try {
      chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
        if (tabs[0] && tabs[0].id && tabs[0].url) {
          // Skip toast injection for chrome:// and chrome-extension:// URLs
          if (
            tabs[0].url.startsWith("chrome://") ||
            tabs[0].url.startsWith("chrome-extension://")
          ) {
            return;
          }

          try {
            await chrome.scripting.executeScript({
              target: { tabId: tabs[0].id },
              func: (errorMessage) => {
                // Create toast container if needed
                let container = document.getElementById(
                  "linknest-toast-container"
                );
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
                message.textContent =
                  errorMessage || "Failed to capture screenshot";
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
                    if (
                      container.children.length === 0 &&
                      container.parentNode
                    ) {
                      container.parentNode.removeChild(container);
                    }
                  }, 300);
                }, 4000);
              },
              args: [error instanceof Error ? error.message : String(error)],
            });
          } catch (toastError) {
          }
        }
      });
    } catch (toastError) {
    }

    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * Update the extension badge counter
 */
async function updateBadgeCounter() {
  const result = await chrome.storage.local.get("savedItems");
  const count = (result.savedItems || []).length;
  await chrome.action.setBadgeText({ text: count > 0 ? count.toString() : "" });
}
