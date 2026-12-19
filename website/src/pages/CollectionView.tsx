import { BACKEND_URL } from "@/constants";
import { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Folder,
  Search,
  ExternalLink,
  Maximize,
  Globe,
  Camera,
  Download,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { motion } from "framer-motion";
import { Lightbox } from "@/components/ui/lightbox";
import { Badge } from "@/components/ui/badge";

// Define interfaces for our types
interface Link {
  id: string;
  url: string;
  title: string;
  description: string | null;
  image_url: string | null;
  favicon_url: string | null;
  created_at: string;
  updated_at: string;
  is_screenshot: boolean;
}

interface Collection {
  id: string;
  name: string;
  description: string | null;
  color: string | null;
  icon: string | null;
  item_count: number;
  is_public: boolean;
  links: Link[];
  page: number;
  page_size: number;
  total_links: number;
  total_pages: number;
  owner_username: string;
}

export default function CollectionView() {
  const { collectionId } = useParams<{ collectionId: string }>();
  const navigate = useNavigate();
  const [collection, setCollection] = useState<Collection | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Update pagination related state
  const [currentPage, setCurrentPage] = useState(1);
  const [hasMorePages, setHasMorePages] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [links, setLinks] = useState<Link[]>([]);

  const [searchQuery, setSearchQuery] = useState("");

  // Add a ref for the infinite scroll observer
  const observerRef = useRef<IntersectionObserver | null>(null);
  const loadMoreRef = useRef<HTMLDivElement>(null);

  // States for link UI
  const [lightboxStates, setLightboxStates] = useState<{
    [key: string]: boolean;
  }>({});
  const [imageLoadingStates, setImageLoadingStates] = useState<{
    [key: string]: boolean;
  }>({});
  const [imageErrorStates, setImageErrorStates] = useState<{
    [key: string]: boolean;
  }>({});

  // Modify fetchCollection to accumulate links instead of replacing them
  const fetchCollection = async (
    pageNumber = 1,
    search = "",
    reset = false
  ) => {
    if (!collectionId) return;

    if (pageNumber === 1) {
      setLoading(true);
    } else {
      setLoadingMore(true);
    }

    try {
      // Add search parameter to the API call if provided
      const searchParam = search ? `&search=${encodeURIComponent(search)}` : "";
      const response = await axios.get<Collection>(
        `${BACKEND_URL}/api/public/collections/${collectionId}?page=${pageNumber}&page_size=10${searchParam}`
      );

      // If it's the first page or we're resetting, replace the links
      // otherwise, append the new links
      if (pageNumber === 1 || reset) {
        setLinks(response.data.links);
        setCollection(response.data);
      } else {
        // Append new links to existing ones
        setLinks((prevLinks) => [...prevLinks, ...response.data.links]);
        setCollection(response.data);
      }

      // Check if there are more pages to load
      setHasMorePages(pageNumber < response.data.total_pages);
      setCurrentPage(pageNumber);

      // Initialize states for new links
      response.data.links.forEach((link) => {
        if (!(link.id in lightboxStates)) {
          setLightboxStates((prev) => ({ ...prev, [link.id]: false }));
        }
        if (!(link.id in imageLoadingStates)) {
          setImageLoadingStates((prev) => ({ ...prev, [link.id]: true }));
        }
        if (!(link.id in imageErrorStates)) {
          setImageErrorStates((prev) => ({ ...prev, [link.id]: false }));
        }
      });

      setError(null);
    } catch (err) {
      console.error("Error fetching collection:", err);
      setError("This collection may be private or does not exist.");
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  // Effect for initial data fetch
  useEffect(() => {
    if (collectionId) {
      fetchCollection(1, searchQuery, true);
    }
  }, [collectionId, searchQuery]);

  // Update document title when collection is loaded
  useEffect(() => {
    if (collection) {
      document.title = `${collection.name} - LinkNest`;
    } else {
      document.title = "LinkNest - Save, Organize & Share Your Links";
    }

    // Cleanup: reset title when component unmounts
    return () => {
      document.title = "LinkNest - Save, Organize & Share Your Links";
    };
  }, [collection]);

  // Setup intersection observer for infinite scrolling
  useEffect(() => {
    const options = {
      root: null,
      rootMargin: "100px",
      threshold: 0.1,
    };

    const observer = new IntersectionObserver((entries) => {
      const [entry] = entries;
      if (entry.isIntersecting && hasMorePages && !loadingMore && !loading) {
        fetchCollection(currentPage + 1, searchQuery);
      }
    }, options);

    observerRef.current = observer;

    const currentLoadMoreRef = loadMoreRef.current;
    if (currentLoadMoreRef) {
      observer.observe(currentLoadMoreRef);
    }

    return () => {
      if (currentLoadMoreRef) {
        observer.unobserve(currentLoadMoreRef);
      }
    };
  }, [
    hasMorePages,
    loadingMore,
    loading,
    currentPage,
    searchQuery,
    collectionId,
  ]);

  // Handle search with debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      if (collectionId) {
        fetchCollection(1, searchQuery, true);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery, collectionId]);

  // State updater functions
  const updateLightboxState = useCallback((id: string, state: boolean) => {
    setLightboxStates((prev) => ({ ...prev, [id]: state }));
  }, []);

  // Format text with ellipsis
  const formatText = (text: string | null, limit = 100) => {
    if (!text) return "";
    return text.length > limit ? `${text.substring(0, limit)}...` : text;
  };

  // Handle download image
  const handleDownloadImage = async (
    imageUrl: string | null,
    title: string = "image"
  ) => {
    if (!imageUrl) {
      console.error("No image URL provided for download");
      return;
    }

    try {
      const response = await fetch(imageUrl);
      if (!response.ok)
        throw new Error(`Failed to download: ${response.status}`);

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const sanitizedTitle = title
        .replace(/[^a-z0-9]/gi, "_")
        .toLowerCase()
        .substring(0, 30);

      a.href = url;
      a.download = `${sanitizedTitle}_${
        new Date().toISOString().split("T")[0]
      }.jpg`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Error downloading image:", error);
    }
  };

  // If there's an error or no collection, show error state
  if (error || (!loading && !collection)) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center text-center p-4">
        <Folder className="h-16 w-16 text-destructive mb-4" />
        <h1 className="text-2xl font-semibold mb-2">Collection Not Found</h1>
        <p className="text-muted-foreground">
          {error || "This collection may be private or does not exist."}
        </p>
        <Button
          onClick={() => navigate("/")}
          className="mt-6"
          variant="default"
        >
          Go to Homepage
        </Button>
      </div>
    );
  }

  // Loading state
  if (loading && !collection) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="h-10 w-10 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-black text-white">
      {/* Global style to prevent overlays */}
      <style type="text/css">{`
        /* Disable any overlay divs that might be added dynamically */
        .absolute.inset-0.bg-black\\/0.flex.items-center.justify-center.opacity-0.transition-all.duration-200.z-10,
        div[class*="absolute"][class*="inset-0"][class*="bg-black"][class*="opacity-0"][class*="transition-all"],
        div[class*="absolute"][class*="inset-0"][class*="opacity"][class*="flex"] {
          display: none !important;
          opacity: 0 !important;
          visibility: hidden !important;
          pointer-events: none !important;
        }
      `}</style>

      {/* Enhanced Magical Banner - Now Always Visible but with cleaner design */}
      <motion.div
        initial={{ opacity: 0, height: 0 }}
        animate={{ opacity: 1, height: "auto" }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="relative overflow-hidden z-10"
        style={{
          background:
            "linear-gradient(135deg, #0f766e 0%, #0d9488 50%, #06b6d4 100%)",
        }}
      >
        {/* Simplified background */}
        <div className="absolute inset-0 overflow-hidden">
          {/* Simple soft glow in background */}
          <div
            className="absolute rounded-full blur-3xl opacity-20"
            style={{
              background:
                "radial-gradient(circle, rgba(255,255,255,0.8) 0%, rgba(5,150,140,0.3) 70%)",
              height: "300px",
              width: "300px",
              top: "50%",
              left: "30%",
              transform: "translate(-50%, -50%)",
            }}
          />

          {/* Subtle sparkles - just a few, not animated */}
          {[...Array(8)].map((_, i) => (
            <div
              key={`sparkle-${i}`}
              className="absolute rounded-full bg-white/60"
              style={{
                height: `${1 + Math.random() * 1.5}px`,
                width: `${1 + Math.random() * 1.5}px`,
                top: `${20 + Math.random() * 60}%`,
                left: `${10 + Math.random() * 80}%`,
              }}
            />
          ))}
        </div>

        <div className="max-w-screen-xl mx-auto px-4 py-6 relative z-10">
          <div className="flex flex-col md:flex-row items-center justify-between">
            <div className="flex items-center gap-4">
              {/* Logo with simple styling - improved visibility */}
              <motion.div
                className="relative bg-white p-2.5 rounded-xl shadow-lg overflow-hidden border-2 border-white"
                whileHover={{
                  scale: 1.02,
                }}
                transition={{ duration: 0.2 }}
              >
                {/* Solid background for logo visibility */}
                <div className="absolute inset-0 bg-white" />

                {/* LinkNest actual logo image - with improved visibility */}
                <div className="relative w-12 h-12 flex items-center justify-center">
                  <img
                    src="/icon128.png"
                    alt="LinkNest Logo"
                    className="w-full h-full object-contain"
                    style={{ filter: "contrast(1.05)" }}
                  />
                </div>
              </motion.div>

              <div>
                <motion.h3
                  className="text-base md:text-lg font-bold text-white flex items-center gap-2"
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 }}
                >
                  <Sparkles className="h-5 w-5 text-cyan-200" />
                  <span className="text-white">LinkNest Chrome Extension</span>
                </motion.h3>

                <motion.p
                  className="text-sm md:text-base text-white/90 mt-2 max-w-md leading-snug"
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 }}
                >
                  <span className="font-medium">Save, organize & share</span>{" "}
                  your browsing with screenshots, smart collections, and
                  beautiful sharing. Join thousands of productive users!
                </motion.p>
              </div>
            </div>

            <motion.div
              className="flex items-center gap-4 mt-5 md:mt-0"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.4 }}
            >
              <motion.div
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.6 }}
                className="relative overflow-hidden rounded-xl"
              >
                {/* Simplified button with subtle highlight */}
                <div className="absolute -inset-0.5 rounded-xl opacity-30 bg-white/20" />

                <Button
                  asChild
                  className="bg-white text-teal-700 hover:bg-white/90 border-0 px-5 py-2.5 h-auto text-sm font-bold shadow-md hover:shadow-lg transition-all relative z-10 overflow-hidden group"
                >
                  <a
                    href="https://chromewebstore.google.com/detail/joebdafipmohcfddibhfacmbilojpbjk?utm_source=item-share-cb"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <span className="flex items-center gap-2">
                      <Download className="h-4 w-4" />
                      <span>Add to Chrome — Free</span>
                      <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-1 transition-transform" />
                    </span>
                  </a>
                </Button>
              </motion.div>
            </motion.div>
          </div>
        </div>
      </motion.div>

      {/* Header */}
      <header className="sticky top-0 z-20 bg-black/95 backdrop-blur-sm border-b border-zinc-800">
        <div className="max-w-screen-xl mx-auto px-4 py-4">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-xl bg-gradient-to-br from-zinc-800 to-zinc-900 text-zinc-50 shadow-lg shadow-zinc-900/20">
                {collection?.icon === "folder" ? (
                  <Folder className="h-6 w-6 text-blue-400" />
                ) : (
                  <Globe className="h-6 w-6 text-blue-400" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl font-medium leading-none tracking-tight">
                    {collection?.name}
                  </h1>
                  <Badge
                    variant="outline"
                    className="bg-zinc-900 text-xs font-normal border-zinc-700"
                  >
                    {collection?.total_links}{" "}
                    {collection?.total_links === 1 ? "link" : "links"}
                  </Badge>
                </div>
                <div className="flex items-center mt-1.5 text-sm text-zinc-400">
                  <span className="inline-flex items-center">
                    <span className="mr-1.5">Shared by</span>
                    <Badge
                      variant="secondary"
                      className="bg-zinc-800 text-zinc-300 hover:bg-zinc-700 transition-colors"
                    >
                      @{collection?.owner_username || "anonymous"}
                    </Badge>
                  </span>
                  <span className="mx-2 text-zinc-600">•</span>
                  <span>Public collection</span>
                </div>
                {collection?.description && (
                  <p className="mt-2 text-sm text-zinc-400 max-w-md">
                    {collection.description}
                  </p>
                )}
              </div>
            </div>

            <div className="relative w-full md:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
              <Input
                type="search"
                placeholder="Search links..."
                className="pl-9 bg-zinc-900 border-zinc-800 h-9 focus-visible:ring-zinc-700"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 py-8 relative z-0">
        <div className="max-w-screen-xl mx-auto px-4">
          <ScrollArea className="h-full rounded-lg">
            {links && links.length > 0 ? (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 relative">
                  {links.map((link, index) => {
                    // Get states for this link
                    const isLightboxOpen = lightboxStates[link.id] || false;
                    const isScreenshot = Boolean(link.is_screenshot);

                    // Extract domain for display
                    const domain = link.url
                      ? new URL(link.url).hostname.replace("www.", "")
                      : "";

                    return (
                      <motion.div
                        key={link.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          duration: 0.3,
                          delay: Math.min(0.05 * (index % 10), 0.5), // Cap the delay for scrolled items
                        }}
                      >
                        <Card
                          className={`overflow-visible flex flex-col relative 
                            border-zinc-800/60 z-30
                            ${
                              isScreenshot
                                ? "bg-gradient-to-br from-zinc-900 to-zinc-950"
                                : "bg-gradient-to-br from-zinc-900/90 to-zinc-950/90"
                            }
                          `}
                          style={
                            {
                              "--tw-card-hover-overlay":
                                "none" /* Disable any potential hover overlay */,
                              isolation:
                                "isolate" /* Create a new stacking context */,
                              /* Add direct CSS to prevent absolute positioned overlays */
                              "--remove-hover-overlay": "1",
                            } as React.CSSProperties
                          }
                        >
                          {/* Override any overlay div that might be added during runtime */}
                          <style>{`
                            /* Disable any absolute overlay that might be added */
                            div[class*="absolute"][class*="inset-0"][class*="opacity"] {
                              display: none !important;
                              pointer-events: none !important;
                              opacity: 0 !important;
                              visibility: hidden !important;
                            }
                          `}</style>
                          <div className="flex flex-col pointer-events-none">
                            <CardHeader className="p-3 pb-2 pointer-events-none">
                              <div className="flex items-start gap-3 pointer-events-none">
                                {/* Favicon or screenshot thumbnail */}
                                <div className="mt-0.5 bg-gradient-to-br from-zinc-800 to-zinc-900 rounded-md flex-shrink-0 w-10 h-10 overflow-hidden flex items-center justify-center shadow-md pointer-events-none">
                                  {isScreenshot && link.image_url ? (
                                    // Show thumbnail of screenshot for screenshot links
                                    <div className="w-full h-full pointer-events-none">
                                      <img
                                        src={link.image_url || ""}
                                        alt=""
                                        className="w-full h-full object-cover pointer-events-none"
                                        onError={(e) => {
                                          const target =
                                            e.target as HTMLImageElement;
                                          target.style.display = "none";
                                          const parent =
                                            target.parentNode as HTMLElement;
                                          // Add fallback camera icon if image fails
                                          const camera =
                                            document.createElement("div");
                                          camera.className =
                                            "w-full h-full flex items-center justify-center pointer-events-none";
                                          camera.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-zinc-300 pointer-events-none"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>`;
                                          parent.appendChild(camera);
                                        }}
                                      />
                                    </div>
                                  ) : (
                                    // Show favicon or domain first letter
                                    <div className="w-full h-full flex items-center justify-center pointer-events-none">
                                      {domain === "x.com" ||
                                      domain === "twitter.com" ? (
                                        <svg
                                          viewBox="0 0 24 24"
                                          className="h-5 w-5 text-blue-400 pointer-events-none"
                                        >
                                          <g>
                                            <path
                                              fill="currentColor"
                                              d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"
                                            ></path>
                                          </g>
                                        </svg>
                                      ) : isScreenshot ? (
                                        <Camera className="h-5 w-5 text-emerald-400 pointer-events-none" />
                                      ) : (
                                        <img
                                          src={`https://www.google.com/s2/favicons?domain=${domain}&sz=64`}
                                          alt=""
                                          className="w-5 h-5 object-contain pointer-events-none"
                                          onError={(e) => {
                                            // Replace with domain first letter on error
                                            const target =
                                              e.target as HTMLImageElement;
                                            target.style.display = "none";
                                            // Create text element with first letter of domain
                                            const letter =
                                              document.createElement("span");
                                            letter.className =
                                              "text-xs font-medium uppercase text-zinc-300 pointer-events-none";
                                            letter.textContent =
                                              domain.charAt(0);
                                            target.parentNode?.appendChild(
                                              letter
                                            );
                                          }}
                                        />
                                      )}
                                    </div>
                                  )}
                                </div>

                                <div className="flex-grow min-w-0 pointer-events-none">
                                  <CardTitle className="text-sm font-medium mb-0.5 line-clamp-1 text-zinc-100 pointer-events-none">
                                    {formatText(
                                      link.title ||
                                        (isScreenshot
                                          ? "Untitled Screenshot"
                                          : "Untitled Link"),
                                      60
                                    )}
                                  </CardTitle>

                                  <div className="flex items-center text-xs text-zinc-400 pointer-events-none">
                                    {isScreenshot ? (
                                      <Camera className="h-3 w-3 mr-1 text-emerald-500 flex-shrink-0 pointer-events-none" />
                                    ) : (
                                      <Globe className="h-3 w-3 mr-1 text-zinc-500 flex-shrink-0 pointer-events-none" />
                                    )}
                                    <span className="truncate text-zinc-500 pointer-events-none">
                                      {domain}
                                    </span>
                                    {link.created_at && (
                                      <>
                                        <span className="mx-1.5 text-zinc-600 pointer-events-none">
                                          •
                                        </span>
                                        <span className="text-zinc-500 pointer-events-none">
                                          {new Date(
                                            link.created_at
                                          ).toLocaleDateString()}
                                        </span>
                                      </>
                                    )}
                                  </div>

                                  {link.description && (
                                    <CardDescription className="text-xs text-zinc-400 mt-1.5 line-clamp-3 overflow-hidden pointer-events-none">
                                      {formatText(link.description, 150)}
                                    </CardDescription>
                                  )}
                                </div>
                              </div>
                            </CardHeader>

                            <CardFooter className="p-3 pt-0 flex items-center justify-between pointer-events-auto">
                              {link.image_url ? (
                                <Button
                                  size="sm"
                                  className="h-7 px-2.5 text-zinc-300 border-zinc-800 bg-zinc-800/50 hover:bg-zinc-800 text-xs gap-1 relative z-50 pointer-events-auto"
                                  onClick={() =>
                                    updateLightboxState(link.id, true)
                                  }
                                >
                                  <Maximize className="h-3.5 w-3.5" />
                                  <span>View Image</span>
                                </Button>
                              ) : (
                                <div></div>
                              )}

                              <Button
                                asChild
                                className="h-7 text-xs gap-1.5 bg-zinc-800 hover:bg-zinc-700 border-0 text-zinc-300 hover:text-white relative z-50 pointer-events-auto"
                                variant="secondary"
                                size="sm"
                              >
                                <a
                                  href={link.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                  <span>Visit</span>
                                </a>
                              </Button>
                            </CardFooter>
                          </div>

                          {/* Lightbox for image preview - only show for valid images */}
                          {link.image_url && (
                            <Lightbox
                              open={isLightboxOpen}
                              onOpenChange={(open) =>
                                updateLightboxState(link.id, open)
                              }
                              imageUrl={link.image_url || ""}
                              title={
                                link.title ||
                                (isScreenshot ? "Screenshot" : "Image")
                              }
                              domain={domain}
                              onVisitOriginalPage={() =>
                                window.open(link.url, "_blank")
                              }
                              onDownload={() => {
                                if (link.image_url) {
                                  handleDownloadImage(
                                    link.image_url,
                                    link.title
                                  );
                                }
                              }}
                            />
                          )}
                        </Card>
                      </motion.div>
                    );
                  })}
                </div>

                {/* Load more trigger element */}
                <div
                  ref={loadMoreRef}
                  className="w-full h-20 flex items-center justify-center my-8"
                >
                  {loadingMore && (
                    <div className="flex flex-col items-center">
                      <div className="h-8 w-8 border-2 border-primary border-t-transparent rounded-full animate-spin mb-2"></div>
                      <p className="text-sm text-zinc-400">
                        Loading more links...
                      </p>
                    </div>
                  )}

                  {!hasMorePages && links.length > 10 && (
                    <motion.p
                      className="text-sm text-zinc-500"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.5 }}
                    >
                      You've reached the end of the collection.
                    </motion.p>
                  )}
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <div className="rounded-full bg-zinc-900 p-3 mb-4">
                  <Search className="h-5 w-5 text-zinc-400" />
                </div>
                <h3 className="text-base font-medium">No Items Found</h3>
                <p className="text-sm text-zinc-400 mt-1.5 max-w-md">
                  {searchQuery
                    ? "Try adjusting your search query or browse all items"
                    : "This collection does not have any items yet"}
                </p>
              </div>
            )}
          </ScrollArea>
        </div>
      </main>
    </div>
  );
}
