import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { toasts } from "@/lib/toast-unified";
import { Link, LinkCreate, LinkUpdate } from "../types/link";
import { linkService, SortField, SortOrder } from "../services/linkService";
import { SavedItem } from "@/types";
import { linkToSavedItem, linksToSavedItems } from "../lib/link-adapters";
import { USER_EVENTS } from "./useUserStore";
import { useCollectionsStore } from "./useCollectionsStore";
import { universalStorage } from "@/lib/storage-adapter";

// Create a custom hook for adding event listeners for user state changes
const setupUserEventListeners = (resetStore: () => void) => {
  // Setup event listeners when the store is created
  if (typeof window !== "undefined") {
    // Reset links when user logs out
    window.addEventListener(USER_EVENTS.LOGOUT, () => {
      resetStore();
    });

    // Reset and refetch when user changes
    window.addEventListener(USER_EVENTS.USER_CHANGED, () => {
      resetStore();
    });

    // We don't need to clean up listeners as the store is singleton
  }
};

// Pagination state interface
interface PaginationState {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

// Frontend sort options mapped to backend options
export type FrontendSortOption =
  | "newest"
  | "oldest"
  | "alphabetical"
  | "reverseAlphabetical";

// Map frontend sort options to backend parameters
const mapSortOptionToParams = (
  option: FrontendSortOption
): { sort_by: SortField; sort_order: SortOrder } => {
  switch (option) {
    case "newest":
      return { sort_by: "created_at", sort_order: "desc" };
    case "oldest":
      return { sort_by: "created_at", sort_order: "asc" };
    case "alphabetical":
      return { sort_by: "title", sort_order: "asc" };
    case "reverseAlphabetical":
      return { sort_by: "title", sort_order: "desc" };
    default:
      return { sort_by: "created_at", sort_order: "desc" };
  }
};

interface LinksState {
  // State
  links: SavedItem[];
  isLoading: boolean;
  error: string | null;
  pagination: PaginationState;
  searchQuery: string;
  sortOption: FrontendSortOption;

  // Pagination and sorting actions
  setPage: (page: number) => void;
  setPageSize: (pageSize: number) => void;
  setSearchQuery: (query: string) => void;
  setSortOption: (option: FrontendSortOption) => void;

  // Actions
  fetchLinks: (filter?: "links" | "screenshots" | "all") => Promise<void>;
  fetchLinksByCollection: (collectionId: string) => Promise<void>;
  fetchScreenshots: () => Promise<void>; // Keep for clarity, will call fetchLinks('screenshots')
  saveLink: (link: LinkCreate) => Promise<SavedItem>;
  updateLink: (id: string, data: LinkUpdate) => Promise<void>;
  deleteLink: (id: string) => Promise<void>;
  getLink: (id: string) => Promise<SavedItem | null>;
  getLinkById: (id: string) => SavedItem | undefined;
  addLink: (link: SavedItem) => Promise<SavedItem>;
}

export const useLinksStore = create<LinksState>()(
  persist(
    (set, get) => {
      // Define a function to reset the store state
      const resetStore = () => {
        set({
          links: [],
          isLoading: false,
          error: null,
          pagination: {
            page: 1,
            pageSize: 20,
            totalItems: 0,
            totalPages: 1,
          },
          searchQuery: "",
          sortOption: "newest",
        });
      };

      // Setup event listeners
      setupUserEventListeners(resetStore);

      return {
        // Initial state
        links: [],
        isLoading: false,
        error: null,
        pagination: {
          page: 1,
          pageSize: 20,
          totalItems: 0,
          totalPages: 1,
        },
        searchQuery: "",
        sortOption: "newest", // Default sort option

        // Pagination and sorting actions
        setPage: (page: number) => {
          set((state) => ({ pagination: { ...state.pagination, page } }));
          // View components will trigger fetch via useEffect watching pagination.page
        },
        setPageSize: (pageSize: number) => {
          set((state) => ({
            pagination: { ...state.pagination, pageSize, page: 1 },
          }));
          // View components will trigger fetch via useEffect watching pagination.pageSize
        },
        setSearchQuery: (query: string) => {
          set({
            searchQuery: query,
            pagination: { ...get().pagination, page: 1 },
          });
          // View components will trigger fetch via useEffect watching searchQuery
        },
        setSortOption: (option: FrontendSortOption) => {
          set({
            sortOption: option,
            pagination: { ...get().pagination, page: 1 },
          });
          // View components will trigger fetch via useEffect watching sortOption
        },

        // Actions
        fetchLinks: async (filter = "all") => {
          if (get().isLoading) return;

          // Create a unique key for each type of fetch to debounce by type
          const debounceKey = `last_links_fetch_${filter}`;

          // Debounce check - don't fetch if we've fetched recently (past 500ms - reduced from 2000ms)
          // This allows more frequent refreshes while still preventing excessive requests
          const lastFetchTimestamp = sessionStorage.getItem(debounceKey);
          const now = Date.now();
          if (lastFetchTimestamp && now - parseInt(lastFetchTimestamp) < 500) {
            return;
          }

          // Update timestamp
          sessionStorage.setItem(debounceKey, now.toString());

          set({ isLoading: true, error: null });
          try {
            const { pagination, searchQuery, sortOption } = get();
            const { sort_by, sort_order } = mapSortOptionToParams(sortOption);

            const apiOptions: any = {
              search_query: searchQuery || undefined,
              sort_by,
              sort_order,
            };

            if (filter === "links") {
              apiOptions.links_only = true;
            } else if (filter === "screenshots") {
              apiOptions.screenshots_only = true;
            }

            const response = await linkService.getLinks(
              pagination.page,
              pagination.pageSize,
              apiOptions
            );

            if (!response || !Array.isArray(response.items)) {
              throw new Error("Invalid API response format");
            }
            const fetchedItems = linksToSavedItems(response.items);
            set({
              links: fetchedItems,
              isLoading: false,
              pagination: {
                page: response.page,
                pageSize: response.page_size,
                totalItems: response.total,
                totalPages: response.pages,
              },
            });
          } catch (error) {
            set({
              error:
                error instanceof Error
                  ? error.message
                  : "Failed to fetch items",
              isLoading: false,
            });
          }
        },

        fetchScreenshots: async () => {
          await get().fetchLinks("screenshots");
        },

        fetchLinksByCollection: async (collectionId: string) => {
          if (get().isLoading) return;

          // Create a unique key for each collection fetch to debounce
          const debounceKey = `last_collection_links_fetch_${collectionId}`;

          // Debounce check - don't fetch if we've fetched recently (past 500ms - reduced from 2000ms)
          // This allows more frequent refreshes while still preventing excessive requests
          const lastFetchTimestamp = sessionStorage.getItem(debounceKey);
          const now = Date.now();
          if (lastFetchTimestamp && now - parseInt(lastFetchTimestamp) < 500) {
            return;
          }

          // Update timestamp
          sessionStorage.setItem(debounceKey, now.toString());

          set({ isLoading: true, error: null });
          try {
            if (!collectionId) {
              set({
                links: [],
                isLoading: false,
                error: "Invalid collection ID",
              });
              return;
            }

            const { pagination, searchQuery, sortOption } = get();
            const { sort_by, sort_order } = mapSortOptionToParams(sortOption);

            // Check if this is a nested collection by getting the state from collectionsStore
            // If the collection is nested, don't include nested collections' links
            const collectionsStore = useCollectionsStore.getState();
            const currentCollection = collectionsStore.collections.find(
              (col) => col.id === collectionId
            );
            const isNestedCollection = currentCollection?.is_nested === true;

            // Fetch items for the collection
            const response = await linkService.getLinks(
              pagination.page,
              pagination.pageSize,
              {
                collection_id: collectionId,
                search_query: searchQuery || undefined,
                sort_by,
                sort_order,
              }
            );

            if (!response || !Array.isArray(response.items)) {
              throw new Error(
                "Invalid API response format for collection links"
              );
            }
            const fetchedItems = linksToSavedItems(response.items);
            set({
              links: fetchedItems,
              isLoading: false,
              pagination: {
                page: response.page,
                pageSize: response.page_size,
                totalItems: response.total,
                totalPages: response.pages,
              },
            });
          } catch (error) {
            set({
              error:
                error instanceof Error
                  ? error.message
                  : "Failed to fetch collection items",
              isLoading: false,
            });
          }
        },

        saveLink: async (link: LinkCreate) => {
          set({ isLoading: true, error: null });
          try {
            const newLink = await linkService.createLink(link);
            const newSavedItem = linkToSavedItem(newLink);
            set((state) => ({
              links: [
                newSavedItem,
                ...state.links.filter((l) => l.id !== newSavedItem.id),
              ], // Add or update, prevent duplicates
              isLoading: false,
              pagination: {
                ...state.pagination,
                totalItems:
                  state.pagination.totalItems +
                  (state.links.find((l) => l.id === newSavedItem.id) ? 0 : 1),
              },
            }));
            toasts.linkSaved(newSavedItem.title || "Link");
            return newSavedItem;
          } catch (error) {
            const errorMessage =
              error instanceof Error ? error.message : "Failed to save link";
            toasts.error(errorMessage);
            set({ error: errorMessage, isLoading: false });
            throw error;
          }
        },

        updateLink: async (id: string, data: LinkUpdate) => {
          set({ isLoading: true, error: null });
          try {
            const updatedApiLink = await linkService.updateLink(id, data);
            const updatedSavedItem = linkToSavedItem(updatedApiLink);
            set((state) => ({
              links: state.links.map((link) =>
                link.id === id ? updatedSavedItem : link
              ),
              isLoading: false,
            }));
          } catch (error) {
            const errorMessage =
              error instanceof Error ? error.message : "Failed to update link";
            toasts.error(errorMessage);
            set({ error: errorMessage, isLoading: false });
            throw error;
          }
        },

        deleteLink: async (id: string) => {
          set({ isLoading: true, error: null });
          try {
            await linkService.deleteLink(id);
            set((state) => ({
              links: state.links.filter((link) => link.id !== id),
              isLoading: false,
              pagination: {
                ...state.pagination,
                totalItems: Math.max(0, state.pagination.totalItems - 1),
              },
            }));
            // Toast for deletion is handled in the view components for context-specific messages
          } catch (error) {
            const errorMessage =
              error instanceof Error ? error.message : "Failed to delete link";
            toasts.error(errorMessage);
            set({ error: errorMessage, isLoading: false });
            throw error;
          }
        },

        getLink: async (id: string): Promise<SavedItem | null> => {
          // This should primarily fetch from the API if not in local state,
          // but local state might be stale without caching. For now, it checks local first.
          const stateLink = get().links.find((link) => link.id === id);
          if (stateLink) return stateLink;
          try {
            const apiLink = await linkService.getLinkById(id);
            return linkToSavedItem(apiLink);
          } catch (error) {
            return null;
          }
        },

        getLinkById: (id: string): SavedItem | undefined => {
          // Synchronous, only checks current state. Useful for quick lookups.
          return get().links.find((link) => link.id === id);
        },

        addLink: async (link: SavedItem): Promise<SavedItem> => {
          // This is for adding an already formed SavedItem, typically from extension context
          // It should behave like saveLink but with a SavedItem input
          set({ isLoading: true, error: null });
          try {
            const linkCreate: LinkCreate = {
              url: link.url,
              title: link.title,
              description: link.description,
              collection_id: link.collectionIds?.[0] || null,
              is_screenshot: link.is_screenshot,
              piclink: link.piclink,
            };
            const newApiLink = await linkService.createLink(linkCreate);
            const newSavedItem = linkToSavedItem(newApiLink);
            set((state) => ({
              links: [
                newSavedItem,
                ...state.links.filter((l) => l.id !== newSavedItem.id),
              ],
              isLoading: false,
              pagination: {
                ...state.pagination,
                totalItems:
                  state.pagination.totalItems +
                  (state.links.find((l) => l.id === newSavedItem.id) ? 0 : 1),
              },
            }));
            return newSavedItem;
          } catch (error) {
            const errorMessage =
              error instanceof Error ? error.message : "Failed to add link";
            set({ error: errorMessage, isLoading: false });
            throw error;
          }
        },
      };
    },
    {
      name: "linknest-links-storage",
      partialize: (state) => ({
        // Only persist what's necessary
        sortOption: state.sortOption,
        pagination: {
          pageSize: state.pagination.pageSize,
        },
        // Don't persist links, isLoading, error, or searchQuery
      }),
      storage: createJSONStorage(() => universalStorage),
    }
  )
);

// Helper to determine current view filter (this is a conceptual addition, needs proper state management)
// This might need to be part of the store's state, updated by the routing components.
// For now, the view components will call fetchLinks with the correct filter directly.
// So, I will remove `currentViewFilter` from the setPage/setPageSize etc. calls for now,
// as the views themselves will trigger the correct fetch. The `fetchLinks()` in those setters
// should ideally know which filter to apply, or the views should re-trigger their specific fetch.
// For simplicity, let's assume the views will call their specific fetch functions.
