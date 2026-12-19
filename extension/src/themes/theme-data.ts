/* -------------------------------------------------------------------------- */
/*  theme-data.ts – colour engine & 20 rich themes                            */
/* -------------------------------------------------------------------------- */

import chroma from "chroma-js";
import clamp from "lodash/clamp";
import storageService from "@/services/storageService";

/* ---------- types --------------------------------------------------------- */

export type ThemeColors = {
  background: string;
  foreground: string;
  card: string;
  cardForeground: string;
  popover: string;
  popoverForeground: string;
  primary: string;
  primaryForeground: string;
  secondary: string;
  secondaryForeground: string;
  muted: string;
  mutedForeground: string;
  accent: string;
  accentForeground: string;
  destructive: string;
  border: string;
  input: string;
  ring: string;
  chart1: string;
  chart2: string;
  chart3: string;
  chart4: string;
  chart5: string;
  sidebar: string;
  sidebarForeground: string;
  sidebarPrimary: string;
  sidebarPrimaryForeground: string;
  sidebarAccent: string;
  sidebarAccentForeground: string;
  sidebarBorder: string;
  sidebarRing: string;
  sidebarMuted: string;
  sidebarMutedForeground: string;
};

export type ThemeDefinition = {
  name: string;
  light: ThemeColors;
  dark: ThemeColors;
  custom?: boolean;
};

/* ---------- helpers ------------------------------------------------------- */

const WCAG_MIN = 4.5;

export const ensureContrast = (
  bg: string,
  fg: string,
  ratio: number = WCAG_MIN
): string => {
  let c = chroma(fg);
  const b = chroma(bg);
  let tries = 0;
  while (chroma.contrast(b, c) < ratio && tries < 10) {
    c = b.luminance() > 0.5 ? c.darken(0.5) : c.brighten(0.5);
    tries += 1;
  }
  return c.hex();
};

export const harmonyEngine = (
  primary: string,
  background: string,
  card: string,
  mode: "light" | "dark"
): Partial<ThemeColors> => {
  const P = chroma(primary);
  const BG = chroma(background);
  const CARD = chroma(card);

  const h = P.get("hsl.h");
  const accent = chroma.oklch(BG.get("oklch.l"), P.get("oklch.c"), h + 25);
  const muted = chroma.oklch(
    BG.get("oklch.l") + (mode === "light" ? -0.05 : 0.05),
    P.get("oklch.c") * 0.2,
    h - 25
  );

  const border = chroma.mix(BG, CARD, 0.5, "oklch");
  const foreground = ensureContrast(
    background,
    mode === "light" ? "#000000" : "#ffffff"
  );

  const sidebar = BG.set("lch.c", BG.get("lch.c") * 0.2);
  const sidebarPrimary = ensureContrast(sidebar.css("oklch"), primary);

  const chartHues = [0, 150, -150, 60, -60].map((d) => (h + d + 360) % 360);
  const chart = chartHues.map((hh, i) =>
    chroma
      .oklch(
        clamp(
          P.get("oklch.l") + (mode === "light" ? -0.05 : 0.1) * ((i + 2) % 5),
          0.2,
          0.9
        ),
        clamp(P.get("oklch.c") * 0.9, 0.05, 0.25),
        hh
      )
      .hex()
  );

  return {
    foreground,
    cardForeground: foreground,
    popoverForeground: foreground,
    primaryForeground: ensureContrast(primary, foreground),
    secondary: muted.hex(),
    secondaryForeground: foreground,
    muted: muted.hex(),
    mutedForeground: ensureContrast(muted.hex(), foreground),
    accent: accent.hex(),
    accentForeground: foreground,
    border: border.css("oklch"),
    input: border.css("oklch"),
    ring: primary,
    chart1: chart[0],
    chart2: chart[1],
    chart3: chart[2],
    chart4: chart[3],
    chart5: chart[4],
    sidebar: sidebar.css("oklch"),
    sidebarForeground: foreground,
    sidebarPrimary,
    sidebarPrimaryForeground: foreground,
    sidebarAccent: accent.hex(),
    sidebarAccentForeground: foreground,
    sidebarBorder: border.css("oklch"),
    sidebarRing: primary,
    sidebarMuted: chroma.mix(sidebar, BG, 0.5, "oklch").css("oklch"),
    sidebarMutedForeground: ensureContrast(
      chroma.mix(sidebar, BG, 0.5, "oklch").css("oklch"),
      foreground
    ),
  };
};

export const harmonizeTheme = (base: ThemeDefinition): ThemeDefinition => {
  const next = { ...base };
  (["light", "dark"] as const).forEach((mode) => {
    const { primary, background, card } = next[mode];
    next[mode] = {
      ...next[mode],
      ...harmonyEngine(primary, background, card, mode),
    };
  });
  return next;
};

/* ---------- template for users' own theme -------------------------------- */

export const customThemeTemplate: ThemeDefinition = harmonizeTheme({
  name: "custom",
  custom: true,
  light: {
    background: "oklch(1 0 0)",
    card: "oklch(1 0 0)",
    popover: "oklch(1 0 0)",
    primary: "#4A76DD",
    destructive: "#DC2626",
    ring: "#4A76DD",
    sidebarRing: "#4A76DD",
    /* placeholders – harmonyEngine fills these */
    foreground: "",
    cardForeground: "",
    popoverForeground: "",
    primaryForeground: "",
    secondary: "",
    secondaryForeground: "",
    muted: "",
    mutedForeground: "",
    accent: "",
    accentForeground: "",
    border: "",
    input: "",
    chart1: "",
    chart2: "",
    chart3: "",
    chart4: "",
    chart5: "",
    sidebar: "",
    sidebarForeground: "",
    sidebarPrimary: "",
    sidebarPrimaryForeground: "",
    sidebarAccent: "",
    sidebarAccentForeground: "",
    sidebarBorder: "",
    sidebarMuted: "",
    sidebarMutedForeground: "",
  },
  dark: {
    background: "oklch(0.14 0 0)",
    card: "oklch(0.20 0 0)",
    popover: "oklch(0.20 0 0)",
    primary: "#5D8AEE",
    destructive: "#F87171",
    ring: "#5D8AEE",
    sidebarRing: "#5D8AEE",
    /* placeholders */
    foreground: "",
    cardForeground: "",
    popoverForeground: "",
    primaryForeground: "",
    secondary: "",
    secondaryForeground: "",
    muted: "",
    mutedForeground: "",
    accent: "",
    accentForeground: "",
    border: "",
    input: "",
    chart1: "",
    chart2: "",
    chart3: "",
    chart4: "",
    chart5: "",
    sidebar: "",
    sidebarForeground: "",
    sidebarPrimary: "",
    sidebarPrimaryForeground: "",
    sidebarAccent: "",
    sidebarAccentForeground: "",
    sidebarBorder: "",
    sidebarMuted: "",
    sidebarMutedForeground: "",
  },
});

/* ---------- helper to build presets ------------------------------------- */

const buildPreset = (
  name: string,
  light: Partial<ThemeColors>,
  dark: Partial<ThemeColors>
): ThemeDefinition =>
  harmonizeTheme({
    name,
    custom: false,
    light: { ...customThemeTemplate.light, ...light },
    dark: { ...customThemeTemplate.dark, ...dark },
  });

/* ---------- the 20 beautifully-crafted themes --------------------------- */

const presetThemes = {
  /** 1  Aurora — polar greens & violets */
  aurora: buildPreset(
    "Aurora",
    {
      background: chroma.oklch(0.97, 0.02, 140).css("oklch"),
      card: chroma.oklch(0.99, 0.01, 140).css("oklch"),
      primary: "#5DF2B1",
      ring: "#5DF2B1",
      sidebarRing: "#5DF2B1",
    },
    {
      background: chroma.oklch(0.12, 0.03, 140).css("oklch"),
      card: chroma.oklch(0.18, 0.02, 140).css("oklch"),
      primary: "#70FFC1",
      ring: "#70FFC1",
      sidebarRing: "#70FFC1",
    }
  ),

  /** 2  Midnight Blossom — deep navy & sakura pink */
  midnightBlossom: buildPreset(
    "Midnight Blossom",
    {
      background: "#F1F5FF",
      card: "#FFFFFF",
      primary: "#FF6BB5",
      ring: "#FF6BB5",
      sidebarRing: "#FF6BB5",
    },
    {
      background: "#0B1B3B",
      card: "#13254D",
      primary: "#FF8BC9",
      ring: "#FF8BC9",
      sidebarRing: "#FF8BC9",
    }
  ),

  /** 3  Solar Flare — blazing oranges & ember */
  solarFlare: buildPreset(
    "Solar Flare",
    {
      background: "#FFF7E9",
      card: "#FFFFFF",
      primary: "#FF8A00",
      ring: "#FF8A00",
      sidebarRing: "#FF8A00",
    },
    {
      background: "#1E1005",
      card: "#271506",
      primary: "#FF9D21",
      ring: "#FF9D21",
      sidebarRing: "#FF9D21",
    }
  ),

  /** 4  Oceanic Depths — cobalt & abyss teal */
  oceanicDepths: buildPreset(
    "Oceanic Depths",
    {
      background: "#E7F6FF",
      card: "#F7FBFF",
      primary: "#0077C8",
      ring: "#0077C8",
      sidebarRing: "#0077C8",
    },
    {
      background: "#031E29",
      card: "#072632",
      primary: "#0094FF",
      ring: "#0094FF",
      sidebarRing: "#0094FF",
    }
  ),

  /** 5  Forest Moss — earthy greens & bark */
  forestMoss: buildPreset(
    "Forest Moss",
    {
      background: "#F5FFF8",
      card: "#FFFFFF",
      primary: "#34A853",
      ring: "#34A853",
      sidebarRing: "#34A853",
    },
    {
      background: "#0C1A0E",
      card: "#122612",
      primary: "#45C168",
      ring: "#45C168",
      sidebarRing: "#45C168",
    }
  ),

  /** 6  Desert Dune — warm sand & turquoise sky */
  desertDune: buildPreset(
    "Desert Dune",
    {
      background: "#FFF8EE",
      card: "#FFFFFF",
      primary: "#D98F34",
      ring: "#D98F34",
      sidebarRing: "#D98F34",
    },
    {
      background: "#21160C",
      card: "#2B1C0E",
      primary: "#EBA650",
      ring: "#EBA650",
      sidebarRing: "#EBA650",
    }
  ),

  /** 7  Lavender Dream — soft purple mist */
  lavenderDream: buildPreset(
    "Lavender Dream",
    {
      background: "#FAF7FF",
      card: "#FFFFFF",
      primary: "#B28DFF",
      ring: "#B28DFF",
      sidebarRing: "#B28DFF",
    },
    {
      background: "#221437",
      card: "#2C1A45",
      primary: "#C8A6FF",
      ring: "#C8A6FF",
      sidebarRing: "#C8A6FF",
    }
  ),

  /** 8  Crimson Eclipse — scarlet & obsidian */
  crimsonEclipse: buildPreset(
    "Crimson Eclipse",
    {
      background: "#FFF1F1",
      card: "#FFFFFF",
      primary: "#D72D42",
      ring: "#D72D42",
      sidebarRing: "#D72D42",
    },
    {
      background: "#1A0C0E",
      card: "#220F12",
      primary: "#EB3E54",
      ring: "#EB3E54",
      sidebarRing: "#EB3E54",
    }
  ),

  /** 9  Cyberpunk Neon — magenta & teal glow */
  cyberpunkNeon: buildPreset(
    "Cyberpunk Neon",
    {
      background: "#FBF9FF",
      card: "#FFFFFF",
      primary: "#E600FF",
      ring: "#E600FF",
      sidebarRing: "#E600FF",
    },
    {
      background: "#0B0112",
      card: "#160227",
      primary: "#FF33FF",
      ring: "#FF33FF",
      sidebarRing: "#FF33FF",
    }
  ),

  /** 10 Sakura Spring — blush pinks & jade */
  sakuraSpring: buildPreset(
    "Sakura Spring",
    {
      background: "#FFF5F9",
      card: "#FFFFFF",
      primary: "#FF80A5",
      ring: "#FF80A5",
      sidebarRing: "#FF80A5",
    },
    {
      background: "#171013",
      card: "#20161A",
      primary: "#FFA0BD",
      ring: "#FFA0BD",
      sidebarRing: "#FFA0BD",
    }
  ),

  /** 11 Mocha Latte — coffee browns & cream */
  mochaLatte: buildPreset(
    "Mocha Latte",
    {
      background: "#FBF7F2",
      card: "#FFFFFF",
      primary: "#B07A57",
      ring: "#B07A57",
      sidebarRing: "#B07A57",
    },
    {
      background: "#221913",
      card: "#2C1F18",
      primary: "#C28C68",
      ring: "#C28C68",
      sidebarRing: "#C28C68",
    }
  ),

  /** 12 Arctic Ice — pale blues & glacial teal */
  arcticIce: buildPreset(
    "Arctic Ice",
    {
      background: "#F4FCFF",
      card: "#FFFFFF",
      primary: "#4CC4E0",
      ring: "#4CC4E0",
      sidebarRing: "#4CC4E0",
    },
    {
      background: "#05171D",
      card: "#092027",
      primary: "#5ED4F3",
      ring: "#5ED4F3",
      sidebarRing: "#5ED4F3",
    }
  ),

  /** 13 Golden Hour — gold & peach twilight */
  goldenHour: buildPreset(
    "Golden Hour",
    {
      background: "#FFF9F1",
      card: "#FFFFFF",
      primary: "#FFB642",
      ring: "#FFB642",
      sidebarRing: "#FFB642",
    },
    {
      background: "#231506",
      card: "#2E1B08",
      primary: "#FFC560",
      ring: "#FFC560",
      sidebarRing: "#FFC560",
    }
  ),

  /** 14 Retro Wave — 80s sunset gradient */
  retroWave: buildPreset(
    "Retro Wave",
    {
      background: "#FFFAFD",
      card: "#FFFFFF",
      primary: "#FF5C97",
      ring: "#FF5C97",
      sidebarRing: "#FF5C97",
    },
    {
      background: "#120714",
      card: "#1A0C1E",
      primary: "#FF78AE",
      ring: "#FF78AE",
      sidebarRing: "#FF78AE",
    }
  ),

  /** 15 Prismatic Joy — rainbow pastel */
  prismaticJoy: buildPreset(
    "Prismatic Joy",
    {
      background: "#FFFFFF",
      card: "#FFFFFF",
      primary: "#7B61FF",
      ring: "#7B61FF",
      sidebarRing: "#7B61FF",
    },
    {
      background: "#101010",
      card: "#181818",
      primary: "#957CFF",
      ring: "#957CFF",
      sidebarRing: "#957CFF",
    }
  ),

  /** 16 Velvet Night — royal plum & amethyst */
  velvetNight: buildPreset(
    "Velvet Night",
    {
      background: "#F6F4FF",
      card: "#FFFFFF",
      primary: "#6D3CF7",
      ring: "#6D3CF7",
      sidebarRing: "#6D3CF7",
    },
    {
      background: "#140C21",
      card: "#1A1029",
      primary: "#845CFF",
      ring: "#845CFF",
      sidebarRing: "#845CFF",
    }
  ),

  /** 17 Sunset Boulevard — pink-orange gradient */
  sunsetBoulevard: buildPreset(
    "Sunset Boulevard",
    {
      background: "#FFF5F6",
      card: "#FFFFFF",
      primary: "#FF6666",
      ring: "#FF6666",
      sidebarRing: "#FF6666",
    },
    {
      background: "#1C0808",
      card: "#240A0A",
      primary: "#FF7F7F",
      ring: "#FF7F7F",
      sidebarRing: "#FF7F7F",
    }
  ),

  /** 18 Pearl Rose — dusty rose & ivory */
  pearlRose: buildPreset(
    "Pearl Rose",
    {
      background: "#FFF8FA",
      card: "#FFFFFF",
      primary: "#E29AA8",
      ring: "#E29AA8",
      sidebarRing: "#E29AA8",
    },
    {
      background: "#231417",
      card: "#2D191C",
      primary: "#EFA8B7",
      ring: "#EFA8B7",
      sidebarRing: "#EFA8B7",
    }
  ),

  /** 19 Galaxy Dust — deep space blues & starlight */
  galaxyDust: buildPreset(
    "Galaxy Dust",
    {
      background: "#F5F7FF",
      card: "#FFFFFF",
      primary: "#5A6BFF",
      ring: "#5A6BFF",
      sidebarRing: "#5A6BFF",
    },
    {
      background: "#0A0E29",
      card: "#0F1436",
      primary: "#7482FF",
      ring: "#7482FF",
      sidebarRing: "#7482FF",
    }
  ),

  /** 20 Emerald Isle — vibrant jade & mist */
  emeraldIsle: buildPreset(
    "Emerald Isle",
    {
      background: "#F1FFF8",
      card: "#FFFFFF",
      primary: "#00B96B",
      ring: "#00B96B",
      sidebarRing: "#00B96B",
    },
    {
      background: "#0C1F15",
      card: "#123023",
      primary: "#10CE7C",
      ring: "#10CE7C",
      sidebarRing: "#10CE7C",
    }
  ),
};

/* ---------- final export bundle ---------------------------------------- */
/* alias "default" so providers can always fall back safely */
export const themes: Record<string, ThemeDefinition> = {
  ...presetThemes,
  default: presetThemes.aurora,
};

/* ---- list for pickers / provider -------------------------------------- */
export const themesList: ThemeDefinition[] = Object.values(themes);

/* ---------- storage helpers --------------------------------------- */

const LS_KEY = "custom-theme-v1";

export const saveCustomTheme = async (t: ThemeDefinition): Promise<void> => {
  try {
    await storageService.setItem(LS_KEY, JSON.stringify(t));
  } catch {
    /* ignore storage errors */
  }
};

export const loadCustomTheme = async (): Promise<ThemeDefinition | null> => {
  try {
    const raw = await storageService.getItem(LS_KEY);
    return raw ? harmonizeTheme(JSON.parse(raw) as ThemeDefinition) : null;
  } catch {
    return null;
  }
};
