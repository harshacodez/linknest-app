import { useState, useEffect } from "react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import {
  Calendar,
  Edit2,
  Trash2,
  Check,
  X,
  Camera,
  Image,
  Download,
  ExternalLink as ExternalLinkIcon,
  FolderPlus,
  Maximize,
  Bookmark,
  BookmarkPlus,
  Search,
  Folder,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Pencil,
} from "lucide-react";
import { ExternalLink } from "@/components/ui/external-link";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Lightbox } from "@/components/ui/lightbox";
import { Screenshot } from "./index";
import { toast } from "sonner";
import { CollectionState } from "@/stores/useCollectionsStore";
import { ScrollArea } from "@/components/ui/scroll-area";
import { debugCollection, debugRenders } from "@/utils/debugUtils";
import { SimpleTooltip } from "@/components/ui/tooltip";
import { motion } from "framer-motion";
import { CollectionBadges } from "@/components/ui/collection-badges";
import { Collection } from "@/types/collection";
import { collectionService } from "@/services/collectionService";
import { linkService } from "@/services/linkService";

interface ScreenshotCardProps {
  screenshot: Screenshot;
  onDelete: (id: string) => void;
  collections?: CollectionState[];
  linkCollections?: string[];
  onAddToCollection?: (linkId: string, collectionId: string) => void;
  onRemoveFromCollection?: (linkId: string, collectionId: string) => void;
  isPublicView?: boolean;
  isInCollectionView?: boolean; // Whether this is in a collection view (shows "Remove" instead of "Delete")
}

const ITEMS_PER_PAGE = 8;

export default function ScreenshotCard({
  screenshot,
  onDelete,
  collections = [],
  linkCollections = [],
  onAddToCollection,
  onRemoveFromCollection,
  isPublicView = false,
  isInCollectionView = false,
}: ScreenshotCardProps) {
  // State for UI management and lightbox functionality
  const [imageError, setImageError] = useState(false);
  const [isFullScreenOpen, setIsFullScreenOpen] = useState(false);
  const [isImageLoading, setIsImageLoading] = useState(true);
  const [isThumbnailLoading, setIsThumbnailLoading] = useState(true);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [notes, setNotes] = useState(screenshot.description || "");
  const [collectionsDialogOpen, setCollectionsDialogOpen] = useState(false);
  const [localCollections, setLocalCollections] = useState<string[]>(
    linkCollections || []
  );
  const [isHovering, setIsHovering] = useState(false);
  const [thumbnailError, setThumbnailError] = useState(false);

  // NEW: State for the enhanced manage collections dialog with backend fetching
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
  const [editedTitle, setEditedTitle] = useState(screenshot.title || "");
  const [isSavingTitle, setIsSavingTitle] = useState(false);
  const [localTitle, setLocalTitle] = useState(screenshot.title || "");

  // Update local title when prop changes
  useEffect(() => {
    setLocalTitle(screenshot.title || "");
    setEditedTitle(screenshot.title || "");
  }, [screenshot.title]);

  // Listen for title updates from this or other components
  useEffect(() => {
    const handleLinkUpdate = (event: CustomEvent) => {
      if (
        event.detail?.linkId === screenshot.id &&
        event.detail?.newTitle !== undefined
      ) {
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
  }, [screenshot.id]);

  // Update localCollections when linkCollections prop changes
  useEffect(() => {
    // CRITICAL FIX: Always trust the collectionIds from the API response
    if (screenshot.collectionIds && Array.isArray(screenshot.collectionIds)) {
      setLocalCollections(screenshot.collectionIds);
    } else if (linkCollections && linkCollections.length > 0) {
      setLocalCollections(linkCollections);
    } else {
      // No collections assigned - clear badges
      setLocalCollections([]);
    }
  }, [
    linkCollections,
    screenshot.id,
    screenshot.title,
    screenshot.collectionIds,
  ]);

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

  // Initialize selectedCollections when dialog opens
  useEffect(() => {
    if (collectionsDialogOpen) {
      setSelectedCollections([...localCollections]);
      setSearchTerm("");
    }
  }, [collectionsDialogOpen, localCollections]);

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

  // Image source comes from piclink in the simplified screenshot model
  const imageSource = screenshot.piclink || "";

  // Extract domain for display
  const domain = screenshot.url
    ? new URL(screenshot.url).hostname.replace("www.", "")
    : "";

  // Format title
  const displayTitle = localTitle
    ? localTitle.length > 100
      ? `${localTitle.substring(0, 100)}...`
      : localTitle
    : "Untitled Screenshot";

  // Format timestamp
  const formattedTime = screenshot.timestamp
    ? format(new Date(screenshot.timestamp), "MMM d, yyyy")
    : "";

  const handleSaveNotes = () => {
    // Update the notes in the links store
    if (screenshot.description !== notes) {
      try {
        import("../../stores/useLinksStore").then(({ useLinksStore }) => {
          const linksStore = useLinksStore.getState();

          // Update the link description - ensure ID is a string
          linksStore.updateLink(
            String(screenshot.id), // Convert to string regardless of type
            {
              description: notes,
            }
          );

          // Show success toast
          toast.success("Notes updated successfully");
        });
      } catch (error) {
        toast.error("Failed to update notes");
      }
      setIsEditing(false);
    } else {
      setIsEditing(false);
    }
  };

  const handleDelete = () => {
    onDelete(screenshot.id);
    setIsDeleteDialogOpen(false);
  };

  const handleToggleCollection = async (
    collectionId: string,
    isInCollection: boolean
  ) => {
    if (!onAddToCollection || !onRemoveFromCollection) return;

    try {
      // Track UI state updates for debug
      debugRenders("ScreenshotCard.handleToggleCollection", {
        screenshot: screenshot.id,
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
        await onRemoveFromCollection(screenshot.id, collectionId);
        debugCollection.logStoreUpdate("REMOVE", true, {
          source: "ScreenshotCard.handleToggleCollection",
          screenshotId: screenshot.id,
          collectionId,
        });
      } else {
        await onAddToCollection(screenshot.id, collectionId);
        debugCollection.logStoreUpdate("ADD", true, {
          source: "ScreenshotCard.handleToggleCollection",
          screenshotId: screenshot.id,
          collectionId,
        });
      }

      toast.success(
        isInCollection ? "Removed from collection" : "Added to collection"
      );
    } catch (error) {
      // Revert the optimistic UI update on error
      setLocalCollections(linkCollections || []);

      toast.error("Failed to update collection");
    }
  };

  const handleDownload = async () => {
    if (!imageSource) {
      toast.error("No image available to download");
      return;
    }

    try {
      // Create a filename based on the title or timestamp
      const filename = `screenshot-${
        screenshot.title
          ? screenshot.title
              .toLowerCase()
              .replace(/[^a-z0-9]/gi, "-")
              .substring(0, 30)
          : "untitled"
      }-${new Date(screenshot.timestamp).toISOString().split("T")[0]}.webp`;

      // Fetch the image
      const response = await fetch(imageSource);
      if (!response.ok) {
        throw new Error(`Failed to download image: ${response.status}`);
      }

      // Convert to blob and create download link
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);

      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast.success("Screenshot downloaded");
    } catch (error) {
      toast.error("Failed to download screenshot");
    }
  };

  const handleOpenLink = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (screenshot.url) {
      window.open(screenshot.url, "_blank");
    }
  };

  // Function to handle lightbox opening with animation
  const handleOpenLightbox = (e: React.MouseEvent) => {
    e.stopPropagation();

    // Add a subtle scale animation before opening the lightbox
    const card = e.currentTarget.closest(".card");
    if (card instanceof HTMLElement) {
      card.style.transition = "transform 0.2s ease-out";
      card.style.transform = "scale(0.98)";

      setTimeout(() => {
        card.style.transform = "scale(1)";
        setTimeout(() => {
          setIsFullScreenOpen(true);
        }, 100);
      }, 150);
    } else {
      setIsFullScreenOpen(true);
    }
  };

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
      await linkService.updateLink(screenshot.id, {
        title: editedTitle.trim(),
      });
      setLocalTitle(editedTitle.trim()); // Update local state immediately
      setIsEditingTitle(false);
      toast.success("Title updated successfully");

      // Trigger a refresh by dispatching a custom event
      window.dispatchEvent(
        new CustomEvent("linkUpdated", {
          detail: { linkId: screenshot.id, newTitle: editedTitle.trim() },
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
          "relative overflow-hidden transition-all w-full duration-200 border-border/40 group hover:border-border bg-card/95 card cursor-pointer",
          isHovering && "ring-1 ring-primary"
        )}
        onMouseEnter={() => setIsHovering(true)}
        onMouseLeave={() => setIsHovering(false)}
        onClick={handleOpenLightbox}
      >
        <div className="px-3">
          {/* Header Section */}
          <div className="flex items-center gap-3 mb-4 pt-3">
            {/* Screenshot Thumbnail in place of Favicon */}
            <div className="flex-shrink-0 w-8 h-8 rounded-full overflow-hidden bg-muted flex items-center justify-center">
              {imageSource && !thumbnailError ? (
                <img
                  src={imageSource}
                  alt=""
                  className="w-full h-full object-cover"
                  onLoad={() => setIsThumbnailLoading(false)}
                  onError={() => {
                    setThumbnailError(true);
                  }}
                />
              ) : (
                <Camera className="h-4 w-4 text-primary/70" />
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
                <Camera className="h-3 w-3 mr-1 text-primary/70 flex-shrink-0" />
                {domain && <span className="truncate">{domain}</span>}
                {domain && formattedTime && (
                  <span className="mx-1.5 text-muted-foreground/50">•</span>
                )}
                {formattedTime && (
                  <span className="truncate flex-shrink-0">
                    {formattedTime}
                  </span>
                )}
              </div>
            </div>

            {/* Action Buttons */}
            {!isPublicView && (
              <div className="flex items-center gap-0.5 ml-auto flex-shrink-0">
                <SimpleTooltip content="View Screenshot">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 p-0"
                    onClick={handleOpenLightbox}
                  >
                    <Maximize className="h-3.5 w-3.5" />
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
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsDeleteDialogOpen(true);
                  }}
                  title={
                    isInCollectionView ? "Remove from Collection" : "Delete"
                  }
                >
                  <Trash2 className="h-3.5 w-3.5 transition-transform duration-200 hover:rotate-12" />
                </Button>
              </div>
            )}
          </div>

          {/* Collection Badges - Enhanced with better debugging */}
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

      {/* Lightbox for Screenshot Viewing */}
      <Lightbox
        open={isFullScreenOpen}
        onOpenChange={setIsFullScreenOpen}
        imageUrl={imageSource}
        title={screenshot.title || "Screenshot"}
        domain={domain}
        onDownload={handleDownload}
        onVisitOriginalPage={
          screenshot.url
            ? () => window.open(screenshot.url, "_blank")
            : undefined
        }
      />

      {/* Delete Confirmation Dialog */}
      <AlertDialog
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {isInCollectionView
                ? "Remove from Collection"
                : "Delete Screenshot"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {isInCollectionView
                ? "Are you sure you want to remove this screenshot from the collection? The screenshot will remain in your account."
                : "Are you sure you want to delete this screenshot? This action cannot be undone."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isInCollectionView ? "Remove" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* 🎨 AMAZING NEW MANAGE COLLECTIONS DIALOG */}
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
              Add or remove this screenshot from your collections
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
                      ? "Create your first collection to organize your screenshots."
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
                          screenshot.id,
                          collectionId
                        );
                      }

                      // Remove from collections using direct service calls
                      for (const collectionId of toRemove) {
                        await collectionLinkService.removeLinkFromCollection(
                          screenshot.id,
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
                              screenshotId: screenshot.id,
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
