import React, { useMemo } from "react";
import { SavedItem } from "@/types";
import { CollectionState } from "@/stores/useCollectionsStore";
import { LinkCard } from "@/components/links/link-card";

export interface LinkCardWithCollectionsProps {
  link: SavedItem;
  collections: CollectionState[];
  onDelete: (id: string) => Promise<void>;
  onAddToCollection: (linkId: string, collectionId: string) => Promise<void>;
  onRemoveFromCollection: (
    linkId: string,
    collectionId: string
  ) => Promise<void>;
}

export const LinkCardWithCollections: React.FC<
  LinkCardWithCollectionsProps
> = ({
  link,
  collections,
  onDelete,
  onAddToCollection,
  onRemoveFromCollection,
}) => {
  // Extract collection IDs that contain this link
  const linkCollectionIds = useMemo(() => {

    // First try to use link.collectionIds directly if it exists and has values
    if (link.collectionIds && link.collectionIds.length > 0) {
      return link.collectionIds;
    }

    // Fall back to filtering from collections
    const collectionIds = collections
      .filter(
        (collection) =>
          collection.itemIds && collection.itemIds.includes(link.id)
      )
      .map((collection) => collection.id);

    return collectionIds;
  }, [collections, link.id, link.collectionIds]);

  return (
    <LinkCard
      link={link}
      collections={collections}
      linkCollections={linkCollectionIds}
      onDelete={onDelete}
      onAddToCollection={onAddToCollection}
      onRemoveFromCollection={onRemoveFromCollection}
    />
  );
};
