/**
 * Screenshot Feature Module
 *
 * This module handles all screenshot-related functionality in LinkNest
 * Simplified according to the screenshot plan - screenshots are links with is_screenshot=true and piclink
 */

// Types
export interface Screenshot {
  id: string;
  url: string;
  title: string;
  piclink: string;
  timestamp: number;
  description?: string;
  is_screenshot: boolean;
  favicon?: string;
  tags?: string[];
  type?: string;
  collectionIds?: string[];
  created_at?: string;
  updated_at?: string;
}

export interface ScreenshotCaptureOptions {
  visibleAreaOnly?: boolean; // Capture only the visible area
}

// Re-export components
export { default as ScreenshotCard } from "./ScreenshotCard";
export { ScreenshotGallery } from "./ScreenshotGallery";
export {
  ScreenshotButton,
  createScreenshotButtonInPage,
} from "./ScreenshotButton";

/**
 * Captures a screenshot and uploads it to CDN
 */
export async function captureScreenshot(
  options: ScreenshotCaptureOptions = {}
): Promise<void> {
  // We now use the background handler for screenshot capture
  // This only sends the message to the background page
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(
      { action: "takeScreenshot", options },
      (response) => {
        if (chrome.runtime.lastError) {
          reject(chrome.runtime.lastError);
          return;
        }

        if (response && response.success) {
          resolve();
        } else {
          reject(new Error(response?.error || "Failed to capture screenshot"));
        }
      }
    );
  });
}

/**
 * Gets all saved screenshots
 */
export async function getAllScreenshots(): Promise<Screenshot[]> {
  try {
    // Get screenshots from links store - only links with is_screenshot=true
    const { useLinksStore } = await import("../../stores/useLinksStore");
    const allLinks = useLinksStore.getState().links;

    // Filter links to find screenshots
    const screenshots = allLinks
      .filter((link) => link.is_screenshot === true && link.piclink)
      .map((link) => ({
        id: link.id,
        url: link.url || "",
        title: link.title || "Screenshot",
        piclink: link.piclink || "",
        timestamp: link.created_at
          ? new Date(link.created_at).getTime()
          : Date.now(),
        description: link.description,
        is_screenshot: true,
        favicon: link.favicon,
        tags: link.tags || [],
        type: link.type,
        collectionIds: link.collectionIds || [],
        created_at: link.created_at,
        updated_at: link.updated_at,
      }));

    return screenshots;
  } catch (error) {
    return [];
  }
}

/**
 * Deletes a screenshot by ID
 */
export async function deleteScreenshot(id: string): Promise<boolean> {
  try {
    const { useLinksStore } = await import("../../stores/useLinksStore");
    await useLinksStore.getState().deleteLink(id);
    return true;
  } catch (error) {
    return false;
  }
}
