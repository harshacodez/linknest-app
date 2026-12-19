import React from "react";
import type { LucideProps } from "lucide-react";
import {
  Folder,
  Star,
  BookOpen,
  Briefcase,
  Library,
  Bookmark,
  Globe,
  Code,
  Coffee,
  Music,
  Video,
  Image,
  Link,
  ShoppingBag,
  Heart,
  Layers,
  Settings,
  Instagram,
  Twitter,
  Youtube,
  Link2,
  Clock,
  Plus,
  Search,
  Check,
  X,
  Trash2,
  Edit,
  Download,
  Camera,
  ShoppingCart,
  Tag,
  Film,
  Newspaper,
  Sparkles,
  Brain,
  LayoutDashboard,
  Lightbulb,
  Package,
  Share2,
  Zap,
  Bot,
  BadgeInfo,
  Bell,
  GraduationCap,
  User,
  Mail,
  AlertTriangle,
  Info,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  MessageSquare,
  FileText,
  Layers as LayersIcon,
} from "lucide-react";

// Define icon component type
export type IconComponent = React.ForwardRefExoticComponent<
  Omit<LucideProps, "ref"> & React.RefAttributes<SVGSVGElement>
>;

// Icon component props
export interface IconProps
  extends Omit<React.SVGProps<SVGSVGElement>, "color"> {
  name?: string;
  size?: string | number;
  strokeWidth?: number;
  className?: string;
  color?: string;
}

// Create a more structured and type-safe icon map
export const iconMap: Record<string, IconComponent> = {
  // Standard folder icon as default
  folder: Folder,
  directory: Folder,

  // Core icons
  star: Star,
  bookmark: Bookmark,
  book: BookOpen,
  bookopen: BookOpen,
  "book-open": BookOpen,
  briefcase: Briefcase,
  library: Library,
  globe: Globe,
  code: Code,
  coffee: Coffee,
  music: Music,
  video: Video,
  image: Image,
  layers: Layers,

  // Link icons
  link: Link,
  links: Link2,
  "link-icon": Link,
  linkicon: Link,
  link2: Link2,

  // Shopping
  shoppingbag: ShoppingBag,
  "shopping-bag": ShoppingBag,
  shopping: ShoppingCart,
  cart: ShoppingCart,
  "shopping-cart": ShoppingCart,
  shoppingcart: ShoppingCart,
  heart: Heart,

  // Social media
  twitter: Twitter,
  instagram: Instagram,
  ins: Instagram,
  youtube: Youtube,
  yt: Youtube,

  // UI
  settings: Settings,
  clock: Clock,
  plus: Plus,
  search: Search,
  check: Check,
  x: X,
  trash: Trash2,
  edit: Edit,
  download: Download,
  camera: Camera,
  mail: Mail,
  tag: Tag,
  film: Film,
  newspaper: Newspaper,
  news: Newspaper,
  sparkles: Sparkles,
  brain: Brain,
  dashboard: LayoutDashboard,
  lightbulb: Lightbulb,
  package: Package,
  share: Share2,
  zap: Zap,
  bolt: Zap,
  bot: Bot,
  info: Info,
  "badge-info": BadgeInfo,
  badgeinfo: BadgeInfo,
  bell: Bell,
  education: GraduationCap,
  graduation: GraduationCap,
  alert: AlertTriangle,

  // Use a meaningful key to avoid clashes with component naming
  externalLinkIcon: ExternalLink,

  // Keep these for backward compatibility
  external: ExternalLink,

  chevrondown: ChevronDown,
  "chevron-down": ChevronDown,
  chevronup: ChevronUp,
  "chevron-up": ChevronUp,
  chevronleft: ChevronLeft,
  "chevron-left": ChevronLeft,
  chevronright: ChevronRight,
  "chevron-right": ChevronRight,
  messagesquare: MessageSquare,
  "message-square": MessageSquare,
  user: User,
  "file-text": FileText,
  filetext: FileText,
};

// Get icon component by name
export function getIcon(name?: string): IconComponent {
  if (!name || typeof name !== "string" || name.trim() === "") {
    return Folder;
  }

  const nameLower = name.toLowerCase().trim();

  // Try direct lookup from our icon map
  if (iconMap[nameLower]) {
    return iconMap[nameLower];
  }

  // Try without spaces
  const noSpaces = nameLower.replace(/\s+/g, "");
  if (iconMap[noSpaces]) {
    return iconMap[noSpaces];
  }

  // Try kebab case
  const kebabCase = nameLower.replace(/\s+/g, "-");
  if (iconMap[kebabCase]) {
    return iconMap[kebabCase];
  }

  // Try without hyphens
  const noHyphens = nameLower.replace(/-/g, "");
  if (iconMap[noHyphens]) {
    return iconMap[noHyphens];
  }

  return Folder;
}

// Icon component
export const Icon: React.FC<IconProps> = ({ name, color, style, ...props }) => {
  try {
    const IconComponent = getIcon(name);

    // Apply color consistently
    const colorToUse =
      color ||
      (style && (style as React.CSSProperties).color) ||
      "currentColor";

    return (
      <IconComponent
        {...props}
        color={colorToUse}
        style={{
          ...style,
          color: colorToUse,
          fill: "none",
          stroke: colorToUse,
          strokeWidth: props.strokeWidth || 2,
        }}
      />
    );
  } catch (error) {
    return (
      <Folder
        {...props}
        color={color || "currentColor"}
        style={{ ...style, color: color || "currentColor", fill: "none" }}
      />
    );
  }
};

// Check if icon exists
export const iconExists = (name: string): boolean => {
  if (!name || typeof name !== "string") return false;

  const nameLower = name.toLowerCase().trim();

  return !!(
    iconMap[nameLower] ||
    iconMap[nameLower.replace(/\s+/g, "")] ||
    iconMap[nameLower.replace(/\s+/g, "-")] ||
    iconMap[nameLower.replace(/-/g, "")]
  );
};

// Get all available icon names
export const getAvailableIconNames = (): string[] => {
  return Object.keys(iconMap);
};

// Legacy API support
export const getIconComponent = getIcon;
export const ICONS_MAP = iconMap;
