// Define shared types for the application

/**
 * Represents a saved link item.
 */
export interface SavedItem {
  id: string;
  url: string;
  title: string;
  description?: string;
  favicon?: string;
  timestamp: number;
  tags: string[];
  type: string;
  collectionIds: string[];

  // Screenshot-specific fields
  is_screenshot?: boolean;
  piclink?: string;
  dataUrl?: string; // For backwards compatibility with locally stored screenshots
  screenshotDataUrl?: string; // Legacy field for backwards compatibility

  // Additional screenshot options
  fullPage?: boolean;
  visibleAreaOnly?: boolean;

  created_at?: string;
  updated_at?: string;
}

/**
 * Represents a collection of saved links.
 */
export interface Collection {
  id: string;
  name: string;
  description?: string;
  icon?: string; // Optional icon identifier (e.g., 'folder', 'star')
  color?: string; // Optional color identifier (e.g., 'blue', 'red')
  timestamp: number; // Last updated timestamp
  itemIds: string[]; // IDs of items in this collection
  isAutoCollection?: boolean; // Whether this is an auto-generated collection
  sourceType?: "twitter" | "instagram" | "other"; // For auto-collections, the source type
  orderedItems?: boolean; // Whether this collection has manually ordered items
}

/**
 * Represents a screenshot captured by the extension
 */
export interface ScreenshotData {
  id: string;
  dataUrl: string;
  timestamp: number;
  title?: string;
  url?: string;
  notes?: string;
  piclink?: string; // CDN URL for the screenshot (for newer screenshots)
  favicon?: string;
  tags?: string[];
  source?: string;
  fullPage?: boolean;
  visibleAreaOnly?: boolean;
  screenshotDataUrl?: string; // Legacy property for backward compatibility
}
