// src/lib/link-adapters.ts
import { Link } from "../types/link";
import { SavedItem } from "@/types";

/**
 * Converts a Link object from the API to a SavedItem object used by the frontend
 */
export function linkToSavedItem(link: Link): SavedItem {
  const timestamp = link.created_at
    ? new Date(link.created_at).getTime()
    : Date.now();

  // Enhanced debug logging to identify collection data from API
  const hasCollectionId = Boolean(link.collection_id);
  const hasCollectionIds =
    Array.isArray(link.collection_ids) && link.collection_ids.length > 0;


  // Calculate the collection IDs with clear precedence and ensure it's a string array
  let collectionIds: string[] = [];

  if (hasCollectionIds && link.collection_ids) {
    collectionIds = link.collection_ids.slice(); // Create a copy of the array
  } else if (hasCollectionId && link.collection_id) {
    collectionIds = [link.collection_id];
  }


  return {
    id: String(link.id),
    url: link.url || "",
    title: link.title || extractTitleFromUrl(link.url || ""),
    description: link.description || "",
    created_at: link.created_at,
    timestamp: timestamp,
    favicon: getFaviconForUrl(link.url || ""),
    tags: [],
    type: "link",
    collectionIds,
    is_screenshot: link.is_screenshot,
    piclink: link.piclink,
  };
}

/**
 * Converts an array of Link objects from the API to SavedItem objects
 */
export function linksToSavedItems(links: Link[]): SavedItem[] {
  // If links is undefined or not an array, return an empty array
  if (!links || !Array.isArray(links)) {
    return [];
  }

  // Map each link to SavedItem format, filtering out any null results
  return links.map((link) => linkToSavedItem(link)).filter(Boolean);
}

/**
 * Extract a title from a URL if no title is provided
 */
function extractTitleFromUrl(url: string): string {
  try {
    const urlObj = new URL(url);
    // Remove www. prefix and get hostname
    const domain = urlObj.hostname.replace("www.", "");
    // Get the pathname without trailing slash
    const path = urlObj.pathname.replace(/\/$/, "");

    // If there's a path, use the last segment as part of the title
    if (path && path !== "/") {
      const segments = path.split("/").filter(Boolean);
      const lastSegment = segments[segments.length - 1];
      // Replace dashes and underscores with spaces and capitalize
      const formattedSegment = lastSegment
        .replace(/[-_]/g, " ")
        .replace(/\b\w/g, (l) => l.toUpperCase());

      return `${formattedSegment} - ${domain}`;
    }

    // Otherwise just use the domain
    return domain;
  } catch (error) {
    // If URL parsing fails, return the original URL
    return url;
  }
}

/**
 * Get a favicon URL for a given website URL
 */
function getFaviconForUrl(url: string): string {
  try {
    const urlObj = new URL(url);
    // Use Google's favicon service
    return `https://www.google.com/s2/favicons?domain=${urlObj.hostname}&sz=64`;
  } catch (error) {
    // Return a default favicon if URL parsing fails
    return "https://www.google.com/s2/favicons?domain=example.com&sz=64";
  }
}
