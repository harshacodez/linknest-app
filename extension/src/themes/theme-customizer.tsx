/* -------------------------------------------------------------------------- */
/*  ThemeCustomizer.tsx – Color picker based theme generator                 */
/* -------------------------------------------------------------------------- */

import React, { useEffect, useState } from "react";
import { useTheme } from "./theme-provider";
import {
  themes,
  themesList,
  loadCustomTheme,
  saveCustomTheme,
  harmonizeTheme,
  customThemeTemplate,
  ThemeDefinition,
  ThemeColors,
} from "./theme-data";

import chroma from "chroma-js";
import { HexColorPicker, HexColorInput } from "react-colorful";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import {
  CheckCircle,
  RefreshCw,
  Save,
  Paintbrush,
  Crown,
  Palette,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Moon,
  Sun,
  Loader2,
  RotateCcw,
  Wand2,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useUserStore } from "@/stores/useUserStore";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

/* ---------- props -------------------------------------------------------- */

export interface ThemeCustomizerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/* ---------- component ---------------------------------------------------- */

export const ThemeCustomizer: React.FC<ThemeCustomizerProps> = ({
  open,
  onOpenChange,
}) => {
  const { theme, setTheme } = useTheme();
  const isPro = useUserStore((s) => s.userPlan?.startsWith("pro"));

  const [tpl, setTpl] = useState<ThemeDefinition | null>(null);
  const [primaryColor, setPrimaryColor] = useState<string>("#4A76DD");
  const [busy, setBusy] = useState<"save" | null>(null);
  const [showAdvanced, setShowAdvanced] = useState<boolean>(false);
  const [previewMode, setPreviewMode] = useState<"light" | "dark">("light");

  /* ---------- init ------------------------------------------------------- */
  useEffect(() => {
    const initializeTheme = async () => {
      try {
        const stored = await loadCustomTheme();
        const initial = stored
          ? harmonizeTheme(stored)
          : harmonizeTheme(customThemeTemplate);
        setTpl(initial);
        setPrimaryColor(initial.light.primary);
      } catch (error) {
        const initial = harmonizeTheme(customThemeTemplate);
        setTpl(initial);
        setPrimaryColor(initial.light.primary);
      }
    };

    initializeTheme();
  }, []);

  /* ---------- color generation ------------------------------------------- */
  // Generate a theme based on the primary color
  const generateThemeFromColor = (color: string): ThemeDefinition => {
    const baseTemplate = { ...customThemeTemplate };

    // Set the primary color
    baseTemplate.light.primary = color;
    baseTemplate.dark.primary = chroma(color).brighten(0.5).hex();

    // Generate a name based on the color
    const colorName = getColorName(color);
    baseTemplate.name = `Custom ${colorName}`;
    baseTemplate.custom = true;

    // Harmonize the theme to generate all other colors
    return harmonizeTheme(baseTemplate);
  };

  // Simple function to name the color
  const getColorName = (hexColor: string): string => {
    const c = chroma(hexColor);
    const hue = c.get("hsl.h");

    if (hue >= 0 && hue < 30) return "Red";
    if (hue >= 30 && hue < 60) return "Orange";
    if (hue >= 60 && hue < 90) return "Yellow";
    if (hue >= 90 && hue < 150) return "Green";
    if (hue >= 150 && hue < 210) return "Cyan";
    if (hue >= 210 && hue < 270) return "Blue";
    if (hue >= 270 && hue < 330) return "Purple";
    return "Magenta";
  };

  // Update the theme when primary color changes
  useEffect(() => {
    if (primaryColor) {
      const newTheme = generateThemeFromColor(primaryColor);
      setTpl(newTheme);
    }
  }, [primaryColor]);

  if (!tpl || !isPro) return null;

  const pick = <K extends keyof ThemeColors>(key: K) =>
    previewMode === "light" ? tpl.light[key] : tpl.dark[key];

  /* ---------- handlers --------------------------------------------------- */
  const apply = async () => {
    setBusy("save");
    try {
      await saveCustomTheme(tpl);

      // Force a brief switch to trigger re-evaluation
      setTheme("oceanicDepths");

      // Use a timeout to ensure the theme switch is processed
      setTimeout(() => {
        setTheme("custom");
        setBusy(null);

        toast.success("Custom theme applied", {
          description: "Your personalized theme has been saved & applied",
        });
      }, 100);
    } catch (error) {
      setBusy(null);
      toast.error("Failed to apply custom theme", {
        description:
          "Please try again or contact support if the issue persists.",
      });
    }
  };

  /* ---------- UI --------------------------------------------------------- */
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[520px] max-h-[95vh] overflow-hidden p-0 border-border/50 bg-background/95 backdrop-blur">
        {/* header */}
        <DialogHeader className="px-6 pt-5 pb-2">
          <DialogTitle className="flex items-center gap-2 text-xl">
            <Paintbrush className="h-5 w-5 text-primary" />
            Theme Customizer
          </DialogTitle>
          <DialogDescription>
            Choose a primary color and we'll create your perfect theme
          </DialogDescription>
        </DialogHeader>

        {/* body */}
        <ScrollArea className="h-[550px] px-6 py-4">
          <div className="space-y-6">
            {/* Color Picker Section */}
            <section>
              <h3 className="mb-3 flex items-center text-sm font-medium">
                <Palette className="mr-1.5 h-4 w-4 text-primary" />
                Primary Color
              </h3>

              <div className="flex flex-col items-center gap-4">
                {/* Color picker */}
                <div className="w-full flex flex-col items-center">
                  <HexColorPicker
                    color={primaryColor}
                    onChange={setPrimaryColor}
                    className="w-full max-w-[300px]"
                  />

                  <div className="mt-4 flex items-center gap-2 w-full max-w-[300px]">
                    <div
                      className="w-10 h-10 rounded-md border border-border/50"
                      style={{ backgroundColor: primaryColor }}
                    />
                    <div className="flex items-center gap-2 border border-border/50 rounded-md overflow-hidden flex-1">
                      <span className="px-2 py-1 text-sm bg-muted">#</span>
                      <HexColorInput
                        color={primaryColor}
                        onChange={setPrimaryColor}
                        className="w-full border-0 h-9 px-1 focus:outline-none focus:ring-0"
                        prefixed={false}
                      />
                    </div>

                    <Button
                      variant="ghost"
                      size="sm"
                      className="px-2 h-9"
                      onClick={() => {
                        // Generate a random color
                        const randomColor = chroma.random().hex();
                        setPrimaryColor(randomColor);
                      }}
                    >
                      <Sparkles className="mr-1 h-4 w-4" />
                      Random
                    </Button>
                  </div>
                </div>

                {/* Color palette preview (non-interactive) */}
                <div className="mt-4 w-full px-1">
                  <h4 className="text-sm font-medium mb-3">
                    Generated Color Palette
                  </h4>
                  <div className="grid grid-cols-5 gap-4">
                    {[
                      "primary",
                      "secondary",
                      "accent",
                      "muted",
                      "background",
                    ].map((colorKey) => (
                      <div
                        key={colorKey}
                        className="flex flex-col items-center"
                      >
                        <div
                          className="w-full h-12 rounded-md shadow-sm"
                          style={{
                            backgroundColor: pick(
                              colorKey as keyof ThemeColors
                            ),
                          }}
                        />
                        <span className="text-xs mt-2 capitalize">
                          {colorKey}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            <Separator />

            {/* Preview Section */}
            <section>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-medium">Theme Preview</h3>
                <div className="flex items-center gap-2">
                  {/* Dark/Light mode toggle */}
                  <Button
                    variant="outline"
                    size="sm"
                    className={cn(
                      "h-8 px-2 text-xs",
                      previewMode === "light" ? "bg-primary/10" : ""
                    )}
                    onClick={() => setPreviewMode("light")}
                  >
                    <Sun className="mr-1 h-3.5 w-3.5" />
                    Light
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className={cn(
                      "h-8 px-2 text-xs",
                      previewMode === "dark" ? "bg-primary/10" : ""
                    )}
                    onClick={() => setPreviewMode("dark")}
                  >
                    <Moon className="mr-1 h-3.5 w-3.5" />
                    Dark
                  </Button>

                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 px-2 text-xs"
                    onClick={() => setShowAdvanced(!showAdvanced)}
                  >
                    {showAdvanced ? (
                      <>
                        <ChevronUp className="mr-1 h-3 w-3" />
                        Less
                      </>
                    ) : (
                      <>
                        <ChevronDown className="mr-1 h-3 w-3" />
                        More
                      </>
                    )}
                  </Button>
                </div>
              </div>

              <div
                className={cn(
                  "rounded-md border border-border/60 p-4 shadow-sm transition-all",
                  showAdvanced ? "min-h-[300px]" : "min-h-[150px]"
                )}
                style={{
                  backgroundColor: pick("background"),
                  color: pick("foreground"),
                  borderColor: pick("border"),
                }}
              >
                <div className="mb-4 flex items-start gap-3">
                  <div
                    className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-md"
                    style={{
                      backgroundColor: pick("primary"),
                      color: pick("primaryForeground"),
                    }}
                  >
                    <CheckCircle className="h-5 w-5" />
                  </div>
                  <div>
                    <h3
                      className="text-base font-medium"
                      style={{ color: pick("foreground") }}
                    >
                      Your Custom Theme
                    </h3>
                    <p
                      className="text-sm"
                      style={{ color: pick("mutedForeground") }}
                    >
                      Adjust the primary color to generate the entire theme
                    </p>
                  </div>
                </div>

                <div
                  className="rounded-md border p-4 mb-2"
                  style={{
                    backgroundColor: pick("card"),
                    borderColor: pick("border"),
                  }}
                >
                  <h4
                    className="font-medium mb-2"
                    style={{ color: pick("foreground") }}
                  >
                    UI Components
                  </h4>
                  <p
                    className="text-sm mb-3"
                    style={{ color: pick("mutedForeground") }}
                  >
                    Preview how your colors will look in the interface
                  </p>

                  <div className="flex gap-2 flex-wrap">
                    <button
                      className="px-3 py-1.5 rounded-md text-sm font-medium"
                      style={{
                        backgroundColor: pick("primary"),
                        color: pick("primaryForeground"),
                      }}
                    >
                      Primary Button
                    </button>
                    <button
                      className="px-3 py-1.5 rounded-md text-sm font-medium"
                      style={{
                        backgroundColor: pick("secondary"),
                        color: pick("secondaryForeground"),
                      }}
                    >
                      Secondary
                    </button>
                    <button
                      className="px-3 py-1.5 rounded-md text-sm font-medium"
                      style={{
                        backgroundColor: pick("accent"),
                        color: pick("accentForeground"),
                      }}
                    >
                      Accent
                    </button>
                  </div>
                </div>

                {showAdvanced && (
                  <div className="grid grid-cols-2 gap-3">
                    <div
                      className="rounded-md border p-3"
                      style={{
                        backgroundColor: pick("accent"),
                        borderColor: pick("border"),
                        color: pick("accentForeground"),
                      }}
                    >
                      <span className="text-sm font-medium">
                        Accent Component
                      </span>
                    </div>
                    <div
                      className="rounded-md border p-3"
                      style={{
                        backgroundColor: pick("muted"),
                        borderColor: pick("border"),
                        color: pick("mutedForeground"),
                      }}
                    >
                      <span className="text-sm font-medium">
                        Muted Component
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-4 flex">
                <Button
                  variant="default"
                  size="sm"
                  className="flex-1 bg-green-600 text-white hover:bg-green-700"
                  onClick={() => apply()}
                  disabled={busy === "save"}
                >
                  {busy === "save" ? (
                    <RefreshCw className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="mr-1.5 h-3.5 w-3.5" />
                  )}
                  Apply Theme
                </Button>
              </div>
            </section>
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
};
