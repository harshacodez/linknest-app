import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Collection } from "@/types/collection";
import {
  Folder,
  Edit,
  Trash2,
  FolderPlus,
  MoreHorizontal,
  ChevronDown,
  ExternalLink,
  Plus,
  Grid3X3,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Icon } from "@/viewer/icons-map";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { collectionService } from "@/services/collectionService";
import { motion } from "framer-motion";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";

interface NestedCollectionsProps {
  collections: Collection[];
  parentCollection: Collection;
  onCreateNestedCollection?: (parentId: string) => void;
  onEditCollection?: (collection: Collection) => void;
  onDeleteCollection?: (collectionId: string) => void;
}

export const NestedCollections: React.FC<NestedCollectionsProps> = ({
  collections,
  parentCollection,
  onCreateNestedCollection,
  onEditCollection,
  onDeleteCollection,
}) => {
  const navigate = useNavigate();
  const [isMorePopoverOpen, setIsMorePopoverOpen] = useState(false);


  // Filter to only get child collections of the current parent
  const childCollections = collections.filter(
    (collection) =>
      collection.is_nested && collection.parent === parentCollection.id
  );


  // Don't render anything if there are no nested collections
  if (childCollections.length === 0) {
    return null;
  }

  const handleNavigate = (collectionId: string) => {
    navigate(`/collections/${collectionId}`);
  };

  // Show more collections before displaying the "more" button
  // On mobile: 4 cards (2x2), tablet: 6 cards (2x3), desktop: 8 cards (2x4), large: 10 cards (2x5)
  const maxVisible = 8; // Show 8 collections before "more" button
  const visibleCollections = childCollections.slice(0, maxVisible);
  const hiddenCollections = childCollections.slice(maxVisible);
  const hasHiddenCollections = hiddenCollections.length > 0;

  return (
    <div className="pb-6">
      {/* Beautiful responsive grid layout */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 w-full">
        {/* Render visible collections */}
        {visibleCollections.map((collection, index) => (
          <CompactNestedCollectionCard
            key={collection.id}
            collection={collection}
            onNavigate={() => handleNavigate(collection.id)}
            onEdit={onEditCollection}
            onDelete={onDeleteCollection}
            index={index}
          />
        ))}

        {/* Enhanced "More" card integrated into the grid */}
        {hasHiddenCollections && (
          <Popover open={isMorePopoverOpen} onOpenChange={setIsMorePopoverOpen}>
            <PopoverTrigger asChild>
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.3,
                  delay: visibleCollections.length * 0.1,
                }}
                className="group relative rounded-lg border border-border/40 overflow-hidden transition-all duration-300 hover:shadow-lg hover:shadow-primary/10 hover:border-primary/40 hover:scale-[1.02] cursor-pointer bg-gradient-to-br from-muted/30 via-muted/20 to-background h-16"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsMorePopoverOpen(!isMorePopoverOpen);
                }}
              >
                {/* Enhanced content layout */}
                <div className="p-2 flex items-center gap-2 h-full relative z-10">
                  {/* Beautiful icon container */}
                  <div className="w-6 h-6 rounded-md bg-primary/10 flex items-center justify-center transition-all duration-300 group-hover:bg-primary/20 group-hover:scale-110 flex-shrink-0">
                    <Grid3X3 className="h-3 w-3 text-primary group-hover:text-primary transition-colors" />
                  </div>

                  {/* Enhanced text content */}
                  <div className="flex-1 min-w-0">
                    <h3 className="font-medium text-xs text-foreground group-hover:text-primary transition-colors mb-1">
                      View More
                    </h3>
                    <div className="flex items-center gap-1">
                      <Badge
                        variant="outline"
                        className="bg-primary/10 text-primary border-primary/30 text-xs font-normal h-4 px-1"
                      >
                        +{hiddenCollections.length} more
                      </Badge>
                    </div>
                  </div>

                  {/* Animated chevron */}
                  <ChevronDown
                    className={cn(
                      "h-4 w-4 text-muted-foreground transition-all duration-300 group-hover:text-primary flex-shrink-0",
                      isMorePopoverOpen && "rotate-180"
                    )}
                  />
                </div>

                {/* Enhanced color accent */}
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-primary/60 via-primary to-primary/60 transition-all duration-300 group-hover:h-1" />

                {/* Subtle shine effect on hover */}
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent transition-all duration-500 pointer-events-none group-hover:translate-x-full -translate-x-full" />
              </motion.div>
            </PopoverTrigger>
            <PopoverContent
              className="w-80 p-0 border-border/60 shadow-2xl bg-background/98 backdrop-blur-md"
              align="start"
              side="bottom"
              sideOffset={8}
              avoidCollisions={true}
              collisionPadding={20}
              onOpenAutoFocus={(e) => e.preventDefault()}
            >
              {/* Enhanced Header */}
              <div className="p-4 border-b border-border/20 bg-gradient-to-r from-muted/50 to-muted/30">
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-6 h-6 rounded-md bg-primary/10 flex items-center justify-center">
                    <Folder className="h-3 w-3 text-primary" />
                  </div>
                  <h4 className="font-semibold text-sm text-foreground">
                    All Nested Collections
                  </h4>
                </div>
                <p className="text-xs text-muted-foreground">
                  {childCollections.length} collection
                  {childCollections.length !== 1 ? "s" : ""} in "
                  {parentCollection.name}"
                </p>
              </div>

              {/* Enhanced Scrollable content */}
              <ScrollArea className="h-64 max-h-64" type="always">
                <div className="p-2 space-y-1">
                  {childCollections.map((collection, index) => (
                    <PopoverNestedCollectionItem
                      key={collection.id}
                      collection={collection}
                      onNavigate={() => {
                        handleNavigate(collection.id);
                        setIsMorePopoverOpen(false);
                      }}
                      onEdit={onEditCollection}
                      onDelete={onDeleteCollection}
                      index={index}
                    />
                  ))}
                </div>
              </ScrollArea>
            </PopoverContent>
          </Popover>
        )}
      </div>
    </div>
  );
};

// Enhanced compact card component for the main grid
interface CompactNestedCollectionCardProps {
  collection: Collection;
  onNavigate: () => void;
  onEdit?: (collection: Collection) => void;
  onDelete?: (collectionId: string) => void;
  index: number;
}

const CompactNestedCollectionCard: React.FC<
  CompactNestedCollectionCardProps
> = ({ collection, onNavigate, onEdit, onDelete, index }) => {
  const [itemCount, setItemCount] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  // Fetch the collection item count efficiently
  useEffect(() => {
    const fetchCollectionItemCount = async () => {
      // If we already have link_ids with items, use that count
      if (collection.link_ids && collection.link_ids.length > 0) {
        setItemCount(collection.link_ids.length);
        return;
      }

      // Otherwise fetch just the count from our optimized endpoint
      try {
        setIsLoading(true);
        const count = await collectionService.getCollectionLinkCount(
          collection.id
        );
        setItemCount(count);
      } catch (error) {
        setItemCount(0);
      } finally {
        setIsLoading(false);
      }
    };

    fetchCollectionItemCount();
  }, [collection.id, collection.link_ids]);

  const getCollectionIcon = (): JSX.Element => {
    const effectiveColor = collection.color || "#71717a";

    if (
      collection.icon &&
      typeof collection.icon === "string" &&
      collection.icon.trim() !== ""
    ) {
      return (
        <Icon
          name={collection.icon.trim()}
          className="h-4 w-4 flex-shrink-0"
          color={effectiveColor}
        />
      );
    }

    return <Folder className="h-4 w-4 flex-shrink-0" color={effectiveColor} />;
  };

  // Create a beautiful gradient background based on collection color
  const bgColor = collection.color
    ? `${collection.color}15` // 15% opacity version of the color
    : "rgba(59, 130, 246, 0.15)";

  const gradientBg = collection.color
    ? `linear-gradient(135deg, ${collection.color}08, ${collection.color}18)`
    : "linear-gradient(135deg, rgba(59, 130, 246, 0.08), rgba(59, 130, 246, 0.18))";

  const handleEditClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (onEdit) {
      onEdit(collection);
    }
  };

  const handleDeleteClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (
      onDelete &&
      confirm(`Are you sure you want to delete "${collection.name}"?`)
    ) {
      onDelete(collection.id);
    }
  };

  const handleCardClick = (e: React.MouseEvent) => {
    // Only navigate if we didn't click on a button
    const target = e.target as HTMLElement;
    if (target.closest("button")) {
      return;
    }

    onNavigate();
  };

  // Format the count text properly
  const getCountText = () => {
    if (isLoading) return "...";
    if (itemCount === null) return "0 links";
    if (itemCount === 0) return "0 links";
    if (itemCount === 1) return "1 link";
    return `${itemCount} links`;
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: index * 0.1 }}
      className="group relative rounded-lg border border-border/40 overflow-hidden transition-all duration-300 hover:shadow-lg hover:shadow-primary/5 hover:border-primary/30 hover:scale-[1.02] cursor-pointer bg-card h-16"
      style={{ background: gradientBg }}
      onClick={handleCardClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Card Content - Enhanced layout */}
      <div className="p-2 flex items-center gap-2 h-full relative z-10">
        {/* Enhanced Icon */}
        <div
          className="w-6 h-6 rounded-md flex items-center justify-center transition-all duration-300 flex-shrink-0"
          style={{
            backgroundColor: bgColor,
            color: collection.color || "#3b82f6",
            transform: isHovered ? "scale(1.1)" : "scale(1)",
          }}
        >
          <div className="scale-75">{getCollectionIcon()}</div>
        </div>

        {/* Enhanced Content */}
        <div className="flex-1 min-w-0">
          <h3 className="font-medium text-xs text-foreground truncate mb-1 group-hover:text-primary transition-colors">
            {collection.name}
          </h3>

          <div className="flex items-center gap-1">
            <Badge
              variant="outline"
              className="bg-background/90 backdrop-blur-sm text-xs font-normal h-4 border-border/50 px-1"
            >
              <span className="text-xs">{getCountText()}</span>
            </Badge>

            {/* Enhanced Auto collection indicator */}
            {collection.is_auto_collection && (
              <Badge
                variant="outline"
                className="bg-primary/15 text-primary border-primary/30 text-xs font-normal h-4 px-1"
              >
                Auto
              </Badge>
            )}
          </div>
        </div>
      </div>

      {/* Enhanced Action Buttons */}
      <div
        className={cn(
          "absolute top-1 right-1 flex items-center gap-0.5 transition-all duration-300 z-20",
          isHovered ? "opacity-100 scale-100" : "opacity-0 scale-95"
        )}
      >
        {onEdit && (
          <Button
            variant="ghost"
            size="icon"
            className="h-5 w-5 rounded bg-background/95 backdrop-blur-sm hover:bg-background text-muted-foreground hover:text-foreground shadow-sm border border-border/30 hover:border-border/60 transition-all"
            onClick={handleEditClick}
            title="Edit Collection"
          >
            <Edit className="h-2.5 w-2.5" />
          </Button>
        )}

        {onDelete && (
          <Button
            variant="ghost"
            size="icon"
            className="h-5 w-5 rounded bg-background/95 backdrop-blur-sm hover:bg-background text-destructive hover:text-destructive shadow-sm border border-border/30 hover:border-destructive/30 transition-all"
            onClick={handleDeleteClick}
            title="Delete Collection"
          >
            <Trash2 className="h-2.5 w-2.5" />
          </Button>
        )}
      </div>

      {/* Enhanced Color accent with gradient */}
      <div
        className="absolute bottom-0 left-0 right-0 h-0.5 transition-all duration-300"
        style={{
          background: collection.color
            ? `linear-gradient(90deg, ${collection.color}, ${collection.color}80)`
            : "linear-gradient(90deg, #3b82f6, #3b82f680)",
          opacity: isHovered ? 1 : 0.6,
          transform: isHovered ? "scaleY(2)" : "scaleY(1)",
        }}
      />

      {/* Subtle shine effect on hover */}
      <div
        className={cn(
          "absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent transition-all duration-500 pointer-events-none",
          isHovered ? "translate-x-full" : "-translate-x-full"
        )}
        style={{
          transform: isHovered ? "translateX(100%)" : "translateX(-100%)",
        }}
      />
    </motion.div>
  );
};

// Enhanced popover item component
interface PopoverNestedCollectionItemProps {
  collection: Collection;
  onNavigate: () => void;
  onEdit?: (collection: Collection) => void;
  onDelete?: (collectionId: string) => void;
  index: number;
}

const PopoverNestedCollectionItem: React.FC<
  PopoverNestedCollectionItemProps
> = ({ collection, onNavigate, onEdit, onDelete, index }) => {
  const [itemCount, setItemCount] = useState<number | null>(null);

  useEffect(() => {
    const fetchCount = async () => {
      if (collection.link_ids && collection.link_ids.length > 0) {
        setItemCount(collection.link_ids.length);
        return;
      }

      try {
        const count = await collectionService.getCollectionLinkCount(
          collection.id
        );
        setItemCount(count);
      } catch (error) {
        setItemCount(0);
      }
    };

    fetchCount();
  }, [collection.id, collection.link_ids]);

  const getCollectionIcon = (): JSX.Element => {
    const effectiveColor = collection.color || "#71717a";

    if (
      collection.icon &&
      typeof collection.icon === "string" &&
      collection.icon.trim() !== ""
    ) {
      return (
        <Icon
          name={collection.icon.trim()}
          className="h-4 w-4 flex-shrink-0"
          color={effectiveColor}
        />
      );
    }

    return <Folder className="h-4 w-4 flex-shrink-0" color={effectiveColor} />;
  };

  // Format the count text properly for popover items
  const getCountText = () => {
    if (itemCount === null) return "0 links";
    if (itemCount === 0) return "0 links";
    if (itemCount === 1) return "1 link";
    return `${itemCount} links`;
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.2, delay: index * 0.05 }}
      className="flex items-center gap-2 p-2 rounded-lg hover:bg-accent/50 cursor-pointer transition-all duration-200 group border border-transparent hover:border-border/30"
    >
      <div
        className="flex-shrink-0 p-1 rounded bg-secondary/50 group-hover:bg-secondary/80 transition-all duration-200"
        style={{
          backgroundColor: collection.color
            ? `${collection.color}20`
            : undefined,
        }}
      >
        <div className="scale-75">{getCollectionIcon()}</div>
      </div>

      <div className="flex-1 min-w-0" onClick={onNavigate}>
        <div className="flex items-center gap-1 mb-0.5">
          <span className="text-sm font-medium text-foreground group-hover:text-primary truncate transition-colors">
            {collection.name}
          </span>
          {collection.is_auto_collection && (
            <Badge
              variant="outline"
              className="bg-primary/10 text-primary border-primary/20 text-xs h-3 px-1 font-normal"
            >
              Auto
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-1">
          <span className="text-xs text-muted-foreground">
            {getCountText()}
          </span>
          {collection.description && (
            <>
              <span className="text-xs text-muted-foreground/50">•</span>
              <span className="text-xs text-muted-foreground truncate">
                {collection.description}
              </span>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-all duration-200">
        {onEdit && (
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 text-muted-foreground hover:text-foreground hover:bg-accent/80 transition-all"
            onClick={(e) => {
              e.stopPropagation();
              onEdit(collection);
            }}
            title="Edit Collection"
          >
            <Edit className="h-3 w-3" />
          </Button>
        )}

        {onDelete && (
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 text-destructive hover:text-destructive hover:bg-destructive/10 transition-all"
            onClick={(e) => {
              e.stopPropagation();
              if (
                confirm(`Are you sure you want to delete "${collection.name}"?`)
              ) {
                onDelete(collection.id);
              }
            }}
            title="Delete Collection"
          >
            <Trash2 className="h-3 w-3" />
          </Button>
        )}

        <ExternalLink className="h-3 w-3 text-muted-foreground/70 flex-shrink-0 ml-0.5" />
      </div>
    </motion.div>
  );
};
