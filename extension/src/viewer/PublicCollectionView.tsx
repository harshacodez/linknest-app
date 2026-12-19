import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import {
  useCollectionsStore,
  CollectionState,
} from "@/stores/useCollectionsStore";
import { SavedItem } from "@/types";
import { LinkCard } from "@/components/links/link-card";
import { Icon } from "@/viewer/icons-map";
import { Folder, Globe, Link as LinkIcon, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toasts } from "@/lib/toast-unified";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { linksToSavedItems } from "@/lib/link-adapters";
import { linkService } from "@/services/linkService";
import { useLinksStore } from "@/stores/useLinksStore";
import ScreenshotCard from "@/features/screenshots/ScreenshotCard";

export default function PublicCollectionView() {
  const { collectionId } = useParams<{ collectionId: string }>();
  const [isInitialLoad, setIsInitialLoad] = useState(true);

  const {
    links,
    isLoading,
    error,
    pagination,
    searchQuery,
    sortOption,
    setPage,
    setPageSize,
    setSearchQuery,
    setSortOption,
    fetchLinksByCollection,
  } = useLinksStore();

  const { collections, fetchPublicCollection } = useCollectionsStore();
  const currentCollection = collections.find((c) => c.id === collectionId);

  // Load public collection data only on initial mount or when collection ID changes
  useEffect(() => {
    const loadPublicCollection = async () => {
      if (!collectionId) return;

      try {
        if (isInitialLoad) {
          await fetchPublicCollection(collectionId);
          setIsInitialLoad(false);
        }

        // Fetch links filtered by collection ID and other parameters
        await fetchLinksByCollection(collectionId);
      } catch (error) {
      }
    };

    loadPublicCollection();
  }, [
    collectionId,
    fetchPublicCollection,
    fetchLinksByCollection,
    isInitialLoad,
  ]);

  const filteredLinks = links.filter(
    (link) =>
      (link.title?.toLowerCase() || "").includes(searchQuery.toLowerCase()) ||
      (link.url?.toLowerCase() || "").includes(searchQuery.toLowerCase()) ||
      (link.description?.toLowerCase() || "").includes(
        searchQuery.toLowerCase()
      )
  );

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-900">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-slate-50"></div>
      </div>
    );
  }

  if (error || !currentCollection) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center text-center p-4 bg-slate-900 text-slate-50">
        <Folder className="h-16 w-16 text-destructive mb-4" />
        <h1 className="text-2xl font-semibold mb-2">Collection Not Found</h1>
        <p className="text-slate-400">
          {error || "This collection may be private or does not exist."}
        </p>
        <Button
          onClick={() => (window.location.href = "/")}
          className="mt-6 bg-primary hover:bg-primary/90 text-primary-foreground"
        >
          Go to Homepage
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-slate-900 to-slate-800 text-slate-50">
      <header className="py-6 px-4 sm:px-6 lg:px-8 border-b border-slate-700 bg-slate-800/50 backdrop-blur-md sticky top-0 z-10">
        <div className="max-w-5xl mx-auto">
          <div className="flex items-start sm:items-center gap-4 mb-2 flex-col sm:flex-row">
            <div
              className={cn(
                "p-3 rounded-lg flex-shrink-0",
                currentCollection.color
                  ? `bg-${currentCollection.color}-500/10`
                  : "bg-primary/10"
              )}
            >
              <Icon
                name={currentCollection.icon || "folder"}
                className={cn(
                  "h-10 w-10",
                  currentCollection.color
                    ? `text-${currentCollection.color}-400`
                    : "text-primary"
                )}
              />
            </div>
            <div className="flex-grow">
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight break-words">
                {currentCollection.name}
              </h1>
              {currentCollection.description && (
                <p className="text-sm text-slate-400 mt-1.5 max-w-2xl break-words">
                  {currentCollection.description}
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 text-sm text-green-400 mt-2 sm:mt-0">
            <Globe className="h-4 w-4" />
            <span>Publicly shared collection</span>
          </div>
        </div>
      </header>

      <div className="py-4 px-4 sm:px-6 lg:px-8 sticky top-[calc(6rem+1px)] sm:top-[calc(6.5rem+1px)] z-20 bg-slate-800/80 backdrop-blur-md">
        <div className="max-w-5xl mx-auto">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-500" />
            <Input
              type="search"
              placeholder={`Search in "${currentCollection.name}"...`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 h-11 rounded-lg bg-slate-700/60 border-slate-600 placeholder-slate-400 focus:ring-primary/50 focus:border-primary/50 text-base"
            />
          </div>
        </div>
      </div>

      <main className="flex-1 py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto">
          {filteredLinks.length > 0 ? (
            <motion.div
              layout
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 gap-x-6 gap-y-8"
            >
              {filteredLinks.map((link) => (
                <motion.div
                  layout
                  key={link.id}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.3, ease: "easeOut" }}
                >
                  {link.is_screenshot ? (
                    <ScreenshotCard
                      screenshot={{
                        ...link,
                        piclink: link.piclink || "",
                        is_screenshot: true,
                      }}
                      onDelete={() => {}} // No-op for public view
                      collections={[]}
                      linkCollections={[]}
                      onAddToCollection={() => {}} // No-op for public view
                      onRemoveFromCollection={() => {}} // No-op for public view
                      isPublicView={true}
                    />
                  ) : (
                    <LinkCard
                      link={link}
                      collections={[]}
                      linkCollections={[]}
                      isPublicView={true}
                      onDelete={() => {}} // No-op for public view
                      onAddToCollection={() => {}} // No-op for public view
                      onRemoveFromCollection={() => {}} // No-op for public view
                    />
                  )}
                </motion.div>
              ))}
            </motion.div>
          ) : (
            <div className="text-center py-16">
              <Folder className="h-16 w-16 text-slate-600 mb-4 mx-auto" />
              <h2 className="text-2xl font-semibold text-slate-300">
                This collection is empty
              </h2>
              <p className="text-slate-400 mt-2">
                {searchQuery
                  ? "No links match your search."
                  : "There are no items in this public collection yet."}
              </p>
            </div>
          )}
        </div>
      </main>

      <footer className="py-8 text-center text-sm text-slate-500 border-t border-slate-700">
        <p>Shared via LinkNest</p>
        <a
          href="https://linknest.io"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-primary transition-colors"
        >
          linknest.io
        </a>
      </footer>
    </div>
  );
}
