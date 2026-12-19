import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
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
  Code,
  Brain,
  BookOpen,
  Edit2,
  Loader2,
  Crown,
  Lock,
  Sparkles,
  Layout,
  PenLine,
  Palette,
} from "lucide-react";
import { Collection } from "@/types/collection";
import { collectionService } from "@/services/collectionService";
import { useUserStore } from "@/stores/useUserStore";
import { toast } from "sonner";

// Icon options
const ICON_OPTIONS = [
  {
    id: 1,
    name: "folder",
    label: "Folder",
    icon: <Folder className="h-4 w-4" />,
  },
  { id: 2, name: "star", label: "Star", icon: <Star className="h-4 w-4" /> },
  { id: 3, name: "heart", label: "Heart", icon: <Heart className="h-4 w-4" /> },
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
  { id: 7, name: "code", label: "Code", icon: <Code className="h-4 w-4" /> },
  { id: 8, name: "brain", label: "Brain", icon: <Brain className="h-4 w-4" /> },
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
  { id: 14, name: "tag", label: "Tag", icon: <Tag className="h-4 w-4" /> },
  {
    id: 15,
    name: "coffee",
    label: "Coffee",
    icon: <Coffee className="h-4 w-4" />,
  },
  { id: 16, name: "film", label: "Film", icon: <Film className="h-4 w-4" /> },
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
    name: "sparkles",
    label: "Sparkles",
    icon: <Sparkles className="h-4 w-4" />,
  },
];

// Color options
const COLOR_OPTIONS = [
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

interface EditNestedCollectionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  collection: Collection | null;
  onCollectionUpdated?: (collection: Collection) => void;
}

export const EditNestedCollectionDialog: React.FC<
  EditNestedCollectionDialogProps
> = ({ open, onOpenChange, collection, onCollectionUpdated }) => {

  // Add alert when dialog should be open
  if (open && collection) {
    // Uncomment for debugging: alert(`Dialog should be open for: ${collection.name}`);
  }

  // Form state
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [iconId, setIconId] = useState(1);
  const [colorHex, setColorHex] = useState("#3b82f6");
  const [domainFilters, setDomainFilters] = useState<string[]>([]);
  const [customDomain, setCustomDomain] = useState("");
  const [includeSubdomains, setIncludeSubdomains] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Get user plan
  const userPlan = useUserStore((state) => state.userPlan);
  const isPro = userPlan?.startsWith("pro");

  // Initialize form when collection changes
  useEffect(() => {
    if (collection && open) {

      setName(collection.name || "");
      setDescription(collection.description || "");
      setColorHex(collection.color || "#3b82f6");
      setDomainFilters(collection.domain_filters || []);
      setIncludeSubdomains(collection.include_subdomains !== false);

      // Find icon
      const foundIcon = ICON_OPTIONS.find(
        (opt) => opt.name === collection.icon
      );
      setIconId(foundIcon ? foundIcon.id : 1);

      setError(null);
      setCustomDomain("");
    }
  }, [collection, open]);

  // Reset form when dialog closes
  useEffect(() => {
    if (!open) {
      setError(null);
      setIsSaving(false);
    }
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!collection) {
      setError("No collection to update");
      return;
    }

    if (!name.trim()) {
      setError("Collection name is required");
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      const selectedIcon = ICON_OPTIONS.find((opt) => opt.id === iconId);

      const updates = {
        name: name.trim(),
        description: description.trim(),
        icon: selectedIcon?.name || "folder",
        color: colorHex,
        domain_filters: domainFilters,
        is_auto_collection: domainFilters.length > 0,
        include_subdomains: includeSubdomains,
      };



      const updatedCollection = await collectionService.updateCollection(
        collection.id,
        updates
      );


      toast.success("Collection updated successfully");

      if (onCollectionUpdated) {
        onCollectionUpdated(updatedCollection);
      }

      onOpenChange(false);
    } catch (error: any) {
      setError(error.message || "Failed to update collection");
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddDomain = () => {
    if (!isPro) {
      setError("Auto-categorization requires a Pro subscription");
      return;
    }

    const domain = customDomain.trim().toLowerCase();
    if (!domain) {
      setError("Please enter a domain");
      return;
    }

    if (domainFilters.includes(domain)) {
      setError("Domain already added");
      return;
    }

    setDomainFilters([...domainFilters, domain]);
    setCustomDomain("");
    setError(null);
  };

  const removeDomain = (domain: string) => {
    setDomainFilters(domainFilters.filter((d) => d !== domain));
  };

  // Don't render if no collection
  if (!collection) {
    return null;
  }


  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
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
            onSubmit={handleSubmit}
            className="flex flex-col h-full overflow-hidden"
          >
            {/* Header: Fixed height */}
            <div className="p-6 pb-4 flex-shrink-0 border-b-2 border-gradient-to-r from-primary/20 to-secondary/20">
              <DialogHeader>
                <div className="flex items-center gap-3 mb-2">
                  <div className="flex items-center justify-center bg-gradient-to-br from-primary/10 to-primary/5 border border-primary/20 rounded-xl p-3 shadow-sm">
                    <Edit2 className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <DialogTitle className="text-2xl font-bold bg-gradient-to-r from-foreground to-foreground/80 bg-clip-text text-transparent">
                      Edit Nested Collection
                    </DialogTitle>
                    <DialogDescription className="text-sm text-muted-foreground mt-1">
                      Update your nested collection settings and appearance.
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
                          <SelectValue>
                            <div className="flex items-center">
                              <div
                                className="flex items-center justify-center w-5 h-5 rounded-lg bg-current/10 mr-3"
                                style={{ color: colorHex }}
                              >
                                {
                                  ICON_OPTIONS.find((opt) => opt.id === iconId)
                                    ?.icon
                                }
                              </div>
                              <span className="font-medium">
                                {
                                  ICON_OPTIONS.find((opt) => opt.id === iconId)
                                    ?.label
                                }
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
                          <SelectValue>
                            <div className="flex items-center">
                              <div
                                className="w-5 h-5 rounded-lg mr-3 border border-border/50 shadow-sm"
                                style={{ backgroundColor: colorHex }}
                              />
                              <span className="font-medium capitalize">
                                {
                                  COLOR_OPTIONS.find(
                                    (c) => c.value === colorHex
                                  )?.label
                                }
                              </span>
                            </div>
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent className="border-2 border-border/60 bg-card/95 backdrop-blur-sm shadow-xl rounded-xl">
                          <ScrollArea className="h-[150px]">
                            <div className="py-2">
                              {COLOR_OPTIONS.map((option) => (
                                <SelectItem
                                  key={option.value}
                                  value={option.value}
                                  className="flex items-center focus:bg-primary/10 cursor-pointer rounded-lg p-2 hover:bg-accent/50 transition-colors"
                                >
                                  <div className="flex items-center">
                                    <div
                                      className="w-4 h-4 rounded-full mr-3 border border-border/50 shadow-sm"
                                      style={{ backgroundColor: option.value }}
                                    />
                                    <span className="text-sm font-medium">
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
                    {!isPro && (
                      <Badge
                        variant="outline"
                        className="bg-gradient-to-r from-amber-500 to-yellow-500 text-white border-0 font-medium px-2 py-0.5 text-[10px] rounded-md shadow-sm"
                      >
                        <Crown className="h-2.5 w-2.5 mr-0.5" /> PRO
                      </Badge>
                    )}
                  </div>

                  <div className="flex flex-col gap-3">
                    {/* Existing domains badges */}
                    <div className="flex flex-wrap gap-2 min-h-[32px] p-3 bg-gradient-to-r from-muted/30 to-muted/10 border-2 border-dashed border-border/40 rounded-xl">
                      {domainFilters.length === 0 ? (
                        <span className="text-sm text-muted-foreground font-medium flex items-center">
                          <Globe className="h-4 w-4 mr-2" />
                          No domains added yet.
                        </span>
                      ) : (
                        domainFilters.map((domain) => (
                          <Badge
                            key={domain}
                            variant="outline"
                            className="flex items-center gap-2 rounded-lg py-2 px-3 text-sm font-medium bg-gradient-to-r from-primary/10 to-primary/5 border-primary/20 hover:bg-primary/20 transition-colors"
                          >
                            <span className="truncate">{domain}</span>
                            <button
                              type="button"
                              onClick={() => removeDomain(domain)}
                              className="text-muted-foreground hover:text-foreground transition-colors duration-200 rounded-sm"
                              disabled={!isPro}
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </Badge>
                        ))
                      )}
                    </div>

                    {/* Add domain */}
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
                          disabled={!isPro}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleAddDomain();
                            }
                          }}
                        />
                        <div className="absolute inset-0 bg-gradient-to-r from-primary/3 to-transparent opacity-0 hover:opacity-100 transition-opacity duration-200 rounded-xl pointer-events-none" />
                      </div>
                      <Button
                        type="button"
                        onClick={handleAddDomain}
                        disabled={!isPro}
                        className={`h-12 px-6 bg-gradient-to-r text-white font-semibold active:scale-95 transition-all duration-200 rounded-xl shadow-sm ${
                          !isPro
                            ? "from-gray-400 to-gray-500 opacity-50 cursor-not-allowed"
                            : "from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700"
                        }`}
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
                  type="button"
                  variant="ghost"
                  onClick={() => onOpenChange(false)}
                  className="text-muted-foreground hover:text-foreground hover:bg-accent transition-all duration-200 px-6 h-12 rounded-xl font-medium"
                  disabled={isSaving}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={!name.trim() || isSaving}
                  className="bg-gradient-to-r from-primary to-primary/90 hover:from-primary/90 hover:to-primary/80 text-primary-foreground active:scale-95 transition-all duration-200 shadow-lg px-6 h-12 rounded-xl font-semibold"
                >
                  <motion.div
                    className="flex items-center gap-2"
                    whileTap={{ scale: 0.97 }}
                  >
                    {isSaving ? (
                      <>
                        <div className="h-4 w-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Check className="h-4 w-4" />
                        Save Changes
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
