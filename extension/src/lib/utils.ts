import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Extracts the domain from a URL, removing www. prefix if present
 */
export function extractDomain(url: string): string {
  try {
    const urlObj = new URL(url);
    return urlObj.hostname.replace(/^www\./, "");
  } catch (e) {
    // If invalid URL, return original string
    return url;
  }
}

/**
 * Groups items by their domain
 */
export function groupItemsByDomain<T extends { url?: string }>(
  items: T[]
): Record<string, T[]> {
  const domains: Record<string, T[]> = {};

  items.forEach((item) => {
    if (!item.url) return;

    const domain = extractDomain(item.url);
    if (!domains[domain]) {
      domains[domain] = [];
    }
    domains[domain].push(item);
  });

  return domains;
}
