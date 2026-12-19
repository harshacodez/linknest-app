// src/types/link.ts

// Base structure for a link, matching backend's LinkBase
export interface LinkBase {
  url: string;
  title?: string | null;
  description?: string | null;
  collection_id?: string | null; // Changed to string for UUID compatibility
  is_screenshot?: boolean; // Added for screenshot functionality
  piclink?: string; // Added for screenshot functionality
}

// Type for creating a new link, matches LinkCreate
export interface LinkCreate extends LinkBase {}

// Type for the full link object received from the backend, matches Link
export interface Link extends LinkBase {
  id: string; // Changed to string for UUID compatibility
  user_id: string; // Changed to string for UUID compatibility
  created_at: string; // Added: Should be ISO 8601 string from backend
  updated_at?: string | null; // Added: Should be ISO 8601 string or null
  collection_ids: string[]; // Array of collection IDs this link belongs to - REQUIRED field from API
}

// Type for updating an existing link, matches LinkUpdate
// All fields are optional for partial updates.
export interface LinkUpdate {
  url?: string;
  title?: string | null;
  description?: string | null;
  collection_id?: string | null; // Changed to string for UUID compatibility
  // Note: updated_at is handled automatically by the backend on update
}
