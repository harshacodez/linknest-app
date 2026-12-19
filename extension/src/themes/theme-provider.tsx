import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useRef,
} from "react";
import {
  themesList,
  themes,
  loadCustomTheme,
  ThemeDefinition,
  ThemeColors,
  ensureContrast,
} from "./theme-data";
import { useUserStore } from "@/stores/useUserStore";
import { toast } from "sonner";
import chroma from "chroma-js"; // Reverted chroma import to simpler form
import storageService from "@/services/storageService";

// Define free themes (available to all users)
const FREE_THEMES = ["Aurora", "Crimson Eclipse", "Oceanic Depths"];

// Define keys for chrome.storage.local
const CHROME_STORAGE_THEME_NAME_KEY = "linknestActiveThemeName";
const CHROME_STORAGE_THEME_MODE_KEY = "linknestActiveThemeMode";

type Theme = keyof typeof themes | "custom";
type Mode = "light" | "dark" | "system";

type ThemeProviderProps = {
  children: React.ReactNode;
  defaultTheme?: Theme;
  defaultMode?: Mode;
  storageKey?: string;
};

type ThemeProviderState = {
  theme: Theme;
  mode: Mode;
  setTheme: (theme: Theme) => void;
  setMode: (mode: Mode) => void;
  availableThemes: ThemeDefinition[];
  themeDebugInfo: any;
};

const initialState: ThemeProviderState = {
  theme: "oceanicDepths", // Changed default to Oceanic Depths
  mode: "dark", // Changed default to dark mode
  setTheme: () => null,
  setMode: () => null,
  availableThemes: themesList,
  themeDebugInfo: null,
};

const ThemeProviderContext = createContext<ThemeProviderState>(initialState);

// Helper: Find the display name for a theme key
const getThemeDisplayName = (themeKey: Theme): string => {
  if (themeKey === "custom") return "Custom";
  if (themeKey === "default") return "Default";

  const themeObj = themes[themeKey];
  return themeObj?.name || themeKey;
};

// Function to check if a theme is free - FIXED and made more robust
const isThemeFree = (themeKey: Theme): boolean => {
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

  // Get the display name from the theme object
  const themeName = getThemeDisplayName(themeKey);

  // Check direct match with FREE_THEMES array
  if (FREE_THEMES.includes(themeName) || themeName === "Default") {
    return true;
  }

  // Additional logging for debugging

  return false;
};

export function ThemeProvider({
  children,
  defaultTheme = "oceanicDepths", // Changed default to Oceanic Depths
  defaultMode = "dark", // Changed default to dark mode
  storageKey = "ui-theme",
  ...props
}: ThemeProviderProps) {
  // Use a ref to track if we've initialized theme from storage
  const hasInitializedRef = useRef(false);

  // Ensure we always start with a valid theme
  const getValidTheme = (themeKey: Theme): Theme => {
    // Handle special case for custom themes
    if (themeKey === "custom") {
      return "custom"; // Custom themes are always valid if the user has pro access
    }

    // Prevent mode names from being treated as theme names
    if (themeKey === "light" || themeKey === "dark" || themeKey === "system") {
      return "oceanicDepths";
    }

    // Check if the theme exists in the themes object
    if (themes[themeKey] && themes[themeKey].light && themes[themeKey].dark) {
      return themeKey;
    }

    if (themes.oceanicDepths) {
      return "oceanicDepths";
    }
    if (themes.aurora) {
      return "aurora";
    }
    return "default";
  };

  const [theme, setThemeState] = useState<Theme>(getValidTheme(defaultTheme));
  const [mode, setModeState] = useState<Mode>(defaultMode);
  const [availableThemes, setAvailableThemes] =
    useState<ThemeDefinition[]>(themesList);
  const [themeDebugInfo, setThemeDebugInfo] = useState<any>(null);

  // Get user status to check if they have pro access
  const userPlan = useUserStore((state) => state.userPlan);
  const isLoading = useUserStore((state) => state.isLoading);
  const isPro = userPlan?.startsWith("pro") || false;

  // Effect to load initial theme and mode from chrome.storage or localStorage
  useEffect(() => {
    // Only run this once at startup or when key dependencies change, but after loading is complete
    if (hasInitializedRef.current || isLoading) return;

    // Mark as initialized to prevent running again
    hasInitializedRef.current = true;

    let initialTheme = defaultTheme;
    let initialMode = defaultMode;

    const loadState = async () => {
      let savedTheme: Theme | null = null;
      let savedMode: Mode | null = null;

      if (chrome && chrome.storage && chrome.storage.local) {
        try {
          const result = await new Promise<{ [key: string]: any }>(
            (resolve) => {
              chrome.storage.local.get(
                [CHROME_STORAGE_THEME_NAME_KEY, CHROME_STORAGE_THEME_MODE_KEY],
                resolve
              );
            }
          );
          if (chrome.runtime.lastError) {
          } else {
            if (result[CHROME_STORAGE_THEME_NAME_KEY]) {
              savedTheme = result[CHROME_STORAGE_THEME_NAME_KEY] as Theme;
            }
            if (result[CHROME_STORAGE_THEME_MODE_KEY]) {
              savedMode = result[CHROME_STORAGE_THEME_MODE_KEY] as Mode;
            }
          }
        } catch (e) {}
      } else {
        // Fallback to storage service if chrome.storage is not available
        try {
          const lsTheme = (await storageService.getItem(
            `${storageKey}-theme`
          )) as Theme | null;
          const lsMode = (await storageService.getItem(
            `${storageKey}-mode`
          )) as Mode | null;
          if (lsTheme) savedTheme = lsTheme;
          if (lsMode) savedMode = lsMode;
        } catch (error) {}
      }

      // Set the mode regardless of Pro status (modes are always available)
      if (savedMode) {
        initialMode = savedMode;
      }

      // Only change theme from default if a saved theme was found and it's not a mode name
      if (
        savedTheme &&
        savedTheme !== "light" &&
        savedTheme !== "dark" &&
        savedTheme !== "system"
      ) {
        // Check if the theme is available for the user's plan
        if (!isPro && savedTheme !== "default" && !isThemeFree(savedTheme)) {
          initialTheme = getValidTheme("oceanicDepths");
        } else {
          // Use the saved theme but validate it first
          initialTheme = getValidTheme(savedTheme);
        }
      }

      setThemeState(initialTheme);
      setModeState(initialMode);
    };
    loadState();
  }, [defaultTheme, defaultMode, storageKey, isPro, isLoading]);

  // Custom theme setter with logging and saving to both storages
  const setTheme = async (newTheme: Theme) => {
    // Validate the theme first
    const validatedTheme = getValidTheme(newTheme);
    if (validatedTheme !== newTheme) {
    }

    // Debugging info about theme free status

    // If the user doesn't have pro and is trying to use a premium theme, force Oceanic Depths
    if (
      !isPro &&
      validatedTheme !== "default" &&
      !isThemeFree(validatedTheme)
    ) {
      // Notify the user about requiring pro subscription for this theme
      // (Toast is shown in the theme-switcher.tsx onClick handler when user actively selects a pro theme)

      const fallbackTheme = getValidTheme("oceanicDepths");
      setThemeState(fallbackTheme);
      try {
        await storageService.setItem(`${storageKey}-theme`, fallbackTheme);
      } catch (error) {}
      if (chrome && chrome.storage && chrome.storage.local) {
        chrome.storage.local.set(
          { [CHROME_STORAGE_THEME_NAME_KEY]: fallbackTheme },
          () => {
            if (chrome.runtime.lastError) {
              // Handle error silently
            }
          }
        );
      }
      return;
    }

    setThemeState(validatedTheme);
    try {
      await storageService.setItem(`${storageKey}-theme`, validatedTheme);
    } catch (error) {}
    if (chrome && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set(
        { [CHROME_STORAGE_THEME_NAME_KEY]: validatedTheme },
        () => {
          if (chrome.runtime.lastError) {
            // Handle error silently
          }
        }
      );
    }
  };

  // Custom mode setter with logging and saving to both storages
  const setMode = async (newMode: Mode) => {
    setModeState(newMode);
    try {
      await storageService.setItem(`${storageKey}-mode`, newMode);
    } catch (error) {}
    if (chrome && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set(
        { [CHROME_STORAGE_THEME_MODE_KEY]: newMode },
        () => {
          if (chrome.runtime.lastError) {
            // Handle error silently
          }
        }
      );
    }
  };

  // Listener for chrome.storage changes to sync theme/mode across extension contexts
  useEffect(() => {
    if (chrome && chrome.storage && chrome.storage.onChanged) {
      const handleChange = (
        changes: { [key: string]: chrome.storage.StorageChange },
        areaName: string
      ) => {
        if (areaName === "local") {
          let themeChanged = false;
          if (changes[CHROME_STORAGE_THEME_NAME_KEY]) {
            const newThemeName = changes[CHROME_STORAGE_THEME_NAME_KEY]
              .newValue as Theme;
            if (newThemeName && newThemeName !== theme) {
              // Check if free user trying to access premium theme from another context
              let adjustedTheme = getValidTheme(newThemeName);
              if (!isPro && !isThemeFree(adjustedTheme)) {
                adjustedTheme = getValidTheme("oceanicDepths");

                // We may need to update the storage to reflect the adjusted theme
                if (chrome && chrome.storage && chrome.storage.local) {
                  chrome.storage.local.set({
                    [CHROME_STORAGE_THEME_NAME_KEY]: adjustedTheme,
                  });
                }
              }

              setThemeState(adjustedTheme);
              themeChanged = true;
            }
          }
          if (changes[CHROME_STORAGE_THEME_MODE_KEY]) {
            const newThemeMode = changes[CHROME_STORAGE_THEME_MODE_KEY]
              .newValue as Mode;
            if (newThemeMode && newThemeMode !== mode) {
              setModeState(newThemeMode);
              themeChanged = true;
            }
          }
          if (themeChanged) {
            // Handle theme change
          }
        }
      };
      chrome.storage.onChanged.addListener(handleChange);
      return () => {
        chrome.storage.onChanged.removeListener(handleChange);
      };
    }
  }, [theme, mode, isPro]); // Added isPro as dependency

  // Effect to check if the user's pro status has changed and reset theme if needed
  useEffect(() => {
    // Skip this check during loading or if we haven't initialized yet
    if (isLoading || !hasInitializedRef.current) return;

    // Check if the current theme (not mode) is premium and the user doesn't have Pro
    // Important: this should only affect theme, not display mode (light/dark/system)
    if (!isPro && theme !== "default" && !isThemeFree(theme)) {
      // Set theme to Oceanic Depths (a free theme)
      setTheme("oceanicDepths");
    } else {
    }
  }, [isPro, theme, setTheme, isLoading]);

  // Load and apply theme colors (this effect applies CSS variables)
  useEffect(() => {
    const applyTheme = async () => {
      const root = window.document.documentElement;
      // Clear any previously applied theme styling (excluding non-LinkNest styles)
      const existingStyle = root.getAttribute("style") || "";
      const nonThemeStyles = existingStyle
        .split(";")
        .filter((style) => !style.trim().startsWith("--")) // Keep non-CSS-variable styles
        .join(";");
      if (nonThemeStyles) {
        root.setAttribute("style", nonThemeStyles);
      } else {
        root.removeAttribute("style");
      }

      let themeDefinitionToApply: ThemeDefinition | null = null;

      if (theme === "custom") {
        // Only allow custom themes for pro users
        if (!isPro) {
          themeDefinitionToApply = themes.oceanicDepths;
        } else {
          const loadedCustomTheme = await loadCustomTheme();
          if (loadedCustomTheme) {
            themeDefinitionToApply = loadedCustomTheme;

            // Update availableThemes to include the custom theme
            setAvailableThemes((prevAvailableThemes) => {
              const existingCustomIndex = prevAvailableThemes.findIndex(
                (t) => t.name === "custom" || t.custom === true
              );
              if (existingCustomIndex !== -1) {
                // If custom theme already exists, update it
                const newThemes = [...prevAvailableThemes];
                newThemes[existingCustomIndex] = loadedCustomTheme;
                return newThemes;
              } else {
                // If custom theme doesn't exist, add it
                return [...prevAvailableThemes, loadedCustomTheme];
              }
            });
          } else {
            themeDefinitionToApply = themes.default || themes.oceanicDepths;
            // Remove "custom" from availableThemes if it's not loadable
            setAvailableThemes((prev) =>
              prev.filter((t) => t.name !== "custom" && !t.custom)
            );
          }
        }
      } else {
        // Ensure we have a valid theme key and fallback safely
        const selectedTheme = themes[theme];
        if (selectedTheme && selectedTheme.light && selectedTheme.dark) {
          themeDefinitionToApply = selectedTheme;
        } else {
          themeDefinitionToApply = themes.default || themes.aurora;
        }
      }

      setThemeDebugInfo({
        activeTheme: theme,
        themeData: themeDefinitionToApply,
        mode,
      });

      root.classList.remove("light", "dark");
      let colors: ThemeColors;
      let effectiveMode: "light" | "dark";

      if (mode === "system") {
        const systemPrefersDark = window.matchMedia(
          "(prefers-color-scheme: dark)"
        ).matches;
        effectiveMode = systemPrefersDark ? "dark" : "light";
      } else {
        effectiveMode = mode;
      }
      root.classList.add(effectiveMode);

      // Add extra validation for theme colors
      if (
        themeDefinitionToApply &&
        themeDefinitionToApply[effectiveMode] &&
        typeof themeDefinitionToApply[effectiveMode] === "object" &&
        themeDefinitionToApply[effectiveMode].primary
      ) {
        colors = themeDefinitionToApply[effectiveMode];
      } else {
        // Ensure we always have a valid fallback
        colors = themes.default?.light ||
          themes.aurora?.light || {
            background: "#ffffff",
            foreground: "#000000",
            card: "#ffffff",
            cardForeground: "#000000",
            popover: "#ffffff",
            popoverForeground: "#000000",
            primary: "#3b82f6",
            primaryForeground: "#ffffff",
            secondary: "#f1f5f9",
            secondaryForeground: "#0f172a",
            muted: "#f1f5f9",
            mutedForeground: "#64748b",
            accent: "#f1f5f9",
            accentForeground: "#0f172a",
            destructive: "#ef4444",
            border: "#e2e8f0",
            input: "#e2e8f0",
            ring: "#3b82f6",
            chart1: "#3b82f6",
            chart2: "#10b981",
            chart3: "#f59e0b",
            chart4: "#ef4444",
            chart5: "#8b5cf6",
            sidebar: "#f8fafc",
            sidebarForeground: "#0f172a",
            sidebarPrimary: "#3b82f6",
            sidebarPrimaryForeground: "#ffffff",
            sidebarAccent: "#f1f5f9",
            sidebarAccentForeground: "#0f172a",
            sidebarBorder: "#e2e8f0",
            sidebarRing: "#3b82f6",
            sidebarMuted: "#f1f5f9",
            sidebarMutedForeground: "#64748b",
          };
      }

      // Validate colors object has required properties
      if (colors && typeof colors === "object" && colors.primary) {
        Object.entries(colors).forEach(([key, value]) => {
          if (key === "custom" || typeof value !== "string") return; // 'custom' is not a color property
          const cssVarName = `--${key
            .replace(/([A-Z])/g, "-$1")
            .toLowerCase()}`;
          root.style.setProperty(cssVarName, value as string);
        });

        if (chrome && chrome.storage && chrome.storage.local) {
          const defaultPrimary = "rgb(29, 155, 240)";
          const defaultPrimaryFg = "#FFFFFF";
          const defaultDestructiveBg = "rgb(220, 38, 38)";
          const defaultDestructiveFg = "#FFFFFF";
          const defaultSuccessBg = "rgb(22, 163, 74)";
          const defaultSuccessFg = "#FFFFFF";
          const defaultBorder = "transparent";
          const defaultRadius = "0.375rem";
          const defaultCard = "transparent";

          const primaryColor = colors.primary || defaultPrimary;
          const primaryFgColor = colors.primaryForeground || defaultPrimaryFg;

          let primaryHoverColor;
          try {
            primaryHoverColor = chroma(primaryColor).darken(0.5).hex();
          } catch (error) {
            primaryHoverColor = defaultPrimary;
          }

          const destructiveColor = colors.destructive || defaultDestructiveBg;
          let destructiveFgColor;
          try {
            destructiveFgColor = ensureContrast(
              destructiveColor,
              defaultDestructiveFg
            );
          } catch (error) {
            destructiveFgColor = defaultDestructiveFg;
          }

          const successColor = defaultSuccessBg;
          let successFgColor;
          try {
            successFgColor = ensureContrast(successColor, defaultSuccessFg);
          } catch (error) {
            successFgColor = defaultSuccessFg;
          }

          let currentRadius = defaultRadius;
          try {
            const rootStyle = getComputedStyle(root);
            const radiusFromCSS = rootStyle.getPropertyValue("--radius").trim();
            if (radiusFromCSS) currentRadius = radiusFromCSS;
          } catch (e) {}

          const csThemeToStore = {
            linknestTheme_cs_primary: primaryColor,
            linknestTheme_cs_primaryForeground: primaryFgColor,
            linknestTheme_cs_primaryHover: primaryHoverColor,
            linknestTheme_cs_destructive: destructiveColor,
            linknestTheme_cs_destructiveForeground: destructiveFgColor,
            linknestTheme_cs_success: successColor,
            linknestTheme_cs_successForeground: successFgColor,
            linknestTheme_cs_border: colors.border || defaultBorder,
            linknestTheme_cs_radius: currentRadius,
            linknestTheme_cs_card: colors.card || defaultCard,
          };

          chrome.storage.local.set(csThemeToStore, () => {
            if (chrome.runtime.lastError) {
            } else {
            }
          });
        }
      } else {
      }

      requestAnimationFrame(() => {
        if (typeof document !== "undefined") {
          document.body.style.display = "none";
          document.body.offsetHeight; // Trigger reflow
          document.body.style.display = "";
        }
      });
    };

    applyTheme().catch((error) => {});
  }, [theme, mode]); // Removed availableThemes from dependency array

  const value = {
    theme,
    mode,
    setTheme,
    setMode,
    availableThemes, // This state is still provided to consumers
    themeDebugInfo,
  };

  return (
    <ThemeProviderContext.Provider {...props} value={value}>
      {children}
    </ThemeProviderContext.Provider>
  );
}

export const useTheme = () => {
  const context = useContext(ThemeProviderContext);

  if (context === undefined)
    throw new Error("useTheme must be used within a ThemeProvider");

  return context;
};
