import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useLinksStore } from "@/stores/useLinksStore";
import {
  useCollectionsStore,
  CollectionState,
} from "@/stores/useCollectionsStore";
import { toasts } from "@/lib/toast-unified";
import { LinkCard } from "@/components/links/link-card";
import ScreenshotCard from "@/features/screenshots/ScreenshotCard";
import { ShareCollectionDialog } from "@/components/collections/share-collection-dialog";
import { NestedCollections } from "@/components/collections/NestedCollections";
import {
  Share2,
  Plus,
  Folder,
  Search,
  Globe,
  RotateCw,
  AlertCircle,
  Loader2,
  FolderPlus,
  Filter,
  ArrowUpDown,
  MoreHorizontal,
  AlertTriangle,
  FolderClosed,
  Copy,
  Image,
  Link,
  Layers,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  PaginationInfo,
  ItemsPerPageSelector,
  Pagination,
} from "@/components/ui/pagination";
import { FrontendSortOption } from "@/stores/useLinksStore";
import { Icon } from "@/viewer/icons-map";
import { AddLinksDialog } from "@/components/collections/AddLinksDialog";
import { SavedItem } from "@/types";
import { linkService } from "@/services/linkService";
import { linksToSavedItems } from "@/lib/link-adapters";
import { collectionLinkService } from "@/services/collectionLinkService";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { NestedCollectionDialog } from "@/components/collections/nested-collection-dialog";
import { EditNestedCollectionDialog } from "@/components/collections/edit-nested-collection-dialog";
import { Collection } from "@/types/collection";
import { collectionStateToCollection } from "@/lib/collections";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { DomainBadges } from "@/components/ui/domain-badges";
import { toast } from "sonner";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  FilterPopover,
  ContentType,
  SortOption,
} from "@/components/ui/filter-popover";

// Add the fetchCollectionsForLink helper function at the top level
async function fetchCollectionsForLink(linkId: string): Promise<string[]> {
  try {
    const collections = await collectionLinkService.getCollectionsForLink(
      linkId
    );
    return collections.map((collection) => collection.id);
  } catch (error) {
    return [];
  }
}

// Define interfaces for component props
interface LinkCardWithCollectionsProps {
  item: SavedItem;
  collections: CollectionState[];
  collectionId: string;
  onDelete: (linkId: string, collectionId: string) => Promise<void>;
  onAddToCollection: (linkId: string, collectionId: string) => Promise<void>;
  onRemoveFromCollection: (
    linkId: string,
    collectionId: string
  ) => Promise<void>;
}

// Create a separate component for LinkCard with collection data
const LinkCardWithCollections: React.FC<LinkCardWithCollectionsProps> = ({
  item,
  collections,
  collectionId,
  onDelete,
  onAddToCollection,
  onRemoveFromCollection,
}) => {
  // Use a direct approach to determine collections instead of fetching
  const linkCollections = useMemo(() => {
    // First try to use item.collectionIds directly if it exists and has values
    if (item.collectionIds && item.collectionIds.length > 0) {
      return item.collectionIds;
    }

    // Start with the current collection ID since we're in that collection view
    const collectionsContainingItem = [collectionId];

    // Add any other collections from our local state that contain this item
    collections.forEach((collection) => {
      if (
        collection.id !== collectionId &&
        collection.itemIds &&
        collection.itemIds.includes(item.id)
      ) {
        collectionsContainingItem.push(collection.id);
      }
    });

    return collectionsContainingItem;
  }, [collections, collectionId, item.id, item.collectionIds]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      <LinkCard
        link={item}
        collections={collections}
        linkCollections={linkCollections}
        onDelete={(id) => onDelete(id, collectionId)}
        onAddToCollection={onAddToCollection}
        onRemoveFromCollection={onRemoveFromCollection}
        isInCollectionView={true}
      />
    </motion.div>
  );
};

export default function CollectionViewFixed() {
  // Router hooks
  const { collectionId } = useParams<{ collectionId: string }>();
  const navigate = useNavigate();

  // UI state
  const [addLinksDialogOpen, setAddLinksDialogOpen] = useState(false);
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [nestedCollectionDialogOpen, setNestedCollectionDialogOpen] =
    useState(false);
  const [editNestedCollectionDialogOpen, setEditNestedCollectionDialogOpen] =
    useState(false);
  const [editingNestedCollection, setEditingNestedCollection] =
    useState<Collection | null>(null);
  const [componentError, setComponentError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Get the links store state and actions
  const {
    links,
    isLoading: linksLoading,
    pagination,
    searchQuery,
    sortOption,
    setPage,
    setPageSize,
    setSearchQuery,
    setSortOption,
    fetchLinksByCollection,
  } = useLinksStore();

  // Get the collections store state and actions
  const collections = useCollectionsStore((state) => state.collections);
  const isLoading = useCollectionsStore((state) => state.isLoading);
  const fetchCollections = useCollectionsStore(
    (state) => state.fetchCollections
  );
  const getCollectionById = useCollectionsStore(
    (state) => state.getCollectionById
  );
  const updateCollectionSharing = useCollectionsStore(
    (state) => state.updateCollectionSharing
  );

  // Add state for child collections
  const [childCollections, setChildCollections] = useState<any[]>([]);

  // Add a state to hold the full collection data
  const [fullCollection, setFullCollection] = useState<CollectionState | null>(
    null
  );

  // Find the current collection safely
  const currentCollection = collectionId
    ? collections.find((c) => c.id === collectionId) || fullCollection
    : null;

  // Add a state for tracking filter loading specifically
  const [isFilterLoading, setIsFilterLoading] = useState(false);

  // Add states for content type filter using the new types
  const [contentType, setContentType] = useState<ContentType>("all");

  // Handle initial data loading
  useEffect(() => {
    // Reset errors
    setComponentError(null);

    // Skip if collection ID is missing
    if (!collectionId) {
      return;
    }

    // Load data
    const loadData = async () => {
      try {
        // Fetch the complete collection data by ID - this gets all details including link_ids
        const detailedCollection = await getCollectionById(collectionId);
        if (detailedCollection) {
          setFullCollection(detailedCollection);

          // Only fetch all collections if we don't have any yet
          if (collections.length === 0) {
            try {
              await fetchCollections();
            } catch (error) {
              // Non-fatal error, continue with the current collection
            }
          } else {
          }
        } else {
          setComponentError("Collection not found");
          // Navigate to dashboard when collection is not found
          navigate("/");
          return;
        }

        // Then fetch links for this collection
        await fetchLinksByCollection(collectionId);
      } catch (error) {
        setComponentError(
          "Could not load collection data. Please try refreshing."
        );
        // If there's an API error, also navigate to dashboard after a short delay
        setTimeout(() => {
          navigate("/");
        }, 3000);
      }
    };

    loadData();
  }, [
    collectionId,
    getCollectionById,
    fetchLinksByCollection,
    navigate,
    fetchCollections,
  ]);

  // Update the filter effect to use the new content type state
  useEffect(() => {
    // Skip if collection ID is missing or if initial loading is in progress
    if (!collectionId || isRefreshing) {
      return;
    }

    // Show filter loading state
    setIsFilterLoading(true);

    // Debounce search queries to avoid too many requests
    const timer = setTimeout(async () => {
      try {
        await fetchLinksByCollection(collectionId);
      } catch (error) {
        setComponentError("Failed to apply filters. Please try refreshing.");
        // If filter error persists, navigate back to dashboard after a delay
        setTimeout(() => {
          navigate("/");
        }, 3000);
      } finally {
        setIsFilterLoading(false);
      }
    }, 300); // 300ms debounce

    return () => {
      clearTimeout(timer);
      setIsFilterLoading(false);
    };
  }, [
    pagination.page,
    pagination.pageSize,
    searchQuery,
    sortOption,
    contentType,
    collectionId,
    fetchLinksByCollection,
    isRefreshing,
    navigate,
  ]);

  // Handle the fetch links for collection logic
  useEffect(() => {
    if (collectionId && !isFilterLoading) {
      setIsFilterLoading(true);

      const fetchCollectionLinks = async () => {
        try {
          // Check if this is a nested collection
          const isNestedCollection =
            currentCollection?.is_nested === true ||
            fullCollection?.is_nested === true;

          // Convert contentType to API parameters
          const screenshots_only = contentType === "screenshots";
          const links_only = contentType === "links";

          // Fetch the links for this collection
          const response = await linkService.getLinks(
            pagination.page,
            pagination.pageSize,
            {
              collection_id: collectionId,
              search_query: searchQuery,
              screenshots_only,
              links_only,
              sort_by:
                sortOption === "newest"
                  ? "created_at"
                  : sortOption === "oldest"
                  ? "created_at"
                  : sortOption === "alphabetical"
                  ? "title"
                  : sortOption === "reverseAlphabetical"
                  ? "title"
                  : "created_at",
              sort_order:
                sortOption === "newest" || sortOption === "reverseAlphabetical"
                  ? "desc"
                  : "asc",
            }
          );

          // No need to filter items anymore - the backend will only return links
          // that belong to the specified collection and collection_ids will only
          // contain the current collection ID
          if (response && Array.isArray(response.items)) {
            const fetchedItems = linksToSavedItems(response.items);

            useLinksStore.setState({
              links: fetchedItems,
              isLoading: false,
              pagination: {
                page: response.page,
                pageSize: response.page_size,
                totalItems: response.total,
                totalPages: response.pages,
              },
            });
          }

          // Check if response has child_collections and update state
          if (
            response &&
            "child_collections" in response &&
            Array.isArray(response.child_collections)
          ) {
            setChildCollections(response.child_collections);
          } else {
            // If no child_collections in response, reset state
            setChildCollections([]);
          }
        } catch (error) {
          toasts.error("Failed to load collection items");
        } finally {
          setIsFilterLoading(false);
        }
      };

      fetchCollectionLinks();
    }
  }, [
    collectionId,
    searchQuery,
    sortOption,
    pagination.page,
    pagination.pageSize,
    contentType,
  ]);

  // Handler for search input changes
  const handleSearchChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      // Reset to page 1 when search query changes
      if (pagination.page !== 1) {
        setPage(1);
      }
      setSearchQuery(e.target.value);
    },
    [setSearchQuery, pagination.page, setPage]
  );

  // Handler for refresh button
  const handleRefresh = useCallback(async () => {
    if (isRefreshing) return;

    setIsRefreshing(true);
    setComponentError(null);

    try {
      await fetchCollections();
      if (collectionId) {
        await fetchLinksByCollection(collectionId);
      }
    } catch (error) {
      setComponentError("Failed to refresh data");
    } finally {
      setIsRefreshing(false);
    }
  }, [collectionId, fetchCollections, fetchLinksByCollection, isRefreshing]);

  // Handler for adding multiple links to a collection
  const handleAddLinksToCollection = useCallback(
    async (linkIds: string[]) => {
      if (!collectionId) return;

      try {
        // Add each link to the collection

        // Create a promise array for all the add operations
        const addPromises = linkIds.map((id) =>
          collectionLinkService.addLinkToCollection(id, collectionId)
        );

        // Wait for all links to be added
        await Promise.all(addPromises);

        // Success message
        toasts.itemAddedToCollection(currentCollection?.name);

        // Simply refresh the links in the collection
        await fetchLinksByCollection(collectionId);
      } catch (error) {
        toasts.error("Failed to add links to collection");
      }
    },
    [collectionId, fetchLinksByCollection, currentCollection]
  );

  // Handler for adding a link to a collection
  const handleAddToCollection = useCallback(
    async (linkId: string, targetCollectionId: string) => {
      try {
        // CRITICAL FIX: Use collectionLinkService directly like AddLinksDialog
        const { collectionLinkService } = await import(
          "@/services/collectionLinkService"
        );
        await collectionLinkService.addLinkToCollection(
          linkId,
          targetCollectionId
        );

        // If the link was added to the current collection, refresh the links
        if (targetCollectionId === collectionId) {
          await fetchLinksByCollection(collectionId);
        }

        toasts.itemAddedToCollection(
          collections.find((c) => c.id === targetCollectionId)?.name
        );
      } catch (error) {
        toasts.error("Failed to add item to collection");
      }
    },
    [collections, collectionId, fetchLinksByCollection]
  );

  // Handler for removing a link from a collection
  const handleRemoveFromCollection = useCallback(
    async (linkId: string, targetCollectionId: string) => {
      try {
        // CRITICAL FIX: Use collectionLinkService directly like AddLinksDialog
        const { collectionLinkService } = await import(
          "@/services/collectionLinkService"
        );
        await collectionLinkService.removeLinkFromCollection(
          linkId,
          targetCollectionId
        );

        // If the link was removed from the current collection, refresh the links
        if (targetCollectionId === collectionId) {
          await fetchLinksByCollection(collectionId);
        }

        toasts.itemRemovedFromCollection();
      } catch (error) {
        toasts.error("Failed to remove item from collection");
      }
    },
    [collectionId, fetchLinksByCollection]
  );

  // Handler for "deleting" a link in collection view (actually removes from collection)
  const handleLinkDeleted = useCallback(
    async (id: string) => {
      try {
        // ALWAYS remove from collection in collection view - never delete entirely
        if (!collectionId) {
          toasts.error("No collection ID found");
          return;
        }

        await handleRemoveFromCollection(id, collectionId);
        // handleRemoveFromCollection already shows the correct toast
      } catch (error) {
        toasts.error("Failed to remove item from collection");
      }
    },
    [handleRemoveFromCollection, collectionId]
  );

  // Get collection IDs for a link
  const getCollectionIdsForLink = useCallback(
    (linkId: string): string[] => {
      return collections
        .filter((collection) => collection.itemIds.includes(linkId))
        .map((collection) => collection.id);
    },
    [collections]
  );

  // Then update the pageLoading check to include isFilterLoading
  const pageLoading =
    isLoading || linksLoading || isRefreshing || isFilterLoading;

  // Add a new handler for sort changes
  const handleSortChange = useCallback(
    (value: string) => {
      // Reset to page 1 when sort option changes
      if (pagination.page !== 1) {
        setPage(1);
      }
      setSortOption(value as FrontendSortOption);
    },
    [setSortOption, pagination.page, setPage]
  );

  // Add a handler for page size changes
  const handlePageSizeChange = useCallback(
    (size: number) => {
      // Reset to page 1 when page size changes
      if (pagination.page !== 1) {
        setPage(1);
      }
      setPageSize(size);
    },
    [setPageSize, pagination.page, setPage]
  );

  // Handle creating a nested collection
  const handleCreateNestedCollection = useCallback(() => {
    if (currentCollection) {
      setNestedCollectionDialogOpen(true);
    } else {
      toasts.error("Current collection not found");
    }
  }, [currentCollection]);

  // Function to refresh child collections
  const refreshChildCollections = useCallback(async () => {
    if (!collectionId || isFilterLoading) return;

    try {
      // Convert contentType to API parameters
      const screenshots_only = contentType === "screenshots";
      const links_only = contentType === "links";

      // Re-trigger the exact same API call that originally sets childCollections
      // This is the same call made in the useEffect that fetches collection links
      const response = await linkService.getLinks(
        pagination.page,
        pagination.pageSize,
        {
          collection_id: collectionId,
          search_query: searchQuery,
          screenshots_only,
          links_only,
          sort_by:
            sortOption === "newest"
              ? "created_at"
              : sortOption === "oldest"
              ? "created_at"
              : sortOption === "alphabetical"
              ? "title"
              : sortOption === "reverseAlphabetical"
              ? "title"
              : "created_at",
          sort_order:
            sortOption === "newest" || sortOption === "reverseAlphabetical"
              ? "desc"
              : "asc",
        }
      );

      // Update child collections exactly like the original useEffect does
      if (
        response &&
        "child_collections" in response &&
        Array.isArray(response.child_collections)
      ) {
        setChildCollections(response.child_collections);
      } else {
        setChildCollections([]);
      }
    } catch (error) {}
  }, [
    collectionId,
    pagination.page,
    pagination.pageSize,
    searchQuery,
    sortOption,
    contentType,
    isFilterLoading,
  ]);

  // Handle when a nested collection is created
  const handleNestedCollectionCreated = useCallback(
    (collection: Collection) => {
      // Refresh collections to update the UI
      fetchCollections();
      // Refresh child collections
      refreshChildCollections();
      // Navigate to the new collection
      navigate(`/collections/${collection.id}`);
    },
    [fetchCollections, refreshChildCollections, navigate]
  );

  // Handle editing a nested collection
  const handleEditNestedCollection = useCallback(
    (collection: Collection) => {
      // Set the collection to be edited
      setEditingNestedCollection(collection);

      // Open the dialog
      setEditNestedCollectionDialogOpen(true);
    },
    [editNestedCollectionDialogOpen, editingNestedCollection]
  );

  // Handle when a nested collection is updated
  const handleNestedCollectionUpdated = useCallback(
    (updatedCollection: Collection) => {
      // Just refresh data from the backend - no immediate state manipulation
      refreshChildCollections();

      // Also refresh the main collections store to keep everything in sync
      fetchCollections();

      toast.success("Nested collection updated successfully");
    },
    [refreshChildCollections, fetchCollections]
  );

  // Add handler for applying filters
  const handleApplyFilters = useCallback(() => {
    // Reset to page 1 when filters are applied
    if (pagination.page !== 1) {
      setPage(1);
    }
    // The useEffect will handle the actual fetching
  }, [pagination.page, setPage]);

  // Convert between our SortOption type and FrontendSortOption
  const convertToSortOption = (option: string): SortOption => {
    switch (option) {
      case "newest":
        return "newest";
      case "oldest":
        return "oldest";
      case "alphabetical":
        return "alphabetical";
      case "reverseAlphabetical":
        return "reverseAlphabetical";
      default:
        return "newest";
    }
  };

  const convertFromSortOption = (option: SortOption): FrontendSortOption => {
    return option as FrontendSortOption;
  };

  // Handler for errors
  if (componentError) {
    return (
      <div className="p-8 text-center">
        <div className="mb-4 text-destructive">
          <AlertCircle className="h-10 w-10 mx-auto mb-2" />
          <p>{componentError}</p>
        </div>
        <div className="flex flex-col gap-2 items-center">
          <Button
            onClick={handleRefresh}
            disabled={pageLoading}
            className="mb-2"
          >
            {pageLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Refreshing...
              </>
            ) : (
              "Refresh"
            )}
          </Button>
          <Button variant="outline" onClick={() => navigate("/")}>
            Go to Dashboard
          </Button>
        </div>
      </div>
    );
  }

  // Redirect if no collection ID
  if (!collectionId) {
    // Navigate to dashboard when no collection ID is provided
    useEffect(() => {
      navigate("/");
    }, [navigate]);
    return null;
  }

  // Handlers for share dialog
  const handleShareCollectionPublic = async () => {
    if (!currentCollection) return;
    try {
      const updatedCollection = await updateCollectionSharing(
        currentCollection.id,
        true
      );
      // Update local state to reflect the change immediately
      if (currentCollection) {
        currentCollection.is_public = true;
      }
    } catch (error) {
      toasts.error("Failed to make collection public");
      throw error;
    }
  };

  const handleMakeCollectionPrivate = async () => {
    if (!currentCollection) return;
    try {
      const updatedCollection = await updateCollectionSharing(
        currentCollection.id,
        false
      );
      // Update local state to reflect the change immediately
      if (currentCollection) {
        currentCollection.is_public = false;
      }
    } catch (error) {
      toasts.error("Failed to make collection private");
      throw error;
    }
  };

  return (
    <>
      {/* Collection Header - Modern redesigned toolbar */}
      <div className="bg-background/95 backdrop-blur-md sticky top-0 z-50 border-b border-border/40">
        <div className="container mx-auto py-3 px-4">
          <div className="flex flex-col md:flex-row gap-3">
            {/* Collection info */}
            <div className="flex items-center gap-2">
              {pageLoading && !currentCollection && !fullCollection ? (
                // Loading skeleton
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-md bg-gray-500/20 animate-pulse"></div>
                  <div>
                    <div className="h-5 w-32 bg-gray-500/20 rounded animate-pulse mb-1"></div>
                    <div className="h-4 w-24 bg-gray-500/20 rounded animate-pulse"></div>
                  </div>
                </div>
              ) : currentCollection || fullCollection ? (
                // Collection details
                <>
                  <div
                    className={cn(
                      "w-10 h-10 flex items-center justify-center rounded-md",
                      `bg-${
                        (currentCollection || fullCollection)?.color ||
                        "#3b82f6"
                      }10`
                    )}
                  >
                    {(currentCollection || fullCollection)?.icon ? (
                      <Icon
                        name={
                          (currentCollection || fullCollection)?.icon ||
                          "folder"
                        }
                        className="h-5 w-5"
                        color={
                          (currentCollection || fullCollection)?.color ||
                          "#3b82f6"
                        }
                      />
                    ) : (
                      <Folder
                        className="h-5 w-5"
                        color={
                          (currentCollection || fullCollection)?.color ||
                          "#3b82f6"
                        }
                      />
                    )}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h1 className="text-xl font-semibold text-foreground">
                        {(currentCollection || fullCollection)?.name}
                      </h1>
                      {/* Add buttons directly next to collection name */}
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={handleRefresh}
                        className="h-7 w-7"
                        disabled={pageLoading}
                        title="Refresh"
                      >
                        <RotateCw
                          className={cn(
                            "h-4 w-4",
                            pageLoading && "animate-spin"
                          )}
                        />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setShareDialogOpen(true)}
                        className="h-7 w-7"
                        title={
                          (currentCollection || fullCollection)?.is_public
                            ? "Manage sharing"
                            : "Share collection"
                        }
                      >
                        <Share2 className="h-4 w-4" />
                      </Button>
                      {(currentCollection || fullCollection)?.is_public && (
                        <Globe className="h-4 w-4 text-primary" />
                      )}
                    </div>
                    {(currentCollection || fullCollection)?.description && (
                      <p className="text-sm text-muted-foreground">
                        {(currentCollection || fullCollection)?.description}
                      </p>
                    )}

                    {/* Domain Badges - Show if collection has domain filters */}
                    {((currentCollection?.domain_filters &&
                      currentCollection.domain_filters.length > 0) ||
                      (fullCollection?.domain_filters &&
                        fullCollection.domain_filters.length > 0)) && (
                      <div className="mt-2">
                        <DomainBadges
                          domains={
                            currentCollection?.domain_filters ||
                            fullCollection?.domain_filters ||
                            []
                          }
                          maxVisible={3}
                          size="md"
                          className="flex-wrap"
                        />
                      </div>
                    )}
                  </div>
                </>
              ) : (
                // Fallback when collection not found
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 flex items-center justify-center">
                    <Folder className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <h1 className="text-lg font-medium text-muted-foreground">
                    Collection not found
                  </h1>
                </div>
              )}
            </div>

            {/* Right side actions - now placed in a single group with better spacing */}
            <div className="flex items-center gap-3 ml-auto">
              {/* Action buttons */}
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setAddLinksDialogOpen(true)}
                disabled={!currentCollection}
                className="h-9 w-9"
                title="Add Items"
              >
                <Plus className="h-4 w-4" />
              </Button>

              <Button
                variant="ghost"
                size="icon"
                onClick={handleCreateNestedCollection}
                disabled={!currentCollection}
                className="h-9 w-9"
                title="Create Nested Collection"
              >
                <FolderPlus className="h-4 w-4" />
              </Button>

              {/* New Consolidated Filter Popover */}
              <FilterPopover
                contentType={contentType}
                sortOption={convertToSortOption(sortOption)}
                onContentTypeChange={setContentType}
                onSortOptionChange={(option) =>
                  setSortOption(convertFromSortOption(option))
                }
                onApply={handleApplyFilters}
                disabled={isFilterLoading}
              />

              {/* Search input */}
              <div className="relative w-[220px] md:w-[280px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground z-10" />
                <Input
                  placeholder="Search in collection..."
                  value={searchQuery}
                  onChange={handleSearchChange}
                  className={cn(
                    "pl-10 pr-4 h-9 bg-background border-2 border-primary/60 hover:border-primary focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:ring-offset-0 transition-all duration-200 text-sm font-medium placeholder:text-muted-foreground/70 rounded-lg shadow-md",
                    isFilterLoading && "opacity-70"
                  )}
                  disabled={isFilterLoading}
                />
                {isFilterLoading && (
                  <div className="absolute right-2 top-1/2 -translate-y-1/2">
                    <span className="h-3 w-3 animate-spin block border-2 border-primary border-t-transparent rounded-full" />
                  </div>
                )}
                {searchQuery && !isFilterLoading && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground hover:bg-accent rounded-md transition-all duration-200 border border-transparent hover:border-primary/40"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto p-6 bg-background/50">
        {/* Display nested collections if any */}
        {!pageLoading &&
          (currentCollection || fullCollection) &&
          childCollections.length > 0 && (
            <div className="mb-6">
              <NestedCollections
                collections={childCollections}
                parentCollection={collectionStateToCollection(
                  (currentCollection || fullCollection)!
                )}
                onCreateNestedCollection={handleCreateNestedCollection}
                onEditCollection={handleEditNestedCollection}
                onDeleteCollection={(deletedCollectionId) => {
                  // Delete the collection
                  useCollectionsStore
                    .getState()
                    .deleteCollection(deletedCollectionId)
                    .then(() => {
                      // Just refresh data from the backend - no immediate state manipulation
                      refreshChildCollections();

                      // Also refresh the main collections store
                      fetchCollections();

                      toasts.collectionDeleted();
                    })
                    .catch((error) => {
                      toasts.error("Failed to delete collection");
                    });
                }}
              />
            </div>
          )}

        {pageLoading ? (
          // Loading state
          <div className="flex items-center justify-center h-[calc(100vh-200px)]">
            <div className="h-10 w-10 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : links.length === 0 ? (
          // Empty state
          <div className="flex flex-col items-center justify-center h-[calc(100vh-200px)]">
            <div className="w-16 h-16 mb-4 rounded-full bg-muted/30 flex items-center justify-center">
              <Folder className="h-8 w-8 text-muted-foreground/50" />
            </div>
            <p className="text-lg font-medium text-muted-foreground">
              This collection is empty
            </p>
            <p className="text-muted-foreground mb-6">
              {searchQuery
                ? "Try adjusting your search term."
                : "Add some items to this collection to see them here."}
            </p>
            <Button
              variant="outline"
              onClick={() => setAddLinksDialogOpen(true)}
              className="flex items-center gap-2"
            >
              <Plus className="h-4 w-4" />
              Add Items
            </Button>
          </div>
        ) : (
          // Links display
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <PaginationInfo
                currentPage={pagination.page}
                itemsPerPage={pagination.pageSize}
                totalItems={pagination.totalItems}
              />
              <ItemsPerPageSelector
                itemsPerPage={pagination.pageSize}
                onChange={handlePageSizeChange}
                options={[10, 20, 50, 100]}
              />
            </div>

            <div className="grid gap-6 grid-cols-1 md:grid-cols-2 mx-auto w-full">
              {links.map((item) => (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  {item.is_screenshot ? (
                    // Use ScreenshotCard for screenshots
                    <ScreenshotCard
                      screenshot={{
                        ...item,
                        piclink: item.piclink || "",
                        is_screenshot: true,
                      }}
                      onDelete={handleLinkDeleted}
                      collections={collections}
                      linkCollections={collections
                        .filter((c) => c.itemIds.includes(item.id))
                        .map((c) => c.id)}
                      onAddToCollection={handleAddToCollection}
                      onRemoveFromCollection={handleRemoveFromCollection}
                      isInCollectionView={true}
                    />
                  ) : (
                    // Use LinkCard for regular links
                    <LinkCardWithCollections
                      key={item.id}
                      item={item}
                      collections={collections}
                      collectionId={collectionId!}
                      onDelete={handleLinkDeleted}
                      onAddToCollection={handleAddToCollection}
                      onRemoveFromCollection={handleRemoveFromCollection}
                    />
                  )}
                </motion.div>
              ))}
            </div>

            <Pagination
              totalItems={pagination.totalItems}
              itemsPerPage={pagination.pageSize}
              currentPage={pagination.page}
              onPageChange={setPage}
              className="mt-8"
            />
          </div>
        )}
      </div>

      {/* Add Links Dialog */}
      {addLinksDialogOpen && (
        <AddLinksDialog
          open={addLinksDialogOpen}
          onOpenChange={(open) => {
            setAddLinksDialogOpen(open);
          }}
          collection={currentCollection || fullCollection}
          allLinks={[]}
          collectionLinks={(currentCollection || fullCollection)?.itemIds || []}
          onAddToCollection={handleAddLinksToCollection}
          isLoading={false}
          onSearch={undefined}
        />
      )}

      {/* Share Dialog */}
      {(currentCollection || fullCollection) && (
        <ShareCollectionDialog
          open={shareDialogOpen}
          onOpenChange={setShareDialogOpen}
          collectionId={(currentCollection || fullCollection)!.id}
          collectionName={(currentCollection || fullCollection)!.name}
          onShare={handleShareCollectionPublic}
          onMakePrivate={handleMakeCollectionPrivate}
        />
      )}

      {/* Nested Collection Dialog */}
      {currentCollection && (
        <NestedCollectionDialog
          isOpen={nestedCollectionDialogOpen}
          onClose={() => setNestedCollectionDialogOpen(false)}
          parentCollection={collectionStateToCollection(currentCollection)}
          onCollectionCreated={handleNestedCollectionCreated}
        />
      )}

      {/* Edit Nested Collection Dialog */}
      {editingNestedCollection && (
        <EditNestedCollectionDialog
          open={editNestedCollectionDialogOpen}
          onOpenChange={(open) => {
            setEditNestedCollectionDialogOpen(open);
            if (!open) {
              setEditingNestedCollection(null);
            }
          }}
          collection={editingNestedCollection}
          onCollectionUpdated={handleNestedCollectionUpdated}
        />
      )}
    </>
  );
}
