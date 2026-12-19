import React, { useEffect, useMemo, useState, useRef } from "react";
import {
  CollectionState,
  useCollectionsStore,
} from "@/stores/useCollectionsStore";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Pencil, Trash2, Globe } from "lucide-react";
import { Link } from "react-router-dom";
import { Icon } from "@/viewer/icons-map";
import { SimpleTooltip } from "@/components/ui/tooltip";
import { Badge } from "@/components/ui/badge";
import { collectionService } from "@/services/collectionService";

interface CollectionItemProps {
  collection: CollectionState;
  isActive: boolean;
  onEdit?: () => void;
  onDelete?: () => void;
  collapsed?: boolean;
  isDefault?: boolean;
  onClick?: () => void;
}

export function CollectionItem({
  collection,
  isActive,
  onEdit,
  onDelete,
  collapsed = false,
  isDefault = false,
  onClick,
}: CollectionItemProps) {
  // State for item count (only use existing data, no fetching)
  const [itemCount, setItemCount] = useState<number | null>(null);

  // Access the collections store to check public status
  const checkCollectionPublicStatus = useCollectionsStore(
    (state) => state.checkCollectionPublicStatus
  );

  // Only use existing itemIds, never fetch counts
  useEffect(() => {
    // If collection has itemIds, use that count
    if (collection.itemIds && collection.itemIds.length > 0) {
      setItemCount(collection.itemIds.length);
    } else if (isDefault) {
      // For default collections without counts, show 0
      setItemCount(0);
    } else {
      // For other collections without counts, show nothing
      setItemCount(null);
    }
  }, [collection.itemIds, isDefault]);

  // Get the appropriate route path
  const getRoutePath = () => {
    if (isDefault) {
      if (collection.id === "all") return "/";
      if (collection.id === "links") return "/links";
      if (collection.id === "screenshots") return "/screenshots";
      return "/";
    }
    return `/collections/${collection.id}`;
  };

  const safeIconName = useMemo(() => {
    return collection && typeof collection.icon === "string" && collection.icon
      ? collection.icon
      : "folder";
  }, [collection?.icon]);

  // Check if this is a nested collection or has nested children
  const isNested = collection.is_nested;
  const hasNestedChildren =
    collection.child_collections && collection.child_collections.length > 0;

  // Create the button component
  const buttonComponent = (
    <div className="w-full">
      <Button
        variant="ghost"
        size="sm"
        className={cn(
          "w-full flex items-center justify-between gap-1.5 py-2 px-3 rounded-lg text-sm transition-all duration-200 ease-in-out font-medium",
          isActive
            ? "bg-primary text-primary-foreground"
            : "bg-card/50 hover:bg-card text-foreground",
          collapsed ? "w-10 px-2 justify-center" : "w-full",
          isNested && "text-xs ml-2" // Keep nested styling simple
        )}
        onClick={onClick}
      >
        <div className="flex items-center gap-2 min-w-0">
          <div
            className={cn(
              "flex items-center justify-center",
              collapsed && "mx-auto"
            )}
          >
            <Icon
              name={safeIconName}
              className={cn(
                "flex-shrink-0",
                collapsed ? "h-3.5 w-3.5" : "h-4 w-4"
              )}
            />
          </div>
          {!collapsed && (
            <div className="flex items-center gap-2 min-w-0">
              <span className="truncate font-medium">{collection.name}</span>
              {/* Simple item count badge */}
              {itemCount !== null && itemCount > 0 && (
                <span className="text-xs px-1.5 py-0.5 rounded bg-accent/20 text-accent-foreground font-medium">
                  {itemCount}
                </span>
              )}
              {/* Simple nested indicator */}
              {hasNestedChildren && (
                <span className="text-xs px-1 py-0.5 rounded bg-secondary/20 text-secondary-foreground font-medium">
                  +{collection.child_collections?.length || 0}
                </span>
              )}
            </div>
          )}
        </div>

        {!collapsed && !isDefault && (
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
            {onEdit && (
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 rounded hover:bg-primary/10 transition-colors"
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit();
                }}
              >
                <Pencil className="h-3.5 w-3.5 text-muted-foreground hover:text-primary transition-colors" />
              </Button>
            )}
            {onDelete && (
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 rounded hover:bg-destructive/10 transition-colors"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete();
                }}
              >
                <Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive transition-colors" />
              </Button>
            )}
          </div>
        )}
      </Button>
    </div>
  );

  return (
    <motion.div className="flex items-center group">
      {collapsed ? (
        <SimpleTooltip
          content={
            <div>
              <div className="flex items-center gap-1">
                {collection.name}
                {itemCount !== null && itemCount > 0 && (
                  <span className="ml-1 text-xs opacity-80">({itemCount})</span>
                )}
              </div>
            </div>
          }
          side="right"
          sideOffset={10}
          delayDuration={0}
          contentClassName="bg-card text-card-foreground shadow-md border border-border"
        >
          {buttonComponent}
        </SimpleTooltip>
      ) : (
        buttonComponent
      )}
    </motion.div>
  );
}
