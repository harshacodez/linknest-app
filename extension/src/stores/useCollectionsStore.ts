import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import {
  createCollection as apiCreateCollection,
  updateCollection as apiUpdateCollection,
  deleteCollection as apiDeleteCollection,
  addLinkToCollection,
  removeLinkFromCollection,
} from "@/lib/collections";
import { Collection } from "@/types/collection";
import { toasts } from "@/lib/toast-unified";
import { collectionService } from "@/services/collectionService";
import { USER_EVENTS } from "./useUserStore";
import { useUserStore } from "./useUserStore";
import { universalStorage } from "@/lib/storage-adapter";

// Create a custom hook for adding event listeners for user state changes
const setupUserEventListeners = (
  resetStore: () => void,
  fetchCollections: () => Promise<void>
) => {
  // Setup event listeners when the store is created
  if (typeof window !== "undefined") {
    // Reset collections when user logs out
    window.addEventListener(USER_EVENTS.LOGOUT, () => {
      resetStore();
    });

    // Reset and refetch when user changes
    window.addEventListener(USER_EVENTS.USER_CHANGED, async () => {
      resetStore();

      // Wait a bit for the auth state to settle, then fetch new user's collections
      setTimeout(async () => {
        try {
          await fetchCollections();
        } catch (error) {
        }
      }, 500);
    });

    // Also listen for LOGIN events to handle initial login
    window.addEventListener(USER_EVENTS.LOGIN, async () => {
      resetStore();

      // Wait a bit for the auth state to settle, then fetch new user's collections
      setTimeout(async () => {
        try {
          await fetchCollections();
        } catch (error) {
        }
      }, 500);
    });

    // We don't need to clean up listeners as the store is singleton
  }
};

export interface CollectionState {
  id: string;
  name: string;
  description?: string | null;
  icon?: string;
  color?: string;
  itemIds: string[]; // Mapped from link_ids
  isAutoCollection: boolean;
  sourceType?: "twitter" | "instagram" | "youtube" | "other";
  timestamp: number; // Mapped from updated_at or created_at
  domain_filters?: string[];
  includeSubdomains?: boolean;
  is_public?: boolean;
  ordered_items?: boolean;
  // Nested collection fields
  is_nested?: boolean;
  parent?: string | null;
  child_collections?: string[];
}

export interface CollectionsState {
  // State
  collections: CollectionState[];
  isLoading: boolean;
  error: string | null;
  editingCollection: CollectionState | null;
  limits: {
    collections: { current: number; maximum: number; can_create_more: boolean };
    nested_collections: {
      current: number;
      maximum: number;
      can_create_more: boolean;
    };
  } | null;
  // Pagination & search
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
  };
  searchQuery: string;

  // Actions
  fetchCollections: () => Promise<void>;
  fetchUserLimits: () => Promise<void>;
  canCreateCollection: () => boolean;
  fetchSidebarCollections: (resetPagination?: boolean) => Promise<void>; // Simplified method for sidebar
  setSearchQuery: (query: string) => void;
  setPage: (page: number) => void;
  loadMoreCollections: () => Promise<void>; // For infinite scroll
  getCollectionById: (id: string) => Promise<CollectionState | null>;
  createNewCollection: (
    name: string,
    options?: {
      description?: string;
      icon?: string;
      color?: string;
      isAutoCollection?: boolean;
      sourceType?: "twitter" | "instagram" | "youtube" | "other";
      domain_filters?: string[];
      includeSubdomains?: boolean;
    }
  ) => Promise<CollectionState>;
  updateCollectionData: (
    id: string,
    data: {
      name?: string;
      description?: string;
      icon?: string;
      color?: string;
      isAutoCollection?: boolean;
      sourceType?: "twitter" | "instagram" | "youtube" | "other";
      domain_filters?: string[];
      includeSubdomains?: boolean;
    }
  ) => Promise<CollectionState | null>;
  deleteCollection: (id: string) => Promise<void>;
  ensureDefaultCollections: () => Promise<void>;
  setEditingCollection: (collection: CollectionState | null) => void;
  addItemToCollection: (itemId: string, collectionId: string) => Promise<void>;
  removeItemFromCollection: (
    itemId: string,
    collectionId: string
  ) => Promise<void>;
  removeCollection: (id: string) => Promise<void>;
  updateCollectionSharing: (id: string, isPublic: boolean) => Promise<void>;
  fetchPublicCollection: (
    collectionId: string
  ) => Promise<CollectionState | null>;
  checkCollectionPublicStatus: (id: string) => Promise<boolean | null>;
  searchCollections: (query: string) => Promise<CollectionState[]>;
  canCreateNestedCollection: () => boolean;
}

/**
 * Map API Collection to Store CollectionState but provide option to omit link_ids to reduce fetching
 */
const mapCollectionToState = (
  collection: Collection,
  includeItemIds: boolean = false
): CollectionState => ({
  id: collection.id,
  name: collection.name,
  description: collection.description,
  // Map icon from API response, ensure lowercase, or use undefined if not available
  icon: collection.icon ? collection.icon.toLowerCase() : undefined,
  // Map color from API response or use undefined if not available
  color: collection.color ?? undefined,
  // Only include itemIds if explicitly requested, otherwise use empty array to avoid triggering fetches
  itemIds:
    includeItemIds && collection.link_ids
      ? collection.link_ids.map(String)
      : [],
  // Map isAutoCollection from API response or default to false
  isAutoCollection: collection.is_auto_collection ?? false,
  // Map sourceType from API response or use undefined
  sourceType: collection.source_type as
    | "twitter"
    | "instagram"
    | "youtube"
    | "other"
    | undefined,
  // Use backend timestamp if available, otherwise fallback to current time
  timestamp: collection.updated_at
    ? new Date(collection.updated_at).getTime()
    : collection.created_at
    ? new Date(collection.created_at).getTime()
    : Date.now(),
  domain_filters: collection.domain_filters ?? [], // Include domain filters
  includeSubdomains: collection.include_subdomains !== false, // Include subdomains setting, default to true
  is_public: collection.is_public ?? false, // Include is_public field, default to false
  ordered_items: collection.ordered_items ?? false, // Include ordered_items field, default to false
  is_nested: collection.is_nested ?? false, // Include is_nested field, default to false
  parent: collection.parent ?? null, // Include parent field, default to null
  child_collections: collection.child_collections ?? [], // Include child_collections field, default to empty array
});

// Create a simplified mapper for sidebar collections (minimal data)
const mapSidebarCollection = (collection: any): CollectionState => ({
  id: collection.id,
  name: collection.name,
  icon: collection.icon?.toLowerCase() || "folder",
  color: collection.color || "#3b82f6",
  itemIds: [], // Deliberately empty - not needed for sidebar
  isAutoCollection: collection.is_auto_collection || false, // Include auto collection status
  timestamp: collection.updated_at
    ? new Date(collection.updated_at).getTime()
    : Date.now(),
  description: collection.description || undefined,
  sourceType: collection.source_type as
    | "twitter"
    | "instagram"
    | "youtube"
    | "other"
    | undefined,
  domain_filters: collection.domain_filters || [], // Include domain filters
  includeSubdomains: collection.include_subdomains !== false, // Include subdomains setting
  is_public: collection.is_public || false,
  ordered_items: collection.ordered_items || false,
  // Include nested collection properties
  is_nested: collection.is_nested ?? false,
  parent: collection.parent ?? null,
  child_collections: collection.child_collections ?? [],
});

export const useCollectionsStore = create<CollectionsState>()(
  persist(
    (set, get) => {
      // Define a function to reset the store state
      const resetStore = () => {
        const currentState = get();

        set({
          collections: [],
          isLoading: false,
          error: null,
          editingCollection: null,
          limits: null,
          pagination: {
            page: 1,
            pageSize: 15,
            totalItems: 0,
          },
          searchQuery: "",
        });

      };

      const store = {
        // Initial state
        collections: [],
        isLoading: false,
        error: null,
        editingCollection: null,
        limits: null,
        pagination: {
          page: 1,
          pageSize: 15,
          totalItems: 0,
        },
        searchQuery: "",

        fetchUserLimits: async () => {
          try {
            // Use the new efficient endpoint that only fetches limits data
            const limitsData = await collectionService.getUserLimits();

            // Set the limits in the store directly from the backend response
            set({
              limits: {
                collections: {
                  current: limitsData.collections.current,
                  maximum: limitsData.collections.maximum,
                  can_create_more: limitsData.collections.can_create_more,
                },
                nested_collections: {
                  current: limitsData.nested_collections.current,
                  maximum: limitsData.nested_collections.maximum,
                  can_create_more:
                    limitsData.nested_collections.can_create_more,
                },
              },
            });
          } catch (error) {
          }
        },

        canCreateCollection: () => {
          const { limits } = get();
          // If limits are not fetched yet or user is on pro plan
          if (!limits) return true;
          return limits.collections.can_create_more;
        },

        canCreateNestedCollection: () => {
          const { limits } = get();
          // If limits are not fetched yet or user is on pro plan
          if (!limits) return true;
          return limits.nested_collections.can_create_more;
        },

        // Actions
        fetchCollections: async () => {
          // Don't fetch if already loading
          if (get().isLoading) return;

          set({ isLoading: true, error: null });
          try {
            // Use the standard paginated endpoint with same parameters as sidebar
            // Collections are always sorted by newest first by the service
            const result = await collectionService.getSidebarCollections(
              1,
              15,
              ""
            );

            // Map the collections without including itemIds to prevent unnecessary link count fetches
            const mappedCollections = result.collections.map((collection) =>
              mapCollectionToState(collection, false)
            );


            set({
              collections: mappedCollections,
              pagination: {
                page: 1,
                pageSize: 15,
                totalItems: result.total,
              },
              isLoading: false,
            });
          } catch (error) {
            set({
              error:
                error instanceof Error
                  ? error.message
                  : "Failed to fetch collections",
              isLoading: false,
            });
          }
        },

        fetchSidebarCollections: async (resetPagination = true) => {
          const { searchQuery, pagination } = get();


          // Reset pagination if requested
          if (resetPagination) {
            set((state) => ({
              pagination: {
                ...state.pagination,
                page: 1,
              },
            }));
          }

          set({ isLoading: true, error: null });

          try {
            const currentPage = resetPagination ? 1 : pagination.page;

            // API will always sort collections by newest first (updated_at desc)
            const result = await collectionService.getSidebarCollections(
              currentPage,
              pagination.pageSize,
              searchQuery
            );


            // Map the collections WITHOUT including itemIds to prevent unnecessary link count fetches
            const mappedCollections = result.collections.map((collection) =>
              mapSidebarCollection(collection)
            );


            set({
              collections: mappedCollections,
              pagination: {
                page: currentPage,
                pageSize: pagination.pageSize,
                totalItems: result.total,
              },
              isLoading: false,
            });

          } catch (error) {
            set({
              error:
                error instanceof Error
                  ? error.message
                  : "Failed to fetch collections",
              isLoading: false,
            });
          }
        },

        setSearchQuery: (query: string) => {
          set({ searchQuery: query });
        },

        setPage: (page: number) => {
          set((state) => ({
            pagination: {
              ...state.pagination,
              page,
            },
          }));
        },

        loadMoreCollections: async () => {
          const { pagination, isLoading, searchQuery } = get();

          if (isLoading) return;

          const nextPage = pagination.page + 1;
          const hasMore =
            pagination.page * pagination.pageSize < pagination.totalItems;

          if (!hasMore) return;

          set({ isLoading: true });

          try {
            const result = await collectionService.getSidebarCollections(
              nextPage,
              pagination.pageSize,
              searchQuery
            );

            const mappedCollections = result.collections.map((collection) =>
              mapSidebarCollection(collection)
            );

            set((state) => ({
              collections: [...state.collections, ...mappedCollections],
              pagination: {
                ...state.pagination,
                page: nextPage,
              },
              isLoading: false,
            }));
          } catch (error) {
            set({
              error:
                error instanceof Error
                  ? error.message
                  : "Failed to load more collections",
              isLoading: false,
            });
          }
        },

        getCollectionById: async (id: string) => {
          try {
            const collection = await collectionService.getCollectionById(id);
            return mapCollectionToState(collection, true);
          } catch (error) {
            return null;
          }
        },

        createNewCollection: async (
          name: string,
          options: {
            description?: string;
            icon?: string;
            color?: string;
            isAutoCollection?: boolean;
            sourceType?: "twitter" | "instagram" | "youtube" | "other";
            domain_filters?: string[];
            includeSubdomains?: boolean;
          } = {}
        ) => {
          try {
            const newCollection = await apiCreateCollection(name, {
              description: options.description || "",
              icon: options.icon || "folder",
              color: options.color || "#3b82f6",
              isAutoCollection: options.isAutoCollection || false,
              domain_filters: options.domain_filters || [],
              includeSubdomains: options.includeSubdomains !== false,
            });

            const mappedCollection = mapCollectionToState(newCollection, false);

            // Add to the beginning of the collections array (newest first)
            set((state) => ({
              collections: [mappedCollection, ...state.collections],
              pagination: {
                ...state.pagination,
                totalItems: state.pagination.totalItems + 1,
              },
            }));

            return mappedCollection;
          } catch (error) {
            throw error;
          }
        },

        updateCollectionData: async (
          id: string,
          data: {
            name?: string;
            description?: string;
            icon?: string;
            color?: string;
            isAutoCollection?: boolean;
            sourceType?: "twitter" | "instagram" | "youtube" | "other";
            domain_filters?: string[];
            includeSubdomains?: boolean;
          }
        ) => {
          try {
            const updatedCollection = await apiUpdateCollection(id, {
              name: data.name,
              description: data.description,
              icon: data.icon,
              color: data.color,
              isAutoCollection: data.isAutoCollection,
              source_type: data.sourceType,
              domain_filters: data.domain_filters,
              includeSubdomains: data.includeSubdomains,
            });

            if (!updatedCollection) {
              throw new Error("Failed to update collection");
            }

            const mappedCollection = mapCollectionToState(
              updatedCollection,
              false
            );

            // Update the collection in the store
            set((state) => ({
              collections: state.collections.map((c) =>
                c.id === id ? mappedCollection : c
              ),
            }));

            return mappedCollection;
          } catch (error) {
            throw error;
          }
        },

        deleteCollection: async (id: string) => {
          try {
            await apiDeleteCollection(id);

            // Remove from store
            set((state) => ({
              collections: state.collections.filter((c) => c.id !== id),
              pagination: {
                ...state.pagination,
                totalItems: Math.max(0, state.pagination.totalItems - 1),
              },
            }));
          } catch (error) {
            throw error;
          }
        },

        ensureDefaultCollections: async () => {
          // This method can be implemented if needed for default collections
        },

        setEditingCollection: (collection: CollectionState | null) => {
          set({ editingCollection: collection });
        },

        addItemToCollection: async (itemId: string, collectionId: string) => {
          try {
            await addLinkToCollection(itemId, collectionId);
            // Optionally update local state if needed
          } catch (error) {
            throw error;
          }
        },

        removeItemFromCollection: async (
          itemId: string,
          collectionId: string
        ) => {
          try {
            await removeLinkFromCollection(itemId, collectionId);
            // Optionally update local state if needed
          } catch (error) {
            throw error;
          }
        },

        removeCollection: async (id: string) => {
          await get().deleteCollection(id);
        },

        updateCollectionSharing: async (id: string, isPublic: boolean) => {
          try {
            // Use collectionService directly for updating sharing status
            const updatedCollection =
              await collectionService.updateCollectionSharing(id, isPublic);

            if (!updatedCollection) {
              throw new Error("Failed to update collection sharing");
            }

            const mappedCollection = mapCollectionToState(
              updatedCollection,
              false
            );

            // Update the collection in the store
            set((state) => ({
              collections: state.collections.map((c) =>
                c.id === id ? mappedCollection : c
              ),
            }));
          } catch (error) {
            throw error;
          }
        },

        fetchPublicCollection: async (collectionId: string) => {
          try {
            const collection = await collectionService.getPublicCollectionById(
              collectionId
            );
            if (!collection) {
              throw new Error("Public collection not found");
            }
            return mapCollectionToState(collection, true);
          } catch (error) {
            return null;
          }
        },

        checkCollectionPublicStatus: async (id: string) => {
          try {
            const collection = await collectionService.getCollectionById(id);
            return collection.is_public || false;
          } catch (error) {
            return null;
          }
        },

        searchCollections: async (query: string) => {
          try {
            const result = await collectionService.getSidebarCollections(
              1,
              50,
              query
            );
            return result.collections.map((collection) =>
              mapSidebarCollection(collection)
            );
          } catch (error) {
            return [];
          }
        },
      };

      // Setup event listeners after the store is created
      setupUserEventListeners(resetStore, store.fetchSidebarCollections);

      return store;
    },
    {
      name: "linknest-collections-storage",
      partialize: (state) => ({
        // Only persist what's necessary - don't persist collections as they should be fetched fresh
        // We can persist UI preferences here if needed
      }),
      storage: createJSONStorage(() => universalStorage),
    }
  )
);
