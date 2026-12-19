import React, { useState, useMemo, useEffect } from "react";
import { SavedItem } from "@/types";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { CollectionState } from "@/stores/useCollectionsStore";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Lightbox } from "@/components/ui/lightbox";
import { Card } from "@/components/ui/card";
import {
  MoreVertical,
  ExternalLink as ExternalLinkIcon,
  Trash2,
  Edit,
  Plus,
  Bookmark,
  FolderPlus,
  X,
  Star,
  CalendarDays,
  Copy,
  Share2,
  ImageIcon,
  Download,
  Globe,
  Camera,
  Instagram,
  Youtube,
  Check,
  Maximize,
  BookmarkPlus,
  Search,
  Folder,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Pencil,
} from "lucide-react";
import { ExternalLink } from "@/components/ui/external-link";
import {
  YouTubePlayer,
  isYouTubeUrl,
  extractYouTubeVideoId,
} from "@/components/youtube/youtube-player";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { SimpleTooltip } from "@/components/ui/tooltip";
import { debugCollection, debugRenders } from "@/utils/debugUtils";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { CollectionBadges } from "@/components/ui/collection-badges";
import { Collection } from "@/types/collection";
import { collectionService } from "@/services/collectionService";
import { linkService } from "@/services/linkService";

interface LinkCardProps {
  link: SavedItem;
  collections: CollectionState[];
  linkCollections: string[]; // IDs of collections this link belongs to
  onDelete: (id: string) => void;
  onAddToCollection: (linkId: string, collectionId: string) => void;
  onRemoveFromCollection: (linkId: string, collectionId: string) => void;
  isPublicView?: boolean; // Added to control UI for public read-only views
  isInCollectionView?: boolean; // Whether this is in a collection view (shows "Remove" instead of "Delete")
}

const ITEMS_PER_PAGE = 8;

export function LinkCard({
  link,
  collections,
  linkCollections,
  onDelete,
  onAddToCollection,
  onRemoveFromCollection,
  isPublicView = false, // Default to false if not provided
  isInCollectionView = false, // Default to false if not provided
}: LinkCardProps) {
  const { id, url, title, favicon, timestamp } = link;

  // State for dialogs and UI interactions
  const [collectionsDialogOpen, setCollectionsDialogOpen] = useState(false);
  const [screenshotPreviewOpen, setScreenshotPreviewOpen] = useState(false);
  const [isHovering, setIsHovering] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [isImageLoading, setIsImageLoading] = useState(true);
  const [localCollections, setLocalCollections] = useState<string[]>(
    linkCollections || []
  );
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCollections, setSelectedCollections] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoadingCollections, setIsLoadingCollections] = useState(false);
  const [backendCollections, setBackendCollections] = useState<Collection[]>(
    []
  );
  const [currentPage, setCurrentPage] = useState(1);
  const [collectionsError, setCollectionsError] = useState<string | null>(null);
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState(searchTerm);

  // Title editing state
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editedTitle, setEditedTitle] = useState(title || "");
  const [isSavingTitle, setIsSavingTitle] = useState(false);
  const [localTitle, setLocalTitle] = useState(title || "");

  // Special link types
  const isYouTube = isYouTubeUrl(url);
  const youtubeVideoId = isYouTube ? extractYouTubeVideoId(url) : null;
  const isScreenshot = Boolean(link.is_screenshot);
  const screenshotUrl = link.piclink;

  // Extract domain and format title
  const domain = useMemo(() => {
    try {
      return new URL(url).hostname.replace("www.", "");
    } catch (error) {
      return "unknown-domain";
    }
  }, [url]);

  const isInstagram = domain === "instagram.com";
  const displayTitle = useMemo(() => {
    if (!localTitle) return isScreenshot ? "Untitled Screenshot" : "Untitled";
    return localTitle.length > 100
      ? `${localTitle.substring(0, 100)}...`
      : localTitle;
  }, [localTitle, isScreenshot]);

  // Format timestamp
  const formattedTime = useMemo(() => {
    const date = link.created_at
      ? new Date(link.created_at)
      : timestamp
      ? new Date(timestamp)
      : new Date();
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMinutes = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMinutes / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMinutes < 1) return "less than a minute ago";
    if (diffMinutes < 60)
      return `${diffMinutes} ${diffMinutes === 1 ? "minute" : "minutes"} ago`;
    if (diffHours < 24)
      return `${diffHours} ${diffHours === 1 ? "hour" : "hours"} ago`;
    if (diffDays < 7)
      return `${diffDays} ${diffDays === 1 ? "day" : "days"} ago`;

    return format(date, "MMM d, yyyy 'at' h:mm a");
  }, [link.created_at, timestamp]);

  // Update the useEffect to properly handle linkCollections updates
  useEffect(() => {
    // CRITICAL FIX: Always update local collections when prop changes
    // This ensures the UI reflects the latest backend state
    setLocalCollections(linkCollections || []);
  }, [linkCollections, id, link.id, link.title]);

  // CRITICAL FIX: Use collectionIds array instead of deprecated collection_id field
  useEffect(() => {
    // Use the collectionIds array from the backend response
    if (link.collectionIds && Array.isArray(link.collectionIds)) {
      setLocalCollections(link.collectionIds);
    } else if (linkCollections && linkCollections.length > 0) {
      // Fallback to linkCollections prop if collectionIds is not available
      setLocalCollections(linkCollections);
    } else {
      // No collections assigned - CRITICAL: Always clear badges for empty arrays
      setLocalCollections([]);
    }
  }, [link.collectionIds, linkCollections, link.id, id]);

  // CRITICAL FIX: Listen for collection update events to force refresh
  useEffect(() => {
    const handleCollectionUpdate = (event: CustomEvent) => {
      if (event.detail?.linkId === link.id) {
        // Force update local collections from the event
        if (
          event.detail.collections &&
          Array.isArray(event.detail.collections)
        ) {
          setLocalCollections(event.detail.collections);
        }
      }
    };

    window.addEventListener(
      "linknest:collections-updated",
      handleCollectionUpdate as EventListener
    );

    return () => {
      window.removeEventListener(
        "linknest:collections-updated",
        handleCollectionUpdate as EventListener
      );
    };
  }, [link.id, id]);

  // Initialize selectedCollections when dialog opens
  useEffect(() => {
    if (collectionsDialogOpen) {
      setSelectedCollections([...localCollections]);
      setSearchTerm("");
    }
  }, [collectionsDialogOpen, localCollections]);

  // Update local title when prop changes
  useEffect(() => {
    setLocalTitle(title || "");
    setEditedTitle(title || "");
  }, [title]);

  // Listen for title updates from this or other components
  useEffect(() => {
    const handleLinkUpdate = (event: CustomEvent) => {
      if (event.detail?.linkId === id && event.detail?.newTitle !== undefined) {
        setLocalTitle(event.detail.newTitle);
        setEditedTitle(event.detail.newTitle);
      }
    };

    window.addEventListener("linkUpdated", handleLinkUpdate as EventListener);

    return () => {
      window.removeEventListener(
        "linkUpdated",
        handleLinkUpdate as EventListener
      );
    };
  }, [id]);

  // Event handlers
  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    onDelete(id);
  };

  const handleOpenLink = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    window.open(url, "_blank");
  };

  const handleViewScreenshot = (e: React.MouseEvent) => {
    e.stopPropagation();
    setScreenshotPreviewOpen(true);
  };

  const handleToggleCollection = async (
    collectionId: string,
    isInCollection: boolean
  ) => {
    if (!onAddToCollection || !onRemoveFromCollection) return;

    try {
      // Track UI state updates for debug
      debugRenders("LinkCard.handleToggleCollection", {
        link: link.id,
        collection: collectionId,
        isInCollection,
      });

      // Create a temporary optimistic UI update
      setLocalCollections((prev) => {
        if (isInCollection) {
          return prev.filter((id) => id !== collectionId);
        } else {
          return [...prev, collectionId];
        }
      });

      // Perform the actual API operation
      if (isInCollection) {
        await onRemoveFromCollection(link.id, collectionId);
        debugCollection.logStoreUpdate("REMOVE", true, {
          source: "LinkCard.handleToggleCollection",
          linkId: link.id,
          collectionId,
        });
      } else {
        await onAddToCollection(link.id, collectionId);
        debugCollection.logStoreUpdate("ADD", true, {
          source: "LinkCard.handleToggleCollection",
          linkId: link.id,
          collectionId,
        });
      }

      toast.success(
        isInCollection ? `Removed from collection` : `Added to collection`
      );
    } catch (error) {
      // Revert the optimistic UI update on error
      setLocalCollections(linkCollections || []);

      toast.error("Failed to update collection");
    }
  };

  const handleDownloadScreenshot = async (e: React.MouseEvent) => {
    e.stopPropagation();

    if (!screenshotUrl) {
      return;
    }

    try {
      const filename = `screenshot_${
        title
          ? title
              .replace(/[^a-z0-9]/gi, "_")
              .toLowerCase()
              .substring(0, 30)
          : "untitled"
      }_${new Date().toISOString().split("T")[0]}.webp`;

      const response = await fetch(screenshotUrl);
      if (!response.ok)
        throw new Error(`Failed to download image: ${response.status}`);

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {}
  };

  // Make sure we log collection data for debugging

  // Debounce search term
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Fetch collections from backend when dialog opens
  useEffect(() => {
    if (collectionsDialogOpen) {
      fetchCollectionsFromBackend();
      setSelectedCollections([...localCollections]); // Initialize with current collections
    }
  }, [collectionsDialogOpen, localCollections]);

  // Search collections when debounced search term changes
  useEffect(() => {
    if (collectionsDialogOpen) {
      setCurrentPage(1); // Reset to first page when searching
      fetchCollectionsFromBackend();
    }
  }, [debouncedSearchTerm, collectionsDialogOpen]);

  // Fetch collections from backend including nested ones
  const fetchCollectionsFromBackend = async () => {
    setIsLoadingCollections(true);
    setCollectionsError(null);
    try {
      if (debouncedSearchTerm.trim() === "") {
        // Fetch all collections including nested ones
        const collectionsData =
          await collectionService.getAllCollectionsWithNested();
        setBackendCollections(collectionsData);
      } else {
        // Search collections
        const results = await collectionService.searchCollections(
          debouncedSearchTerm
        );
        setBackendCollections(results.collections);
      }
    } catch (err) {
      const errorMessage =
        err instanceof Error
          ? err.message
          : "Failed to load collections. Please try again.";
      setCollectionsError(errorMessage);
      setBackendCollections([]);
    } finally {
      setIsLoadingCollections(false);
    }
  };

  // Paginate collections
  const paginatedCollections = backendCollections.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const totalPages = Math.ceil(backendCollections.length / ITEMS_PER_PAGE);

  // Handle pagination
  const goToPage = (page: number) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
    }
  };

  // Reset dialog state when closing
  useEffect(() => {
    if (!collectionsDialogOpen) {
      setSearchTerm("");
      setDebouncedSearchTerm("");
      setCurrentPage(1);
      setBackendCollections([]);
      setCollectionsError(null);
      setSelectedCollections([]);
    }
  }, [collectionsDialogOpen]);

  // Title editing functions
  const handleStartEditingTitle = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsEditingTitle(true);
    setEditedTitle(localTitle || "");
  };

  const handleSaveTitle = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (editedTitle.trim() === localTitle?.trim()) {
      setIsEditingTitle(false);
      return;
    }

    setIsSavingTitle(true);
    try {
      await linkService.updateLink(id, { title: editedTitle.trim() });
      setLocalTitle(editedTitle.trim()); // Update local state immediately
      setIsEditingTitle(false);
      toast.success("Title updated successfully");

      // Trigger a refresh by dispatching a custom event
      window.dispatchEvent(
        new CustomEvent("linkUpdated", {
          detail: { linkId: id, newTitle: editedTitle.trim() },
        })
      );
    } catch (error) {
      toast.error("Failed to update title");
      setEditedTitle(localTitle || "");
    } finally {
      setIsSavingTitle(false);
    }
  };

  const handleCancelEditingTitle = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsEditingTitle(false);
    setEditedTitle(localTitle || "");
  };

  const handleTitleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleSaveTitle(e as any);
    } else if (e.key === "Escape") {
      e.preventDefault();
      handleCancelEditingTitle(e as any);
    }
  };

  return (
    <>
      <Card
        className={cn(
          "relative overflow-hidden transition-all w-full duration-200 border-border/40 group hover:border-border",
          isHovering && "ring-1 ring-primary",
          isScreenshot && "bg-card/95"
        )}
        onMouseEnter={() => setIsHovering(true)}
        onMouseLeave={() => setIsHovering(false)}
      >
        <div className="px-3">
          {/* Link Header - More compact */}
          <div className="flex items-center gap-3 mb-4 pt-3">
            {/* Favicon or Screenshot Icon */}
            <div className="flex-shrink-0 w-8 h-8 rounded-full overflow-hidden bg-muted flex items-center justify-center">
              {isScreenshot ? (
                <ImageIcon className="h-4 w-4 text-primary/70" />
              ) : favicon ? (
                <img
                  src={favicon}
                  alt=""
                  className="w-full h-full object-contain"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = "none";
                    e.currentTarget.parentElement!.innerHTML = domain
                      .substring(0, 1)
                      .toUpperCase();
                  }}
                />
              ) : (
                <span className="text-sm font-semibold">
                  {domain.substring(0, 1).toUpperCase()}
                </span>
              )}
            </div>

            {/* Title and URL */}
            <div className="flex-grow min-w-0">
              {isEditingTitle ? (
                <div className="flex items-center gap-2 mb-0.5">
                  <Input
                    value={editedTitle}
                    onChange={(e) => setEditedTitle(e.target.value)}
                    onKeyDown={handleTitleKeyDown}
                    className="h-7 text-sm font-medium border-2 border-primary/60 focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/20 focus-visible:ring-offset-0"
                    autoFocus
                    onClick={(e) => e.stopPropagation()}
                  />
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 w-6 p-0 text-green-600 hover:text-green-700 hover:bg-green-50"
                      onClick={handleSaveTitle}
                      disabled={isSavingTitle}
                    >
                      {isSavingTitle ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Check className="h-3 w-3" />
                      )}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 w-6 p-0 text-red-600 hover:text-red-700 hover:bg-red-50"
                      onClick={handleCancelEditingTitle}
                      disabled={isSavingTitle}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2 mb-0.5">
                  <h3 className="font-medium text-sm line-clamp-1 flex-1">
                    {displayTitle}
                  </h3>
                  {!isPublicView && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 w-6 p-0 opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-primary"
                      onClick={handleStartEditingTitle}
                    >
                      <Pencil className="h-3 w-3" />
                    </Button>
                  )}
                </div>
              )}
              <div className="flex items-center text-xs text-muted-foreground">
                {isScreenshot && (
                  <Camera className="h-3 w-3 mr-1 text-primary/70 flex-shrink-0" />
                )}
                {isYouTube && (
                  <Youtube className="h-3 w-3 mr-1 text-red-500 flex-shrink-0" />
                )}
                {isInstagram && (
                  <Instagram className="h-3 w-3 mr-1 text-pink-500 flex-shrink-0" />
                )}
                <span className="truncate">{domain}</span>
                <span className="mx-1.5 text-muted-foreground/50">•</span>
                <span className="truncate flex-shrink-0">{formattedTime}</span>
              </div>
            </div>

            {/* Action buttons - Conditionally render based on isPublicView */}
            {!isPublicView && (
              <div className="flex items-center gap-0.5 ml-auto flex-shrink-0">
                {isScreenshot && screenshotUrl && (
                  <SimpleTooltip content="Download">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDownloadScreenshot(e);
                      }}
                    >
                      <Download className="h-3.5 w-3.5" />
                    </Button>
                  </SimpleTooltip>
                )}

                {isScreenshot && screenshotUrl && (
                  <SimpleTooltip content="View Screenshot">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0"
                      onClick={(e) => {
                        e.stopPropagation();
                        setScreenshotPreviewOpen(true);
                      }}
                    >
                      <Maximize className="h-3.5 w-3.5" />
                    </Button>
                  </SimpleTooltip>
                )}

                <SimpleTooltip content="Open Link">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 p-0"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpenLink(e);
                    }}
                  >
                    <ExternalLinkIcon className="h-3.5 w-3.5" />
                  </Button>
                </SimpleTooltip>

                <SimpleTooltip content="Add to Collection">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 p-0"
                    onClick={(e) => {
                      e.stopPropagation();
                      setCollectionsDialogOpen(true);
                    }}
                  >
                    <FolderPlus className="h-3.5 w-3.5" />
                  </Button>
                </SimpleTooltip>

                <Button
                  variant="ghost"
                  size="sm"
                  className={cn(
                    "h-7 w-7 p-0 transition-all duration-200 hover:scale-110 active:scale-95",
                    isInCollectionView
                      ? "text-amber-600 hover:text-amber-700 hover:bg-amber-100 dark:text-amber-400 dark:hover:text-amber-300 dark:hover:bg-amber-950/30"
                      : "text-destructive hover:text-destructive hover:bg-red-100 dark:hover:bg-red-950/30"
                  )}
                  onClick={handleDelete}
                  title={
                    isInCollectionView ? "Remove from Collection" : "Delete"
                  }
                >
                  <Trash2 className="h-3.5 w-3.5 transition-transform duration-200 hover:rotate-12" />
                </Button>
              </div>
            )}
            {/* If isPublicView is true, only show Open Link button if desired, or none */}
            {isPublicView && (
              <div className="flex items-center gap-0.5 ml-auto flex-shrink-0">
                <SimpleTooltip content="Open Link">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 p-0"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpenLink(e);
                    }}
                  >
                    <ExternalLinkIcon className="h-3.5 w-3.5" />
                  </Button>
                </SimpleTooltip>
              </div>
            )}
          </div>

          {/* Screenshot Preview */}
          {isScreenshot && screenshotUrl && !imageError && (
            <div className="mb-3 rounded-md overflow-hidden bg-muted/40 aspect-video relative group">
              {isImageLoading && (
                <div className="absolute inset-0 flex items-center justify-center bg-muted/60 z-10">
                  <div className="h-8 w-8 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
                </div>
              )}
              <img
                src={screenshotUrl}
                alt={title || "Screenshot"}
                className={cn(
                  "w-full h-full object-cover transition-opacity duration-300",
                  isImageLoading ? "opacity-0" : "opacity-100"
                )}
                loading="lazy"
                onLoad={() => setIsImageLoading(false)}
                onError={() => {
                  setIsImageLoading(false);
                  setImageError(true);
                }}
              />
              {!isImageLoading && (
                <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <Button
                    variant="outline"
                    size="sm"
                    className="bg-black/50 border-white/20 hover:bg-black/70 text-white h-7 text-xs"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleViewScreenshot(e);
                    }}
                  >
                    <Maximize className="h-3.5 w-3.5 mr-1" />
                    View Full
                  </Button>
                </div>
              )}
            </div>
          )}
          {isScreenshot && imageError && (
            <div className="mb-3 rounded-md overflow-hidden bg-muted/30 aspect-video flex flex-col items-center justify-center text-muted-foreground">
              <ImageIcon className="h-10 w-10 mb-2 opacity-50" />
              <span className="text-xs">Screenshot unavailable</span>
            </div>
          )}

          {/* Collection Badges - Enhanced with new component */}
          {!isPublicView && (
            <div className="mt-1 mb-3">
              <CollectionBadges
                collections={collections}
                collectionIds={localCollections}
                maxVisible={2}
                size="md"
                className="flex-wrap"
              />
            </div>
          )}
        </div>
      </Card>

      {/* Screenshot Lightbox */}
      <Lightbox
        open={screenshotPreviewOpen}
        onOpenChange={setScreenshotPreviewOpen}
        imageUrl={screenshotUrl || ""}
        title={displayTitle}
        domain={domain}
        onDownload={() => {
          if (screenshotUrl) {
            // Simplified implementation that doesn't require event parameter
            const filename = `screenshot_${
              title
                ? title
                    .replace(/[^a-z0-9]/gi, "_")
                    .toLowerCase()
                    .substring(0, 30)
                : "untitled"
            }_${new Date().toISOString().split("T")[0]}.webp`;
            fetch(screenshotUrl)
              .then((response) => {
                if (!response.ok)
                  throw new Error(
                    `Failed to download image: ${response.status}`
                  );
                return response.blob();
              })
              .then((blob) => {
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = filename;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
              })
              .catch((error) => {});
          }
        }}
        onVisitOriginalPage={() => window.open(url, "_blank")}
      />

      {/* Collections Dialog */}
      <Dialog
        open={collectionsDialogOpen}
        onOpenChange={setCollectionsDialogOpen}
      >
        <DialogContent className="w-full max-w-xs p-0 bg-background border-border/60 shadow-xl">
          <DialogHeader className="px-4 py-3 border-b border-border/20">
            <DialogTitle className="flex items-center gap-2 text-lg font-semibold">
              <BookmarkPlus className="h-5 w-5 text-primary" />
              Manage Collections
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              Add or remove this link from your collections
            </DialogDescription>
          </DialogHeader>

          {/* Search Area */}
          <div className="px-4 py-3 border-b border-border/20">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/70" />
              <Input
                placeholder="Search collections..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 h-9 border-border/40"
                autoFocus
              />
              {searchTerm && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7 p-0"
                  onClick={() => setSearchTerm("")}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          </div>

          {/* Content Area */}
          <ScrollArea className="max-h-[300px]">
            <div className="px-4 py-3">
              {isLoadingCollections ? (
                <div className="flex flex-col items-center justify-center py-16">
                  <Loader2 className="h-8 w-8 animate-spin text-primary mb-3" />
                  <p className="text-sm font-medium text-muted-foreground">
                    Loading collections...
                  </p>
                </div>
              ) : collectionsError ? (
                <div className="flex flex-col items-center justify-center py-8">
                  <FolderPlus className="h-8 w-8 text-muted-foreground/60 mb-3" />
                  <p className="text-sm text-red-500 mb-2">
                    {collectionsError}
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={fetchCollectionsFromBackend}
                  >
                    Retry
                  </Button>
                </div>
              ) : paginatedCollections.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8">
                  <FolderPlus className="h-8 w-8 text-muted-foreground/60 mb-3" />
                  <h3 className="font-medium mb-1">
                    {backendCollections.length === 0
                      ? "No collections found"
                      : "No collections match your search"}
                  </h3>
                  <p className="text-sm text-muted-foreground text-center">
                    {backendCollections.length === 0
                      ? "Create your first collection to organize your links."
                      : "Try a different search term."}
                  </p>
                </div>
              ) : (
                <>
                  <div className="space-y-2">
                    {paginatedCollections.map((collection) => {
                      const isSelected = selectedCollections.includes(
                        collection.id
                      );

                      return (
                        <motion.div
                          key={collection.id}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.2 }}
                          className={cn(
                            "flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-all hover:bg-muted/50",
                            isSelected
                              ? "border-primary bg-primary/5"
                              : "border-border/40"
                          )}
                          onClick={() => {
                            setSelectedCollections((prev) =>
                              prev.includes(collection.id)
                                ? prev.filter((id) => id !== collection.id)
                                : [...prev, collection.id]
                            );
                          }}
                        >
                          {/* Checkbox */}
                          <div
                            className={cn(
                              "w-4 h-4 rounded border-2 flex items-center justify-center transition-all",
                              isSelected
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-border/60"
                            )}
                          >
                            {isSelected && <Check className="h-3 w-3" />}
                          </div>

                          {/* Collection Info */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <Folder className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                              <span className="font-medium text-sm truncate">
                                {collection.name || "Unnamed Collection"}
                              </span>
                              {collection.is_nested && (
                                <Badge variant="secondary" className="text-xs">
                                  Nested
                                </Badge>
                              )}
                            </div>
                            {collection.description && (
                              <p className="text-xs text-muted-foreground line-clamp-1">
                                {collection.description}
                              </p>
                            )}
                          </div>

                          {/* Collection Color */}
                          <div
                            className="w-3 h-3 rounded-full flex-shrink-0"
                            style={{
                              backgroundColor: collection.color || "#3b82f6",
                            }}
                          />
                        </motion.div>
                      );
                    })}
                  </div>

                  {/* Pagination */}
                  {totalPages > 1 && (
                    <div className="flex items-center justify-between py-4 border-t border-border/20 mt-4">
                      <div className="text-sm text-muted-foreground">
                        Showing {(currentPage - 1) * ITEMS_PER_PAGE + 1} to{" "}
                        {Math.min(
                          currentPage * ITEMS_PER_PAGE,
                          backendCollections.length
                        )}{" "}
                        of {backendCollections.length} collections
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
                          {Array.from(
                            { length: totalPages },
                            (_, i) => i + 1
                          ).map((page) => (
                            <Button
                              key={page}
                              variant={
                                currentPage === page ? "default" : "ghost"
                              }
                              size="sm"
                              onClick={() => goToPage(page)}
                              className="h-8 w-8 p-0 text-xs"
                            >
                              {page}
                            </Button>
                          ))}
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
              )}
            </div>
          </ScrollArea>

          {/* Footer */}
          <DialogFooter className="px-4 py-3 border-t border-border/20">
            <div className="flex items-center justify-between w-full">
              <div className="text-xs text-muted-foreground">
                {selectedCollections.length > 0 && (
                  <span>
                    {selectedCollections.length} collection
                    {selectedCollections.length !== 1 ? "s" : ""} selected
                  </span>
                )}
              </div>

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCollectionsDialogOpen(false)}
                  disabled={isSaving}
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  onClick={async () => {
                    setIsSaving(true);
                    try {
                      // Find collections to add and remove
                      const toAdd = selectedCollections.filter(
                        (id) => !localCollections.includes(id)
                      );
                      const toRemove = localCollections.filter(
                        (id) => !selectedCollections.includes(id)
                      );

                      // CRITICAL FIX: Use collectionLinkService directly like AddLinksDialog
                      const { collectionLinkService } = await import(
                        "@/services/collectionLinkService"
                      );

                      // Add to collections using direct service calls
                      for (const collectionId of toAdd) {
                        await collectionLinkService.addLinkToCollection(
                          link.id,
                          collectionId
                        );
                      }

                      // Remove from collections using direct service calls
                      for (const collectionId of toRemove) {
                        await collectionLinkService.removeLinkFromCollection(
                          link.id,
                          collectionId
                        );
                      }

                      // Update local state immediately
                      setLocalCollections([...selectedCollections]);

                      toast.success("Collections updated successfully");
                      setCollectionsDialogOpen(false);

                      // Force parent component to refresh
                      setTimeout(() => {
                        window.dispatchEvent(
                          new CustomEvent("linknest:collections-updated", {
                            detail: {
                              linkId: link.id,
                              collections: selectedCollections,
                            },
                          })
                        );
                      }, 100);
                    } catch (error) {
                      toast.error("Failed to update collections");
                    } finally {
                      setIsSaving(false);
                    }
                  }}
                  disabled={isSaving}
                  className="gap-1"
                >
                  {isSaving ? (
                    <>
                      <div className="h-3 w-3 border border-current border-t-transparent rounded-full animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Check className="h-3 w-3" />
                      Save Changes
                    </>
                  )}
                </Button>
              </div>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
