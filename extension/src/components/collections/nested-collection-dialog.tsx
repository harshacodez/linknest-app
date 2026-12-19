import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  Folder,
  Globe,
  Check,
  X,
  PlusCircle,
  Briefcase as BriefcaseBusiness,
  Library,
  Star,
  Heart,
  Link as LinkIcon,
  Bookmark,
  Settings,
  ShoppingCart,
  Camera,
  Music,
  Video,
  Tag,
  Coffee,
  Film,
  Newspaper,
  Bot,
  BadgeInfo,
  Bell,
  Brain,
  Code,
  GraduationCap,
  LayoutDashboard,
  Lightbulb,
  Package,
  Plus,
  Share2,
  Sparkles,
  Zap,
  HelpCircle,
  Clock,
  Layers,
  BookOpen,
  Twitter,
  Instagram,
  ShoppingBag,
  Image as ImageIcon,
  Layout,
  PenLine,
  FolderPlus,
  Palette,
  Crown,
  Lock,
} from "lucide-react";
import { Collection } from "@/types/collection";
import { createCollection } from "@/lib/collections";
import { useUserStore } from "@/stores/useUserStore";
import { toast } from "sonner";
import { useCollectionsStore } from "@/stores/useCollectionsStore";

// Icon options (same as main collection dialog)
interface IconOption {
  id: number;
  name: string;
  label: string;
  icon: JSX.Element;
}

interface ColorOption {
  value: string;
  label: string;
}

const ICON_OPTIONS: IconOption[] = [
  {
    id: 1,
    name: "folder",
    label: "Folder",
    icon: <Folder className="h-4 w-4" />,
  },
  {
    id: 2,
    name: "star",
    label: "Star",
    icon: <Star className="h-4 w-4" />,
  },
  {
    id: 3,
    name: "heart",
    label: "Heart",
    icon: <Heart className="h-4 w-4" />,
  },
  {
    id: 4,
    name: "link",
    label: "Link",
    icon: <LinkIcon className="h-4 w-4" />,
  },
  {
    id: 5,
    name: "bookmark",
    label: "Bookmark",
    icon: <Bookmark className="h-4 w-4" />,
  },
  {
    id: 6,
    name: "book",
    label: "Book",
    icon: <BookOpen className="h-4 w-4" />,
  },
  {
    id: 7,
    name: "code",
    label: "Code",
    icon: <Code className="h-4 w-4" />,
  },
  {
    id: 8,
    name: "brain",
    label: "Brain",
    icon: <Brain className="h-4 w-4" />,
  },
  {
    id: 9,
    name: "briefcase",
    label: "Work",
    icon: <BriefcaseBusiness className="h-4 w-4" />,
  },
  {
    id: 10,
    name: "camera",
    label: "Camera",
    icon: <Camera className="h-4 w-4" />,
  },
  {
    id: 11,
    name: "video",
    label: "Video",
    icon: <Video className="h-4 w-4" />,
  },
  {
    id: 12,
    name: "music",
    label: "Music",
    icon: <Music className="h-4 w-4" />,
  },
  {
    id: 13,
    name: "shopping",
    label: "Shopping",
    icon: <ShoppingCart className="h-4 w-4" />,
  },
  {
    id: 14,
    name: "tag",
    label: "Tag",
    icon: <Tag className="h-4 w-4" />,
  },
  {
    id: 15,
    name: "coffee",
    label: "Coffee",
    icon: <Coffee className="h-4 w-4" />,
  },
  {
    id: 16,
    name: "film",
    label: "Film",
    icon: <Film className="h-4 w-4" />,
  },
  {
    id: 17,
    name: "news",
    label: "News",
    icon: <Newspaper className="h-4 w-4" />,
  },
  {
    id: 18,
    name: "settings",
    label: "Settings",
    icon: <Settings className="h-4 w-4" />,
  },
  {
    id: 19,
    name: "image",
    label: "Image",
    icon: <ImageIcon className="h-4 w-4" />,
  },
  {
    id: 20,
    name: "sparkles",
    label: "Sparkles",
    icon: <Sparkles className="h-4 w-4" />,
  },
];

const COLOR_OPTIONS: ColorOption[] = [
  { value: "#3b82f6", label: "Blue" },
  { value: "#6366f1", label: "Indigo" },
  { value: "#8b5cf6", label: "Purple" },
  { value: "#ec4899", label: "Pink" },
  { value: "#ef4444", label: "Red" },
  { value: "#f97316", label: "Orange" },
  { value: "#f59e0b", label: "Amber" },
  { value: "#84cc16", label: "Lime" },
  { value: "#10b981", label: "Emerald" },
  { value: "#14b8a6", label: "Teal" },
  { value: "#22d3ee", label: "Cyan" },
  { value: "#64748b", label: "Slate" },
];

interface NestedCollectionDialogProps {
  isOpen: boolean;
  onClose: () => void;
  parentCollection: Collection | null;
  onCollectionCreated?: (collection: Collection) => void;
}

export const NestedCollectionDialog: React.FC<NestedCollectionDialogProps> = ({
  isOpen,
  onClose,
  parentCollection,
  onCollectionCreated,
}) => {
  const navigate = useNavigate();

  // Form state
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [iconId, setIconId] = useState<number>(1);
  const [colorHex, setColorHex] = useState("#3b82f6");
  const [selectedBadges, setSelectedBadges] = useState<string[]>([]);
  const [customDomain, setCustomDomain] = useState("");
  const [includeSubdomains, setIncludeSubdomains] = useState(true);
  const [proFeatureError, setProFeatureError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  // Get user plan from the store
  const userPlan = useUserStore((state) => state.userPlan);
  const isPro = userPlan?.startsWith("pro");

  // Collection limits state
  const { fetchUserLimits, limits, canCreateNestedCollection } =
    useCollectionsStore();

  // Reset state when dialog opens/closes
  useEffect(() => {
    if (isOpen) {
      // Initialize with parent collection's appearance or defaults
      setName("");
      setDescription("");
      setIconId(1);
      setColorHex(parentCollection?.color || "#3b82f6");
      setSelectedBadges([]);
      setCustomDomain("");
      setIncludeSubdomains(true);
      setProFeatureError(null);
      setError(null);

      // Fetch user limits when dialog opens (now uses efficient endpoint)
      fetchUserLimits();
    }
  }, [isOpen, parentCollection, fetchUserLimits]);

  const handleClose = () => {
    setName("");
    setDescription("");
    setIconId(1);
    setColorHex("#3b82f6");
    setSelectedBadges([]);
    setCustomDomain("");
    setIncludeSubdomains(true);
    setProFeatureError(null);
    setError(null);
    onClose();
  };

  // Domain validation function
  const isValidDomain = (domain: string): boolean => {
    // Remove protocol if present
    const cleanDomain = domain
      .replace(/^https?:\/\//, "")
      .replace(/^www\./, "");

    // Basic domain regex pattern
    const domainRegex =
      /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

    // Check if it matches the pattern and has at least one dot
    if (!domainRegex.test(cleanDomain) || !cleanDomain.includes(".")) {
      return false;
    }

    // Check for valid TLD (at least 2 characters)
    const parts = cleanDomain.split(".");
    const tld = parts[parts.length - 1];
    if (tld.length < 2) {
      return false;
    }

    // Additional checks
    if (cleanDomain.length > 253) return false; // Max domain length
    if (cleanDomain.startsWith(".") || cleanDomain.endsWith(".")) return false;
    if (cleanDomain.includes("..")) return false; // No consecutive dots

    return true;
  };

  const handleAddDomain = () => {
    if (!isPro) {
      setProFeatureError("Auto-categorization requires a Pro subscription");
      return;
    }

    const trimmedDomain = customDomain.trim().toLowerCase();

    if (!trimmedDomain) {
      setProFeatureError("Please enter a domain");
      return;
    }

    // Validate domain format
    if (!isValidDomain(trimmedDomain)) {
      setProFeatureError(
        "Please enter a valid domain (e.g., example.com, subdomain.example.com)"
      );
      return;
    }

    // Check if domain already exists
    if (selectedBadges.includes(trimmedDomain)) {
      setProFeatureError("This domain is already added");
      return;
    }

    // Add the domain
    setSelectedBadges([...selectedBadges, trimmedDomain]);
    setCustomDomain("");
    setProFeatureError(null);
  };

  const removeDomain = (domain: string) => {
    setSelectedBadges(selectedBadges.filter((d) => d !== domain));
  };

  const handleUpgradeClick = (source: string = "nested_collection") => {
    // Close the dialog
    handleClose();

    // For Chrome extension context, use chrome.tabs.update for navigation in same tab
    if (typeof chrome !== "undefined" && chrome.tabs && chrome.runtime) {
      try {
        // Get the current tab and update its URL
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
          if (tabs[0]?.id) {
            chrome.tabs.update(tabs[0].id, {
              url: chrome.runtime.getURL(
                `viewer.html#/pricing?source=${source}`
              ),
            });
          } else {
            // Fallback to direct location change if we can't get the current tab
            window.location.href = chrome.runtime.getURL(
              `viewer.html#/pricing?source=${source}`
            );
          }
        });
        return;
      } catch (err) {
      }
    }

    // Regular web app fallbacks
    setTimeout(() => {
      try {
        // Attempt 1: React Router
        navigate(`/pricing?source=${source}`);
      } catch (navError) {
        try {
          // Attempt 2: Direct location change
          window.location.href = `/pricing?source=${source}`;
        } catch (err2) {
        }
      }
    }, 100);
  };

  const handleCreateCollection = async () => {
    setError(null);

    if (!name.trim()) {
      setError("Collection name is required");
      return;
    }

    if (!parentCollection) {
      setError("Parent collection is required");
      return;
    }

    // Check nested collection limits for free users
    if (!isPro) {
      // Check if user can create more nested collections
      if (!canCreateNestedCollection()) {
        setError(
          "You've reached the maximum number of nested collections (3) for your free plan. Upgrade to Pro for unlimited nested collections."
        );
        return;
      }

      // Check if parent is already nested (free users cannot nest under nested)
      if (parentCollection.is_nested) {
        setError(
          "Free users cannot create nested collections under already nested collections. Upgrade to Pro for unlimited nesting levels."
        );
        return;
      }
    }

    try {
      setIsCreating(true);

      // Check if user is trying to use auto-collection without Pro
      if (!isPro && selectedBadges.length > 0) {
        setProFeatureError("Auto-categorization requires a Pro subscription");
        return;
      }

      const domainFilters = selectedBadges
        .filter(
          (domain) =>
            domain && typeof domain === "string" && domain.trim() !== ""
        )
        .map((domain) =>
          typeof domain === "string" ? domain.trim().toLowerCase() : ""
        );


      const newCollection = await createCollection(name.trim(), {
        description: description || "",
        icon: (
          ICON_OPTIONS.find((opt) => opt.id === iconId)?.name || "folder"
        ).toLowerCase(),
        color: colorHex,
        domain_filters: domainFilters,
        isAutoCollection: domainFilters.length > 0,
        includeSubdomains: includeSubdomains,
        isNested: true, // Explicitly set to true
        parent: parentCollection.id, // Pass the parent's ID
      });

      toast.success(`Created nested collection: ${name}`);

      if (onCollectionCreated) {
        onCollectionCreated(newCollection);
      }

      handleClose();
    } catch (error: any) {
      setError(error.message || "Failed to create nested collection");
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent
        className="sm:max-w-[520px] border-2 border-primary/20 bg-gradient-to-br from-background via-card to-card/90 backdrop-blur-sm shadow-2xl rounded-2xl p-0 flex flex-col overflow-hidden"
        style={{ height: "85vh" }}
      >
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="flex flex-col h-full overflow-hidden"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleCreateCollection();
            }}
            className="flex flex-col h-full overflow-hidden"
          >
            {/* Header: Fixed height */}
            <div className="p-6 pb-4 flex-shrink-0 border-b-2 border-gradient-to-r from-primary/20 to-secondary/20">
              <DialogHeader>
                <div className="flex items-center gap-3 mb-2">
                  <div className="flex items-center justify-center bg-gradient-to-br from-primary/10 to-primary/5 border border-primary/20 rounded-xl p-3 shadow-sm">
                    <FolderPlus className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <DialogTitle className="text-2xl font-bold bg-gradient-to-r from-foreground to-foreground/80 bg-clip-text text-transparent">
                      Create Nested Collection
                    </DialogTitle>
                    <DialogDescription className="text-sm text-muted-foreground mt-1">
                      Create a nested collection under {parentCollection?.name}.
                    </DialogDescription>
                  </div>
                </div>

                {/* Error display */}
                {error && (
                  <div className="mt-4 p-3 bg-red-500/10 text-red-500 border-2 border-red-500/20 rounded-xl text-sm">
                    {error}
                  </div>
                )}
              </DialogHeader>
            </div>

            {/* ScrollArea: Takes remaining space */}
            <ScrollArea className="flex-grow px-6 py-4 overflow-y-auto min-h-0">
              <div className="space-y-6 pb-2">
                {/* Name field */}
                <div className="space-y-3">
                  <Label
                    htmlFor="name"
                    className="text-sm font-semibold flex items-center text-foreground"
                  >
                    <div className="flex items-center justify-center bg-primary/10 rounded-lg p-1.5 mr-3">
                      <Layout className="h-4 w-4 text-primary" />
                    </div>
                    Collection Name
                    <span className="text-destructive ml-1">*</span>
                  </Label>
                  <div className="relative">
                    <Input
                      id="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Enter a name for your nested collection"
                      className="h-12 border-2 border-primary/60 bg-card/50 hover:border-primary hover:bg-card/70 focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/20 focus-visible:ring-offset-0 focus-visible:bg-card transition-all duration-200 text-base rounded-xl px-4 font-medium placeholder:text-muted-foreground/60"
                      required
                      autoFocus
                    />
                    <div className="absolute inset-0 bg-gradient-to-r from-primary/3 to-transparent opacity-0 hover:opacity-100 transition-opacity duration-200 rounded-xl pointer-events-none" />
                  </div>
                </div>

                {/* Description field */}
                <div className="space-y-3">
                  <Label
                    htmlFor="description"
                    className="text-sm font-semibold flex items-center text-foreground"
                  >
                    <div className="flex items-center justify-center bg-secondary/10 rounded-lg p-1.5 mr-3">
                      <PenLine className="h-4 w-4 text-secondary" />
                    </div>
                    Description (Optional)
                  </Label>
                  <div className="relative">
                    <Input
                      id="description"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Add a short description to help remember what this collection is for"
                      className="h-12 border-2 border-primary/60 bg-card/50 hover:border-primary hover:bg-card/70 focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/20 focus-visible:ring-offset-0 focus-visible:bg-card transition-all duration-200 text-base rounded-xl px-4 font-medium placeholder:text-muted-foreground/60"
                    />
                    <div className="absolute inset-0 bg-gradient-to-r from-primary/3 to-transparent opacity-0 hover:opacity-100 transition-opacity duration-200 rounded-xl pointer-events-none" />
                  </div>
                </div>

                {/* Icon and Color fields */}
                <div className="space-y-3">
                  <Label className="text-sm font-semibold flex items-center text-foreground">
                    <div className="flex items-center justify-center bg-purple-500/10 rounded-lg p-1.5 mr-3">
                      <Palette className="h-4 w-4 text-purple-500" />
                    </div>
                    Appearance
                  </Label>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label
                        htmlFor="icon"
                        className="text-xs font-medium text-muted-foreground ml-1"
                      >
                        Icon
                      </Label>
                      <Select
                        value={String(iconId)}
                        onValueChange={(val) => setIconId(Number(val))}
                      >
                        <SelectTrigger
                          id="icon"
                          className="h-12 border-2 border-primary/60 bg-card/50 hover:border-primary hover:bg-card/70 focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/20 focus-visible:ring-offset-0 focus-visible:bg-card transition-all duration-200 rounded-xl"
                        >
                          <SelectValue placeholder="Select icon">
                            <div className="flex items-center">
                              <div
                                className="flex items-center justify-center w-5 h-5 rounded-lg bg-current/10 mr-3"
                                style={{ color: colorHex }}
                              >
                                {ICON_OPTIONS.find((opt) => opt.id === iconId)
                                  ?.icon || <Folder className="h-4 w-4" />}
                              </div>
                              <span className="font-medium">
                                {ICON_OPTIONS.find((opt) => opt.id === iconId)
                                  ?.label || "Folder"}
                              </span>
                            </div>
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent className="border-2 border-border/60 bg-card/95 backdrop-blur-sm shadow-xl rounded-xl">
                          <ScrollArea className="h-[200px]">
                            <div className="grid grid-cols-2 gap-1 py-2 px-1">
                              {ICON_OPTIONS.map((option) => (
                                <SelectItem
                                  key={option.id}
                                  value={String(option.id)}
                                  className="flex items-center focus:bg-primary/10 cursor-pointer rounded-lg p-2 hover:bg-accent/50 transition-colors"
                                >
                                  <div className="flex items-center">
                                    <div
                                      className="flex items-center justify-center w-4 h-4 rounded mr-2"
                                      style={{ color: colorHex }}
                                    >
                                      {option.icon}
                                    </div>
                                    <span className="text-sm">
                                      {option.label}
                                    </span>
                                  </div>
                                </SelectItem>
                              ))}
                            </div>
                          </ScrollArea>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label
                        htmlFor="color"
                        className="text-xs font-medium text-muted-foreground ml-1"
                      >
                        Color
                      </Label>
                      <Select value={colorHex} onValueChange={setColorHex}>
                        <SelectTrigger
                          id="color"
                          className="h-12 border-2 border-primary/60 bg-card/50 hover:border-primary hover:bg-card/70 focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/20 focus-visible:ring-offset-0 focus-visible:bg-card transition-all duration-200 rounded-xl"
                        >
                          <SelectValue placeholder="Select color">
                            <div className="flex items-center">
                              <div
                                className="w-5 h-5 rounded-lg mr-3 border border-border/50 shadow-sm"
                                style={{ backgroundColor: colorHex }}
                              />
                              <span className="font-medium capitalize">
                                {COLOR_OPTIONS.find((c) => c.value === colorHex)
                                  ?.label || "Blue"}
                              </span>
                            </div>
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent className="border-2 border-border/60 bg-card/95 backdrop-blur-sm shadow-xl rounded-xl">
                          <ScrollArea className="h-[200px]">
                            <div className="grid grid-cols-3 gap-1 py-2 px-1">
                              {COLOR_OPTIONS.map((option) => (
                                <SelectItem
                                  key={option.value}
                                  value={option.value}
                                  className="focus:bg-primary/10 cursor-pointer rounded-lg p-2 hover:bg-accent/50 transition-colors"
                                >
                                  <div className="flex items-center">
                                    <div
                                      className="w-4 h-4 rounded-full mr-2 border border-border/50"
                                      style={{ backgroundColor: option.value }}
                                    />
                                    <span className="capitalize text-sm font-medium">
                                      {option.label}
                                    </span>
                                  </div>
                                </SelectItem>
                              ))}
                            </div>
                          </ScrollArea>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>

                {/* Domain filters section */}
                <div className="space-y-3 pt-2">
                  <div className="flex items-center gap-2">
                    <Label className="text-sm font-semibold flex items-center text-foreground">
                      <div className="flex items-center justify-center bg-emerald-500/10 rounded-lg p-1.5 mr-3">
                        <Globe className="h-4 w-4 text-emerald-500" />
                      </div>
                      Auto categorize
                    </Label>

                    {/* PRO Badge - Only show for free users */}
                    {!isPro && (
                      <Badge
                        variant="outline"
                        className="bg-gradient-to-r from-amber-500 to-yellow-500 text-white border-0 font-medium px-2 py-0.5 text-[10px] rounded-md shadow-sm"
                      >
                        <Crown className="h-2.5 w-2.5 mr-0.5" /> PRO
                      </Badge>
                    )}

                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger>
                          <Button
                            variant="ghost"
                            size="icon"
                            type="button"
                            className="h-5 w-5 p-0 text-muted-foreground hover:text-foreground"
                            onClick={(e) => e.preventDefault()}
                          >
                            <HelpCircle className="h-4 w-4" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent
                          side="top"
                          align="center"
                          className="max-w-sm text-xs p-4 bg-card/95 backdrop-blur-sm text-foreground border border-primary/20 shadow-xl rounded-lg animate-in fade-in-50 duration-200"
                        >
                          <div className="space-y-3">
                            <div className="flex items-center gap-2">
                              <div className="bg-amber-500/10 p-1.5 rounded-md">
                                <Sparkles className="h-4 w-4 text-amber-500" />
                              </div>
                              <h4 className="font-semibold text-base text-primary">
                                Auto-Categorization
                              </h4>
                              {!isPro && (
                                <Badge
                                  variant="outline"
                                  className="bg-gradient-to-r from-amber-500 to-yellow-500 text-white border-0 font-medium ml-auto px-2 py-0.5 text-[10px] rounded-md shadow-sm"
                                >
                                  <Crown className="h-2.5 w-2.5 mr-0.5" /> PRO
                                </Badge>
                              )}
                            </div>

                            <p className="text-sm leading-relaxed">
                              This powerful feature automatically organizes your
                              bookmarks based on their website domains.
                            </p>

                            <div className="bg-muted/30 p-3 rounded-md space-y-2 border border-border/50">
                              <div className="flex items-start gap-2">
                                <div className="bg-green-500/10 p-1 rounded-full mt-0.5">
                                  <Check className="h-3 w-3 text-green-500" />
                                </div>
                                <p className="text-xs leading-tight">
                                  Add domain filters like{" "}
                                  <code className="bg-background px-1.5 py-0.5 rounded text-primary font-mono">
                                    github.com
                                  </code>{" "}
                                  or{" "}
                                  <code className="bg-background px-1.5 py-0.5 rounded text-primary font-mono">
                                    youtube.com
                                  </code>
                                </p>
                              </div>

                              <div className="flex items-start gap-2">
                                <div className="bg-green-500/10 p-1 rounded-full mt-0.5">
                                  <Check className="h-3 w-3 text-green-500" />
                                </div>
                                <p className="text-xs leading-tight">
                                  When you save links from these domains,
                                  they'll be automatically added to this
                                  collection
                                </p>
                              </div>

                              <div className="flex items-start gap-2">
                                <div className="bg-green-500/10 p-1 rounded-full mt-0.5">
                                  <Check className="h-3 w-3 text-green-500" />
                                </div>
                                <p className="text-xs leading-tight">
                                  Perfect for organizing topic-specific websites
                                  or your favorite platforms
                                </p>
                              </div>
                            </div>

                            {!isPro && (
                              <div className="bg-amber-500/10 p-3 rounded-md flex items-start gap-2 border border-amber-500/20">
                                <Lock className="h-4 w-4 text-amber-500 mt-0.5 flex-shrink-0" />
                                <div>
                                  <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
                                    Upgrade to Pro
                                  </p>
                                  <p className="text-xs leading-tight mt-1">
                                    Unlock auto-categorization and many other
                                    premium features with a Pro subscription.
                                  </p>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="mt-2 h-7 text-xs bg-gradient-to-r from-amber-500 to-yellow-500 text-white border-0 hover:opacity-90"
                                    onClick={() =>
                                      handleUpgradeClick("auto_collection")
                                    }
                                  >
                                    <Crown className="h-3 w-3 mr-1" /> Upgrade
                                  </Button>
                                </div>
                              </div>
                            )}
                          </div>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </div>

                  {/* Error message for Pro feature */}
                  {proFeatureError && (
                    <div className="bg-red-500/10 border border-red-500/20 rounded-md p-2.5 flex items-start gap-2 text-sm text-red-600 dark:text-red-400 mb-2">
                      <Lock className="h-4 w-4 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="font-medium">{proFeatureError}</p>
                        {!isPro && (
                          <>
                            <p className="text-xs mt-1">
                              Upgrade to Pro to use this feature and unlock
                              other premium benefits.
                            </p>
                            <Button
                              variant="outline"
                              size="sm"
                              className="mt-2 h-7 text-xs bg-gradient-to-r from-amber-500 to-yellow-500 text-white border-0 hover:opacity-90"
                              onClick={() =>
                                handleUpgradeClick("auto_collection")
                              }
                            >
                              <Crown className="h-3 w-3 mr-1" /> Upgrade
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-col gap-3">
                    {/* Existing domains badges */}
                    <div className="flex flex-wrap gap-2 min-h-[32px] p-3 bg-gradient-to-r from-muted/30 to-muted/10 border-2 border-dashed border-border/40 rounded-xl">
                      {selectedBadges.length === 0 ? (
                        <span className="text-sm text-muted-foreground font-medium flex items-center">
                          <Globe className="h-4 w-4 mr-2" />
                          No domains added yet.
                        </span>
                      ) : (
                        selectedBadges.map((domain) => (
                          <Badge
                            key={domain}
                            variant="outline"
                            className="flex items-center gap-2 rounded-lg py-2 px-3 text-sm font-medium bg-gradient-to-r from-primary/10 to-primary/5 border-primary/20 hover:bg-primary/20 transition-colors"
                          >
                            <span className="truncate">{domain}</span>
                            <button
                              onClick={() => removeDomain(domain)}
                              className="text-muted-foreground hover:text-foreground transition-colors duration-200 rounded-sm"
                              type="button"
                              disabled={!isPro}
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </Badge>
                        ))
                      )}
                    </div>

                    {/* Custom domain input and add button */}
                    <div className="flex items-center gap-3">
                      <div className="relative flex-1">
                        <Input
                          value={customDomain}
                          onChange={(e) => setCustomDomain(e.target.value)}
                          placeholder={
                            isPro
                              ? "Enter a custom domain (e.g., github.com)"
                              : "Pro feature - Upgrade to add domains"
                          }
                          className="h-12 border-2 border-primary/60 bg-card/50 hover:border-primary hover:bg-card/70 focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/20 focus-visible:ring-offset-0 focus-visible:bg-card transition-all duration-200 text-base rounded-xl px-4 font-medium placeholder:text-muted-foreground/60"
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleAddDomain();
                            }
                          }}
                          disabled={!isPro}
                        />
                        <div className="absolute inset-0 bg-gradient-to-r from-primary/3 to-transparent opacity-0 hover:opacity-100 transition-opacity duration-200 rounded-xl pointer-events-none" />
                      </div>
                      <Button
                        onClick={handleAddDomain}
                        className={`h-12 px-6 bg-gradient-to-r text-white font-semibold active:scale-95 transition-all duration-200 rounded-xl shadow-sm ${
                          !isPro
                            ? "from-gray-400 to-gray-500 opacity-50 cursor-not-allowed"
                            : "from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700"
                        }`}
                        type="button"
                        disabled={!isPro}
                      >
                        {isPro ? (
                          <>
                            <PlusCircle className="h-4 w-4 mr-2" />
                            Add Domain
                          </>
                        ) : (
                          <>
                            <Lock className="h-4 w-4 mr-2" />
                            Pro Only
                          </>
                        )}
                      </Button>
                    </div>

                    {/* Domain Settings - Include Subdomains */}
                    <div className="bg-gradient-to-r from-muted/20 to-muted/10 border border-border/40 rounded-xl p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <Settings className="h-4 w-4 text-primary" />
                        <Label className="text-sm font-medium">
                          Domain Settings
                        </Label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <input
                          type="checkbox"
                          id="includeSubdomains"
                          checked={includeSubdomains}
                          onChange={(e) =>
                            setIncludeSubdomains(e.target.checked)
                          }
                          className="w-4 h-4 text-primary bg-background border-2 border-border/60 rounded focus:ring-primary focus:ring-2 transition-all"
                          disabled={!isPro}
                        />
                        <Label
                          htmlFor="includeSubdomains"
                          className="text-sm text-muted-foreground"
                        >
                          Include subdomains (e.g., blog.example.com for
                          example.com)
                        </Label>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </ScrollArea>

            {/* Footer: Fixed height with enhanced styling */}
            <div className="sticky bottom-0 bg-gradient-to-r from-card/95 to-background/95 backdrop-blur-sm border-t-2 border-gradient-to-r from-primary/20 to-secondary/20 p-6 mt-auto flex-shrink-0">
              <DialogFooter className="flex justify-between sm:justify-between">
                <Button
                  variant="ghost"
                  type="button"
                  onClick={handleClose}
                  className="text-muted-foreground hover:text-foreground hover:bg-accent transition-all duration-200 px-6 h-12 rounded-xl font-medium"
                  disabled={isCreating}
                >
                  Cancel
                </Button>

                <Button
                  type="submit"
                  disabled={!name.trim() || isCreating}
                  className="bg-gradient-to-r from-primary to-primary/90 hover:from-primary/90 hover:to-primary/80 text-primary-foreground active:scale-95 transition-all duration-200 shadow-lg px-6 h-12 rounded-xl font-semibold"
                >
                  <motion.div
                    className="flex items-center gap-2"
                    whileTap={{ scale: 0.97 }}
                  >
                    {isCreating ? (
                      <>
                        <div className="h-4 w-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                        Creating...
                      </>
                    ) : (
                      <>
                        <Check className="h-4 w-4" />
                        Create Collection
                      </>
                    )}
                  </motion.div>
                </Button>
              </DialogFooter>
            </div>
          </form>
        </motion.div>
      </DialogContent>
    </Dialog>
  );
};
