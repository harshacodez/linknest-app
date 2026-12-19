import React, { useState, useCallback, useMemo, useEffect } from "react";
import { Collection } from "@/types";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Check,
  FolderPlus,
  Search,
  Bookmark,
  X,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import {
  CollectionState,
  useCollectionsStore,
} from "@/stores/useCollectionsStore";
import type { CollectionsState } from "@/stores/useCollectionsStore";
import { collectionService } from "@/services/collectionService";

interface BatchCollectionManagerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedCount: number;
  onAddToCollections: (collectionIds: string[]) => Promise<void>;
  onRemoveFromCollections: (collectionIds: string[]) => Promise<void>;
}

const ITEMS_PER_PAGE = 8;

export function BatchCollectionManager({
  open,
  onOpenChange,
  selectedCount,
  onAddToCollections,
  onRemoveFromCollections,
}: BatchCollectionManagerProps) {
  const [selectedCollectionIds, setSelectedCollectionIds] = useState<string[]>(
    []
  );
  const [searchTerm, setSearchTerm] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [error, setError] = useState<string | null>(null);

  const fetchCollections = useCollectionsStore(
    (state: CollectionsState) => state.fetchCollections
  );

  // Add debouncing for search
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState(searchTerm);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm);
    }, 300); // 300ms delay

    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Fetch collections from backend when dialog opens
  useEffect(() => {
    if (open) {
      fetchCollectionsFromBackend();
    }
  }, [open]);

  // Search collections when debounced search term changes
  useEffect(() => {
    if (open) {
      setCurrentPage(1); // Reset to first page when searching
      fetchCollectionsFromBackend();
    }
  }, [debouncedSearchTerm, open]);

  // Fetch collections from backend including nested ones
  const fetchCollectionsFromBackend = async () => {
    setIsLoading(true);
    setError(null);
    try {
      if (debouncedSearchTerm.trim() === "") {
        // Fetch all collections including nested ones
        const collectionsData =
          await collectionService.getAllCollectionsWithNested();
        setCollections(collectionsData);
      } else {
        // Search collections
        const results = await collectionService.searchCollections(
          debouncedSearchTerm
        );
        setCollections(results.collections);
      }
    } catch (err) {
      const errorMessage =
        err instanceof Error
          ? err.message
          : "Failed to load collections. Please try again.";
      setError(errorMessage);
      setCollections([]);
    } finally {
      setIsLoading(false);
    }
  };

  // Paginate collections
  const paginatedCollections = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return collections.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [collections, currentPage]);

  const totalPages = Math.ceil(collections.length / ITEMS_PER_PAGE);

  // Reset state when dialog opens/closes
  React.useEffect(() => {
    if (!open) {
      setSelectedCollectionIds([]);
      setSearchTerm("");
      setDebouncedSearchTerm("");
      setCurrentPage(1);
      setCollections([]);
      setError(null);
    }
  }, [open]);

  // Handle pagination
  const goToPage = (page: number) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
    }
  };

  // Memoize toggle handler
  const toggleCollection = useCallback((collectionId: string) => {
    setSelectedCollectionIds((prev) =>
      prev.includes(collectionId)
        ? prev.filter((id) => id !== collectionId)
        : [...prev, collectionId]
    );
  }, []);

  // Handle add to collections
  const handleAddToCollections = async () => {
    if (selectedCollectionIds.length === 0) return;
    setIsSubmitting(true);
    try {
      await onAddToCollections(selectedCollectionIds);
      await fetchCollections(); // Refresh collections store
      onOpenChange(false);
    } catch (error) {
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle remove from collections
  const handleRemoveFromCollections = async () => {
    if (selectedCollectionIds.length === 0) return;
    setIsSubmitting(true);
    try {
      await onRemoveFromCollections(selectedCollectionIds);
      await fetchCollections(); // Refresh collections store
      onOpenChange(false);
    } catch (error) {
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md border border-border/60 bg-gradient-to-br from-card to-card/95 backdrop-blur-sm shadow-lg rounded-xl">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold flex items-center gap-2">
            <FolderPlus className="h-5 w-5 text-primary" />
            Batch Manage Collections
          </DialogTitle>
          <DialogDescription className="text-muted-foreground/90">
            Add or remove {selectedCount} selected items{" "}
            {selectedCount === 1 ? "this link" : "these links"} to collections.
          </DialogDescription>
        </DialogHeader>

        <div className="py-4">
          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search collections..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 pr-4 py-2 w-full border-border/40 bg-background/60"
            />
            {searchTerm && (
              <Button
                variant="ghost"
                size="icon"
                className="absolute right-2 top-1/2 -translate-y-1/2 h-6 w-6 p-0"
                onClick={() => setSearchTerm("")}
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>

          <div className="flex justify-between items-center mb-3">
            <h3 className="text-sm font-medium flex items-center">
              <Bookmark className="h-4 w-4 mr-2 text-primary" />
              Select Collections
            </h3>
            <Badge variant="outline" className="text-xs">
              {selectedCollectionIds.length} selected
            </Badge>
          </div>

          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-primary mb-3" />
              <p className="text-sm font-medium text-muted-foreground">
                Loading collections...
              </p>
            </div>
          ) : error ? (
            <div className="text-center py-6 text-muted-foreground bg-muted/30 rounded-lg border border-border/40">
              <FolderPlus className="h-8 w-8 mx-auto mb-2 text-muted-foreground/50" />
              <p className="text-sm text-red-500">{error}</p>
              <Button
                variant="outline"
                size="sm"
                onClick={fetchCollectionsFromBackend}
                className="mt-2"
              >
                Retry
              </Button>
            </div>
          ) : paginatedCollections.length > 0 ? (
            <>
              <ScrollArea className="max-h-[300px] pr-2 overflow-y-auto">
                <div className="space-y-2">
                  <AnimatePresence>
                    {paginatedCollections.map((collection) => {
                      const isSelected = selectedCollectionIds.includes(
                        collection.id
                      );
                      return (
                        <motion.div
                          key={collection.id}
                          layout
                          initial={{ opacity: 0, y: 5 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.95 }}
                          transition={{ duration: 0.2 }}
                          className={cn(
                            "flex items-center justify-between rounded-lg border p-3 transition-all duration-200 cursor-pointer",
                            isSelected
                              ? "border-primary/40 bg-primary/5 shadow-sm"
                              : "border-border/60 hover:border-primary/30 hover:bg-muted/50"
                          )}
                          onClick={() => toggleCollection(collection.id)}
                        >
                          <div className="flex items-center gap-3 flex-1 min-w-0">
                            <div
                              className={cn(
                                "w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0",
                                isSelected
                                  ? "bg-primary text-primary-foreground"
                                  : "border border-border"
                              )}
                            >
                              {isSelected && <Check className="h-3.5 w-3.5" />}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="font-medium truncate flex items-center gap-2">
                                {collection.name}
                                {collection.is_nested && (
                                  <Badge
                                    variant="secondary"
                                    className="text-xs"
                                  >
                                    Nested
                                  </Badge>
                                )}
                              </div>
                              {collection.description && (
                                <div className="text-xs text-muted-foreground truncate">
                                  {collection.description}
                                </div>
                              )}
                            </div>
                            <div
                              className="w-3 h-3 rounded-full flex-shrink-0"
                              style={{
                                backgroundColor: collection.color || "#3b82f6",
                              }}
                            />
                          </div>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              </ScrollArea>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between py-4 border-t border-border/20 mt-4">
                  <div className="text-sm text-muted-foreground">
                    Showing {(currentPage - 1) * ITEMS_PER_PAGE + 1} to{" "}
                    {Math.min(currentPage * ITEMS_PER_PAGE, collections.length)}{" "}
                    of {collections.length} collections
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => goToPage(currentPage - 1)}
                      disabled={currentPage === 1}
                      className="h-8 w-8 p-0"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>

                    <div className="flex items-center gap-1">
                      {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                        (page) => (
                          <Button
                            key={page}
                            variant={currentPage === page ? "default" : "ghost"}
                            size="sm"
                            onClick={() => goToPage(page)}
                            className="h-8 w-8 p-0 text-xs"
                          >
                            {page}
                          </Button>
                        )
                      )}
                    </div>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => goToPage(currentPage + 1)}
                      disabled={currentPage === totalPages}
                      className="h-8 w-8 p-0"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="text-center py-6 text-muted-foreground bg-muted/30 rounded-lg border border-border/40">
              <FolderPlus className="h-8 w-8 mx-auto mb-2 text-muted-foreground/50" />
              <p className="text-sm">
                {collections.length === 0
                  ? "No collections available."
                  : "No collections match your search."}
              </p>
              {collections.length === 0 && (
                <p className="text-xs mt-1">
                  Create collections first to organize your links.
                </p>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="flex justify-between gap-3 sm:justify-between">
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="border-border/40"
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleRemoveFromCollections}
              disabled={selectedCollectionIds.length === 0 || isSubmitting}
              className="opacity-90 hover:opacity-100"
            >
              Remove
            </Button>
          </div>

          <Button
            onClick={handleAddToCollections}
            disabled={selectedCollectionIds.length === 0 || isSubmitting}
            className={cn(
              "active:scale-95 transition-transform duration-200 bg-gradient-to-br from-primary to-primary/90 hover:shadow-md shadow-sm",
              isSubmitting && "opacity-80"
            )}
          >
            {isSubmitting ? (
              <div className="flex items-center">
                <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                Processing...
              </div>
            ) : (
              <>
                <Check className="h-4 w-4 mr-2" />
                Add to Collections
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
