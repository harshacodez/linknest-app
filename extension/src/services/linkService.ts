// src/services/linkService.ts
import axiosInstance from "../lib/axiosInstance";
import { Link, LinkCreate, LinkUpdate } from "../types/link";

// Define interface for paginated response
interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
}

// Define sort options as types for better code completion
export type SortField = "created_at" | "title" | "url";
export type SortOrder = "asc" | "desc";

const API_ENDPOINT = "/links"; // Matches the router prefix in FastAPI

export const linkService = {
  /**
   * Fetches paginated links with optional filters
   * @param page - The page number to fetch (starts from 1)
   * @param pageSize - Number of items per page
   * @param options - Additional options like collection_id, search, etc.
   */
  getLinks: async (
    page: number = 1,
    pageSize: number = 20,
    options?: {
      collection_id?: string;
      search_query?: string;
      screenshots_only?: boolean;
      links_only?: boolean;
      sort_by?: SortField;
      sort_order?: SortOrder;
      domains?: string[]; // Add support for domain filtering
    }
  ): Promise<PaginatedResponse<Link>> => {
    try {
      // Build query parameters
      const params = new URLSearchParams({
        page: page.toString(),
        page_size: pageSize.toString(),
      });

      // Add optional parameters if provided
      if (options) {
        if (options.collection_id) {
          params.append("collection_id", options.collection_id);
        }
        if (options.search_query) {
          params.append("search_query", options.search_query);
        }
        if (options.screenshots_only) {
          params.append("screenshots_only", "true");
        }
        if (options.links_only) {
          params.append("links_only", "true");
        }
        if (options.sort_by) {
          params.append("sort_by", options.sort_by);
        }
        if (options.sort_order) {
          params.append("sort_order", options.sort_order);
        }
        // Add domains filtering for social media links
        if (options.domains && options.domains.length > 0) {
          // Send as comma-separated list
          params.append("domains", options.domains.join(","));
        }
      }

      const response = await axiosInstance.get<PaginatedResponse<Link>>(
        `${API_ENDPOINT}/?${params.toString()}`
      );
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  /**
   * Fetches all screenshots (paginated)
   * @param page - The page number to fetch (starts from 1)
   * @param pageSize - Number of items per page
   */
  getScreenshots: async (
    page: number = 1,
    pageSize: number = 20
  ): Promise<PaginatedResponse<Link>> => {
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        page_size: pageSize.toString(),
        screenshots_only: "true",
      });

      const response = await axiosInstance.get<PaginatedResponse<Link>>(
        `${API_ENDPOINT}?${params.toString()}`
      );
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  /**
   * Legacy method that returns only the first page of links
   * @deprecated Use getLinks() directly with proper pagination in your UI components
   */
  getAllLinks: async (): Promise<Link[]> => {
    try {

      // Just return the first page of results as a fallback
      const response = await linkService.getLinks(1, 20);
      return response.items;
    } catch (error) {
      return [];
    }
  },

  /**
   * Fetches a single link by its ID.
   * @param id - The ID of the link to fetch.
   */
  getLinkById: async (id: string): Promise<Link> => {
    // Changed from number to string for UUID
    try {
      const response = await axiosInstance.get<Link>(`${API_ENDPOINT}/${id}`);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  /**
   * Creates a new link.
   * @param linkData - The data for the new link.
   */
  createLink: async (linkData: LinkCreate): Promise<Link> => {
    try {
      const response = await axiosInstance.post<Link>(API_ENDPOINT, linkData);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  /**
   * Updates an existing link.
   * @param id - The ID of the link to update.
   * @param linkData - The data to update the link with.
   */
  updateLink: async (id: string, linkData: LinkUpdate): Promise<Link> => {
    // Changed from number to string for UUID
    try {
      const response = await axiosInstance.put<Link>(
        `${API_ENDPOINT}/${id}`,
        linkData
      );
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  /**
   * Deletes a link by its ID.
   * @param id - The ID of the link to delete.
   */
  deleteLink: async (id: string): Promise<void> => {
    // Changed from number to string for UUID
    try {
      await axiosInstance.delete(`${API_ENDPOINT}/${id}`);
    } catch (error) {
      throw error;
    }
  },
};
