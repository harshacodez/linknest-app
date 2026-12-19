import React, { useState, useEffect } from "react";
import { useTheme } from "./theme-provider";
import { motion } from "framer-motion";
import {
  Moon,
  Sun,
  Monitor,
  ChevronRight,
  Check,
  Palette,
  Paintbrush,
  Sparkles,
  Crown,
  Lock,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ThemeCustomizer } from "./theme-customizer";
import { useUserStore } from "@/stores/useUserStore";
import { toast } from "sonner";
import { themes } from "./theme-data";

// Define free themes (available to all users)
const FREE_THEMES = ["Aurora", "Crimson Eclipse", "Oceanic Depths"];

export interface ThemeSwitcherProps {
  className?: string;
  compact?: boolean;
}

/* helper: turn "Lavender Dream" ➜ "lavenderDream"  */
const toKey = (name: string) =>
  name.charAt(0).toLowerCase() + name.replace(/\s+/g, "").slice(1);

/* helper: get theme display name from key (to match with FREE_THEMES) */
const getThemeDisplayName = (themeKey: string): string => {
  if (themeKey === "custom") return "Custom";
  if (themeKey === "default") return "Default";

  const themeObj = themes[themeKey];
  return themeObj?.name || themeKey;
};

/* check if a theme is free using display name */
const isThemeFree = (themeKey: string): boolean => {
  // Handle display modes - these aren't themes and should always be allowed
  if (themeKey === "light" || themeKey === "dark" || themeKey === "system") {
    return true;
  }

  // Custom themes are only available to Pro users
  if (themeKey === "custom") {
    return false; // Custom themes require Pro
  }

  // Special cases for keys
  if (
    themeKey === "default" ||
    themeKey === "oceanicDepths" ||
    themeKey === "crimsonEclipse" ||
    themeKey === "aurora"
  ) {
    return true;
  }

  // Get display name from theme object
  const themeName = getThemeDisplayName(themeKey);

  // Check direct match with FREE_THEMES array
  if (FREE_THEMES.includes(themeName) || themeName === "Default") {
    return true;
  }

  // Log for debugging

  return false;
};

export function ThemeSwitcher({
  className,
  compact = false,
}: ThemeSwitcherProps) {
  const { theme, setTheme, mode, setMode, availableThemes } = useTheme();
  const [open, setOpen] = useState(false);
  const [customizerOpen, setCustomizerOpen] = useState(false);
  const { userPlan } = useUserStore();
  const isLoading = useUserStore((state) => state.isLoading);

  // Check if user has pro access
  const isPro = userPlan?.startsWith("pro") || false;

  // If the user's pro plan expires, reset to Oceanic Depths if they're using a pro theme
  useEffect(() => {
    // Skip during loading to avoid premature theme resets
    if (isLoading) return;

    // Check if the current theme (not mode) is premium and the user doesn't have Pro
    // Important: this should only affect theme, not display mode (light/dark/system)
    if (!isPro && !isThemeFree(theme)) {
      setTheme("oceanicDepths");
    } else {
    }
  }, [isPro, theme, setTheme, isLoading]);

  /* -------- icons & colours -------------------------------------------- */
  const modeIcon = {
    light: <Sun className="h-3.5 w-3.5" />,
    dark: <Moon className="h-3.5 w-3.5" />,
    system: <Monitor className="h-3.5 w-3.5" />,
  }[mode];

  const previewColour = (() => {
    // Handle custom theme specially
    if (theme === "custom") {
      // For custom themes, we need to load the custom theme data
      // For now, use a default color since we can't easily access the custom theme here
      return "#4A76DD"; // Default custom theme primary color
    }

    const t = availableThemes.find((t) => toKey(t.name) === theme);
    if (!t || !t.light || !t.dark) {
      return "#2A7F87";
    }

    const modeColors = mode === "dark" ? t.dark : t.light;
    if (!modeColors || !modeColors.primary) {
      return "#2A7F87";
    }

    return modeColors.primary;
  })();

  // Sort themes to put free themes first - FIXED to use proper check
  const sortedThemes = [...availableThemes]
    // Filter out duplicate themes by name
    .filter(
      (item, index, array) =>
        array.findIndex((t) => t.name === item.name) === index
    )
    .sort((a, b) => {
      const aIsFree = FREE_THEMES.includes(a.name);
      const bIsFree = FREE_THEMES.includes(b.name);

      if (aIsFree && !bIsFree) return -1;
      if (!aIsFree && bIsFree) return 1;
      return a.name.localeCompare(b.name);
    });

  /* --------------------------------------------------------------------- */
  return (
    <>
      <div className={cn("flex items-center gap-1.5", className)}>
        {/* -----------------------------------------------------------------
           Mode switcher (Light ▸ Dark ▸ System)
        ------------------------------------------------------------------ */}
        <motion.button
          onClick={() =>
            setMode(
              mode === "light" ? "dark" : mode === "dark" ? "system" : "light"
            )
          }
          className={cn(
            "h-8 rounded-full bg-background/80 backdrop-blur-md shadow-sm border border-border/60 flex items-center justify-center",
            compact ? "w-8 p-0" : "px-3 py-1"
          )}
          whileTap={{ scale: 0.97 }}
          whileHover={{ scale: 1.01 }}
          transition={{ duration: 0.2 }}
        >
          <span className="flex items-center">
            {modeIcon}
            {!compact && (
              <span className="ml-1.5 text-xs font-medium capitalize">
                {mode}
              </span>
            )}
          </span>
        </motion.button>

        {/* -----------------------------------------------------------------
           Theme picker
        ------------------------------------------------------------------ */}
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <motion.button
              className={cn(
                "h-8 rounded-full bg-background/80 backdrop-blur-md shadow-sm border border-border/60 flex items-center justify-center relative overflow-hidden",
                compact ? "w-8 p-0" : "px-3 py-1"
              )}
              whileTap={{ scale: 0.97 }}
              whileHover={{ scale: 1.01 }}
              transition={{ duration: 0.2 }}
            >
              <div
                className="absolute inset-0 opacity-15"
                style={{ background: previewColour }}
              />
              <span className="flex items-center relative z-10">
                <Palette className="h-3.5 w-3.5" />
                {!compact && (
                  <span className="ml-1.5 flex items-center text-xs font-medium capitalize">
                    {theme}
                    <ChevronRight className="ml-0.5 h-3 w-3 opacity-70" />
                  </span>
                )}
              </span>
            </motion.button>
          </PopoverTrigger>

          {/* -------------- PICKER CONTENT -------------------------------- */}
          <PopoverContent
            side="bottom"
            align="end"
            className="w-56 p-1 bg-background/90 border border-border/50 backdrop-blur-lg shadow-lg rounded-lg"
          >
            <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">
              SELECT THEME
            </div>

            <ScrollArea className="max-h-80 overflow-y-auto px-0.5">
              {sortedThemes.map((t) => {
                const key = toKey(t.name);
                const active = key === theme;
                // Check if theme is free directly from the list - no need to convert
                const isFreeTheme = FREE_THEMES.includes(t.name);
                const isProOnly = !isFreeTheme;
                const isLocked = isProOnly && !isPro;


                return (
                  <motion.button
                    key={key}
                    onClick={() => {
                      if (isLocked) {
                        toast.error("This theme requires Pro", {
                          description:
                            "Upgrade your plan to unlock all premium themes.",
                          action: {
                            label: "Upgrade",
                            onClick: () => {
                              // Handle upgrade navigation
                              window.open("/settings/billing", "_blank");
                            },
                          },
                        });
                        return;
                      }

                      setTheme(key as any);
                      setOpen(false);
                    }}
                    className={cn(
                      "w-full flex items-center gap-3 px-2.5 py-2 rounded-md text-sm relative",
                      active
                        ? "bg-primary/10"
                        : isLocked
                        ? "hover:bg-muted/30 opacity-70"
                        : "hover:bg-muted/50"
                    )}
                    whileTap={{ scale: isLocked ? 1 : 0.98 }}
                  >
                    {/* dual-colour swatch */}
                    <div className="flex gap-1">
                      <span
                        className={cn(
                          "h-4 w-3 rounded-sm",
                          isLocked && "opacity-50"
                        )}
                        style={{ background: t.light?.primary || "#2A7F87" }}
                      />
                      <span
                        className={cn(
                          "h-4 w-3 rounded-sm",
                          isLocked && "opacity-50"
                        )}
                        style={{ background: t.dark?.primary || "#2A7F87" }}
                      />
                    </div>

                    <span
                      className={cn("capitalize", isLocked && "opacity-60")}
                    >
                      {t.name}
                      {/* Removed (Free) label */}
                    </span>

                    {active && (
                      <Check className="ml-auto h-4 w-4 text-primary shrink-0" />
                    )}

                    {t.custom && (
                      <Sparkles className="absolute right-2 top-2 h-3 w-3 text-primary/80" />
                    )}

                    {/* Only show PRO badge if user is not pro */}
                    {isProOnly && !isPro && (
                      <span
                        className={cn(
                          "absolute -top-1 -right-1 flex items-center rounded-full bg-gradient-to-br px-1.5 py-0.5 text-[9px] font-bold text-white shadow-sm",
                          isLocked
                            ? "from-zinc-400 to-zinc-600"
                            : "from-amber-400 to-amber-600"
                        )}
                      >
                        {isLocked ? (
                          <Lock className="mr-0.5 h-2.5 w-2.5" />
                        ) : (
                          <Crown className="mr-0.5 h-2.5 w-2.5" />
                        )}
                        PRO
                      </span>
                    )}
                  </motion.button>
                );
              })}
            </ScrollArea>

            {/* -------------- CUSTOMISE BUTTON ----------------------------- */}
            <div className="mt-2 border-t border-border/50 pt-2">
              <motion.button
                className={cn(
                  "relative flex w-full items-center justify-center gap-2 rounded-md px-2.5 py-2 text-sm hover:bg-muted/80 transition-all duration-200",
                  isPro
                    ? "bg-gradient-to-br from-amber-500/20 to-amber-700/20 border border-amber-500/30 shadow-md hover:shadow-lg"
                    : "border border-border/40 bg-muted/50"
                )}
                whileTap={{ scale: 0.98 }}
                whileHover={isPro ? { scale: 1.02 } : { scale: 0.98 }}
                onClick={() => {
                  if (isPro) {
                    setOpen(false);
                    setCustomizerOpen(true);
                  } else {
                    toast.error("Custom themes are a PRO feature", {
                      description:
                        "Upgrade your plan to unlock theme customization",
                      action: {
                        label: "Upgrade",
                        onClick: () => {
                          // Handle upgrade navigation
                          window.open("/settings/billing", "_blank");
                        },
                      },
                    });
                  }
                }}
              >
                {isPro ? (
                  <>
                    <Sparkles className="h-4 w-4 text-amber-500" />
                    <span className="font-medium text-primary">
                      Customize Your Theme
                    </span>
                  </>
                ) : (
                  <>
                    <Paintbrush className="h-3.5 w-3.5 text-primary" />
                    Customize Theme
                    <span className="absolute -top-2 -right-2 flex items-center rounded-full bg-gradient-to-br from-amber-400 to-amber-600 px-1.5 py-0.5 text-[9px] font-bold text-white shadow-sm">
                      <Crown className="mr-0.5 h-2.5 w-2.5" />
                      PRO
                    </span>
                  </>
                )}
              </motion.button>
            </div>

            {/* -------------- DISPLAY MODE -------------------------------- */}
            <div className="mt-3 px-2 py-1.5 text-xs font-semibold text-muted-foreground">
              DISPLAY MODE
            </div>
            {(["light", "dark", "system"] as const).map((m) => {
              const Icon = m === "light" ? Sun : m === "dark" ? Moon : Monitor;
              const active = m === mode;
              return (
                <motion.button
                  key={m}
                  onClick={() => {
                    setMode(m);
                    setOpen(false);
                  }}
                  className={cn(
                    "w-full flex items-center gap-3 px-2.5 py-2 rounded-md text-sm",
                    active ? "bg-primary/10" : "hover:bg-muted/50"
                  )}
                  whileTap={{ scale: 0.98 }}
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-muted/50">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="capitalize">{m}</span>
                  {active && (
                    <Check className="ml-auto h-4 w-4 text-primary shrink-0" />
                  )}
                </motion.button>
              );
            })}
          </PopoverContent>
        </Popover>
      </div>

      {/* -------------- Customizer Modal ---------------------------------- */}
      <ThemeCustomizer open={customizerOpen} onOpenChange={setCustomizerOpen} />
    </>
  );
}
