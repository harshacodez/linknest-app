import { DOMAIN_URL } from "@/constants";
import React, {
  useState,
  useEffect,
  useMemo,
  useCallback,
  Suspense,
  useRef,
} from "react";
import {
  useNavigate,
  useParams,
  useLocation,
  Routes,
  Route,
  Navigate,
  Outlet,
} from "react-router-dom";
import { ThemeProvider } from "@/themes/theme-provider";
import { AnimatePresence, motion } from "framer-motion";
import { ThemeSwitcher } from "@/themes/theme-switcher";
import {
  createCollection,
  updateCollection,
  deleteCollection,
  addLinkToCollection,
  removeLinkFromCollection,
} from "@/lib/collections";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { SavedItem, Collection } from "@/types";
import { LinkCard } from "@/components/links/link-card";
import { CollectionDialog } from "@/components/collections/collection-dialog";
import { EditCollectionDialog } from "@/components/collections/edit-collection-dialog";
import { BatchCollectionManager } from "@/components/collections/BatchCollectionManager";
import { AddLinksDialog } from "@/components/collections/AddLinksDialog";
import { useLinksStore, FrontendSortOption } from "@/stores/useLinksStore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ScreenshotGallery } from "@/features/screenshots/ScreenshotGallery";
import ScreenshotCard from "@/features/screenshots/ScreenshotCard";
import { useUserStore } from "@/stores/useUserStore";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Folder,
  ArrowUpDown,
  SortAsc,
  CheckSquare,
  FolderPlus,
  Trash2,
  XCircle,
  CheckCircle,
  Plus,
  Camera,
  Link,
  Image,
  User,
  LogOut,
  ChevronDown,
  Search,
  AlertTriangle,
  AlignJustify,
  X,
  Menu,
  MoreVertical,
  Loader2,
  Filter,
  MessageCircle,
} from "lucide-react";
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
import { initializeGlobalToast } from "@/lib/toast-bridge";
import { toast, Toaster } from "sonner";
import { toasts } from "@/lib/toast-unified";
import {
  Pagination,
  PaginationInfo,
  ItemsPerPageSelector,
} from "@/components/ui/pagination";
import AuthPage from "@/pages/AuthPage";
import ProfilePage from "@/pages/profile/ProfilePage";
import { useAuth } from "@/contexts/AuthContext";
import {
  Star,
  BookOpen,
  Briefcase,
  Library,
  Bookmark,
  Globe,
  Code,
  Coffee,
  ChevronLeft,
  ChevronRight,
  Music,
  Video,
  ShoppingBag,
  Heart,
  Layers,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  useCollectionsStore,
  CollectionState,
} from "@/stores/useCollectionsStore";
import { Logo as LinkNestLogo } from "../components/ui/logo";
import { CollectionItem } from "@/components/collections/collection-item";
import { linkService } from "@/services/linkService";
import { collectionService } from "@/services/collectionService";
import CollectionViewFixed from "./CollectionViewFixed";
import PublicCollectionView from "./PublicCollectionView";
import SocialView from "./SocialView";
import { Keyboard } from "lucide-react";
import ErrorBoundary from "@/components/ErrorBoundary";
import Pricing from "@/pages/Pricing";
import ForgotPassword from "@/pages/ForgotPassword";
import { AutoCollectionNameDialog } from "@/components/collections/AutoCollectionNameDialog";
import { collectionLinkService } from "@/services/collectionLinkService";
import { ModalProvider } from "@/contexts/ModalContext";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  FilterPopover,
  ContentType,
  SortOption as FilterSortOption,
} from "@/components/ui/filter-popover";

// Lazy load the new components for Google OAuth
const SetUsernamePage = React.lazy(() => import("../pages/SetUsernamePage"));

async function fetchCollectionsForLink(linkId: string): Promise<string[]> {
  try {
    const collections = await collectionLinkService.getCollectionsForLink(
      linkId
    );
    return collections.map((collection) => collection.id);
  } catch (error) {
    return [];
  }
}

interface ScreenshotCardWithCollectionsProps {
  screenshot: SavedItem & { piclink: string; is_screenshot: boolean };
  collections: CollectionState[];
  onDelete: (id: string) => Promise<void>;
  onAddToCollection: (linkId: string, collectionId: string) => Promise<void>;
  onRemoveFromCollection: (
    linkId: string,
    collectionId: string
  ) => Promise<void>;
  isInCollectionView?: boolean;
}

const ScreenshotCardWithCollections: React.FC<
  ScreenshotCardWithCollectionsProps
> = ({
  screenshot,
  collections,
  onDelete,
  onAddToCollection,
  onRemoveFromCollection,
  isInCollectionView = false,
}) => {
  const linkCollections = useMemo(() => {
    // CRITICAL FIX: Always trust the collectionIds from the API response
    // The API response is the source of truth, not the collections store
    if (screenshot.collectionIds && Array.isArray(screenshot.collectionIds)) {
      return screenshot.collectionIds;
    }

    // Only fall back to empty array if collectionIds is not provided
    return [];
  }, [screenshot.collectionIds, screenshot.id]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="w-full max-w-full"
    >
      <ScreenshotCard
        screenshot={screenshot}
        onDelete={onDelete}
        collections={collections}
        linkCollections={linkCollections}
        onAddToCollection={onAddToCollection}
        onRemoveFromCollection={onRemoveFromCollection}
        isInCollectionView={isInCollectionView}
      />
    </motion.div>
  );
};

interface LinkCardWithCollectionsProps {
  link: SavedItem;
  collections: CollectionState[];
  onDelete: (id: string) => Promise<void>;
  onAddToCollection: (linkId: string, collectionId: string) => Promise<void>;
  onRemoveFromCollection: (
    linkId: string,
    collectionId: string
  ) => Promise<void>;
  isInCollectionView?: boolean;
}

const LinkCardWithCollections: React.FC<LinkCardWithCollectionsProps> = ({
  link,
  collections,
  onDelete,
  onAddToCollection,
  onRemoveFromCollection,
  isInCollectionView = false,
}) => {
  const linkCollections = useMemo(() => {
    // CRITICAL FIX: Always trust the collectionIds from the API response
    // The API response is the source of truth, not the collections store
    if (link.collectionIds && Array.isArray(link.collectionIds)) {
      return link.collectionIds;
    }

    // Only fall back to empty array if collectionIds is not provided
    return [];
  }, [link.collectionIds, link.id]);

  return (
    <div className="w-full max-w-full">
      <LinkCard
        link={link}
        collections={collections}
        linkCollections={linkCollections}
        onDelete={onDelete}
        onAddToCollection={onAddToCollection}
        onRemoveFromCollection={onRemoveFromCollection}
        isInCollectionView={isInCollectionView}
      />
    </div>
  );
};

export type SortOption =
  | "newest"
  | "oldest"
  | "alphabetical"
  | "reverseAlphabetical";

export function sortLinks(links: SavedItem[], option: SortOption): SavedItem[] {
  if (!Array.isArray(links)) return [];

  const safeLinks = [...links];

  try {
    switch (option) {
      case "newest":
        return safeLinks.sort(
          (a, b) => (b.timestamp ?? 0) - (a.timestamp ?? 0)
        );
      case "oldest":
        return safeLinks.sort(
          (a, b) => (a.timestamp ?? 0) - (b.timestamp ?? 0)
        );
      case "alphabetical":
        return safeLinks.sort((a, b) => {
          const titleA = typeof a.title === "string" ? a.title : "";
          const titleB = typeof b.title === "string" ? b.title : "";
          return titleA.localeCompare(titleB);
        });
      case "reverseAlphabetical":
        return safeLinks.sort((a, b) => {
          const titleA = typeof a.title === "string" ? a.title : "";
          const titleB = typeof b.title === "string" ? b.title : "";
          return titleB.localeCompare(titleA);
        });
      default:
        return safeLinks;
    }
  } catch (error) {
    return safeLinks;
  }
}

export function filterLinksBySearchTerm(
  links: SavedItem[],
  searchTerm: string
): SavedItem[] {
  if (!searchTerm) {
    return links;
  }
  const lowerCaseSearchTerm = searchTerm.toLowerCase();
  return links.filter(
    (link) =>
      link.title.toLowerCase().includes(lowerCaseSearchTerm) ||
      link.url?.toLowerCase().includes(lowerCaseSearchTerm) ||
      link.description?.toLowerCase().includes(lowerCaseSearchTerm) ||
      link.tags?.some((tag: string) =>
        tag.toLowerCase().includes(lowerCaseSearchTerm)
      )
  );
}

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mb-4"></div>
          <p className="text-lg text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/auth" state={{ from: location }} replace />;
  }

  return <>{children}</>;
};

function AppLayout() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { isPro, userPlan } = useUserStore();
  const {
    fetchSidebarCollections,
    collections,
    pagination,
    searchQuery,
    setSearchQuery,
    loadMoreCollections,
    isLoading,
  } = useCollectionsStore();
  const [dialogMode, setDialogMode] = useState<
    "create" | "edit" | "auto" | null
  >(null);
  const [editingCollection, setEditingCollection] =
    useState<CollectionState | null>(null);

  // Reference for infinite scroll container
  const collectionListRef = useRef<HTMLDivElement>(null);

  // Initial fetch of collections when the component mounts or user changes
  useEffect(() => {
    // Always fetch collections when user changes or on initial mount
    // This ensures we get the correct user's collections
    if (user?.id) {
      fetchSidebarCollections(true);
    } else {
    }
  }, [user?.id, fetchSidebarCollections]); // Depend on user ID to refetch when user changes

  const handleLogout = async () => {
    try {
      await logout(); // AuthContext logout handles redirect automatically
    } catch (error) {
      toast.error("Failed to log out. Please try again.");
    }
  };

  const createCollection = useCollectionsStore(
    (state) => state.createNewCollection
  );
  const updateCollection = useCollectionsStore(
    (state) => state.updateCollectionData
  );

  const handleOpenCreateDialog = () => {
    setEditingCollection(null);
    setDialogMode("create");
  };

  const handleEditCollection = (collection: CollectionState) => {
    // Ensure we have complete collection data before opening the dialog
    if (!collection.icon || !collection.color) {
    }

    setEditingCollection(collection);
    setDialogMode("edit");
  };

  const handleDeleteCollection = useCallback(
    async (id: string) => {
      try {
        await deleteCollection(id);
        toast.success("Collection deleted successfully");
        fetchSidebarCollections();
      } catch (error) {
        toast.error("Failed to delete collection");
      }
    },
    [fetchSidebarCollections]
  );

  const handleCreateCollectionSave = async (collectionData: {
    name: string;
    description: string;
    icon: string;
    color: string;
    domain_filters: string[];
    isAutoCollection: boolean;
    includeSubdomains: boolean;
  }) => {
    try {
      const newCollection = await createCollection(collectionData.name, {
        description: collectionData.description || "",
        icon: collectionData.icon,
        color: collectionData.color,
        domain_filters: collectionData.domain_filters,
        isAutoCollection: collectionData.isAutoCollection,
        includeSubdomains: collectionData.includeSubdomains,
      });

      if (
        newCollection &&
        newCollection.isAutoCollection &&
        newCollection.domain_filters &&
        newCollection.domain_filters.length > 0
      ) {
        setDialogMode(null);
        fetchSidebarCollections();
        return newCollection;
      } else {
        toast.success("Collection created successfully");
        setDialogMode(null);
        fetchSidebarCollections();
        return newCollection;
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to create collection"
      );
      return null;
    }
  };

  const handleEditCollectionSave = async (updates: {
    name: string;
    description?: string;
    icon?: string;
    color?: string;
    domain_filters?: string[];
    isAutoCollection?: boolean;
    includeSubdomains?: boolean;
  }) => {
    if (!editingCollection) return;
    try {
      await updateCollection(editingCollection.id, {
        name: updates.name,
        description: updates.description,
        icon: updates.icon,
        color: updates.color,
        domain_filters: updates.domain_filters,
        isAutoCollection: updates.isAutoCollection,
        includeSubdomains: updates.includeSubdomains,
      });
      toast.success("Collection updated successfully");
      setDialogMode(null);
      setEditingCollection(null);
      fetchSidebarCollections();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to update collection"
      );
    }
  };

  const handleFeedback = () => {
    window.open(`${DOMAIN_URL}/support`, "_blank");
  };

  const { collectionId } = useParams<{ collectionId?: string }>();

  return (
    <div className="min-h-screen flex flex-col dark:bg-background">
      <header className="border-b border-border/40 bg-background/95 backdrop-blur-sm sticky top-0 z-10">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="sm:hidden h-9 w-9 mr-0.5 rounded-full"
            >
              <Menu className="h-5 w-5" />
            </Button>

            <LinkNestLogo size="md" />
            <span className="font-semibold text-lg">LinkNest</span>
          </div>

          <div className="flex items-center gap-2 sm:gap-4">
            {!isPro && (
              <Button
                onClick={() => navigate("/pricing")}
                className="bg-gradient-to-r from-primary/90 to-primary font-medium text-primary-foreground shadow-lg shadow-primary/20 border-0 flex items-center gap-1 sm:gap-1.5 text-xs sm:text-sm"
                size="sm"
              >
                <Star className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                <span className="hidden xs:inline">Upgrade</span>
                <span className="hidden sm:inline"> to Pro</span>
              </Button>
            )}

            {/* Mobile profile button */}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate("/profile")}
              className="h-9 w-9 rounded-full md:hidden"
              title="Profile"
            >
              <User className="h-5 w-5" />
            </Button>

            <ThemeSwitcher compact className="hidden xs:flex" />

            <Button
              variant="ghost"
              size="icon"
              onClick={handleFeedback}
              className="h-9 w-9 rounded-full"
              title="Feedback & Support"
            >
              <MessageCircle className="h-5 w-5" />
            </Button>

            <Button
              variant="ghost"
              onClick={() => navigate("/profile")}
              className="relative rounded-full items-center gap-2 h-9 px-3 hover:bg-accent/50 active:bg-accent/70 transition-colors hidden md:flex"
              title="Profile Settings"
            >
              <User className="h-5 w-5 text-foreground" />
              <span className="text-sm">{user?.username || "Profile"}</span>
            </Button>
          </div>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {!sidebarCollapsed && (
          <div
            className="fixed inset-0 bg-black/50 z-10 sm:hidden"
            onClick={() => setSidebarCollapsed(true)}
          />
        )}

        <aside
          className={cn(
            "fixed left-0 top-16 bottom-0 border-r border-border/40 bg-card/95 flex flex-col transition-all duration-300 z-20",
            sidebarCollapsed ? "w-12" : "w-60",
            sidebarCollapsed
              ? "-translate-x-full sm:translate-x-0"
              : "translate-x-0"
          )}
        >
          <div className="p-3 border-b border-border/40 flex items-center justify-between">
            {!sidebarCollapsed && (
              <div className="relative w-full flex-1 mr-2">
                <Search className="absolute left-2 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search collections..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-8 pr-2 py-1.5 text-sm bg-background/80 rounded-md border border-border/40 focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary collection-search-input"
                  aria-label="Search collections"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="absolute right-2 top-1/2 transform -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="h-7 w-7 p-0 ml-auto rounded-full hover:bg-accent/10"
              title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {sidebarCollapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronLeft className="h-4 w-4" />
              )}
            </Button>
          </div>

          <div
            className="flex-grow overflow-auto"
            ref={collectionListRef}
            style={{
              scrollbarWidth: "thin",
              scrollbarColor: "var(--border) transparent",
              maxHeight: "calc(100vh - 120px)",
            }}
            onScroll={(e) => {
              // Direct scroll handler for more reliable detection
              const container = e.currentTarget;
              if (!container || isLoading) return;

              // Check if scrolled near the bottom with a smaller threshold to trigger earlier
              const threshold = 100; // Reduced from 150px
              const scrollPosition = container.scrollTop;
              const scrollHeight = container.scrollHeight;
              const clientHeight = container.clientHeight;
              const distanceFromBottom =
                scrollHeight - scrollPosition - clientHeight;

              // Debug scrolling parameters

              if (
                distanceFromBottom < threshold &&
                collections.length < pagination.totalItems
              ) {
                loadMoreCollections();
              }
            }}
          >
            <div className="p-2">
              <div className="space-y-1">
                {!sidebarCollapsed ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleOpenCreateDialog}
                    className="w-full flex items-center justify-start gap-3 py-4 px-4 text-base mb-4 bg-primary border border-primary/30 hover:bg-primary/90 hover:border-primary hover:shadow-lg text-primary-foreground font-semibold rounded-lg transition-all duration-200 hover:scale-[1.01] active:scale-[0.99]"
                  >
                    <Plus className="h-5 w-5" />
                    <span>New Collection</span>
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleOpenCreateDialog}
                    className="w-12 h-12 flex items-center justify-center mb-4 bg-primary border border-primary/30 hover:bg-primary/90 hover:border-primary hover:shadow-lg text-primary-foreground mx-auto rounded-lg transition-all duration-200 hover:scale-[1.05] active:scale-[0.95]"
                    title="New Collection"
                  >
                    <Plus className="h-5 w-5" />
                  </Button>
                )}

                <CollectionItem
                  key="all-links"
                  collection={{
                    id: "all",
                    name: "All Items",
                    description: "All saved links and screenshots",
                    icon: "layers",
                    color: "blue",
                    itemIds: [],
                    timestamp: 0,
                    isAutoCollection: false,
                    domain_filters: [],
                  }}
                  isActive={location.pathname === "/"}
                  collapsed={sidebarCollapsed}
                  isDefault={true}
                  onClick={() => navigate("/")}
                />
                <CollectionItem
                  key="links-only"
                  collection={{
                    id: "links",
                    name: "Links",
                    description: "All saved links",
                    icon: "link",
                    color: "green",
                    itemIds: [],
                    timestamp: 0,
                    isAutoCollection: false,
                    domain_filters: [],
                  }}
                  isActive={location.pathname.startsWith("/links")}
                  collapsed={sidebarCollapsed}
                  isDefault={true}
                  onClick={() => navigate("/links")}
                />
                <CollectionItem
                  key="screenshots-only"
                  collection={{
                    id: "screenshots",
                    name: "Screenshots",
                    description: "All saved screenshots",
                    icon: "image",
                    color: "amber",
                    itemIds: [],
                    timestamp: 0,
                    isAutoCollection: false,
                    domain_filters: [],
                  }}
                  isActive={location.pathname.startsWith("/screenshots")}
                  collapsed={sidebarCollapsed}
                  isDefault={true}
                  onClick={() => navigate("/screenshots")}
                />

                {collections.length > 0 && (
                  <div className="my-2 border-t border-border/40">
                    {/* Filter collections client-side for immediate feedback while API fetches */}
                    {collections
                      .filter(
                        (collection) =>
                          !searchQuery ||
                          collection.name
                            .toLowerCase()
                            .includes(searchQuery.toLowerCase())
                      )
                      .map((collection) => (
                        <CollectionItem
                          key={collection.id}
                          collection={collection}
                          isActive={collection.id === collectionId}
                          onEdit={() => handleEditCollection(collection)}
                          onDelete={() => handleDeleteCollection(collection.id)}
                          collapsed={sidebarCollapsed}
                          onClick={() =>
                            navigate(`/collections/${collection.id}`)
                          }
                        />
                      ))}

                    {/* Loading indicator for infinite scroll */}
                    {isLoading && (
                      <div className="flex items-center justify-center py-2 my-1 text-sm text-muted-foreground animate-pulse">
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        <span>Loading more...</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Show no results message */}
                {collections.length > 0 &&
                  collections.filter(
                    (c) =>
                      !searchQuery ||
                      c.name.toLowerCase().includes(searchQuery.toLowerCase())
                  ).length === 0 && (
                    <div className="my-2 border-t border-border/40 pt-2">
                      <p className="text-sm text-muted-foreground p-2 text-center">
                        No matching collections found
                      </p>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="w-full text-xs text-primary"
                        onClick={() => setSearchQuery("")}
                      >
                        Clear search
                      </Button>
                    </div>
                  )}

                {collections.length === 0 &&
                  !isLoading &&
                  !sidebarCollapsed &&
                  !searchQuery && (
                    <div className="mt-2 border-t border-border/40 pt-2">
                      <p className="text-sm text-muted-foreground p-2">
                        No collections yet. Create one to organize your links.
                      </p>
                    </div>
                  )}
              </div>
            </div>
          </div>
        </aside>

        <main
          className={cn(
            "flex-1 flex flex-col overflow-hidden transition-all duration-300",
            "ml-0 w-full",
            !sidebarCollapsed && "sm:ml-60",
            sidebarCollapsed && "sm:ml-12"
          )}
        >
          <Outlet />
        </main>
      </div>

      {dialogMode === "create" && (
        <CollectionDialog
          open={true}
          onOpenChange={(open) => {
            if (!open) setDialogMode(null);
          }}
          onSave={handleCreateCollectionSave}
        />
      )}

      {dialogMode === "edit" && editingCollection && (
        <EditCollectionDialog
          open={true}
          onOpenChange={(open) => {
            if (!open) {
              setDialogMode(null);
              setEditingCollection(null);
            }
          }}
          collection={editingCollection}
          onSave={handleEditCollectionSave}
        />
      )}
    </div>
  );
}

function AllItemsView() {
  const {
    links: allItems,
    isLoading,
    pagination,
    searchQuery,
    sortOption,
    setPage,
    setPageSize,
    setSearchQuery,
    setSortOption,
    fetchLinks,
  } = useLinksStore();

  // Add content type filter state
  const [contentType, setContentType] = useState<ContentType>("all");

  // INTELLIGENT SEARCH DEBOUNCING
  const [localSearchQuery, setLocalSearchQuery] = useState(searchQuery);
  const [isSearching, setIsSearching] = useState(false);
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Sync local search with store search when store updates from elsewhere
  useEffect(() => {
    setLocalSearchQuery(searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    // Different delays based on action type
    const isSearchAction = searchQuery !== localSearchQuery;
    const delay = isSearchAction ? 800 : 150; // 800ms for search, 150ms for other actions

    if (isSearchAction) {
      setIsSearching(true);
    }

    const timer = setTimeout(() => {
      // Convert content type to view type for fetchLinks
      let viewType: "all" | "links" | "screenshots" = "all";
      if (contentType === "links") viewType = "links";
      if (contentType === "screenshots") viewType = "screenshots";

      fetchLinks(viewType).finally(() => {
        if (isSearchAction) {
          setIsSearching(false);
        }
      });
    }, delay);

    return () => {
      clearTimeout(timer);
      if (isSearchAction) {
        setIsSearching(false);
      }
    };
  }, [
    fetchLinks,
    pagination.page,
    pagination.pageSize,
    searchQuery,
    sortOption,
    contentType,
    localSearchQuery,
  ]);

  // INTELLIGENT SEARCH INPUT HANDLER
  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    setLocalSearchQuery(newValue);

    // Clear existing timeout
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    // Show searching state immediately for UX
    if (newValue !== searchQuery) {
      setIsSearching(true);
    }

    // Set up new timeout with intelligent delay
    searchTimeoutRef.current = setTimeout(() => {
      setSearchQuery(newValue);
      // Reset to first page when searching
      if (pagination.page !== 1) {
        setPage(1);
      }
    }, 600); // 600ms delay for optimal UX vs performance balance
  };

  // Clear search function
  const handleClearSearch = () => {
    setLocalSearchQuery("");
    setSearchQuery("");
    setIsSearching(false);
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
  };

  const handleApplyFilters = useCallback(() => {
    // Reset to page 1 when filters are applied
    if (pagination.page !== 1) {
      setPage(1);
    }
  }, [pagination.page, setPage]);

  // Convert between our FilterSortOption type and FrontendSortOption
  const convertToSortOption = (option: string): FilterSortOption => {
    switch (option) {
      case "newest":
        return "newest";
      case "oldest":
        return "oldest";
      case "alphabetical":
        return "alphabetical";
      case "reverseAlphabetical":
        return "reverseAlphabetical";
      default:
        return "newest";
    }
  };

  const convertFromSortOption = (
    option: FilterSortOption
  ): FrontendSortOption => {
    return option as FrontendSortOption;
  };

  const handleItemDeleted = async (id: string) => {
    try {
      await useLinksStore.getState().deleteLink(id);
      toast.success("Item deleted successfully");
      fetchLinks("all");
    } catch (error) {
      toasts.error("Failed to delete item");
    }
  };

  const collections = useCollectionsStore((state) => state.collections);
  const fetchCollections = useCollectionsStore(
    (state) => state.fetchCollections
  );

  const handleAddToCollection = async (
    linkId: string,
    collectionId: string
  ) => {
    try {
      await addLinkToCollection(linkId, collectionId);
      fetchCollections();
      const collectionName = collections.find(
        (c) => c.id === collectionId
      )?.name;
      toasts.itemAddedToCollection(collectionName);
    } catch (error) {
      toasts.error("Failed to add item to collection");
    }
  };

  const handleRemoveFromCollection = async (
    linkId: string,
    collectionId: string
  ) => {
    try {
      await removeLinkFromCollection(linkId, collectionId);
      fetchCollections();
      toasts.itemRemovedFromCollection();
    } catch (error) {
      toasts.error("Failed to remove item from collection");
    }
  };

  const getCollectionIdsForLink = useCallback(
    (linkId: string): string[] => {
      return collections
        .filter((collection) => collection.itemIds.includes(linkId))
        .map((collection) => collection.id);
    },
    [collections]
  );

  return (
    <>
      <div className="border-b border-border/40 bg-background/80">
        <div className="container mx-auto px-4 py-2 flex items-center justify-between">
          <h1 className="text-lg font-medium">All Items</h1>

          <div className="flex items-center gap-3">
            <FilterPopover
              contentType={contentType}
              sortOption={convertToSortOption(sortOption)}
              onContentTypeChange={setContentType}
              onSortOptionChange={(option) =>
                setSortOption(convertFromSortOption(option))
              }
              onApply={handleApplyFilters}
              disabled={isLoading}
            />

            <div className="relative w-[220px]">
              <Search
                className={cn(
                  "absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 z-10 transition-colors",
                  isSearching
                    ? "text-primary animate-pulse"
                    : "text-muted-foreground"
                )}
              />
              <Input
                placeholder="Search all items..."
                value={localSearchQuery}
                onChange={handleSearchChange}
                className={cn(
                  "pl-10 pr-4 h-10 bg-background border-2 transition-all duration-200 text-sm font-medium placeholder:text-muted-foreground/70 rounded-lg shadow-md",
                  isSearching
                    ? "border-primary ring-2 ring-primary/20"
                    : "border-primary/60 hover:border-primary focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:ring-offset-0"
                )}
              />
              {localSearchQuery && (
                <button
                  onClick={handleClearSearch}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground hover:bg-accent rounded-md transition-all duration-200 border border-transparent hover:border-primary/40"
                  title="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
              {isSearching && (
                <div className="absolute right-8 top-1/2 -translate-y-1/2">
                  <div className="h-3 w-3 border border-primary border-t-transparent rounded-full animate-spin"></div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 bg-background/50 backdrop-blur-sm">
        {isLoading && allItems.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="h-10 w-10 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : allItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-[calc(100vh-200px)]">
            <div className="w-16 h-16 mb-4 rounded-full bg-muted/30 flex items-center justify-center">
              <Layers className="h-8 w-8 text-muted-foreground/50" />
            </div>
            <p className="text-lg font-medium text-muted-foreground">
              No items found
            </p>
            <p className="text-muted-foreground mb-6">
              {searchQuery
                ? "Try adjusting your search term."
                : "Start saving links and screenshots to see them here."}
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <PaginationInfo
                currentPage={pagination.page}
                itemsPerPage={pagination.pageSize}
                totalItems={pagination.totalItems}
              />
              <ItemsPerPageSelector
                itemsPerPage={pagination.pageSize}
                onChange={setPageSize}
                options={[10, 20, 50, 100]}
              />
            </div>

            <div className="grid gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 place-items-center mx-auto w-full">
              {allItems.map((item) =>
                item.is_screenshot ? (
                  <ScreenshotCardWithCollections
                    key={item.id}
                    screenshot={{
                      ...item,
                      piclink: item.piclink || "",
                      is_screenshot: true,
                    }}
                    collections={collections}
                    onDelete={handleItemDeleted}
                    onAddToCollection={handleAddToCollection}
                    onRemoveFromCollection={handleRemoveFromCollection}
                  />
                ) : (
                  <LinkCardWithCollections
                    key={item.id}
                    link={item}
                    collections={collections}
                    onDelete={handleItemDeleted}
                    onAddToCollection={handleAddToCollection}
                    onRemoveFromCollection={handleRemoveFromCollection}
                  />
                )
              )}
            </div>

            <Pagination
              totalItems={pagination.totalItems}
              itemsPerPage={pagination.pageSize}
              currentPage={pagination.page}
              onPageChange={setPage}
              className="mt-8"
            />
          </div>
        )}
      </div>
    </>
  );
}

function LinksView() {
  const {
    links,
    isLoading,
    pagination,
    searchQuery,
    sortOption,
    setPage,
    setPageSize,
    setSearchQuery,
    setSortOption,
    fetchLinks,
  } = useLinksStore();

  // Content type is fixed to "links" for this view
  const [contentType] = useState<ContentType>("links");

  // INTELLIGENT SEARCH DEBOUNCING
  const [localSearchQuery, setLocalSearchQuery] = useState(searchQuery);
  const [isSearching, setIsSearching] = useState(false);
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Sync local search with store search when store updates from elsewhere
  useEffect(() => {
    setLocalSearchQuery(searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    // Different delays based on action type
    const isSearchAction = searchQuery !== localSearchQuery;
    const delay = isSearchAction ? 800 : 150; // 800ms for search, 150ms for other actions

    if (isSearchAction) {
      setIsSearching(true);
    }

    const timer = setTimeout(() => {
      fetchLinks("links").finally(() => {
        if (isSearchAction) {
          setIsSearching(false);
        }
      });
    }, delay);

    return () => {
      clearTimeout(timer);
      if (isSearchAction) {
        setIsSearching(false);
      }
    };
  }, [
    fetchLinks,
    pagination.page,
    pagination.pageSize,
    searchQuery,
    sortOption,
    localSearchQuery,
  ]);

  // INTELLIGENT SEARCH INPUT HANDLER
  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    setLocalSearchQuery(newValue);

    // Clear existing timeout
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    // Show searching state immediately for UX
    if (newValue !== searchQuery) {
      setIsSearching(true);
    }

    // Set up new timeout with intelligent delay
    searchTimeoutRef.current = setTimeout(() => {
      setSearchQuery(newValue);
      // Reset to first page when searching
      if (pagination.page !== 1) {
        setPage(1);
      }
    }, 600); // 600ms delay for optimal UX vs performance balance
  };

  // Clear search function
  const handleClearSearch = () => {
    setLocalSearchQuery("");
    setSearchQuery("");
    setIsSearching(false);
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
  };

  const handleApplyFilters = useCallback(() => {
    // Reset to page 1 when filters are applied
    if (pagination.page !== 1) {
      setPage(1);
    }
  }, [pagination.page, setPage]);

  // Convert between our FilterSortOption type and FrontendSortOption
  const convertToSortOption = (option: string): FilterSortOption => {
    switch (option) {
      case "newest":
        return "newest";
      case "oldest":
        return "oldest";
      case "alphabetical":
        return "alphabetical";
      case "reverseAlphabetical":
        return "reverseAlphabetical";
      default:
        return "newest";
    }
  };

  const convertFromSortOption = (
    option: FilterSortOption
  ): FrontendSortOption => {
    return option as FrontendSortOption;
  };

  const handleLinkDeleted = async (id: string) => {
    try {
      await useLinksStore.getState().deleteLink(id);
      toasts.linkDeleted();
      fetchLinks("links");
    } catch (error) {
      toasts.error("Failed to delete link");
    }
  };

  const handleAddToCollection = async (
    linkId: string,
    collectionId: string
  ) => {
    try {
      await addLinkToCollection(linkId, collectionId);
      useCollectionsStore.getState().fetchCollections();
      toasts.itemAddedToCollection(
        collections.find((c) => c.id === collectionId)?.name
      );
    } catch (error) {
      toasts.error("Failed to add link to collection");
    }
  };

  const handleRemoveFromCollection = async (
    linkId: string,
    collectionId: string
  ) => {
    try {
      await removeLinkFromCollection(linkId, collectionId);
      useCollectionsStore.getState().fetchCollections();
      toasts.itemRemovedFromCollection();
    } catch (error) {
      toasts.error("Failed to remove link from collection");
    }
  };

  const collections = useCollectionsStore((state) => state.collections);
  const getCollectionIdsForLink = useCallback(
    (linkId: string): string[] => {
      return collections
        .filter((collection) => collection.itemIds.includes(linkId))
        .map((collection) => collection.id);
    },
    [collections]
  );

  return (
    <>
      <div className="border-b border-border/40 bg-background/80">
        <div className="container mx-auto px-4 py-2 flex items-center justify-between">
          <h1 className="text-lg font-medium">Links</h1>

          <div className="flex items-center gap-2">
            <FilterPopover
              contentType={contentType}
              sortOption={convertToSortOption(sortOption)}
              onContentTypeChange={() => {}} // Disabled for links view
              onSortOptionChange={(option) =>
                setSortOption(convertFromSortOption(option))
              }
              onApply={handleApplyFilters}
              disabled={isLoading}
              showContentTypeFilter={false}
            />

            <div className="relative w-[220px]">
              <Search
                className={cn(
                  "absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 z-10 transition-colors",
                  isSearching
                    ? "text-primary animate-pulse"
                    : "text-muted-foreground"
                )}
              />
              <Input
                placeholder="Search links..."
                value={localSearchQuery}
                onChange={handleSearchChange}
                className={cn(
                  "pl-10 pr-4 h-9 bg-background border-2 transition-all duration-200 text-sm font-medium placeholder:text-muted-foreground/70 rounded-lg shadow-md",
                  isSearching
                    ? "border-primary ring-2 ring-primary/20"
                    : "border-primary/60 hover:border-primary focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:ring-offset-0"
                )}
              />
              {localSearchQuery && (
                <button
                  onClick={handleClearSearch}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground hover:bg-accent rounded-md transition-all duration-200 border border-transparent hover:border-primary/40"
                  title="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
              {isSearching && (
                <div className="absolute right-8 top-1/2 -translate-y-1/2">
                  <div className="h-3 w-3 border border-primary border-t-transparent rounded-full animate-spin"></div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 bg-background/50 backdrop-blur-sm">
        {isLoading ? (
          <div className="flex items-center justify-center h-full">
            <div className="h-10 w-10 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : links.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-[calc(100vh-200px)]">
            <div className="w-16 h-16 mb-4 rounded-full bg-muted/30 flex items-center justify-center">
              <Link className="h-8 w-8 text-muted-foreground/50" />
            </div>
            <p className="text-lg font-medium text-muted-foreground">
              No links found
            </p>
            <p className="text-muted-foreground mb-6">
              {searchQuery
                ? "Try adjusting your search term."
                : "Save links while browsing to see them here."}
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <PaginationInfo
                currentPage={pagination.page}
                itemsPerPage={pagination.pageSize}
                totalItems={pagination.totalItems}
              />
              <ItemsPerPageSelector
                itemsPerPage={pagination.pageSize}
                onChange={setPageSize}
                options={[10, 20, 50, 100]}
              />
            </div>

            <div className="grid gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 place-items-center mx-auto w-full">
              {links.map((link) => (
                <LinkCardWithCollections
                  key={link.id}
                  link={link}
                  collections={collections}
                  onDelete={handleLinkDeleted}
                  onAddToCollection={handleAddToCollection}
                  onRemoveFromCollection={handleRemoveFromCollection}
                />
              ))}
            </div>

            <Pagination
              totalItems={pagination.totalItems}
              itemsPerPage={pagination.pageSize}
              currentPage={pagination.page}
              onPageChange={setPage}
              className="mt-8"
            />
          </div>
        )}
      </div>
    </>
  );
}

function ScreenshotsView() {
  const {
    links: screenshots,
    isLoading,
    pagination,
    searchQuery,
    sortOption,
    setPage,
    setPageSize,
    setSearchQuery,
    setSortOption,
    fetchLinks,
  } = useLinksStore();

  // Content type is fixed to "screenshots" for this view
  const [contentType] = useState<ContentType>("screenshots");

  // INTELLIGENT SEARCH DEBOUNCING
  const [localSearchQuery, setLocalSearchQuery] = useState(searchQuery);
  const [isSearching, setIsSearching] = useState(false);
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Sync local search with store search when store updates from elsewhere
  useEffect(() => {
    setLocalSearchQuery(searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    // Different delays based on action type
    const isSearchAction = searchQuery !== localSearchQuery;
    const delay = isSearchAction ? 800 : 150; // 800ms for search, 150ms for other actions

    if (isSearchAction) {
      setIsSearching(true);
    }

    const timer = setTimeout(() => {
      fetchLinks("screenshots").finally(() => {
        if (isSearchAction) {
          setIsSearching(false);
        }
      });
    }, delay);

    return () => {
      clearTimeout(timer);
      if (isSearchAction) {
        setIsSearching(false);
      }
    };
  }, [
    fetchLinks,
    pagination.page,
    pagination.pageSize,
    searchQuery,
    sortOption,
    localSearchQuery,
  ]);

  // INTELLIGENT SEARCH INPUT HANDLER
  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    setLocalSearchQuery(newValue);

    // Clear existing timeout
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    // Show searching state immediately for UX
    if (newValue !== searchQuery) {
      setIsSearching(true);
    }

    // Set up new timeout with intelligent delay
    searchTimeoutRef.current = setTimeout(() => {
      setSearchQuery(newValue);
      // Reset to first page when searching
      if (pagination.page !== 1) {
        setPage(1);
      }
    }, 600); // 600ms delay for optimal UX vs performance balance
  };

  // Clear search function
  const handleClearSearch = () => {
    setLocalSearchQuery("");
    setSearchQuery("");
    setIsSearching(false);
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
  };

  const handleApplyFilters = useCallback(() => {
    // Reset to page 1 when filters are applied
    if (pagination.page !== 1) {
      setPage(1);
    }
  }, [pagination.page, setPage]);

  // Convert between our FilterSortOption type and FrontendSortOption
  const convertToSortOption = (option: string): FilterSortOption => {
    switch (option) {
      case "newest":
        return "newest";
      case "oldest":
        return "oldest";
      case "alphabetical":
        return "alphabetical";
      case "reverseAlphabetical":
        return "reverseAlphabetical";
      default:
        return "newest";
    }
  };

  const convertFromSortOption = (
    option: FilterSortOption
  ): FrontendSortOption => {
    return option as FrontendSortOption;
  };

  const handleScreenshotDeleted = async (id: string) => {
    try {
      await useLinksStore.getState().deleteLink(id);
      toasts.screenshotDeleted();
      fetchLinks("screenshots");
    } catch (error) {
      toasts.error("Failed to delete screenshot");
    }
  };

  const collections = useCollectionsStore((state) => state.collections);
  const fetchCollections = useCollectionsStore(
    (state) => state.fetchCollections
  );

  const handleAddToCollection = async (
    linkId: string,
    collectionId: string
  ) => {
    try {
      await addLinkToCollection(linkId, collectionId);
      fetchCollections();
      toasts.itemAddedToCollection(
        collections.find((c) => c.id === collectionId)?.name
      );
    } catch (error) {
      toasts.error("Failed to add item to collection");
    }
  };

  const handleRemoveFromCollection = async (
    linkId: string,
    collectionId: string
  ) => {
    try {
      await removeLinkFromCollection(linkId, collectionId);
      fetchCollections();
      toasts.itemRemovedFromCollection();
    } catch (error) {
      toasts.error("Failed to remove item from collection");
    }
  };

  const getCollectionIdsForLink = useCallback(
    (linkId: string): string[] => {
      return collections
        .filter((collection) => collection.itemIds.includes(linkId))
        .map((collection) => collection.id);
    },
    [collections]
  );

  return (
    <>
      <div className="border-b border-border/40 bg-background/80">
        <div className="container mx-auto px-4 py-2 flex items-center justify-between">
          <h1 className="text-lg font-medium">Screenshots</h1>

          <div className="flex items-center gap-2">
            <FilterPopover
              contentType={contentType}
              sortOption={convertToSortOption(sortOption)}
              onContentTypeChange={() => {}} // Disabled for screenshots view
              onSortOptionChange={(option) =>
                setSortOption(convertFromSortOption(option))
              }
              onApply={handleApplyFilters}
              disabled={isLoading}
              showContentTypeFilter={false}
            />

            <div className="relative w-[220px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground z-10" />
              <Input
                placeholder="Search screenshots..."
                value={searchQuery}
                onChange={handleSearchChange}
                className="pl-10 pr-4 h-9 bg-background border-2 border-primary/60 hover:border-primary focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:ring-offset-0 transition-all duration-200 text-sm font-medium placeholder:text-muted-foreground/70 rounded-lg shadow-md"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground hover:bg-accent rounded-md transition-all duration-200 border border-transparent hover:border-primary/40"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 bg-background/50 backdrop-blur-sm">
        {isLoading ? (
          <div className="flex items-center justify-center h-full">
            <div className="h-10 w-10 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : screenshots.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-[calc(100vh-200px)]">
            <div className="w-16 h-16 mb-4 rounded-full bg-muted/30 flex items-center justify-center">
              <Image className="h-8 w-8 text-muted-foreground/50" />
            </div>
            <p className="text-lg font-medium text-muted-foreground">
              No screenshots found
            </p>
            <p className="text-muted-foreground mb-6">
              {searchQuery
                ? "Try adjusting your search term."
                : "Capture screenshots while browsing to see them here."}
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <PaginationInfo
                currentPage={pagination.page}
                itemsPerPage={pagination.pageSize}
                totalItems={pagination.totalItems}
              />
              <ItemsPerPageSelector
                itemsPerPage={pagination.pageSize}
                onChange={setPageSize}
                options={[10, 20, 50, 100]}
              />
            </div>

            <div className="grid gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 place-items-center mx-auto w-full">
              {screenshots.map((screenshot) =>
                screenshot.is_screenshot ? (
                  <ScreenshotCardWithCollections
                    key={screenshot.id}
                    screenshot={{
                      ...screenshot,
                      piclink: screenshot.piclink || "",
                      is_screenshot: true,
                    }}
                    collections={collections}
                    onDelete={handleScreenshotDeleted}
                    onAddToCollection={handleAddToCollection}
                    onRemoveFromCollection={handleRemoveFromCollection}
                  />
                ) : (
                  <LinkCardWithCollections
                    key={screenshot.id}
                    link={screenshot}
                    collections={collections}
                    onDelete={handleScreenshotDeleted}
                    onAddToCollection={handleAddToCollection}
                    onRemoveFromCollection={handleRemoveFromCollection}
                  />
                )
              )}
            </div>

            <Pagination
              totalItems={pagination.totalItems}
              itemsPerPage={pagination.pageSize}
              currentPage={pagination.page}
              onPageChange={setPage}
              className="mt-8"
            />
          </div>
        )}
      </div>
    </>
  );
}

function CollectionView() {
  const { collectionId } = useParams<{ collectionId: string }>();
  const navigate = useNavigate();
  const [addLinksDialogOpen, setAddLinksDialogOpen] = useState(false);
  const [collectionLinkCount, setCollectionLinkCount] = useState<number | null>(
    null
  );
  const [isCountLoading, setIsCountLoading] = useState(false);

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

  const collections = useCollectionsStore((state) => state.collections);
  const fetchCollections = useCollectionsStore(
    (state) => state.fetchCollections
  );

  // Only fetch the link count when viewing a specific collection
  useEffect(() => {
    if (!collectionId) return;

    // Skip for default collections
    if (["all", "links", "screenshots"].includes(collectionId)) {
      return;
    }

    const fetchCollectionLinkCount = async () => {
      try {
        setIsCountLoading(true);
        const count = await collectionService.getCollectionLinkCount(
          collectionId
        );
        setCollectionLinkCount(count);
      } catch (error) {
        setCollectionLinkCount(0);
      } finally {
        setIsCountLoading(false);
      }
    };

    fetchCollectionLinkCount();
  }, [collectionId]);

  const currentCollection = useMemo(() => {
    if (!collectionId) return null;
    const collection = collections.find((c) => c.id === collectionId);
    if (!collection) return null;

    return {
      ...collection,
      name:
        typeof collection.name === "string"
          ? collection.name
          : "Untitled Collection",
      description:
        typeof collection.description === "string"
          ? collection.description
          : "",
      color: typeof collection.color === "string" ? collection.color : "gray",
      icon: typeof collection.icon === "string" ? collection.icon : "folder",
      itemIds: Array.isArray(collection.itemIds) ? collection.itemIds : [],
    };
  }, [collections, collectionId]);

  useEffect(() => {
    if (!collectionId) return;

    setPage(1);

    useLinksStore.setState({ isLoading: true });

    const loadData = async () => {
      try {
        await fetchCollections();

        await new Promise((resolve) => setTimeout(resolve, 100));

        await fetchLinksByCollection(collectionId);
      } catch (error) {
        toast.error("Failed to load collection data");
        useLinksStore.setState({ isLoading: false });
      }
    };

    loadData();
  }, [fetchCollections, collectionId, setPage, fetchLinksByCollection]);

  useEffect(() => {
    if (!collectionId) return;

    const fetchData = async () => {
      try {
        await fetchLinksByCollection(collectionId);
      } catch (error) {
        useLinksStore.setState({ isLoading: false });
      }
    };

    fetchData();
  }, [
    pagination.page,
    pagination.pageSize,
    searchQuery,
    sortOption,
    collectionId,
    fetchLinksByCollection,
  ]);

  const collectionLinkIds = useMemo(() => {
    const collection = collections.find((c) => c.id === collectionId);
    return collection?.itemIds || [];
  }, [collections, collectionId]);

  const handleLinkDeleted = async (id: string) => {
    try {
      // In collection view, "delete" should remove from collection, not delete entirely
      if (collectionId) {
        await removeLinkFromCollection(id, collectionId);
        await fetchCollections();
        await fetchLinksByCollection(collectionId);
        toast.success("Item removed from collection");
      } else {
        // Fallback - this shouldn't happen in collection view
        await useLinksStore.getState().deleteLink(id);
        toast.success("Item deleted successfully");
      }
    } catch (error) {
      toast.error("Failed to remove item from collection");
    }
  };

  const handleAddToCollection = async (
    linkId: string,
    collectionId: string
  ) => {
    try {
      await addLinkToCollection(linkId, collectionId);
      await fetchCollections();
      toast.success("Item added to collection");
    } catch (error) {
      toast.error("Failed to add item to collection");
    }
  };

  const handleRemoveFromCollection = async (
    linkId: string,
    collectionId: string
  ) => {
    try {
      await removeLinkFromCollection(linkId, collectionId);
      await fetchCollections();
      toast.success("Item removed from collection");
    } catch (error) {
      toast.error("Failed to remove item from collection");
    }
  };

  const getCollectionIdsForLink = useCallback(
    (linkId: string): string[] => {
      return collections
        .filter((collection) => collection.itemIds.includes(linkId))
        .map((collection) => collection.id);
    },
    [collections]
  );

  useEffect(() => {
    if (!collectionId) {
      navigate("/");
    }
  }, [collectionId, navigate]);

  if (!collectionId || (isLoading && !currentCollection)) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="h-10 w-10 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="links-view">
      <div className="border-b border-border/40 bg-background/80">
        <div className="container mx-auto px-4 py-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {currentCollection ? (
              <>
                <div
                  className={cn(
                    "w-8 h-8 rounded-md flex items-center justify-center",
                    currentCollection &&
                      typeof currentCollection.color === "string"
                      ? [
                          `bg-${currentCollection.color}-500/20`,
                          `text-${currentCollection.color}-500`,
                        ]
                      : ["bg-gray-500/20", "text-gray-500"]
                  )}
                >
                  {<Folder className="h-4 w-4" />}
                </div>
                <div>
                  <h1 className="text-lg font-medium">
                    {currentCollection.name}
                  </h1>
                  {currentCollection.description && (
                    <p className="text-sm text-muted-foreground">
                      {currentCollection.description}
                    </p>
                  )}
                </div>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-md bg-gray-500/20 animate-pulse"></div>
                <div>
                  <div className="h-5 w-32 bg-gray-500/20 rounded animate-pulse"></div>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setAddLinksDialogOpen(true)}
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Items
            </Button>

            <div className="relative w-[220px]">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 text-muted-foreground/70" />
              <Input
                placeholder="Search in collection..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 pr-4 h-9 bg-background border-2 border-primary/60 hover:border-primary focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:ring-offset-0 transition-all duration-200 text-sm font-medium placeholder:text-muted-foreground/70 rounded-lg shadow-md"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground hover:bg-accent rounded-md transition-all duration-200 border border-transparent hover:border-primary/40"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 bg-background/50 backdrop-blur-sm">
        {isLoading ? (
          <div className="flex items-center justify-center h-full">
            <div className="h-10 w-10 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : links.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-[calc(100vh-200px)]">
            <div className="w-16 h-16 mb-4 rounded-full bg-muted/30 flex items-center justify-center">
              <Folder className="h-8 w-8 text-muted-foreground/50" />
            </div>
            <p className="text-lg font-medium text-muted-foreground">
              This collection is empty
            </p>
            <p className="text-muted-foreground mb-6">
              {searchQuery
                ? "Try adjusting your search term."
                : "Add some items to this collection to see them here."}
            </p>
            <Button onClick={() => setAddLinksDialogOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Add Items to Collection
            </Button>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <PaginationInfo
                currentPage={pagination.page}
                itemsPerPage={pagination.pageSize}
                totalItems={pagination.totalItems}
              />
              <ItemsPerPageSelector
                itemsPerPage={pagination.pageSize}
                onChange={setPageSize}
                options={[10, 20, 50, 100]}
              />
            </div>

            <div className="grid gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 place-items-center mx-auto w-full">
              {links.map((item) => (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  {item.is_screenshot ? (
                    <ScreenshotCardWithCollections
                      screenshot={{
                        ...item,
                        piclink: item.piclink || "",
                        is_screenshot: true,
                      }}
                      collections={collections}
                      onDelete={handleLinkDeleted}
                      onAddToCollection={handleAddToCollection}
                      onRemoveFromCollection={handleRemoveFromCollection}
                      isInCollectionView={true}
                    />
                  ) : (
                    <LinkCard
                      key={item.id}
                      link={item}
                      collections={collections}
                      linkCollections={getCollectionIdsForLink(item.id)}
                      onDelete={handleLinkDeleted}
                      onAddToCollection={handleAddToCollection}
                      onRemoveFromCollection={handleRemoveFromCollection}
                      isInCollectionView={true}
                    />
                  )}
                </motion.div>
              ))}
            </div>

            <Pagination
              totalItems={pagination.totalItems}
              itemsPerPage={pagination.pageSize}
              currentPage={pagination.page}
              onPageChange={setPage}
              className="mt-8"
            />
          </div>
        )}
      </div>

      <AddLinksDialog
        open={addLinksDialogOpen}
        onOpenChange={setAddLinksDialogOpen}
        collection={currentCollection || null}
        allLinks={[]}
        collectionLinks={collectionLinkIds}
        onAddToCollection={async (linkIds) => {
          try {
            if (!collectionId) return;

            // Use the same flow as content script - call the backend API directly
            await Promise.all(
              linkIds.map(async (linkId) => {
                await handleAddToCollection(linkId, collectionId);
              })
            );

            setAddLinksDialogOpen(false);
            toast.success(`${linkIds.length} items added to collection`);

            // CRITICAL FIX: Refresh both collections and links data
            await Promise.all([
              fetchCollections(), // Refresh collections data
              fetchLinksByCollection(collectionId), // Refresh the current collection's links
            ]);
          } catch (error) {
            toast.error("Failed to add items to collection");
          }
        }}
        onSearch={async (searchTerm) => {
          // CRITICAL FIX: Implement proper search for all available links
          try {
            const response = await linkService.getLinks(1, 50, {
              search_query: searchTerm || undefined,
            });

            if (response && Array.isArray(response.items)) {
              // Return links that are NOT already in this collection
              const availableLinks = response.items.filter(
                (link) => !collectionLinkIds.includes(link.id)
              );

              // Update the dialog with available links
              // This will be handled by the AddLinksDialog component
            }
          } catch (error) {}
        }}
      />
    </div>
  );
}

function CollectionRedirect() {
  const { collectionId } = useParams<{ collectionId: string }>();
  const navigate = useNavigate();

  useEffect(() => {
    navigate(`/collections/${collectionId}`, { replace: true });
  }, [collectionId, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="h-12 w-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
    </div>
  );
}

// Removed initializeStores to prevent dual auth checks that cause flickering
// AuthContext now handles all authentication

function AuthPageWrapper() {
  const { isAuthenticated } = useAuth(); // Use AuthContext only
  const navigate = useNavigate();

  const isExtension = typeof chrome !== "undefined" && chrome.runtime;

  useEffect(() => {}, []);

  // Simple navigation on auth - no reload, no complex logic
  useEffect(() => {
    if (isAuthenticated) {
      navigate("/", { replace: true });
    }
  }, [isAuthenticated, navigate]);

  return <AuthPage />;
}

export default function App() {
  const { isAuthenticated, loading } = useAuth();

  useEffect(() => {
    initializeGlobalToast();
  }, []);

  // Removed initializeStores() call to prevent auth conflicts

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="h-12 w-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <ThemeProvider defaultTheme="dark" storageKey="vite-ui-theme">
      <ModalProvider>
        <Suspense
          fallback={
            <div className="min-h-screen flex items-center justify-center">
              <div className="h-12 w-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
            </div>
          }
        >
          <Routes>
            <Route path="/auth" element={<AuthPageWrapper />} />
            <Route path="/set-username" element={<SetUsernamePage />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/pricing" element={<Pricing />} />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<AllItemsView />} />
              <Route path="links" element={<LinksView />} />
              <Route path="screenshots" element={<ScreenshotsView />} />
              <Route path="social" element={<SocialView />} />
              <Route
                path="collections/:collectionId"
                element={<CollectionViewFixed />}
              />
              <Route
                path="p/collections/:collectionId"
                element={<PublicCollectionView />}
              />
            </Route>
          </Routes>
        </Suspense>
        <Toaster position="top-right" closeButton richColors />
      </ModalProvider>
    </ThemeProvider>
  );
}
