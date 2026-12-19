import { create } from "zustand";
import { useLinksStore } from "./useLinksStore";
import { useCollectionsStore } from "./useCollectionsStore";
import { useUIStore } from "./useUIStore";
import { extractErrorMessage } from "@/utils/errors";
import { SavedItem } from "@/types";
import { persist, createJSONStorage } from "zustand/middleware";
import { USER_EVENTS } from "./useUserStore";
import { universalStorage } from "@/lib/storage-adapter";

// Extended SavedItem interface to include response properties from saveLink
interface SaveLinkResponse extends Partial<SavedItem> {
  id: string;
  isNew?: boolean;
}

// Type for tabs with extended properties
export interface ExtendedTab extends chrome.tabs.Tab {
  description?: string;
  tags?: string[];
  contentType?: string;
  username?: string;
  source?: "twitter" | "instagram" | "other";
  targetPosition?: number;
  targetCollectionId?: string;
  screenshotId?: string; // ID reference to a saved screenshot
}

interface ChromeState {
  // State
  currentTab: chrome.tabs.Tab | null;
  isConnected: boolean;
  connectionAttempts: number;

  // Actions
  getCurrentTab: () => Promise<chrome.tabs.Tab | null>;
  savePage: (
    tab: ExtendedTab
  ) => Promise<{ success: boolean; error?: string; id?: string }>;
  showToastInTab: (
    tabId: number,
    message: string,
    type?: "success" | "error" | "info",
    title?: string
  ) => Promise<boolean>;
  openViewer: () => Promise<void>;
  checkConnectionStatus: (tabId?: number) => Promise<boolean>;
}

// Create a custom hook for adding event listeners for user state changes
const setupUserEventListeners = (resetStore: () => void) => {
  // Setup event listeners when the store is created
  if (typeof window !== "undefined") {
    // Reset state when user logs out
    window.addEventListener(USER_EVENTS.LOGOUT, () => {
      resetStore();
    });

    // Reset when user changes
    window.addEventListener(USER_EVENTS.USER_CHANGED, () => {
      resetStore();
    });
  }
};

// Modify the store creation to use persist middleware
export const useChromeStore = create<ChromeState>()(
  persist(
    (set, get) => {
      // Define a function to reset the store state
      const resetStore = () => {
        set({
          currentTab: null,
          isConnected: true,
          connectionAttempts: 0,
        });
      };

      // Setup event listeners
      setupUserEventListeners(resetStore);

      return {
        // Initial state
        currentTab: null,
        isConnected: true,
        connectionAttempts: 0,

        // Actions
        getCurrentTab: async () => {
          try {
            const [tab] = await chrome.tabs.query({
              active: true,
              currentWindow: true,
            });
            set({ currentTab: tab || null });
            return tab || null;
          } catch (error) {
            return null;
          }
        },

        savePage: async (tab) => {
          try {
            if (!tab.url || tab.url.startsWith("chrome://")) {
              return { success: false, error: "Cannot save this page type" };
            }

            const favicon =
              tab.favIconUrl || chrome.runtime.getURL("icon16.png");
            // Detect source platform from URL
            const source = tab.source || detectSourcePlatform(tab.url);

            // Create the link data with collection_id if specified
            const linkData: any = {
              url: tab.url,
              title: tab.title || "Untitled Page",
              favicon,
              source,
              description: tab.description || "",
              tags: tab.tags || [],
              contentType: tab.contentType || "",
              username: tab.username || "",
              collectionIds: [], // Initialize with empty array
              type: "link",
              timestamp: Date.now(),
            };

            // IMPORTANT: Set collection_id directly if specified
            if (tab.targetCollectionId) {
              linkData.collection_id = tab.targetCollectionId;
            }

            // Use the links store to save the link with the collection_id
            const response = await useLinksStore
              .getState()
              .saveLink(linkData as Omit<SavedItem, "id">);

            // Extract id and isNew from the response
            const { id, isNew = false } = response as SaveLinkResponse;

            // Also create the many-to-many relationship if needed
            if (tab.targetCollectionId) {
              try {
                // Use the linkService directly to update the link with collection_id
                const { linkService } = await import("@/services/linkService");
                await linkService.updateLink(id, {
                  collection_id: tab.targetCollectionId,
                });

                // Also use the collectionLinkService to create the many-to-many relationship
                const { collectionLinkService } = await import(
                  "@/services/collectionLinkService"
                );
                await collectionLinkService.addLinkToCollection(
                  id,
                  tab.targetCollectionId
                );

                // Update the collections store to reflect the change
                await useCollectionsStore.getState().fetchCollections();

                // Handle specific position if needed
                if (
                  typeof tab.targetPosition === "number" &&
                  tab.targetPosition !== -1
                ) {
                }
              } catch (error) {
                // Don't throw here to allow the save operation to complete
              }
            }

            // Add to auto collections if it's a new item
            if (isNew) {
              try {
                // Get the collections store
                const collectionsStore = useCollectionsStore.getState();

                // Find collections that might be auto-collections based on URL patterns
                const tabUrl = tab.url || "";
                const autoCollections = collectionsStore.collections.filter(
                  (collection) =>
                    collection.isAutoCollection &&
                    tabUrl &&
                    // Check domain filters if they exist
                    (collection.domain_filters?.some((domain) =>
                      tabUrl.includes(domain)
                    ) ||
                      // Check source type if it matches
                      (collection.sourceType &&
                        collection.sourceType === detectSourcePlatform(tabUrl)))
                );

                // Add to matching auto collections
                if (autoCollections.length > 0) {
                  for (const collection of autoCollections) {
                    await collectionsStore.addItemToCollection(
                      id,
                      collection.id
                    );
                  }
                } else {
                  // Fallback to adding to default collection if no auto collections match
                  const defaultCollectionId =
                    collectionsStore.collections?.[0]?.id;
                  if (defaultCollectionId) {
                    await collectionsStore.addItemToCollection(
                      id,
                      defaultCollectionId
                    );
                  }
                }
              } catch (error) {
              }
            }

            // Show success toast if we have a tab ID
            if (tab.id) {
              const message = isNew
                ? "Page saved successfully!"
                : "Page updated successfully!";
              await get().showToastInTab(
                tab.id,
                message,
                "success",
                "LinkNest"
              );
            }

            return { success: true, id };
          } catch (error) {

            // Show error toast if we have a tab ID
            if (tab.id) {
              await get().showToastInTab(
                tab.id,
                "Failed to save page",
                "error",
                "LinkNest"
              );
            }

            return {
              success: false,
              error: extractErrorMessage(error),
            };
          }
        },

        showToastInTab: async (
          tabId,
          message,
          type = "success",
          title = "LinkNest"
        ) => {
          try {
            // Check if tab is valid
            const tab = await chrome.tabs.get(tabId);

            if (!tab || !tab.url || tab.url.startsWith("chrome://")) {
              return false;
            }

            // Use direct script injection for guaranteed delivery of a simplified toast
            await chrome.scripting.executeScript({
              target: { tabId },
              func: () => {
                // Create toast container if it doesn't exist
                let toastContainer = document.getElementById(
                  "linknest-toast-container"
                );
                if (!toastContainer) {
                  toastContainer = document.createElement("div");
                  toastContainer.id = "linknest-toast-container";
                  toastContainer.style.position = "fixed";
                  toastContainer.style.bottom = "24px";
                  toastContainer.style.right = "24px";
                  toastContainer.style.zIndex = "2147483647";
                  toastContainer.style.display = "flex";
                  toastContainer.style.flexDirection = "column";
                  toastContainer.style.gap = "12px";
                  document.body.appendChild(toastContainer);
                }

                // Create the toast element with simplified design
                const toast = document.createElement("div");
                toast.className = "linknest-toast";

                // Success styling
                toast.style.backgroundColor = "#10b981"; // success green
                toast.style.color = "white";
                toast.style.padding = "12px 16px";
                toast.style.borderRadius = "8px";
                toast.style.boxShadow = "0 4px 16px rgba(0, 0, 0, 0.12)";
                toast.style.fontFamily =
                  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
                toast.style.fontSize = "14px";
                toast.style.fontWeight = "500";
                toast.style.minWidth = "200px";
                toast.style.opacity = "0";
                toast.style.transform = "translateY(20px)";
                toast.style.transition =
                  "all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)";
                toast.style.zIndex = "2147483647";
                toast.style.display = "flex";
                toast.style.alignItems = "center";
                toast.style.gap = "8px";

                // Add checkmark icon
                const icon = document.createElement("div");
                icon.style.display = "flex";
                icon.style.alignItems = "center";
                icon.style.justifyContent = "center";
                icon.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`;

                // Create message element
                const messageEl = document.createElement("div");
                messageEl.textContent = "Link saved";
                messageEl.style.marginLeft = "4px";

                // Add elements to toast
                toast.appendChild(icon);
                toast.appendChild(messageEl);

                // Add toast to container
                toastContainer.appendChild(toast);

                // Animate in
                setTimeout(() => {
                  toast.style.opacity = "1";
                  toast.style.transform = "translateY(0)";
                }, 10);

                // Auto-dismiss after 4 seconds
                setTimeout(() => {
                  toast.style.opacity = "0";
                  toast.style.transform = "translateY(20px)";

                  setTimeout(() => {
                    if (toast.parentNode === toastContainer) {
                      toastContainer.removeChild(toast);
                    }

                    // Remove container if empty
                    if (
                      toastContainer.childNodes.length === 0 &&
                      toastContainer.parentNode
                    ) {
                      toastContainer.parentNode.removeChild(toastContainer);
                    }
                  }, 300);
                }, 4000);
              },
            });

            return true;
          } catch (error) {
            return false;
          }
        },

        openViewer: async () => {
          await chrome.tabs.create({
            url: chrome.runtime.getURL("viewer.html"),
          });
        },

        checkConnectionStatus: async (tabId) => {
          if (!tabId) {
            const currentTab = await get().getCurrentTab();
            if (!currentTab || !currentTab.id) return false;
            tabId = currentTab.id;
          }

          try {
            const response = await chrome.tabs.sendMessage(tabId, {
              action: "ping",
            });
            const isConnected = response && response.status === "pong";
            set({ isConnected });
            return isConnected;
          } catch (error) {
            set({ isConnected: false });
            return false;
          }
        },
      };
    },
    {
      name: "linknest-chrome-storage",
      partialize: (state) => ({
        // Only persist the connection state
        isConnected: state.isConnected,
        connectionAttempts: state.connectionAttempts,
      }),
      storage: createJSONStorage(() => universalStorage),
    }
  )
);

// Utility function to detect source platform from URL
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
