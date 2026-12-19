import React, { useState, useEffect, useCallback } from "react";
import { SavedItem } from "@/types";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { CollectionState } from "@/stores/useCollectionsStore";
import {
  Check,
  Search,
  X,
  Link as LinkIcon,
  Plus,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { linkService } from "@/services/linkService";
import { linksToSavedItems } from "@/lib/link-adapters";

interface AddLinksDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  collection: CollectionState | null;
  allLinks: SavedItem[];
  collectionLinks: string[];
  onAddToCollection: (linkIds: string[]) => Promise<void>;
  isLoading?: boolean;
  onSearch?: (searchTerm: string) => void;
}

const extractDomain = (url: string): string => {
  try {
    return new URL(url).hostname.replace("www.", "");
  } catch (error) {
    return "unknown";
  }
};

const formatTitle = (title: string | undefined): string => {
  if (!title) return "Untitled";
  return title.length > 70 ? `${title.substring(0, 70)}...` : title;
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

export function AddLinksDialog({
  open,
  onOpenChange,
  collection,
  allLinks,
  collectionLinks,
  onAddToCollection,
  isLoading = false,
  onSearch,
}: AddLinksDialogProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedLinkIds, setSelectedLinkIds] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [filteredLinks, setFilteredLinks] = useState<SavedItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [activeSearchTerm, setActiveSearchTerm] = useState("");
  const [internalLinks, setInternalLinks] = useState<SavedItem[]>([]);
  const [isFetchingLinks, setIsFetchingLinks] = useState(false);
  const [totalAvailableLinks, setTotalAvailableLinks] = useState(0);

  // Reset state when dialog opens/closes
  useEffect(() => {
    if (!open) {
      setSelectedLinkIds([]);
      setSearchTerm("");
      setActiveSearchTerm("");
      setInternalLinks([]);
      setTotalAvailableLinks(0);
    }
  }, [open]);

  // Fetch links internally if allLinks is empty
  const fetchAvailableLinks = useCallback(
    async (searchQuery = "") => {
      if (!open) return;

      setIsFetchingLinks(true);
      try {

        const response = await linkService.getLinks(1, 10, {
          search_query: searchQuery || undefined,
        });

        if (response && Array.isArray(response.items)) {
          const availableLinks = linksToSavedItems(response.items).filter(
            (link) => !collectionLinks.includes(link.id)
          );

          setInternalLinks(availableLinks);
          setTotalAvailableLinks(response.total);
        }
      } catch (error) {
        toast.error("Failed to fetch available links");
      } finally {
        setIsFetchingLinks(false);
      }
    },
    [open, collectionLinks]
  );

  // Fetch links when dialog opens or when allLinks is empty
  useEffect(() => {
    if (open && (!allLinks || allLinks.length === 0)) {
      fetchAvailableLinks();
    }
  }, [open, allLinks, fetchAvailableLinks]);

  // Use internal links if allLinks is empty
  const linksToUse = allLinks && allLinks.length > 0 ? allLinks : internalLinks;

  // Update total count when allLinks changes
  useEffect(() => {
    if (allLinks && allLinks.length > 0) {
      // When using parent-provided links, we need to estimate total
      // Filter out links already in collection and screenshots to get available count
      const availableLinks = allLinks.filter((link) => {
        if (!link || !link.id || !link.url) return false;
        if (collectionLinks.includes(link.id)) return false;
        if (link.type === "screenshot" || link.tags?.includes("screenshot"))
          return false;
        return true;
      });
      setTotalAvailableLinks(availableLinks.length);
    }
  }, [allLinks, collectionLinks]);

  // Filter links
  useEffect(() => {
    if (!linksToUse || !Array.isArray(linksToUse)) {
      setFilteredLinks([]);
      return;
    }

    const filtered = linksToUse.filter((link) => {
      if (!link || !link.id || !link.url) return false;
      if (collectionLinks.includes(link.id)) return false;
      if (link.type === "screenshot" || link.tags?.includes("screenshot"))
        return false;

      if (activeSearchTerm) {
        const term = activeSearchTerm.toLowerCase();
        return (
          (link.title || "").toLowerCase().includes(term) ||
          link.url.toLowerCase().includes(term) ||
          (link.description || "").toLowerCase().includes(term)
        );
      }
      return true;
    });

    setFilteredLinks(filtered);
  }, [linksToUse, collectionLinks, activeSearchTerm]);

  // Handle search
  const handleSearch = useCallback(() => {
    setIsSearching(true);
    setActiveSearchTerm(searchTerm);

    // If we have onSearch prop, use it (for parent-controlled search)
    if (onSearch) {
      onSearch(searchTerm);
    } else {
      // Otherwise, fetch links internally with search term
      fetchAvailableLinks(searchTerm);
    }

    setTimeout(() => {
      setIsSearching(false);
    }, 300);
  }, [searchTerm, onSearch, fetchAvailableLinks]);

  // Handle key press
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter") {
        handleSearch();
      }
    },
    [handleSearch]
  );

  // Toggle link selection
  const toggleLinkSelection = useCallback((linkId: string) => {
    setSelectedLinkIds((prev) =>
      prev.includes(linkId)
        ? prev.filter((id) => id !== linkId)
        : [...prev, linkId]
    );
  }, []);

  // Select all visible links
  const selectAllVisible = useCallback(() => {
    if (filteredLinks.length === 0) return;

    const allVisibleIds = filteredLinks
      .filter((link) => link?.id)
      .map((link) => link.id);

    if (allVisibleIds.every((id) => selectedLinkIds.includes(id))) {
      setSelectedLinkIds([]);
    } else {
      setSelectedLinkIds(allVisibleIds);
    }
  }, [filteredLinks, selectedLinkIds]);

  // Add links to collection
  const handleAddLinks = useCallback(async () => {
    if (selectedLinkIds.length === 0) return;

    setIsSubmitting(true);
    try {
      // Log the raw IDs we're trying to add

      // Normalize all UUIDs to ensure proper format
      const normalizedIds = selectedLinkIds
        .filter((id) => id && typeof id === "string")
        .map((id) => normalizeUUID(id));

      // Double-check that we have valid normalized IDs
      if (normalizedIds.length === 0) {
        toast.error("No valid link IDs to add");
        return;
      }

      // Debug the normalized IDs

      await onAddToCollection(normalizedIds);

      // Success toast handled in collectionLinkService
      onOpenChange(false);
    } catch (error) {
      toast.error("Failed to add links to collection");
    } finally {
      setIsSubmitting(false);
    }
  }, [selectedLinkIds, onAddToCollection, onOpenChange, collection?.id]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-full max-w-md md:max-w-xl lg:max-w-2xl p-0 bg-background border-border/60">
        <DialogHeader className="px-4 py-3 border-b border-border/20">
          <DialogTitle className="flex items-center gap-2 text-lg">
            <Plus className="h-5 w-5 text-primary" />
            Add Links to Collection
          </DialogTitle>
          <DialogDescription className="text-muted-foreground/80 text-sm">
            Search and add links to "{collection?.name || "Collection"}"
          </DialogDescription>
        </DialogHeader>

        {/* Search Area */}
        <div className="p-3 border-b-2 border-primary/20 bg-gradient-to-r from-card/50 to-card/30">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-primary/70" />
              <Input
                placeholder="Search links..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={handleKeyDown}
                className="pl-10 pr-8 py-2 h-10 border-2 border-primary/60 bg-card/50 hover:border-primary hover:bg-card/70 focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/20 focus-visible:ring-offset-0 focus-visible:bg-card transition-all duration-200 text-sm rounded-lg font-medium placeholder:text-muted-foreground/60"
                autoFocus
              />
              {searchTerm && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7 p-0 hover:bg-destructive/10 rounded-lg"
                  onClick={() => setSearchTerm("")}
                >
                  <X className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
                </Button>
              )}
            </div>
            <Button
              variant="default"
              onClick={handleSearch}
              className="h-10 px-4 bg-gradient-to-r from-primary to-primary/90 hover:from-primary/90 hover:to-primary/80 text-primary-foreground active:scale-95 transition-all duration-200 rounded-lg font-semibold"
              disabled={isSearching}
            >
              {isSearching ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Search className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>

        {/* Header with counts and controls */}
        <div className="px-4 py-2 border-b-2 border-primary/20 bg-gradient-to-r from-muted/20 to-muted/10 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <div className="text-xs font-semibold flex items-center bg-primary/10 rounded-lg px-2 py-1 border border-primary/20">
              <LinkIcon className="h-3.5 w-3.5 mr-1 text-primary" />
              <span>
                {totalAvailableLinks > 0 &&
                filteredLinks.length < totalAvailableLinks
                  ? `Showing ${filteredLinks.length} of ${totalAvailableLinks} links`
                  : `Available Links (${
                      totalAvailableLinks > 0
                        ? totalAvailableLinks
                        : filteredLinks.length
                    })`}
              </span>
            </div>
            {filteredLinks.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs px-3 border-2 border-primary/30 hover:border-primary hover:bg-primary/10 transition-all duration-200 rounded-lg font-medium"
                onClick={selectAllVisible}
              >
                {filteredLinks.every(
                  (link) => link?.id && selectedLinkIds.includes(link.id)
                )
                  ? "Deselect All"
                  : "Select All"}
              </Button>
            )}
          </div>
          <Badge
            variant="outline"
            className="text-xs px-2 py-0.5 border-2 border-primary/30 bg-primary/5 text-primary font-semibold rounded-lg"
          >
            {selectedLinkIds.length} selected
          </Badge>
        </div>

        {/* Content Area */}
        <div className="min-h-[200px] max-h-[50vh]">
          {isLoading || isFetchingLinks ? (
            <div className="flex flex-col items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary mb-2" />
              <p className="text-sm font-medium">
                {isFetchingLinks
                  ? "Fetching available links..."
                  : "Loading links..."}
              </p>
            </div>
          ) : filteredLinks.length > 0 ? (
            <ScrollArea className="h-[300px] md:h-[350px]">
              <div className="divide-y divide-border/10">
                {filteredLinks.map((link) => {
                  if (!link?.id) return null;
                  const isSelected = selectedLinkIds.includes(link.id);
                  const domain = extractDomain(link.url);
                  const displayTitle = formatTitle(link.title);

                  return (
                    <div
                      key={link.id}
                      className={cn(
                        "flex py-3 px-3 cursor-pointer border-2 border-transparent rounded-lg mx-2 mb-1 transition-all duration-200",
                        isSelected
                          ? "bg-gradient-to-r from-primary/10 to-primary/5 border-primary/30"
                          : "bg-gradient-to-r from-card/50 to-card/30 hover:border-primary/20 hover:bg-gradient-to-r hover:from-card/70 hover:to-card/50"
                      )}
                      onClick={() => toggleLinkSelection(link.id)}
                    >
                      <div
                        className={cn(
                          "w-5 h-5 rounded-md flex items-center justify-center mr-3 mt-0.5 border-2 transition-all duration-200",
                          isSelected
                            ? "border-primary bg-gradient-to-r from-primary to-primary/90 text-primary-foreground"
                            : "border-primary/60 bg-card/50 hover:border-primary hover:bg-primary/5"
                        )}
                      >
                        {isSelected && (
                          <Check className="h-3.5 w-3.5 font-bold" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-medium text-sm line-clamp-1 text-foreground">
                          {displayTitle}
                        </div>
                        <div className="text-xs text-muted-foreground mt-0.5 flex items-center">
                          <span className="font-medium truncate max-w-[100px] px-1.5 py-0.5 bg-muted/30 rounded text-xs">
                            {domain}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </ScrollArea>
          ) : searchTerm ? (
            <div className="flex flex-col items-center justify-center py-12">
              <Search className="h-8 w-8 text-muted-foreground/40 mb-2" />
              <p className="text-sm font-medium">No matching links found</p>
              <p className="text-xs text-muted-foreground mt-1">
                Try a different search term
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-12">
              <LinkIcon className="h-8 w-8 text-muted-foreground/40 mb-2" />
              <p className="text-sm font-medium">No available links to add</p>
              <p className="text-xs text-muted-foreground mt-1">
                All links are already in this collection
              </p>
            </div>
          )}
        </div>

        {/* Footer with actions */}
        <div className="p-3 border-t-2 border-primary/20 flex justify-between bg-gradient-to-r from-muted/20 to-muted/10">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            size="sm"
            className="text-sm h-9 px-4 border-2 border-border hover:border-primary/30 hover:bg-accent/10 transition-all duration-200 rounded-lg font-medium"
            disabled={isSubmitting}
          >
            Cancel
          </Button>

          <Button
            onClick={handleAddLinks}
            disabled={selectedLinkIds.length === 0 || isSubmitting}
            size="sm"
            className="text-sm h-9 px-4 bg-gradient-to-r from-primary to-primary/90 hover:from-primary/90 hover:to-primary/80 text-primary-foreground active:scale-95 transition-all duration-200 rounded-lg font-semibold"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" />
                Adding...
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5 mr-2" />
                Add to Collection
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
