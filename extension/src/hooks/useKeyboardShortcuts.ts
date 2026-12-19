import { useState, useEffect } from "react";
import {
  CommandShortcuts,
  getAllKeyboardShortcuts,
  formatShortcutForDisplay,
  getShortcutsWithFallback,
  hasUnassignedShortcuts,
  isMacPlatform,
} from "../utils/keyboardShortcuts";

export interface UseKeyboardShortcutsReturn {
  shortcuts: CommandShortcuts;
  formattedShortcuts: { [commandName: string]: string };
  isLoaded: boolean;
  isLoading: boolean;
  hasUnassigned: boolean;
  isMac: boolean;
  refreshShortcuts: () => Promise<void>;
  getShortcut: (commandName: string) => string;
  getFormattedShortcut: (commandName: string) => string;
}

/**
 * React hook for managing keyboard shortcuts
 * Automatically fetches and formats shortcuts for display
 */
export function useKeyboardShortcuts(): UseKeyboardShortcutsReturn {
  const [shortcuts, setShortcuts] = useState<CommandShortcuts>({});
  const [formattedShortcuts, setFormattedShortcuts] = useState<{
    [commandName: string]: string;
  }>({});
  const [isLoaded, setIsLoaded] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [hasUnassigned, setHasUnassigned] = useState(false);
  const isMac = isMacPlatform();

  const loadShortcuts = async () => {
    try {
      setIsLoading(true);

      // Get current shortcuts with fallback to defaults
      const currentShortcuts = await getShortcutsWithFallback();
      setShortcuts(currentShortcuts);

      // Format shortcuts for display
      const formatted: { [commandName: string]: string } = {};
      Object.keys(currentShortcuts).forEach((commandName) => {
        formatted[commandName] = formatShortcutForDisplay(
          currentShortcuts[commandName],
          isMac
        );
      });
      setFormattedShortcuts(formatted);

      // Check for unassigned shortcuts
      const unassigned = await hasUnassignedShortcuts();
      setHasUnassigned(unassigned);

      setIsLoaded(true);
    } catch (error) {
    } finally {
      setIsLoading(false);
    }
  };

  const refreshShortcuts = async () => {
    await loadShortcuts();
  };

  const getShortcut = (commandName: string): string => {
    return shortcuts[commandName] || "";
  };

  const getFormattedShortcut = (commandName: string): string => {
    return formattedShortcuts[commandName] || "Not set";
  };

  // Load shortcuts on mount
  useEffect(() => {
    loadShortcuts();
  }, []);

  return {
    shortcuts,
    formattedShortcuts,
    isLoaded,
    isLoading,
    hasUnassigned,
    isMac,
    refreshShortcuts,
    getShortcut,
    getFormattedShortcut,
  };
}
