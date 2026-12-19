import {
  Collection,
  CollectionCreate,
  CollectionUpdate,
} from "@/types/collection";
import { Link } from "@/types/link";
import { collectionService } from "@/services/collectionService";
import { collectionLinkService } from "@/services/collectionLinkService";
import { linkService } from "@/services/linkService";
import { debugCollection } from "@/utils/debugUtils";
import { toasts } from "./toast-unified";
import axiosInstance from "../lib/axiosInstance";
import { CollectionState } from "@/stores/useCollectionsStore";

// --- Collection Operations ---

/**
 * DEPRECATED: Use collectionService.getSidebarCollections directly instead.
 * Retrieves collections from the backend using standard pagination.
 */
export async function getAllCollections(): Promise<Collection[]> {
  try {
    // Forward to the service method with standard pagination params
    const { collections } = await collectionService.getSidebarCollections(
      1,
      15,
      ""
    );

    return collections.sort((a, b) => a.name.localeCompare(b.name));
  } catch (error) {
    return []; // Return empty array on error or throw
  }
}

/**
 * Retrieves all collections. We no longer have a hierarchy.
 */
export async function getRootCollections(): Promise<Collection[]> {
  return getAllCollections();
}

/**
 * Retrieves a specific collection by its ID.
 */
export async function getCollection(id: string): Promise<Collection | null> {
  try {
    // Try to get the collection directly by ID using the service
    try {
      const collection = await collectionService.getCollectionById(id);
      return collection;
    } catch (error) {
      // If that fails, log and return null - no more fallback to getAllCollections
      return null;
    }
  } catch (error) {
    return null;
  }
}

/**
 * Creates a new collection with full support for UI customization fields.
 */
export async function createCollection(
  name: string,
  options: {
    description?: string;
    icon?: string;
    color?: string;
    domain_filters?: string[];
    isAutoCollection?: boolean;
    includeSubdomains?: boolean;
    isNested?: boolean;
    parent?: string | null;
  } = {}
): Promise<Collection> {
  if (!name.trim()) {
    throw new Error("Collection name is required");
  }

  try {
    const cleanDomainFilters =
      options.domain_filters
        ?.filter(
          (domain) =>
            domain && typeof domain === "string" && domain.trim() !== ""
        )
        ?.map((domain) =>
          typeof domain === "string" ? domain.trim().toLowerCase() : ""
        ) || [];

    // Create collection payload
    const payload = {
      name: name.trim(),
      description: options.description || "",
      icon: options.icon || "folder",
      color: options.color || "#3b82f6", // Default blue
      domain_filters: cleanDomainFilters,
      is_auto_collection: options.isAutoCollection || false,
      include_subdomains:
        options.includeSubdomains !== undefined
          ? options.includeSubdomains
          : true,
      is_nested: options.isNested || false,
      parent: options.parent || null,
    };

    const response = await axiosInstance.post<Collection>(
      "/collections/",
      payload
    );


    // Return the full collection object which may include
    // categorized_count from auto-categorization
    return response.data;
  } catch (error: any) {

    // Parse error message
    const errorMessage =
      error.response?.data?.detail ||
      error.response?.data?.message ||
      error.message ||
      "Failed to create collection";

    // Special handling for the limit exceeded error
    if (errorMessage === "FREE_LIMIT_COLLECTIONS_EXCEEDED") {
      toasts.error(
        "You've reached the maximum number of collections for your plan. Upgrade to add more."
      );
      throw new Error(
        "You've reached the maximum number of collections for your plan. Upgrade to add more."
      );
    }

    if (errorMessage === "FREE_LIMIT_NESTED_COLLECTIONS_EXCEEDED") {
      toasts.error(
        "You've reached the maximum number of nested collections (3) for your free plan. Upgrade to add more."
      );
      throw new Error(
        "You've reached the maximum number of nested collections (3) for your free plan. Upgrade to add more."
      );
    }

    if (errorMessage === "FREE_NESTED_UNDER_NESTED_NOT_ALLOWED") {
      toasts.error(
        "Free users cannot create nested collections under already nested collections. Upgrade to Pro for unlimited nesting."
      );
      throw new Error(
        "Free users cannot create nested collections under already nested collections. Upgrade to Pro for unlimited nesting."
      );
    }

    if (errorMessage === "PRO_FEATURE_AUTO_CATEGORIZE") {
      throw new Error(
        "Auto-categorization is a Pro feature. Please upgrade your plan to use this feature."
      );
    }

    throw new Error(errorMessage);
  }
}

/**
 * Updates a collection's properties with full support for UI customization fields.
 */
export async function updateCollection(
  id: string,
  updates: {
    name?: string;
    description?: string;
    icon?: string;
    color?: string;
    isAutoCollection?: boolean;
    source_type?: "twitter" | "instagram" | "youtube" | "other";
    domain_filters?: string[];
    includeSubdomains?: boolean;
    is_nested?: boolean;
    parent?: string | null;
  }
): Promise<Collection | null> {
  try {
    // Build the update payload directly without fetching existing collection
    const updatePayload: CollectionUpdate = {};

    // Validate and add name update
    if (updates.name !== undefined) {
      const newName = updates.name.trim();
      if (newName.length === 0) {
        throw new Error("Collection name cannot be empty.");
      }
      updatePayload.name = newName;
    }

    // Add other fields if provided
    if (updates.description !== undefined) {
      updatePayload.description = updates.description;
    }

    if (updates.icon !== undefined) {
      updatePayload.icon = updates.icon;
    }

    if (updates.color !== undefined) {
      updatePayload.color = updates.color;
    }

    if (updates.isAutoCollection !== undefined) {
      updatePayload.is_auto_collection = updates.isAutoCollection;
    }

    if (updates.source_type !== undefined) {
      updatePayload.source_type = updates.source_type;
    }

    if (updates.is_nested !== undefined) {
      updatePayload.is_nested = updates.is_nested;
    }

    if (updates.parent !== undefined) {
      updatePayload.parent = updates.parent;
    }

    // Handle domain_filters update
    if (updates.domain_filters !== undefined) {
      // Clean and process domain_filters - ensure they are valid strings
      const cleanedDomainFilters = updates.domain_filters
        .filter((d) => d && typeof d === "string" && d.trim() !== "")
        .map((d) => (typeof d === "string" ? d.trim().toLowerCase() : ""));

      updatePayload.domain_filters = cleanedDomainFilters;
    }

    // Handle includeSubdomains update
    if (updates.includeSubdomains !== undefined) {
      updatePayload.include_subdomains = updates.includeSubdomains;
    }

    // Only proceed if there are actual updates
    if (Object.keys(updatePayload).length === 0) {
      return null;
    }


    const updatedCollection = await collectionService.updateCollection(
      id,
      updatePayload
    );

    return updatedCollection;
  } catch (error) {
    throw error; // Re-throw error for calling function to handle
  }
}

/**
 * Deletes a collection by its ID.
 */
export async function deleteCollection(id: string): Promise<boolean> {
  try {
    // Get the collection first to check if it exists
    const collectionToDelete = await collectionService.getCollectionById(id);

    if (!collectionToDelete) {
      return false;
    }

    await collectionService.deleteCollection(id);
    return true;
  } catch (error) {
    return false;
  }
}

/**
 * Adds an item ID to a collection's list.
 */
export async function addLinkToCollection(
  itemId: string,
  collectionId: string
): Promise<void> {
  // No longer convert to numbers since we're using UUID strings
  try {
    // Trace the operation for debugging
    debugCollection.traceAddToCollection(itemId, collectionId, {
      timestamp: new Date().toISOString(),
      caller: "lib/collections.addLinkToCollection",
    });

    // Get initial state of collection for validation
    const initialCollection = await collectionService.getCollectionById(
      collectionId
    );
    debugCollection.inspectCollection(initialCollection);

    // Check if the item is already in the collection
    const isAlreadyInCollection = initialCollection?.link_ids?.includes(itemId);
    if (isAlreadyInCollection) {
      return;
    }

    // Execute the API call
    debugCollection.logApiCall(
      `/collections/${collectionId}/links/${itemId}`,
      "POST",
      null
    );
    const updatedCollection = await collectionLinkService.addLinkToCollection(
      itemId,
      collectionId
    );

    // Validate the operation
    const success = updatedCollection.link_ids?.includes(itemId);
    debugCollection.logStoreUpdate("ADD", success, {
      itemId,
      collectionId,
      beforeCount: initialCollection?.link_ids?.length || 0,
      afterCount: updatedCollection.link_ids?.length || 0,
      addedSuccessfully: success,
    });

    // Handle specific error cases
    if (!success) {
      const errorMessage = "Failed to add item to collection";

      // Check for specific error types
      if (errorMessage.includes("FREE_LIMIT_LINKS_EXCEEDED")) {
        // Link limit exceeded
        const url = new URL("/pricing", window.location.origin);
        url.searchParams.set("source", "link_limit");
        window.location.href = url.toString();
        return;
      } else if (errorMessage.includes("FREE_AUTO_COLLECTION_DISABLED")) {
        // Auto collection limitation
        window.location.href = "/pricing?source=auto_collection";
        return;
      }

      // Rethrow for other errors
      throw new Error(errorMessage);
    }

  } catch (error) {
    debugCollection.logStoreUpdate("ADD", false, {
      itemId,
      collectionId,
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
}

/**
 * Removes an item ID from a collection's list.
 */
export async function removeLinkFromCollection(
  itemId: string,
  collectionId: string
): Promise<void> {
  // No longer convert to numbers since we're using UUID strings
  try {
    // Trace the operation for debugging
    debugCollection.traceRemoveFromCollection(itemId, collectionId, {
      timestamp: new Date().toISOString(),
      caller: "lib/collections.removeLinkFromCollection",
    });

    // Get initial state of collection for validation
    const initialCollection = await collectionService.getCollectionById(
      collectionId
    );
    debugCollection.inspectCollection(initialCollection);

    // Check if the item is actually in the collection
    const isInCollection = initialCollection?.link_ids?.includes(itemId);
    if (!isInCollection) {
      return;
    }

    // Execute the API call
    debugCollection.logApiCall(
      `/collections/${collectionId}/links/${itemId}`,
      "DELETE",
      null
    );
    const updatedCollection =
      await collectionLinkService.removeLinkFromCollection(
        itemId,
        collectionId
      );

    // Validate the operation
    const success = !updatedCollection.link_ids?.includes(itemId);
    debugCollection.logStoreUpdate("REMOVE", success, {
      itemId,
      collectionId,
      beforeCount: initialCollection?.link_ids?.length || 0,
      afterCount: updatedCollection.link_ids?.length || 0,
      stillInCollection: !success,
    });

  } catch (error) {
    debugCollection.logStoreUpdate("REMOVE", false, {
      itemId,
      collectionId,
      error: error instanceof Error ? error.message : String(error),
    });
    throw error; // Re-throw so caller can handle
  }
}

/**
 * Retrieves all items belonging to a specific collection.
 */
export async function getCollectionItems(
  collectionId: string
): Promise<Link[]> {
  try {
    const collection = await collectionService.getCollectionById(collectionId);

    if (!collection) {
      return [];
    }

    const allLinks = await linkService.getAllLinks(); // Fetch all links once

    const linkIdsInCollection = new Set(collection.link_ids); // Use a Set for faster lookups
    const items: Link[] = allLinks.filter(
      (link: Link) => linkIdsInCollection.has(link.id.toString()) // Compare string ID from link_ids with stringified link.id
    );

    return items;
  } catch (error) {
    return [];
  }
}

/**
 * Deletes an item and removes it from all collections it belongs to.
 */
export async function deleteItemAndCleanCollections(
  itemId: string
): Promise<void> {

  // No longer convert to number since we're using UUID strings
  try {
    await linkService.deleteLink(itemId);
  } catch (error) {
    throw error; // Re-throw the error
  }
}

export async function categorizeExistingLinks(
  collectionId: string
): Promise<{ count: number }> {
  try {
    const response = await axiosInstance.post<{ categorized_count: number }>(
      `/collections/${collectionId}/categorize-existing`
    );

    return { count: response.data.categorized_count || 0 };
  } catch (error) {
    throw error;
  }
}

/**
 * Utility function to convert a CollectionState to a Collection
 */
export function collectionStateToCollection(
  state: CollectionState
): Collection {
  return {
    id: state.id,
    user_id: "user", // This is a placeholder, as we don't need the actual user_id in the UI
    name: state.name,
    description: state.description || null,
    link_ids: state.itemIds || [],
    icon: state.icon,
    color: state.color,
    domain_filters: state.domain_filters || [],
    is_auto_collection: state.isAutoCollection,
    include_subdomains: state.includeSubdomains || true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    is_public: state.is_public || false,
    is_nested: state.is_nested || false,
    parent: state.parent || null,
    child_collections: state.child_collections || [],
  };
}
