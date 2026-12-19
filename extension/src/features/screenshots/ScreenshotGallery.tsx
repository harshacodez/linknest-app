import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ImageOff, Search, ChevronDown, Camera, Filter } from "lucide-react";
import { ScrollArea } from "../../components/ui/scroll-area";
import { Input } from "../../components/ui/input";
import { Button } from "../../components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../../components/ui/dropdown-menu";
import ScreenshotCard from "./ScreenshotCard";
import { getAllScreenshots, deleteScreenshot, Screenshot } from "./index";
import { toast } from "sonner";

// Define the component
export function ScreenshotGallery() {
  const [screenshots, setScreenshots] = useState<Screenshot[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [sortOption, setSortOption] = useState<"newest" | "oldest">("newest");
  const [viewOption, setViewOption] = useState<"grid" | "masonry">("grid");

  // Fetch screenshots on mount
  useEffect(() => {
    const fetchScreenshots = async () => {
      setIsLoading(true);
      try {
        // Fetch screenshots using the simplified model
        const screenshotData = await getAllScreenshots();
        setScreenshots(screenshotData);
      } catch (error) {
        toast.error("Failed to load screenshots");
        setScreenshots([]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchScreenshots();
  }, []);

  const handleDeleteScreenshot = async (id: string) => {
    try {
      // Delete using the simplified function
      const success = await deleteScreenshot(id);

      // Update local state
      if (success) {
        setScreenshots((prev) => prev.filter((s) => s.id !== id));
        toast.success("Screenshot deleted");
      } else {
        throw new Error("Failed to delete screenshot");
      }
    } catch (error) {
      toast.error("Failed to delete screenshot");
    }
  };

  // Filter by search term with broader match on description and URL
  const filteredScreenshots = screenshots.filter((screenshot) => {
    const searchLower = searchTerm.toLowerCase();
    return (
      screenshot.title?.toLowerCase().includes(searchLower) ||
      screenshot.url?.toLowerCase().includes(searchLower) ||
      screenshot.description?.toLowerCase().includes(searchLower)
    );
  });

  // Sort by timestamp
  const sortedScreenshots = [...filteredScreenshots].sort((a, b) => {
    if (sortOption === "newest") {
      return b.timestamp - a.timestamp;
    } else {
      return a.timestamp - b.timestamp;
    }
  });

  return (
    <div className="flex flex-col h-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search screenshots..."
            className="pl-8"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="flex items-center gap-3">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="flex gap-1 items-center"
              >
                <Filter className="h-3.5 w-3.5 mr-1" />
                View
                <ChevronDown className="h-3.5 w-3.5 ml-1 opacity-70" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onClick={() => setViewOption("grid")}
                className={viewOption === "grid" ? "bg-muted/60" : ""}
              >
                Grid View
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => setViewOption("masonry")}
                className={viewOption === "masonry" ? "bg-muted/60" : ""}
              >
                Masonry View
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="flex gap-1 items-center"
              >
                <ChevronDown className="h-3.5 w-3.5 mr-1" />
                {sortOption === "newest" ? "Newest first" : "Oldest first"}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onClick={() => setSortOption("newest")}
                className={sortOption === "newest" ? "bg-muted/60" : ""}
              >
                Newest first
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => setSortOption("oldest")}
                className={sortOption === "oldest" ? "bg-muted/60" : ""}
              >
                Oldest first
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            variant="default"
            size="sm"
            className="flex items-center"
            onClick={() =>
              chrome.runtime.sendMessage({ action: "captureScreenshot" })
            }
          >
            <Camera className="h-3.5 w-3.5 mr-1.5" />
            Capture
          </Button>
        </div>
      </div>

      <div className="text-sm text-muted-foreground mb-4">
        {!isLoading && (
          <div className="flex items-center justify-between">
            <span className="font-medium">
              {filteredScreenshots.length}
              {filteredScreenshots.length === 1
                ? " screenshot"
                : " screenshots"}{" "}
              found
            </span>
          </div>
        )}
      </div>

      <ScrollArea className="flex-1">
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 gap-6 place-items-center">
            {Array(6)
              .fill(0)
              .map((_, i) => (
                <div
                  key={i}
                  className="bg-card rounded-lg animate-pulse border border-border/50 w-[350px]"
                >
                  <div className="aspect-video bg-muted/60 w-full rounded-t-lg"></div>
                  <div className="p-4 space-y-3">
                    <div className="h-4 bg-muted/60 rounded w-3/4"></div>
                    <div className="h-3 bg-muted/40 rounded w-1/2"></div>
                    <div className="h-12 bg-muted/30 rounded w-full"></div>
                  </div>
                </div>
              ))}
          </div>
        ) : sortedScreenshots.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <ImageOff className="h-12 w-12 text-muted-foreground mb-4" />
            <h2 className="text-xl font-medium mb-2">No screenshots found</h2>
            <p className="text-muted-foreground mb-6 max-w-md">
              {searchTerm
                ? "Try adjusting your search term."
                : "Capture screenshots to see them here. You can take screenshots of websites while browsing using the extension."}
            </p>
            <Button
              onClick={() =>
                chrome.runtime.sendMessage({ action: "captureScreenshot" })
              }
              className="flex items-center"
            >
              <Camera className="h-4 w-4 mr-2" />
              Capture New Screenshot
            </Button>
          </div>
        ) : (
          <div className="link-grid">
            <AnimatePresence initial={false}>
              {sortedScreenshots.map((screenshot) => (
                <motion.div
                  key={screenshot.id}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.2 }}
                  className="w-full max-w-full"
                  layout
                >
                  <ScreenshotCard
                    screenshot={screenshot}
                    onDelete={handleDeleteScreenshot}
                  />
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </ScrollArea>
    </div>
  );
}
