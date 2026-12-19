// src/services/collectionLinkService.ts
import axiosInstance from "../lib/axiosInstance";
import { Link } from "../types/link";
import { Collection } from "../types/collection";
import { toast } from "sonner";
import { debugCollection } from "@/utils/debugUtils";
import { handleLimitError } from "@/utils/navigationUtils";

// Helper function to check if string is a valid UUID
const isValidUUID = (id: string): boolean => {
  // Check for valid UUID format (with or without dashes)
  const uuidPattern =
    /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i;
  const isValid = uuidPattern.test(id);
  if (!isValid) {
  }
  return isValid;
};

// Helper function to ensure UUID is formatted with dashes
const formatUUID = (id: string): string => {
  // Handle potential null or undefined values
  if (!id) {
    return "";
  }

  // Ensure we're working with a string
  const idStr = String(id).trim();

  // If UUID is the correct length but missing dashes, add them
  if (idStr.length === 32 && !idStr.includes("-")) {
    return `${idStr.substring(0, 8)}-${idStr.substring(
      8,
      12
    )}-${idStr.substring(12, 16)}-${idStr.substring(16, 20)}-${idStr.substring(
      20
    )}`;
  }

  // If it already has dashes or isn't a standard UUID length, return as is
  return idStr;
};

// Helper function to normalize UUID in case of differing formats
const normalizeUUID = (id: string): string => {
  if (!id) return "";

  // Remove all non-alphanumeric characters
  const cleanId = id.replace(/[^a-f0-9]/gi, "").toLowerCase();

  // If we have a valid 32-character hex string, format it with dashes
  if (cleanId.length === 32 && /^[0-9a-f]{32}$/i.test(cleanId)) {
    return `${cleanId.substring(0, 8)}-${cleanId.substring(
      8,
      12
    )}-${cleanId.substring(12, 16)}-${cleanId.substring(
      16,
      20
    )}-${cleanId.substring(20)}`;
  }

  return id;
};

/**
 * Service for managing the relationship between collections and links
 */
export const collectionLinkService = {
  /**
   * Add a link to a collection using the many-to-many relationship
   * @param linkId - The ID of the link to add
   * @param collectionId - The ID of the collection to add the link to
   */
  addLinkToCollection: async (
    linkId: string,
    collectionId: string
  ): Promise<Collection> => {
    try {

      // Validate inputs
      if (!linkId || !collectionId) {
        throw new Error("Link ID and Collection ID are required");
      }

      // Ensure both IDs are strings with proper UUID format
      const linkIdStr = formatUUID(String(linkId).trim());
      const collectionIdStr = formatUUID(String(collectionId).trim());

      if (!isValidUUID(linkIdStr)) {
        throw new Error(`Invalid link ID format: ${linkId}`);
      }

      if (!isValidUUID(collectionIdStr)) {
        throw new Error(`Invalid collection ID format: ${collectionId}`);
      }

      // Create the payload
      const payload = { link_id: linkIdStr };


      // Make the API call with explicit content type
      const response = await axiosInstance.post<Collection>(
        `/collections/${collectionIdStr}/links`,
        payload,
        {
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      // Log the successful response

      // Verify the link was actually added
      const wasAdded = response.data.link_ids?.some(
        (id) => String(id).trim() === linkIdStr
      );

      if (!wasAdded) {
        debugCollection.inspectCollection(response.data);
      }

      return response.data;
    } catch (error: any) {

      // Try to get the collection name for better context in error messages
      let collectionName;
      try {
        // First try to get the actual collection name from the API
        const collectionResponse = await axiosInstance.get<Collection>(
          `/collections/${collectionId}`
        );
        collectionName = collectionResponse.data.name;
      } catch (e) {
        // If we can't get the actual name, use a generic fallback
        collectionName = "this collection";
      }

      // Use our centralized error handler for limit errors
      if (handleLimitError(error, collectionName)) {
        // If the limit error was handled, throw a specific error type
        // that can be caught by callers
        throw new Error("LIMIT_ERROR_HANDLED");
      }

      // Enhanced error handling with specific error messages for other errors
      const errorMessage =
        error?.response?.data?.detail ||
        error?.message ||
        "Failed to add link to collection";

      // Don't show toast for limit errors at all (catch them at higher levels)
      if (
        !errorMessage.includes("FREE_LIMIT_") &&
        !errorMessage.includes("_LIMIT_")
      ) {
        toast.error(errorMessage);
      }

      throw error; // Re-throw to let caller handle
    }
  },

  /**
   * Remove a link from a collection
   * @param linkId - The ID of the link to remove
   * @param collectionId - The ID of the collection to remove the link from
   */
  removeLinkFromCollection: async (
    linkId: string,
    collectionId: string
  ): Promise<Collection> => {
    try {

      // Validate inputs
      if (!linkId || !collectionId) {
        throw new Error("Link ID and Collection ID are required");
      }

      // Ensure both IDs are strings with proper UUID format
      const linkIdStr = formatUUID(String(linkId).trim());
      const collectionIdStr = formatUUID(String(collectionId).trim());

      if (!isValidUUID(linkIdStr)) {
        throw new Error(`Invalid link ID format: ${linkId}`);
      }

      if (!isValidUUID(collectionIdStr)) {
        throw new Error(`Invalid collection ID format: ${collectionId}`);
      }


      // Make the API call
      const response = await axiosInstance.delete<Collection>(
        `/collections/${collectionIdStr}/links/${linkIdStr}`
      );

      // Log the successful response

      // Verify the link was actually removed
      const stillExists = response.data.link_ids?.some(
        (id) => String(id).trim() === linkIdStr
      );

      if (stillExists) {
        debugCollection.inspectCollection(response.data);
      }

      return response.data;
    } catch (error: any) {

      // Enhanced error handling with specific error messages
      const errorMessage =
        error?.response?.data?.detail ||
        error?.message ||
        "Failed to remove link from collection";

      toast.error(errorMessage);
      throw error; // Re-throw to let caller handle
    }
  },

  /**
   * Get all collections for a link
   * @param linkId - The ID of the link
   */
  getCollectionsForLink: async (linkId: string): Promise<Collection[]> => {
    try {

      // Validate input
      if (!linkId) {
        throw new Error("Link ID is required");
      }

      // Ensure ID is a string with proper UUID format
      const linkIdStr = formatUUID(String(linkId).trim());

      if (!isValidUUID(linkIdStr)) {
        throw new Error(`Invalid link ID format: ${linkId}`);
      }


      // Make the API call
      const response = await axiosInstance.get<Collection[]>(
        `/collections/link/${linkIdStr}`
      );

      // Log the successful response

      return response.data;
    } catch (error: any) {

      // Check if this is a limit error
      if (handleLimitError(error)) {
        // If the limit error was handled, throw a specific error type
        throw new Error("LIMIT_ERROR_HANDLED");
      }

      // Enhanced error handling with specific error messages
      const errorMessage =
        error?.response?.data?.detail ||
        error?.message ||
        "Failed to get collections for link";

      toast.error(errorMessage);
      throw error; // Re-throw to let caller handle
    }
  },

  /**
   * Batch add links to a collection
   * @param linkIds - Array of link IDs to add
   * @param collectionId - The ID of the collection
   */
  batchAddLinksToCollection: async (
    linkIds: string[],
    collectionId: string
  ): Promise<Collection> => {
    let collectionName = "this collection";

    try {

      // Debug input

      // Validate inputs
      if (!linkIds.length || !collectionId) {
        throw new Error("Link IDs and Collection ID are required");
      }

      // Ensure collection ID is a valid UUID with dashes
      const normalizedCollectionId = normalizeUUID(String(collectionId).trim());

      if (!isValidUUID(normalizedCollectionId)) {
        throw new Error(`Invalid collection ID format: ${collectionId}`);
      }

      // Create a new array of normalized link IDs
      const normalizedLinkIds = linkIds
        .filter((id) => id) // Remove any null/undefined/empty values
        .map((id) => normalizeUUID(String(id).trim()))
        .filter((id) => isValidUUID(id)); // Only keep valid UUIDs


      if (normalizedLinkIds.length === 0) {
        throw new Error("No valid link IDs to add to collection");
      }

      // Try to get the collection name for better user experience
      try {
        // This would be an API call in a real implementation
        const collectionResponse = await axiosInstance.get<Collection>(
          `/collections/${normalizedCollectionId}`
        );
        collectionName = collectionResponse.data.name || "this collection";
      } catch (err) {
        // Ignore fetch errors, we'll use the default name
      }

      // Since there is no actual batch endpoint in the backend, we'll make
      // individual requests for each link and return the last response

      let lastResponse = null;
      let successCount = 0;
      const failedIds: string[] = [];

      // Process links in sequence to avoid overwhelming the server
      for (const linkId of normalizedLinkIds) {
        try {
          // Create payload with the current link ID
          const payload = { link_id: linkId };

          // Make the API call
          const response = await axiosInstance.post<Collection>(
            `/collections/${normalizedCollectionId}/links`,
            payload,
            {
              headers: {
                "Content-Type": "application/json",
              },
            }
          );

          // Store the response for returning later
          lastResponse = response;
          successCount++;

        } catch (error: any) {

          // Check specifically for limit errors
          if (error?.response?.data?.detail === "FREE_LIMIT_LINKS_EXCEEDED") {

            // Use the navigation utility to handle the redirect
            if (handleLimitError(error, collectionName)) {
              // If we successfully handled the limit error, throw a specific error
              throw new Error("LIMIT_ERROR_HANDLED");
            }
          }

          failedIds.push(linkId);
        }
      }

      // Check if we were able to add any links
      if (successCount === 0) {
        throw new Error("Failed to add any links to the collection");
      }

      // Log overall results

      // Display appropriate user feedback
      if (failedIds.length > 0) {
        toast.warning(
          `Added ${successCount} of ${normalizedLinkIds.length} links to collection`
        );
      } else {
        toast.success(`Added ${successCount} links to collection`);
      }

      // Return the last successful response or a placeholder if none succeeded
      return (
        lastResponse?.data || ({ id: normalizedCollectionId } as Collection)
      );
    } catch (error: any) {

      // If we already handled a limit error, don't show a toast or do anything else
      if (error?.message === "LIMIT_ERROR_HANDLED") {
        throw error; // Re-throw to let caller know we handled it specifically
      }

      // Use our centralized error handler
      if (handleLimitError(error, collectionName)) {
        // Just throw without displaying toast
        throw new Error("LIMIT_ERROR_HANDLED");
      }

      // Enhanced error handling with specific error messages
      const errorMessage =
        error?.response?.data?.detail ||
        error?.message ||
        "Failed to batch add links to collection";

      // Don't show toasts for limit errors
      if (
        !errorMessage.includes("FREE_LIMIT_") &&
        !errorMessage.includes("LIMIT_ERROR_HANDLED")
      ) {
        toast.error(errorMessage);
      }

      throw error; // Re-throw to let caller handle
    }
  },
};
