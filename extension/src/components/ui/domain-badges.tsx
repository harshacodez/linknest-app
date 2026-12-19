import React, { useState } from "react";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Globe, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface DomainBadgesProps {
  domains: string[];
  maxVisible?: number;
  size?: "sm" | "md" | "lg";
  variant?: "default" | "compact";
  className?: string;
}

export function DomainBadges({
  domains,
  maxVisible = 3,
  size = "md",
  variant = "default",
  className,
}: DomainBadgesProps) {
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);

  // Don't render anything if no domains
  if (!domains || domains.length === 0) {
    return null;
  }

  // Domains to show directly
  const visibleDomains = domains.slice(0, maxVisible);
  const hiddenDomains = domains.slice(maxVisible);
  const hasHiddenDomains = hiddenDomains.length > 0;

  const getBadgeClasses = () => {
    const baseClasses =
      "inline-flex items-center rounded-full border transition-all duration-200 font-medium select-none";

    switch (size) {
      case "sm":
        return cn(baseClasses, "text-xs py-0.5 px-2 h-5 gap-1");
      case "md":
        return cn(baseClasses, "text-xs py-1 px-2.5 h-6 gap-1");
      case "lg":
        return cn(baseClasses, "text-sm py-1.5 px-3 h-7 gap-1.5");
      default:
        return cn(baseClasses, "text-xs py-1 px-2.5 h-6 gap-1");
    }
  };

  const getIconSize = () => {
    switch (size) {
      case "sm":
        return "h-2.5 w-2.5";
      case "md":
        return "h-3 w-3";
      case "lg":
        return "h-3.5 w-3.5";
      default:
        return "h-3 w-3";
    }
  };

  const getMoreBadgeClasses = () => {
    const baseClasses =
      "inline-flex items-center rounded-full border transition-all duration-200 font-medium select-none cursor-pointer";

    switch (size) {
      case "sm":
        return cn(baseClasses, "text-xs py-0.5 px-2 h-5 gap-0.5");
      case "md":
        return cn(baseClasses, "text-xs py-1 px-2 h-6 gap-0.5");
      case "lg":
        return cn(baseClasses, "text-sm py-1.5 px-2.5 h-7 gap-1");
      default:
        return cn(baseClasses, "text-xs py-1 px-2 h-6 gap-0.5");
    }
  };

  // Determine if we should use horizontal scrolling for many visible domains
  const shouldUseScrolling = visibleDomains.length > 4;

  return (
    <div className={cn("flex items-center", className)}>
      {/* Domains container with optional scrolling */}
      <div
        className={cn(
          "flex gap-1.5",
          shouldUseScrolling &&
            "overflow-x-auto scrollbar-hide domain-badges-scroll max-w-[320px]",
          shouldUseScrolling && "pb-1" // Add padding for scrollbar space
        )}
      >
        {visibleDomains.map((domain, index) => (
          <div
            key={`${domain}-${index}`}
            className={cn(
              getBadgeClasses(),
              "border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-950/70 hover:border-blue-300 dark:hover:border-blue-700",
              "transition-colors duration-200",
              variant === "compact" &&
                "border-blue-200/60 dark:border-blue-800/60 bg-blue-50/70 dark:bg-blue-950/30"
            )}
          >
            <Globe
              className={cn(getIconSize(), "text-blue-600 dark:text-blue-400")}
            />
            <span className="truncate max-w-[120px]">{domain}</span>
          </div>
        ))}
      </div>

      {/* "More" badge with enhanced popover */}
      {hasHiddenDomains && (
        <div className="ml-1">
          <Popover open={isPopoverOpen} onOpenChange={setIsPopoverOpen}>
            <PopoverTrigger asChild>
              <div
                className={cn(
                  getMoreBadgeClasses(),
                  "border-border bg-muted hover:bg-muted/80 hover:border-border/80 text-muted-foreground hover:text-foreground",
                  "transition-colors duration-200"
                )}
                onClick={(e) => {
                  e.stopPropagation();
                  setIsPopoverOpen(!isPopoverOpen);
                }}
              >
                <span className="font-semibold">+{hiddenDomains.length}</span>
                <ChevronDown
                  className={cn(
                    getIconSize(),
                    "transition-transform duration-200",
                    isPopoverOpen && "rotate-180"
                  )}
                />
              </div>
            </PopoverTrigger>
            <PopoverContent
              className="w-72 p-0 border shadow-lg bg-popover text-popover-foreground"
              align="start"
              side="bottom"
              sideOffset={8}
              avoidCollisions={true}
              collisionPadding={20}
              onOpenAutoFocus={(e) => e.preventDefault()}
            >
              {/* Header */}
              <div className="p-3 border-b bg-muted/30">
                <div className="flex items-center gap-2">
                  <Globe className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  <h4 className="font-semibold text-sm">Collection Domains</h4>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {domains.length} domain{domains.length !== 1 ? "s" : ""}{" "}
                  configured for this collection
                </p>
              </div>

              {/* Scrollable content with fixed height - SAME AS COLLECTION BADGES */}
              <ScrollArea className="max-h-[240px]">
                <div className="p-2 space-y-1">
                  {domains.map((domain, index) => (
                    <div
                      key={`${domain}-${index}`}
                      className="flex items-center gap-3 p-2 rounded-md hover:bg-muted/50 transition-colors duration-200 border border-transparent hover:border-border/50"
                    >
                      <div className="flex-shrink-0 p-1.5 rounded-md bg-blue-100 dark:bg-blue-950/50">
                        <Globe className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <span className="text-sm font-medium truncate block">
                          {domain}
                        </span>
                        <p className="text-xs text-muted-foreground truncate mt-0.5">
                          Domain filter
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </PopoverContent>
          </Popover>
        </div>
      )}
    </div>
  );
}

// Compact version for tight spaces
export function CompactDomainBadges({
  domains,
  className,
}: {
  domains: string[];
  className?: string;
}) {
  return (
    <DomainBadges
      domains={domains}
      maxVisible={2}
      size="sm"
      variant="compact"
      className={className}
    />
  );
}

// Enhanced version with more features
export function EnhancedDomainBadges({
  domains,
  maxVisible = 4,
  className,
}: {
  domains: string[];
  maxVisible?: number;
  className?: string;
}) {
  return (
    <DomainBadges
      domains={domains}
      maxVisible={maxVisible}
      size="md"
      variant="default"
      className={className}
    />
  );
}
