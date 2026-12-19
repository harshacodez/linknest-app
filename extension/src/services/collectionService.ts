/**
 * Collection Service - Handles all API interactions for collections
 *
 * This service is responsible for CRUD operations on collections and
 * ensures domain filters are properly handled for auto-categorization.
 */

import axiosInstance from "../lib/axiosInstance";
import axios from "axios"; // Import axios for isAxiosError
import {
  Collection,
  CollectionCreate,
  CollectionUpdate,
  CollectionSourceType,
} from "../types/collection";

// Simplified collection type for sidebar rendering
export interface SidebarCollection {
  id: string;
  name: string;
  icon: string;
  color: string;
}

const API_ENDPOINT = "/collections";

/**
 * Helper function for debug logging
 * Logs operations with formatted output for easier debugging
 */
const logApiOperation = (operation: string, data: any) => {};

/**
 * Helper function to clean domain filters
 * Ensures domain filters are properly formatted and valid
 */
const cleanDomainFilters = (domains: any): string[] => {
  // If not an array or undefined, return empty array
  if (!domains || !Array.isArray(domains)) {
    return [];
  }

  // Filter out invalid domains and normalize
  return domains
    .filter((d) => d && typeof d === "string" && d.trim() !== "")
    .map((d) => d.trim().toLowerCase());
};

class CollectionService {
  /**
   * Get user limits information efficiently without fetching full collection data
   */
  async getUserLimits(): Promise<{
    plan: string;
    is_pro: boolean;
    collections: {
      current: number;
      maximum: number;
      can_create_more: boolean;
    };
    nested_collections: {
      current: number;
      maximum: number;
      can_create_more: boolean;
    };
  }> {
    try {
      const response = await axiosInstance.get(`${API_ENDPOINT}/limits`);
      return response.data;
    } catch (error) {
      throw error;
    }
  }

  /**
   * DEPRECATED: Do not use this method directly - use getSidebarCollections instead
   * This method is kept only for backward compatibility
   */
  async getAllCollections(): Promise<Collection[]> {
    try {
      // Forward call to getSidebarCollections with standard pagination
      // This will automatically use the sort by newest first
      const result = await this.getSidebarCollections(1, 15, "");
      return result.collections;
    } catch (error) {
      throw error;
    }
  }

  /**
   * Fetches a single collection by its ID.
   * @param id - The ID of the collection to fetch.
   */
  async getCollectionById(id: string): Promise<Collection> {
    try {
      const response = await axiosInstance.get<Collection>(
        `${API_ENDPOINT}/${id}`
      );
      return response.data;
    } catch (error) {
      throw error;
    }
  }

  /**
   * Creates a new collection.
   * @param collectionData - The data for the new collection.
   */
  /**
   * Creates a new collection with proper handling of domain filters
   *
   * @param collectionData Data for the new collection
   * @returns Created collection from the backend
   */
  async createCollection(
    collectionData: CollectionCreate
  ): Promise<Collection> {
    try {
      // Log input data for debugging
      logApiOperation("CREATE COLLECTION - Input", collectionData);

      // Construct a fresh payload with explicit property assignments
      // NEVER use object spread (...) as it can lose empty arrays
      const payload = {
        // Required fields
        name: collectionData.name,

        // Always include arrays (even if empty)
        link_ids: Array.isArray(collectionData.link_ids)
          ? collectionData.link_ids
          : [],
        domain_filters: cleanDomainFilters(collectionData.domain_filters), // Optional fields with fallbacks
        description: collectionData.description || "",
        color: collectionData.color || "#3b82f6", // Default blue
        icon:
          typeof collectionData.icon === "string"
            ? collectionData.icon.toLowerCase()
            : collectionData.icon || "folder", // Ensure icon is lowercase
        is_auto_collection: Boolean(collectionData.is_auto_collection),

        // CRITICAL: Include subdomains flag - default is true if undefined
        include_subdomains:
          collectionData.include_subdomains !== undefined
            ? Boolean(collectionData.include_subdomains)
            : true,
      };

      // Log payload before API call
      logApiOperation("CREATE COLLECTION - Payload", payload);
      logApiOperation("Domain Filters Being Sent", payload.domain_filters);

      // Make API request with explicit content type
      const response = await axiosInstance.post<Collection>(
        API_ENDPOINT,
        payload,
        {
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      // Log response for debugging
      logApiOperation("CREATE COLLECTION - Response", response.data);

      return response.data;
    } catch (error) {
      // Handle specific error for non-Pro users attempting to use auto-categorization
      if (axios.isAxiosError(error) && error.response?.status === 403) {
        // If the error message contains information about Pro requirement
        if (
          error.response.data?.message?.includes("Pro") ||
          error.response.data?.detail?.includes("Pro")
        ) {
          throw new Error(
            "Auto-categorization is a Pro feature. Please upgrade your plan to use this feature."
          );
        }
      }

      throw error;
    }
  }

  /**
   * Updates an existing collection.
   * @param id - The ID of the collection to update.
   * @param collectionData - The data to update the collection with.
   */
  /**
   * Updates an existing collection with proper domain filter handling
   *
   * @param id Collection ID to update
   * @param collectionData Update data
   * @returns Updated collection from the backend
   */
  async updateCollection(
    id: string,
    collectionData: CollectionUpdate
  ): Promise<Collection> {
    try {
      // Log input data
      logApiOperation(`UPDATE COLLECTION ${id} - Input`, collectionData);

      if (!collectionData.name || !collectionData.name.trim()) {
        throw new Error("Collection name cannot be empty");
      }
      const payload = {
        name: collectionData.name.trim(),
        // Include other fields if provided
        ...(collectionData.description !== undefined && {
          description: collectionData.description,
        }),
        // Ensure icon is always lowercase if provided
        ...(collectionData.icon !== undefined && {
          icon:
            typeof collectionData.icon === "string"
              ? collectionData.icon.toLowerCase()
              : collectionData.icon,
        }),
        ...(collectionData.color !== undefined && {
          color: collectionData.color,
        }),
        ...(collectionData.domain_filters !== undefined && {
          domain_filters: cleanDomainFilters(collectionData.domain_filters),
        }),
        ...(collectionData.is_auto_collection !== undefined && {
          is_auto_collection: collectionData.is_auto_collection,
        }),
        ...(collectionData.include_subdomains !== undefined && {
          include_subdomains: collectionData.include_subdomains,
        }),
      };

      // Make API request with proper content type headers
      const response = await axiosInstance.put<Collection>(
        `${API_ENDPOINT}/${id}`,
        payload,
        {
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      // Log response for debugging
      logApiOperation(`UPDATE COLLECTION ${id} - Response`, response.data);
      return response.data;
    } catch (error) {
      // Handle specific error for non-Pro users attempting to use auto-categorization
      if (axios.isAxiosError(error) && error.response?.status === 403) {
        // If the error message contains information about Pro requirement
        if (
          error.response.data?.message?.includes("Pro") ||
          error.response.data?.detail?.includes("Pro")
        ) {
          throw new Error(
            "Auto-categorization is a Pro feature. Please upgrade your plan to use this feature."
          );
        }
      }

      throw error;
    }
  }

  /**
   * Deletes a collection by its ID.
   * @param id - The ID of the collection to delete.
   */
  async deleteCollection(id: string): Promise<void> {
    try {
      logApiOperation("DELETE COLLECTION - Request", { id });
      await axiosInstance.delete(`${API_ENDPOINT}/${id}`);
      logApiOperation("DELETE COLLECTION - Success", { id });
    } catch (error) {
      throw error;
    }
  }

  /**
   * Updates the sharing settings of a collection
   * @param id - The ID of the collection to update
   * @param isPublic - New sharing status (public/private)
   */
  async updateCollectionSharing(
    id: string,
    isPublic: boolean
  ): Promise<Collection> {
    try {
      const response = await axiosInstance.patch<Collection>(
        `${API_ENDPOINT}/${id}/sharing`,
        {
          is_public: isPublic,
        }
      );
      return response.data;
    } catch (error) {
      throw error;
    }
  }

  /**
   * Fetches a single public collection by its ID.
   * @param id - The ID of the collection to fetch.
   */
  async getPublicCollectionById(id: string): Promise<Collection | null> {
    try {
      const response = await axiosInstance.get<Collection>(
        `${API_ENDPOINT}/public/${id}`
      );
      return response.data;
    } catch (error) {
      // Use axios.isAxiosError for type guarding
      if (axios.isAxiosError(error) && error.response?.status === 404) {
        return null; // Collection not found or not public, return null
      }
      throw error; // Re-throw other types of errors
    }
  }

  /**
   * Checks if a collection is public without authentication
   * Note: This is a public endpoint that doesn't require authentication
   *
   * @param id Collection ID to check
   * @returns Object with collection ID and public status, or null if not found
   */
  async checkCollectionPublicStatus(
    id: string
  ): Promise<{ id: string; is_public: boolean } | null> {
    try {
      // Use axiosInstance without auth headers for public endpoint
      const response = await axiosInstance.get(
        `${API_ENDPOINT}/${id}/public-status`,
        {
          validateStatus: (status) => {
            return status < 500; // Resolve for all responses except server errors
          },
        }
      );

      if (response.status === 200) {
        return response.data;
      }
      return null;
    } catch (error) {
      return null;
    }
  }

  /**
   * Fetches simplified collection data for sidebar rendering
   * with proper pagination and search support
   *
   * @param page Page number (1-indexed)
   * @param pageSize Number of items per page
   * @param searchQuery Optional search term
   */
  async getSidebarCollections(
    page = 1,
    pageSize = 15,
    searchQuery = ""
  ): Promise<{ collections: any[]; total: number }> {
    try {
      // Build the query params correctly based on backend API
      const params = new URLSearchParams();
      params.append("skip", ((page - 1) * pageSize).toString()); // Convert page to skip parameter
      params.append("limit", pageSize.toString());

      // Always sort by newest first (using updated_at in descending order)
      params.append("sort_by", "updated_at");
      params.append("sort_order", "desc");

      if (searchQuery && searchQuery.trim() !== "") {
        // Use the name parameter for search as shown in the example API call
        params.append("name", searchQuery.trim());
      }

      // Log the request

      // Use the main collections endpoint with pagination parameters
      const response = await axiosInstance.get<Collection[]>(
        `${API_ENDPOINT}?${params.toString()}`
      );

      // Get the total count from headers if available
      let total = Number(response.headers["x-total-count"]) || 0;

      // If header isn't available, estimate based on what we have
      if (!total) {
        const collections = response.data;
        const hasMore = collections.length >= pageSize;
        total = hasMore
          ? collections.length + pageSize // At least another page worth
          : collections.length; // Exact count if less than page size
      }

      // Log the response for debugging

      return {
        collections: response.data,
        total: total,
      };
    } catch (error) {
      return { collections: [], total: 0 };
    }
  }

  /**
   * Fetches all collections including nested ones
   */
  async getAllCollectionsWithNested(): Promise<Collection[]> {
    try {
      const response = await axiosInstance.get<Collection[]>(
        `${API_ENDPOINT}/all-collections`
      );
      return response.data;
    } catch (error) {
      // Re-throw or handle error as needed
      throw error;
    }
  }

  /**
   * Gets just the link count for a collection
   * This is a lightweight alternative to fetching the entire collection
   *
   * @param collectionId The ID of the collection
   * @returns The number of links in the collection
   */
  async getCollectionLinkCount(collectionId: string): Promise<number> {
    try {
      // Use a specialized endpoint that just returns the count
      const response = await axiosInstance.get<{ count: number }>(
        `${API_ENDPOINT}/${collectionId}/link-count`
      );
      return response.data.count;
    } catch (error) {
      return 0;
    }
  }

  /**
   * Searches collections by name or description via backend
   * with correct API parameters
   *
   * @param query - The search query
   * @param page - The page number
   * @param pageSize - Number of results per page
   * @returns Filtered list of collections with pagination info
   */
  async searchCollections(
    query: string,
    page = 1,
    pageSize = 15
  ): Promise<{ collections: Collection[]; total: number }> {
    try {
      const params = new URLSearchParams();

      if (query && query.trim() !== "") {
        // Use the name parameter for filtering as shown in the example API call
        params.append("name", query.trim());
      }

      params.append("skip", ((page - 1) * pageSize).toString());
      params.append("limit", pageSize.toString());

      // Always sort by newest first
      params.append("sort_by", "updated_at");
      params.append("sort_order", "desc");

      const response = await axiosInstance.get<Collection[]>(
        `${API_ENDPOINT}?${params.toString()}`
      );

      // Log response for debugging

      // Get total count from headers if available
      let total = Number(response.headers["x-total-count"]) || 0;

      if (!total) {
        const collections = response.data;
        const hasMore = collections.length >= pageSize;
        total = hasMore ? collections.length + pageSize : collections.length;
      }

      return {
        collections: response.data,
        total,
      };
    } catch (error) {
      return { collections: [], total: 0 };
    }
  }

  /**
   * Get all collections that contain a specific link
   * @param linkId The link ID to check collections for
   * @returns Array of collections containing this link
   */
  async getCollectionsForLink(linkId: string): Promise<Collection[]> {
    try {
      const response = await axiosInstance.get<Collection[]>(
        `${API_ENDPOINT}/link/${linkId}`
      );
      return response.data;
    } catch (error) {
      return [];
    }
  }

  /**
   * Auto-categorize a link based on its domain using existing collection filters
   * @param linkId The link ID to auto-categorize
   * @returns Array of collection IDs where the link was added
   */
  async autoCategorizeLink(linkId: string): Promise<string[]> {
    try {
      logApiOperation("AUTO CATEGORIZE LINK - Input", { linkId });

      const response = await axiosInstance.post<string[]>(
        `${API_ENDPOINT}/auto-categorize/${linkId}`
      );

      logApiOperation("AUTO CATEGORIZE LINK - Response", response.data);
      return response.data;
    } catch (error) {
      // Handle specific error for non-Pro users
      if (axios.isAxiosError(error) && error.response?.status === 403) {
        if (
          error.response.data?.message?.includes("Pro") ||
          error.response.data?.detail?.includes("Pro")
        ) {
          throw new Error(
            "Auto-categorization is a Pro feature. Please upgrade your plan to use this feature."
          );
        }
      }

      // For other errors, just return empty array (no matches found)
      return [];
    }
  }

  /**
   * Categorize all existing links for a collection's domain filters
   * @param collectionId The collection ID to categorize existing links for
   * @returns Updated collection with categorized links
   */
  async categorizeExistingLinks(collectionId: string): Promise<Collection> {
    try {
      logApiOperation("CATEGORIZE EXISTING LINKS - Input", { collectionId });

      const response = await axiosInstance.post<Collection>(
        `${API_ENDPOINT}/${collectionId}/categorize-existing`
      );

      logApiOperation("CATEGORIZE EXISTING LINKS - Response", response.data);
      return response.data;
    } catch (error) {
      // Handle specific error for non-Pro users
      if (axios.isAxiosError(error) && error.response?.status === 403) {
        if (
          error.response.data?.message?.includes("Pro") ||
          error.response.data?.detail?.includes("Pro")
        ) {
          throw new Error(
            "Auto-categorization is a Pro feature. Please upgrade your plan to use this feature."
          );
        }
      }

      throw error;
    }
  }
}

export const collectionService = new CollectionService();
