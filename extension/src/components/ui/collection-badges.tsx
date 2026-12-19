import React, { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Bookmark,
  ChevronDown,
  Folder,
  ExternalLink,
  MoreHorizontal,
} from "lucide-react";
import { CollectionState } from "@/stores/useCollectionsStore";
import { useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";

interface CollectionBadgesProps {
  collections: CollectionState[];
  collectionIds: string[];
  maxVisible?: number;
  size?: "sm" | "md" | "lg";
  variant?: "default" | "compact";
  showNavigateIcon?: boolean;
  className?: string;
}

export function CollectionBadges({
  collections,
  collectionIds,
  maxVisible = 2,
  size = "md",
  variant = "default",
  showNavigateIcon = true,
  className,
}: CollectionBadgesProps) {
  const navigate = useNavigate();
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);

  // Filter collections that match the provided IDs
  const filteredCollections = collections.filter((c) =>
    collectionIds.includes(c.id)
  );

  // Don't render anything if no collections
  if (filteredCollections.length === 0) {
    return null;
  }

  // Collections to show directly
  const visibleCollections = filteredCollections.slice(0, maxVisible);
  const hiddenCollections = filteredCollections.slice(maxVisible);
  const hasHiddenCollections = hiddenCollections.length > 0;

  const handleCollectionClick = (collectionId: string) => {
    navigate(`/collections/${collectionId}`);
  };

  const getBadgeClasses = () => {
    const baseClasses =
      "inline-flex items-center rounded-full border transition-all duration-200 font-medium select-none";

    switch (size) {
      case "sm":
        return cn(baseClasses, "text-xs py-0.5 px-2 h-5 gap-1");
      case "md":
        return cn(baseClasses, "text-xs py-1 px-2.5 h-6 gap-1");
      case "lg":
        return cn(baseClasses, "text-sm py-1.5 px-3 h-7 gap-1.5");
      default:
        return cn(baseClasses, "text-xs py-1 px-2.5 h-6 gap-1");
    }
  };

  const getIconSize = () => {
    switch (size) {
      case "sm":
        return "h-2.5 w-2.5";
      case "md":
        return "h-3 w-3";
      case "lg":
        return "h-3.5 w-3.5";
      default:
        return "h-3 w-3";
    }
  };

  const getMoreBadgeClasses = () => {
    const baseClasses =
      "inline-flex items-center rounded-full border transition-all duration-200 font-medium select-none";

    switch (size) {
      case "sm":
        return cn(baseClasses, "text-xs py-0.5 px-2 h-5 gap-0.5");
      case "md":
        return cn(baseClasses, "text-xs py-1 px-2 h-6 gap-0.5");
      case "lg":
        return cn(baseClasses, "text-sm py-1.5 px-2.5 h-7 gap-1");
      default:
        return cn(baseClasses, "text-xs py-1 px-2 h-6 gap-0.5");
    }
  };

  // Determine if we should use horizontal scrolling for many visible collections
  const shouldUseScrolling = visibleCollections.length > 3;

  return (
    <div className={cn("flex items-center", className)}>
      {/* Collections container with optional scrolling */}
      <div
        className={cn(
          "flex gap-1.5",
          shouldUseScrolling &&
            "overflow-x-auto scrollbar-hide collection-badges-scroll max-w-[280px]",
          shouldUseScrolling && "pb-1" // Add padding for scrollbar space
        )}
      >
        {visibleCollections.map((collection) => (
          <div
            key={collection.id}
            className={cn(
              getBadgeClasses(),
              "border-border/40 bg-secondary/50 hover:bg-secondary/80 hover:border-border/60 cursor-pointer group",
              "transition-colors duration-200",
              variant === "compact" && "border-border/30 bg-secondary/30"
            )}
            onClick={(e) => {
              e.stopPropagation();
              handleCollectionClick(collection.id);
            }}
          >
            <Bookmark
              className={cn(
                getIconSize(),
                "text-muted-foreground/70 group-hover:text-muted-foreground"
              )}
            />
            <span className="truncate max-w-[100px] text-muted-foreground group-hover:text-foreground">
              {collection.name || "Unnamed"}
            </span>
            {showNavigateIcon && (
              <ExternalLink
                className={cn(
                  getIconSize(),
                  "opacity-0 group-hover:opacity-60 transition-opacity text-muted-foreground"
                )}
              />
            )}
          </div>
        ))}
      </div>

      {/* "More" badge with enhanced popover */}
      {hasHiddenCollections && (
        <div className="ml-1">
          <Popover open={isPopoverOpen} onOpenChange={setIsPopoverOpen}>
            <PopoverTrigger asChild>
              <div
                className={cn(
                  getMoreBadgeClasses(),
                  "border-border/40 bg-accent/50 hover:bg-accent/80 hover:border-border/60 cursor-pointer",
                  "transition-colors duration-200 text-muted-foreground hover:text-foreground"
                )}
                onClick={(e) => {
                  e.stopPropagation();
                  setIsPopoverOpen(!isPopoverOpen);
                }}
              >
                <span className="font-semibold">
                  +{hiddenCollections.length}
                </span>
                <ChevronDown
                  className={cn(
                    getIconSize(),
                    "transition-transform duration-200",
                    isPopoverOpen && "rotate-180"
                  )}
                />
              </div>
            </PopoverTrigger>
            <PopoverContent
              className="w-80 p-0 border-border/60 shadow-xl bg-background/95 backdrop-blur-sm"
              align="start"
              side="bottom"
              sideOffset={8}
              avoidCollisions={true}
              collisionPadding={20}
              onOpenAutoFocus={(e) => e.preventDefault()}
            >
              {/* Header */}
              <div className="p-4 border-b border-border/20 bg-muted/30">
                <h4 className="font-semibold text-sm text-foreground">
                  All Collections
                </h4>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {filteredCollections.length} collection
                  {filteredCollections.length !== 1 ? "s" : ""} total
                </p>
              </div>

              {/* Scrollable content with fixed height */}
              <ScrollArea className="h-80" type="always">
                <div className="p-2 space-y-1">
                  {filteredCollections.map((collection) => (
                    <div
                      key={collection.id}
                      className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-accent/50 cursor-pointer transition-colors duration-200 group border border-transparent hover:border-border/30"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCollectionClick(collection.id);
                        setIsPopoverOpen(false);
                      }}
                    >
                      <div className="flex-shrink-0 p-1.5 rounded-md bg-secondary/50 group-hover:bg-secondary/80 transition-colors">
                        <Folder className="h-3.5 w-3.5 text-muted-foreground group-hover:text-foreground" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <span className="text-sm font-medium text-foreground group-hover:text-primary truncate block">
                          {collection.name || "Unnamed Collection"}
                        </span>
                        {collection.description && (
                          <p className="text-xs text-muted-foreground truncate mt-0.5">
                            {collection.description}
                          </p>
                        )}
                      </div>
                      <ExternalLink className="h-3.5 w-3.5 opacity-0 group-hover:opacity-60 transition-opacity text-muted-foreground flex-shrink-0" />
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </PopoverContent>
          </Popover>
        </div>
      )}
    </div>
  );
}

// Compact version for tight spaces
export function CompactCollectionBadges({
  collections,
  collectionIds,
  className,
}: {
  collections: CollectionState[];
  collectionIds: string[];
  className?: string;
}) {
  return (
    <CollectionBadges
      collections={collections}
      collectionIds={collectionIds}
      maxVisible={1}
      size="sm"
      variant="compact"
      showNavigateIcon={false}
      className={className}
    />
  );
}

// Enhanced version with more features
export function EnhancedCollectionBadges({
  collections,
  collectionIds,
  maxVisible = 3,
  className,
}: {
  collections: CollectionState[];
  collectionIds: string[];
  maxVisible?: number;
  className?: string;
}) {
  return (
    <CollectionBadges
      collections={collections}
      collectionIds={collectionIds}
      maxVisible={maxVisible}
      size="lg"
      variant="default"
      showNavigateIcon={true}
      className={className}
    />
  );
}
