import React, { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Filter,
  Layers,
  Link,
  Image,
  ArrowUpDown,
  Check,
  X,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type ContentType = "all" | "links" | "screenshots";
export type SortOption =
  | "newest"
  | "oldest"
  | "alphabetical"
  | "reverseAlphabetical";

interface FilterPopoverProps {
  contentType: ContentType;
  sortOption: SortOption;
  onContentTypeChange: (type: ContentType) => void;
  onSortOptionChange: (option: SortOption) => void;
  onApply: () => void;
  className?: string;
  disabled?: boolean;
  showContentTypeFilter?: boolean;
}

const contentTypeOptions = [
  {
    value: "all" as ContentType,
    label: "All",
    icon: Layers,
    color: "bg-blue-500",
    accent: "text-blue-500",
  },
  {
    value: "links" as ContentType,
    label: "Links",
    icon: Link,
    color: "bg-green-500",
    accent: "text-green-500",
  },
  {
    value: "screenshots" as ContentType,
    label: "Screenshots",
    icon: Image,
    color: "bg-purple-500",
    accent: "text-purple-500",
  },
];

const sortOptions = [
  {
    value: "newest" as SortOption,
    label: "Newest",
    color: "bg-blue-500",
    accent: "text-blue-500",
  },
  {
    value: "oldest" as SortOption,
    label: "Oldest",
    color: "bg-green-500",
    accent: "text-green-500",
  },
  {
    value: "alphabetical" as SortOption,
    label: "A→Z",
    color: "bg-purple-500",
    accent: "text-purple-500",
  },
  {
    value: "reverseAlphabetical" as SortOption,
    label: "Z→A",
    color: "bg-orange-500",
    accent: "text-orange-500",
  },
];

export function FilterPopover({
  contentType,
  sortOption,
  onContentTypeChange,
  onSortOptionChange,
  onApply,
  className,
  disabled = false,
  showContentTypeFilter = true,
}: FilterPopoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [tempContentType, setTempContentType] = useState(contentType);
  const [tempSortOption, setTempSortOption] = useState(sortOption);
  const [activeTab, setActiveTab] = useState<"content" | "sort">("content");
  const dropdownRef = useRef<HTMLDivElement>(null);


  // Update local state when props change
  useEffect(() => {
    setTempContentType(contentType);
    setTempSortOption(sortOption);
  }, [contentType, sortOption]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      return () =>
        document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [isOpen]);

  const handleApply = () => {
    if (showContentTypeFilter) {
      onContentTypeChange(tempContentType);
    }
    onSortOptionChange(tempSortOption);
    onApply();
    setIsOpen(false);
  };

  const handleReset = () => {
    if (showContentTypeFilter) {
      setTempContentType("all");
    }
    setTempSortOption("newest");
  };

  const getActiveFiltersCount = () => {
    let count = 0;
    if (showContentTypeFilter && contentType !== "all") count++;
    if (sortOption !== "newest") count++;
    return count;
  };

  const activeFiltersCount = getActiveFiltersCount();
  const hasActiveFilters = activeFiltersCount > 0;

  return (
    <div className={cn("relative", className)} ref={dropdownRef}>
      {/* Filter Button with enhanced styling */}
      <Button
        variant="outline"
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "h-9 bg-background border-2 transition-all duration-300 font-medium rounded-lg shadow-md group overflow-hidden relative",
          isOpen
            ? "border-primary bg-primary/5 shadow-lg shadow-primary/20 scale-105"
            : "border-primary/60 hover:border-primary hover:shadow-lg hover:shadow-primary/10",
          disabled && "opacity-50 cursor-not-allowed"
        )}
      >
        {/* Animated background */}
        <div
          className={cn(
            "absolute inset-0 bg-gradient-to-r from-primary/10 to-transparent opacity-0 transition-opacity duration-300",
            isOpen && "opacity-100"
          )}
        />

        <div className="relative flex items-center">
          <Filter
            className={cn(
              "h-4 w-4 mr-2 transition-all duration-300",
              isOpen ? "rotate-180 text-primary" : "group-hover:scale-110"
            )}
          />
          <span
            className={cn(
              "transition-colors duration-300",
              isOpen ? "text-primary font-semibold" : ""
            )}
          >
            Filters
          </span>
          {hasActiveFilters && (
            <Badge
              variant="secondary"
              className={cn(
                "ml-2 h-5 px-1.5 text-xs border transition-all duration-300",
                isOpen
                  ? "bg-primary text-primary-foreground border-primary animate-pulse"
                  : "bg-primary/10 text-primary border-primary/20"
              )}
            >
              {activeFiltersCount}
            </Badge>
          )}
        </div>
      </Button>

      {/* Compact Dropdown with Tabs */}
      {isOpen && (
        <div className="absolute right-0 top-full mt-2 w-72 bg-background/95 backdrop-blur-md border border-border/50 shadow-2xl rounded-xl overflow-hidden transform transition-all duration-300 ease-out animate-in slide-in-from-top-2 fade-in-0 z-[9999]">
          <div className="p-3">
            {/* Animated Header with Tabs */}
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-1">
                <Sparkles className="h-4 w-4 text-primary animate-pulse" />
                <span className="font-semibold text-sm bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent">
                  Quick Filters
                </span>
              </div>
              <div className="flex items-center gap-1">
                {hasActiveFilters && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleReset}
                    className="h-6 px-2 text-xs text-muted-foreground hover:text-primary transition-colors duration-200"
                  >
                    Reset
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsOpen(false)}
                  className="h-6 w-6 p-0 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-full transition-all duration-200"
                >
                  <X className="h-3 w-3" />
                </Button>
              </div>
            </div>

            {/* Horizontal Layout for Better Space Usage */}
            <div className="space-y-3">
              {/* Content Type - Horizontal Pills */}
              {showContentTypeFilter && (
                <div className="space-y-2">
                  <h6 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Content
                  </h6>
                  <div className="flex gap-1.5">
                    {contentTypeOptions.map((option) => {
                      const Icon = option.icon;
                      const isSelected = tempContentType === option.value;
                      return (
                        <button
                          key={option.value}
                          onClick={() => setTempContentType(option.value)}
                          className={cn(
                            "flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 text-xs rounded-lg border transition-all duration-200 hover:scale-105 active:scale-95 relative z-10",
                            isSelected
                              ? "bg-primary/10 border-primary/40 text-primary shadow-sm ring-1 ring-primary/20"
                              : "bg-background/50 border-border/50 hover:bg-accent/50 hover:border-primary/30"
                          )}
                        >
                          <Icon className="h-3 w-3" />
                          <span className="font-medium">{option.label}</span>
                          {isSelected && <Check className="h-2.5 w-2.5" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Sort Options - Horizontal Pills */}
              <div className="space-y-2">
                <h6 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Sort
                </h6>
                <div className="grid grid-cols-2 gap-1.5">
                  {sortOptions.map((option) => {
                    const isSelected = tempSortOption === option.value;
                    return (
                      <button
                        key={option.value}
                        onClick={() => setTempSortOption(option.value)}
                        className={cn(
                          "flex items-center justify-center gap-1.5 px-2 py-1.5 text-xs rounded-lg border transition-all duration-200 hover:scale-105 active:scale-95 relative z-10",
                          isSelected
                            ? "bg-primary/10 border-primary/40 text-primary shadow-sm ring-1 ring-primary/20"
                            : "bg-background/50 border-border/50 hover:bg-accent/50 hover:border-primary/30"
                        )}
                      >
                        <ArrowUpDown className="h-3 w-3" />
                        <span className="font-medium">{option.label}</span>
                        {isSelected && <Check className="h-2.5 w-2.5" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Compact Action Buttons */}
            <div className="flex gap-2 mt-4 pt-3 border-t border-border/50">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsOpen(false)}
                className="flex-1 h-8 text-xs border-border/30 hover:border-primary/30 transition-all duration-200 relative z-10"
              >
                Cancel
              </Button>
              <Button
                onClick={handleApply}
                size="sm"
                className={cn(
                  "flex-1 h-8 text-xs font-semibold transition-all duration-300 relative overflow-hidden group z-10",
                  "bg-gradient-to-r from-primary via-primary to-primary/80",
                  "hover:from-primary/90 hover:via-primary hover:to-primary",
                  "shadow-lg hover:shadow-xl hover:shadow-primary/25",
                  "transform hover:scale-105 active:scale-95"
                )}
              >
                <span className="relative z-20 flex items-center gap-1">
                  <Sparkles className="h-3 w-3" />
                  Apply
                </span>
                {/* Animated shine effect */}
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent transform -skew-x-12 -translate-x-full group-hover:translate-x-full transition-transform duration-700 z-10" />
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
