// src/types/collection.ts

/**
 * Type definitions for collections in the LinkNest application.
 * These types align with the backend API's collection models.
 */

// Available source types for collections
export type CollectionSourceType =
  | "twitter"
  | "instagram"
  | "youtube"
  | "other"
  | null;

// Base structure for a collection, matching backend's CollectionBase
export interface CollectionBase {
  // Required fields
  name: string;
  // Arrays that must always be included, even if empty
  link_ids: string[];
  domain_filters: string[]; // CRITICAL: Required for auto-categorization feature

  // Optional fields
  description?: string | null;
  color?: string; // Hex color code (e.g., "#3b82f6")
  icon?: string; // Icon identifier (e.g., "1" for folder icon)
  is_auto_collection?: boolean; // Whether collection automatically categorizes links
  include_subdomains?: boolean; // Whether to include subdomains in domain matching (defaults to true)
  source_type?: CollectionSourceType; // Source type for auto-categorization
  is_public?: boolean; // Whether the collection is publicly shareable

  // Nested collection fields
  is_nested?: boolean; // Whether this collection is nested under another collection
  parent?: string | null; // ID of the parent collection if this is a nested collection
}

/**
 * Interface for creating a new collection.
 * Extends the base collection but enforces specific requirements for creation.
 */
export interface CollectionCreate extends Omit<CollectionBase, "link_ids"> {
  name: string; // Name is required
  link_ids?: string[]; // Optional during creation
  is_nested?: boolean; // Whether this is a nested collection
  parent?: string | null; // Parent collection ID
}

/**
 * Interface for a complete collection object as received from the backend.
 */
export interface Collection {
  id: string;
  user_id: string;
  name: string;
  description?: string | null;
  link_ids: string[]; // Will be empty array if no links
  icon?: string;
  color?: string;
  domain_filters: string[]; // Will be empty array if no filters
  is_auto_collection?: boolean;
  include_subdomains?: boolean;
  created_at: string;
  updated_at: string;
  categorized_count?: number; // Count of links auto-categorized when collection was created
  is_public: boolean;
  ordered_items?: boolean; // Whether this collection has manually ordered items
  source_type?: CollectionSourceType;

  // Nested collection fields
  is_nested?: boolean; // Whether this collection is nested under another collection
  parent?: string | null; // ID of the parent collection if this is a nested collection
  child_collections?: string[]; // IDs of child collections
}

/**
 * Interface for updating an existing collection.
 * All fields are optional since any can be updated.
 */
export interface CollectionUpdate
  extends Partial<Omit<CollectionBase, "link_ids">> {
  ordered_items?: boolean;
  is_nested?: boolean;
  parent?: string | null;
}
