/**
 * Keyboard Shortcuts Utility
 * Provides functionality to get current keyboard shortcuts and format them for display
 */

export interface CommandShortcuts {
  [commandName: string]: string;
}

export interface Command {
  name?: string;
  description?: string;
  shortcut?: string;
}

/**
 * Get all current keyboard shortcuts from Chrome
 */
export async function getAllKeyboardShortcuts(): Promise<CommandShortcuts> {
  try {
    const commands = await chrome.commands.getAll();
    const shortcutMap: CommandShortcuts = {};

    commands.forEach((command: Command) => {
      if (command.name && command.shortcut) {
        shortcutMap[command.name] = command.shortcut;
      }
    });

    return shortcutMap;
  } catch (error) {
    return {};
  }
}

/**
 * Get a specific keyboard shortcut by command name
 */
export async function getKeyboardShortcut(
  commandName: string
): Promise<string | null> {
  try {
    const commands = await chrome.commands.getAll();
    const command = commands.find((cmd: Command) => cmd.name === commandName);
    return command?.shortcut || null;
  } catch (error) {
    return null;
  }
}

/**
 * Check if the current platform is macOS
 */
export function isMacPlatform(): boolean {
  return (
    typeof navigator !== "undefined" &&
    (navigator.platform.toUpperCase().indexOf("MAC") >= 0 ||
      navigator.userAgent.toUpperCase().indexOf("MAC") >= 0 ||
      /Mac|iPod|iPhone|iPad/.test(navigator.platform))
  );
}

/**
 * Format a Chrome shortcut string for display with proper symbols
 */
export function formatShortcutForDisplay(
  shortcut: string | undefined | null,
  forMac?: boolean
): string {
  if (!shortcut) return "Not set";

  const isMac = forMac !== undefined ? forMac : isMacPlatform();
  let formatted = shortcut;

  if (isMac) {
    // Convert to Mac symbols
    formatted = formatted
      .replace(/Command/g, "⌘")
      .replace(/Ctrl/g, "⌃")
      .replace(/Alt/g, "⌥")
      .replace(/Shift/g, "⇧")
      .replace(/\+/g, "");
  } else {
    // Keep as text for Windows/Linux but ensure proper format
    formatted = formatted.replace(/\+/g, "+");
  }

  return formatted;
}

/**
 * Get the default shortcuts from the manifest (fallback)
 */
export function getDefaultShortcuts(forMac?: boolean): CommandShortcuts {
  const isMac = forMac !== undefined ? forMac : isMacPlatform();

  return {
    "save-current-page": isMac ? "Command+Shift+S" : "Ctrl+Shift+S",
    "save-to-collection": "Alt+Shift+S",
    "take-screenshot": isMac ? "Command+Shift+X" : "Ctrl+Shift+X",
    "take-area-screenshot": "Alt+Shift+X",
  };
}

/**
 * Get shortcuts with fallback to defaults
 */
export async function getShortcutsWithFallback(): Promise<CommandShortcuts> {
  try {
    const currentShortcuts = await getAllKeyboardShortcuts();
    const defaultShortcuts = getDefaultShortcuts();

    // Merge current shortcuts with defaults (prefer current if available)
    const shortcuts: CommandShortcuts = { ...defaultShortcuts };

    Object.keys(defaultShortcuts).forEach((commandName) => {
      if (currentShortcuts[commandName]) {
        shortcuts[commandName] = currentShortcuts[commandName];
      }
    });

    return shortcuts;
  } catch (error) {
    return getDefaultShortcuts();
  }
}

/**
 * Check if any shortcuts are unassigned
 */
export async function hasUnassignedShortcuts(): Promise<boolean> {
  try {
    const shortcuts = await getAllKeyboardShortcuts();
    const defaultCommands = Object.keys(getDefaultShortcuts());

    return defaultCommands.some((commandName) => !shortcuts[commandName]);
  } catch (error) {
    return false;
  }
}

/**
 * Get formatted shortcuts for display
 */
export async function getFormattedShortcutsForDisplay(): Promise<{
  [commandName: string]: string;
}> {
  const shortcuts = await getShortcutsWithFallback();
  const formattedShortcuts: { [commandName: string]: string } = {};

  Object.keys(shortcuts).forEach((commandName) => {
    formattedShortcuts[commandName] = formatShortcutForDisplay(
      shortcuts[commandName]
    );
  });

  return formattedShortcuts;
}

/**
 * Hook-like function for React components to get shortcuts
 */
export class KeyboardShortcutsManager {
  private static instance: KeyboardShortcutsManager;
  private shortcuts: CommandShortcuts = {};
  private listeners: Array<(shortcuts: CommandShortcuts) => void> = [];
  private loaded = false;

  static getInstance(): KeyboardShortcutsManager {
    if (!KeyboardShortcutsManager.instance) {
      KeyboardShortcutsManager.instance = new KeyboardShortcutsManager();
    }
    return KeyboardShortcutsManager.instance;
  }

  async initialize(): Promise<void> {
    if (this.loaded) return;

    try {
      this.shortcuts = await getShortcutsWithFallback();
      this.loaded = true;
      this.notifyListeners();
    } catch (error) {
    }
  }

  getShortcuts(): CommandShortcuts {
    return this.shortcuts;
  }

  isLoaded(): boolean {
    return this.loaded;
  }

  addListener(callback: (shortcuts: CommandShortcuts) => void): void {
    this.listeners.push(callback);
  }

  removeListener(callback: (shortcuts: CommandShortcuts) => void): void {
    this.listeners = this.listeners.filter((listener) => listener !== callback);
  }

  private notifyListeners(): void {
    this.listeners.forEach((listener) => listener(this.shortcuts));
  }

  async refresh(): Promise<void> {
    try {
      this.shortcuts = await getShortcutsWithFallback();
      this.notifyListeners();
    } catch (error) {
    }
  }
}
