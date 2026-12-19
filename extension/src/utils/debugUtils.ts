/**
 * Debug utilities for tracking collection operations
 */

import storageService from "@/services/storageService";

/**
 * Production-ready debug configuration
 * Automatically disabled in production unless explicitly enabled
 */
let DEBUG_MODE = false;

// Simple debug mode detection - avoid localStorage in service worker context
try {
  // Only enable debug mode in development or when explicitly set
  DEBUG_MODE =
    typeof window !== "undefined" && window.location?.hostname === "localhost";
} catch {
  DEBUG_MODE = false;
}

/**
 * Log collection operations for debugging
 */
export const debugCollection = {
  /**
   * Trace adding a link to a collection
   */
  traceAddToCollection: (
    linkId: string,
    collectionId: string,
    context?: any
  ) => {
    if (!DEBUG_MODE) return;
    console.group(`[TRACE] Adding link to collection`);
    console.trace("Call stack");
    console.groupEnd();
  },

  /**
   * Trace removing a link from a collection
   */
  traceRemoveFromCollection: (
    linkId: string,
    collectionId: string,
    context?: any
  ) => {
    if (!DEBUG_MODE) return;
    console.group(`[TRACE] Removing link from collection`);
    console.trace("Call stack");
    console.groupEnd();
  },

  /**
   * Log store state changes for collection operations
   */
  logStoreUpdate: (type: "ADD" | "REMOVE", success: boolean, details: any) => {
    if (!DEBUG_MODE) return;
    const status = success ? "SUCCESS" : "FAILURE";
    console.group(`[COLLECTION STORE UPDATE] ${type} - ${status}`);
    console.groupEnd();
  },

  /**
   * Log API calls for collection operations
   */
  logApiCall: (
    endpoint: string,
    method: string,
    payload: any,
    result?: any
  ) => {
    if (!DEBUG_MODE) return;
    console.group(`[COLLECTION API CALL] ${method} ${endpoint}`);
    console.groupEnd();
  },

  /**
   * Inspect a collection's state
   */
  inspectCollection: (collection: any) => {
    if (!DEBUG_MODE) return;
    if (!collection) {
      return;
    }

    console.group(
      `[COLLECTION INSPECTOR] ${collection.name || "Unnamed"} (${
        collection.id
      })`
    );

    if (collection.link_ids) {
    } else if (collection.itemIds) {
    }

    console.groupEnd();
  },
};

/**
 * Help identify UI component re-renders for performance troubleshooting
 */
export const debugRenders = (componentName: string, props: any) => {
  if (!DEBUG_MODE) return;
};

/**
 * Production logging utility - only logs errors and critical info in production
 */
export const productionLog = {
  error: (message: string, data?: any) => {
  },

  warn: (message: string, data?: any) => {
  },

  info: (message: string, data?: any) => {
    if (DEBUG_MODE) {
    }
  },

  debug: (message: string, data?: any) => {
    if (DEBUG_MODE) {
    }
  },
};
