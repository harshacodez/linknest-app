import React, { useState, useEffect, useMemo } from "react";
import { useLinksStore } from "@/stores/useLinksStore";
import { useCollectionsStore } from "@/stores/useCollectionsStore";
import { LinkCard } from "@/components/links/link-card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Pagination, PaginationInfo } from "@/components/ui/pagination";
import { Search, AlertTriangle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { linkService } from "@/services/linkService";
import { SavedItem } from "@/types";
import { LinkCardWithCollections } from "./link-card-with-collections";
import { LinkCardSkeleton } from "@/components/links/link-card-skeleton";

// List of social media domains to filter by
const SOCIAL_DOMAINS = [
  "youtube.com",
  "instagram.com",
  "facebook.com",
  "twitter.com",
  "x.com",
  "tiktok.com",
  "pinterest.com",
  "linkedin.com",
  "reddit.com",
  "discord.com",
];

export default function SocialView() {
  const {
    links,
    isLoading,
    pagination,
    setPage,
    setPageSize,
    fetchLinks,
    deleteLink,
    setSearchQuery,
    searchQuery,
    setSortOption,
    sortOption,
  } = useLinksStore();

  const {
    collections,
    addItemToCollection,
    removeItemFromCollection,
    fetchSidebarCollections,
  } = useCollectionsStore();

  const [socialLinks, setSocialLinks] = useState<SavedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [localSearchTerm, setLocalSearchTerm] = useState("");

  // Function to fetch social media links
  const fetchSocialLinks = async () => {
    setLoading(true);
    try {
      // Get pagination and sort parameters from the store
      const { page, pageSize } = pagination;
      const sortParams =
        sortOption === "newest"
          ? { sort_by: "created_at", sort_order: "desc" }
          : sortOption === "oldest"
          ? { sort_by: "created_at", sort_order: "asc" }
          : sortOption === "alphabetical"
          ? { sort_by: "title", sort_order: "asc" }
          : { sort_by: "title", sort_order: "desc" };

      // Call the API with the domain filter
      const response = await linkService.getLinks(page, pageSize, {
        search_query: searchQuery || undefined,
        domains: SOCIAL_DOMAINS,
        ...sortParams,
      });

      if (response && Array.isArray(response.items)) {
        // Convert API Link objects to SavedItems format
        const items = response.items.map((link) => ({
          id: link.id,
          url: link.url,
          title: link.title || "Untitled",
          description: link.description || "",
          timestamp: new Date(link.created_at).getTime(),
          tags: link.tags || [],
          type: "link",
          collectionIds: [],
          thumbnail: link.thumbnail || "",
          favicon: link.favicon || "",
          source: link.source || "social",
        }));

        setSocialLinks(items);

        // Update pagination in the store
        setPage(response.page);
        // Update total pages/items in the store directly
        useLinksStore.setState({
          pagination: {
            ...pagination,
            totalItems: response.total_count || 0,
            totalPages: Math.ceil((response.total_count || 0) / pageSize),
          },
        });
      }
    } catch (error) {
      toast.error("Failed to load social media links");
    } finally {
      setLoading(false);
    }
  };

  // Initial fetch of links when component mounts or pagination/filters change
  useEffect(() => {
    fetchSocialLinks();
  }, [pagination.page, pagination.pageSize, searchQuery, sortOption]);

  // Handle search input
  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setLocalSearchTerm(e.target.value);
  };

  // Apply search filter after a short delay
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(localSearchTerm);
    }, 300);
    return () => clearTimeout(timer);
  }, [localSearchTerm]);

  // Handle link deletion
  const handleLinkDeleted = async (id: string) => {
    try {
      await deleteLink(id);
      toast.success("Link deleted successfully");
      // Refresh the list
      fetchSocialLinks();
    } catch (error) {
      toast.error("Failed to delete link");
    }
  };

  // Handle adding a link to a collection
  const handleAddToCollection = async (
    linkId: string,
    collectionId: string
  ) => {
    try {
      await addItemToCollection(linkId, collectionId);
      toast.success("Added to collection");
      // Refresh collections to update UI
      fetchSidebarCollections();
    } catch (error) {
      toast.error("Failed to add to collection");
    }
  };

  // Handle removing a link from a collection
  const handleRemoveFromCollection = async (
    linkId: string,
    collectionId: string
  ) => {
    try {
      await removeItemFromCollection(linkId, collectionId);
      toast.success("Removed from collection");
      // Refresh collections to update UI
      fetchSidebarCollections();
    } catch (error) {
      toast.error("Failed to remove from collection");
    }
  };

  return (
    <div className="links-view container px-4 py-6">
      <h1 className="text-2xl font-bold mb-4">Social Media Links</h1>

      <div className="flex flex-col md:flex-row md:items-center gap-4 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Search social media links..."
            value={localSearchTerm}
            onChange={handleSearchChange}
            className="pl-10"
          />
        </div>

        <div className="flex items-center gap-2">
          <Select
            value={sortOption}
            onValueChange={(value) => setSortOption(value as any)}
          >
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">Newest First</SelectItem>
              <SelectItem value="oldest">Oldest First</SelectItem>
              <SelectItem value="alphabetical">A to Z</SelectItem>
              <SelectItem value="reverseAlphabetical">Z to A</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Content area */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-4">
          {Array.from({ length: 6 }).map((_, index) => (
            <LinkCardSkeleton key={index} />
          ))}
        </div>
      ) : socialLinks.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <AlertTriangle className="h-12 w-12 text-yellow-500 mb-4" />
          <h3 className="text-xl font-semibold mb-2">
            No social media links found
          </h3>
          <p className="text-muted-foreground mb-6">
            Try different search terms or save some links from social media
            platforms.
          </p>
        </div>
      ) : (
        <AnimatePresence>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-4">
            {socialLinks.map((link) => (
              <motion.div
                key={link.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.2 }}
              >
                <LinkCardWithCollections
                  link={link}
                  collections={collections}
                  onDelete={handleLinkDeleted}
                  onAddToCollection={handleAddToCollection}
                  onRemoveFromCollection={handleRemoveFromCollection}
                />
              </motion.div>
            ))}
          </div>
        </AnimatePresence>
      )}

      {/* Pagination */}
      {!loading && socialLinks.length > 0 && (
        <div className="flex flex-col md:flex-row items-center justify-between gap-4 mt-8">
          <div className="flex items-center gap-2">
            <label className="text-sm text-muted-foreground">
              Items per page:
            </label>
            <Select
              value={pagination.pageSize.toString()}
              onValueChange={(value) => setPageSize(parseInt(value))}
            >
              <SelectTrigger className="w-[80px]">
                <SelectValue placeholder={pagination.pageSize.toString()} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="10">10</SelectItem>
                <SelectItem value="20">20</SelectItem>
                <SelectItem value="50">50</SelectItem>
                <SelectItem value="100">100</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            totalItems={pagination.totalItems}
            perPage={pagination.pageSize}
            onPageChange={setPage}
            className="mt-4 md:mt-0"
          />
        </div>
      )}
    </div>
  );
}
