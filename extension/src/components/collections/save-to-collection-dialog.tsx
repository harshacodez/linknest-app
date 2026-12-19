import React, { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useCollectionsStore } from "@/stores/useCollectionsStore";
import { useLinksStore } from "@/stores/useLinksStore";
import { Collection } from "@/types/collection";
import {
  Link as LucideLink,
  Folder,
  Plus,
  Search,
  Check,
  FolderPlus,
  Globe,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { linkService } from "@/services/linkService";
import { collectionService } from "@/services/collectionService";
import { collectionLinkService } from "@/services/collectionLinkService";

// Helper function to check if string is a valid UUID
const isValidUUID = (id: string): boolean => {
  if (!id) return false;
  // Check for valid UUID format (with or without dashes)
  const uuidPattern =
    /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i;
  return uuidPattern.test(id);
};

export function SaveToCollectionDialog() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCollectionId, setSelectedCollectionId] = useState<
    string | null
  >(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [filteredCollections, setFilteredCollections] = useState<Collection[]>(
    []
  );
  const [urlParams, setUrlParams] = useState<{ url: string; title: string }>({
    url: "",
    title: "Untitled Page",
  });
  const [error, setError] = useState<string | null>(null);

  // Still using the store for saving links to maintain compatibility
  const { saveLink } = useLinksStore();

  // Parse URL parameters
  useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    const url = searchParams.get("url") || "";
    const title = searchParams.get("title") || "Untitled Page";

    setUrlParams({ url, title });

    // Fetch collections directly from the API instead of store
    fetchCollections();
  }, [location.search]);

  // Fetch collections from API
  const fetchCollections = async () => {
    setIsLoading(true);
    setError(null);
    try {
      // Use the getAllCollectionsWithNested endpoint
      const collectionsData =
        await collectionService.getAllCollectionsWithNested();

      setCollections(collectionsData);
      setFilteredCollections(collectionsData);
    } catch (err) {
      const errorMessage =
        err instanceof Error
          ? err.message
          : "Failed to load collections. Please try again.";
      setError(errorMessage);

      // Set empty arrays to avoid null/undefined errors
      setCollections([]);
      setFilteredCollections([]);
    } finally {
      setIsLoading(false);
    }
  };

  // Search collections - debounced API call
  useEffect(() => {
    const delaySearch = setTimeout(async () => {
      try {
        if (searchQuery.trim() === "") {
          // Reset to all collections if search is empty
          setFilteredCollections(collections);
          return;
        }


        // Use the collection service for searching
        const results = await collectionService.searchCollections(searchQuery);

        // Sort results alphabetically by name
        const sortedResults = [...results.collections].sort((a, b) =>
          a.name.toLowerCase().localeCompare(b.name.toLowerCase())
        );

        setFilteredCollections(sortedResults);
      } catch (err) {
        // Fall back to client-side filtering
        const searchTerm = searchQuery.toLowerCase();
        const filtered = collections.filter(
          (collection) =>
            collection.name.toLowerCase().includes(searchTerm) ||
            (collection.description &&
              collection.description.toLowerCase().includes(searchTerm))
        );
        setFilteredCollections(filtered);
      }
    }, 300);

    return () => clearTimeout(delaySearch);
  }, [searchQuery, collections]);

  // Only display first 10 collections if not searching
  const displayedCollections = searchQuery
    ? filteredCollections
    : filteredCollections.slice(0, 10);

  // Handle save action
  const handleSave = async () => {
    if (!selectedCollectionId || !urlParams.url) {
      const errorMsg = "Please select a collection and ensure URL is valid";
      toast.error(errorMsg);
      setError(errorMsg);
      return;
    }

    // Validate UUID format
    if (!isValidUUID(selectedCollectionId)) {
      const errorMsg = "Invalid collection ID format";
      toast.error(errorMsg);
      setError(errorMsg);
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      // CRITICAL FIX: Use only ONE method - let the backend handle the many-to-many relationship
      const savedData = await saveLink({
        url: urlParams.url,
        title: urlParams.title,
        collection_id: selectedCollectionId,
      });


      toast.success("Page saved to collection!");

      // Notify the main tab that the page was saved before closing
      try {
        // Get the tab id from the opener if available
        const tabs = await chrome.tabs.query({
          active: true,
          currentWindow: true,
        });
        if (tabs && tabs.length > 0) {
          // Send message to the background script to show toast in the active tab
          await chrome.runtime.sendMessage({
            action: "show_toast",
            tabId: tabs[0].id,
            message: "Page saved to collection!",
            type: "success",
          });
        }
      } catch (e) {
      }

      // Close window after successful save (with a slight delay to ensure message is sent)
      setTimeout(() => window.close(), 300);
    } catch (error) {

      // CRITICAL FIX: Simplified fallback - try direct API call only
      try {
        const newLink = await linkService.createLink({
          url: urlParams.url,
          title: urlParams.title,
          collection_id: selectedCollectionId,
        });

        toast.success("Page saved to collection!");

        // Also send notification to the main tab
        try {
          const tabs = await chrome.tabs.query({
            active: true,
            currentWindow: true,
          });
          if (tabs && tabs.length > 0) {
            await chrome.runtime.sendMessage({
              action: "show_toast",
              tabId: tabs[0].id,
              message: "Page saved to collection!",
              type: "success",
            });
          }
        } catch (e) {
        }

        // Close window after successful save (with slight delay)
        setTimeout(() => window.close(), 300);
      } catch (fallbackError) {
        const errorMsg =
          error instanceof Error
            ? error.message
            : "Failed to save page to collection";
        toast.error(errorMsg);
        setError(errorMsg);
      }
    } finally {
      setIsSaving(false);
    }
  };

  // Handle create collection
  const handleCreateCollection = () => {
    // Open a new window/tab with create collection dialog
    const createUrl = chrome.runtime.getURL(
      `viewer.html#/collections?create=true&returnUrl=${encodeURIComponent(
        urlParams.url
      )}&returnTitle=${encodeURIComponent(urlParams.title)}`
    );
    window.open(createUrl, "_blank");
  };

  // Handle cancel/close
  const handleCancel = () => {
    window.close();
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-4">
      <Card className="w-full max-w-2xl shadow-lg">
        <div className="p-4">
          <div className="flex items-center gap-2 mb-3">
            <Folder className="h-5 w-5 text-primary" />
            <h2 className="text-xl font-semibold">Save to Collection</h2>
          </div>

          {/* Page Info */}
          <div className="mb-4 p-3 bg-muted/40 rounded-md">
            <div className="font-medium mb-1 truncate" title={urlParams.title}>
              {urlParams.title}
            </div>
            <div
              className="text-xs text-muted-foreground truncate"
              title={urlParams.url}
            >
              {urlParams.url}
            </div>
          </div>

          {/* Search */}
          <div className="relative mb-3">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search collections..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
              autoFocus
            />
          </div>

          {/* Error display */}
          {error && (
            <div className="mb-3 p-2 bg-red-500/10 text-red-500 border border-red-500/20 rounded-md text-sm">
              {error}
            </div>
          )}

          {/* Collections List */}
          <div className="border rounded-md mb-4">
            {collections.length === 0 ? (
              <div className="py-8 text-center">
                <div className="flex justify-center mb-2">
                  <FolderPlus className="h-8 w-8 text-muted-foreground" />
                </div>
                <p className="text-muted-foreground mb-2">
                  No collections found
                </p>
              </div>
            ) : (
              <>
                <ScrollArea className="h-[240px]">
                  {displayedCollections.map((collection) => (
                    <div
                      key={collection.id}
                      onClick={() => setSelectedCollectionId(collection.id)}
                      className={cn(
                        "p-3 border-b last:border-b-0 cursor-pointer flex items-center gap-3 transition-colors",
                        selectedCollectionId === collection.id
                          ? "bg-primary/10 text-primary"
                          : "hover:bg-accent"
                      )}
                    >
                      <div
                        className={cn(
                          "w-5 h-5 rounded-sm border flex items-center justify-center",
                          selectedCollectionId === collection.id
                            ? "bg-primary border-primary text-primary-foreground"
                            : "border-muted-foreground"
                        )}
                      >
                        {selectedCollectionId === collection.id && (
                          <Check className="h-3.5 w-3.5" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-medium truncate">
                          {collection.name}
                        </div>
                        {collection.description && (
                          <div className="text-xs text-muted-foreground truncate">
                            {collection.description}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </ScrollArea>
                {!searchQuery && filteredCollections.length > 10 && (
                  <div className="p-2 text-center text-sm text-muted-foreground border-t">
                    Showing 10 of {filteredCollections.length} collections. Use
                    search to find more.
                  </div>
                )}
              </>
            )}
          </div>

          {/* Actions - sticky at bottom */}
          <div className="flex justify-between gap-2 mt-auto pt-2">
            <Button variant="outline" onClick={handleCancel}>
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={!selectedCollectionId || isSaving}
              className="flex gap-2 items-center"
            >
              {isSaving ? (
                <>
                  <div className="h-4 w-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  Saving...
                </>
              ) : (
                <>Save to Collection</>
              )}
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
