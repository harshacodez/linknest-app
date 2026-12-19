import { Button } from "@/components/ui/button";
import { useState, useEffect, useCallback } from "react";
import { Toaster } from "sonner";
import { motion } from "framer-motion";
import {
  ExternalLink as ExternalLinkIcon,
  LogIn,
  Camera,
  Link as LinkIcon,
  FolderPlus,
  Crop,
  Keyboard,
  Settings,
} from "lucide-react";
import { showToastInWebPage } from "@/lib/toast-unified";
import { useAuth, AuthProvider } from "@/contexts/AuthContext";
import { useUserStore } from "@/stores/useUserStore";
import { AUTH_FAILURE_EVENT } from "@/lib/axiosInstance";
import { ModalProvider } from "@/contexts/ModalContext";
import { cn } from "@/lib/utils";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";

// Import platform detection
function isMac(): boolean {
  return (
    typeof navigator !== "undefined" &&
    (navigator.platform.toUpperCase().indexOf("MAC") >= 0 ||
      navigator.userAgent.toUpperCase().indexOf("MAC") >= 0 ||
      /Mac|iPod|iPhone|iPad/.test(navigator.platform))
  );
}

// Interface for command shortcuts
interface CommandShortcuts {
  [key: string]: string;
}

// Helper function to format shortcut key for display
function formatShortcutForDisplay(
  shortcut: string | undefined,
  isMac: boolean
): string {
  if (!shortcut) return "Not set";

  // Convert Chrome shortcut format to display format
  let formatted = shortcut;

  if (isMac) {
    formatted = formatted
      .replace(/Command/g, "⌘")
      .replace(/Ctrl/g, "⌃")
      .replace(/Alt/g, "⌥")
      .replace(/Shift/g, "⇧")
      .replace(/\+/g, "");
  } else {
    // For Windows/Linux, keep Ctrl, Alt, Shift as text
    formatted = formatted.replace(/\+/g, "+");
  }

  return formatted;
}

function PopupContent() {
  const [currentTab, setCurrentTab] = useState<chrome.tabs.Tab | null>(null);
  const { isAuthenticated, loading } = useAuth();
  const { user, fetchCurrentUser } = useUserStore();
  const {
    isLoaded: shortcutsLoaded,
    isLoading: shortcutsLoading,
    hasUnassigned,
    getFormattedShortcut,
  } = useKeyboardShortcuts();
  const isMacPlatform = isMac();

  // Handle auth failure events
  const handleAuthFailure = useCallback(async () => {
    try {
      await showToastInWebPage(
        "Your session has expired. Please log in again.",
        "error"
      );
    } catch (error) {}
  }, []);

  // Listen for auth failure events
  useEffect(() => {
    window.addEventListener(AUTH_FAILURE_EVENT, handleAuthFailure);
    return () => {
      window.removeEventListener(AUTH_FAILURE_EVENT, handleAuthFailure);
    };
  }, [handleAuthFailure]);

  // Fetch user data when the component mounts
  useEffect(() => {
    if (isAuthenticated) {
      fetchCurrentUser();
    }
  }, [isAuthenticated, fetchCurrentUser]);

  // Get current tab information
  useEffect(() => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs.length > 0) {
        setCurrentTab(tabs[0]);
      }
    });
  }, []);

  const openViewer = () => {
    chrome.tabs.create({ url: chrome.runtime.getURL("viewer.html") });
    window.close();
  };

  const openAuthPage = () => {
    chrome.tabs.create({
      url: chrome.runtime.getURL("viewer.html") + "#/auth",
    });
    window.close();
  };

  const openShortcutsSettings = () => {
    chrome.tabs.create({ url: "chrome://extensions/shortcuts" });
    window.close();
  };

  // Action handlers that directly execute the same code paths as keyboard shortcuts
  const handleSaveLink = () => {
    chrome.runtime.sendMessage({ action: "save-current-page" });
    window.close();
  };

  const handleSaveToCollection = () => {
    chrome.runtime.sendMessage({ action: "save-to-collection" });
    window.close();
  };

  const handleTakeScreenshot = () => {
    chrome.runtime.sendMessage({ action: "take-screenshot" });
    window.close();
  };

  const handleTakeAreaScreenshot = () => {
    chrome.runtime.sendMessage({ action: "take-area-screenshot" });
    window.close();
  };

  // Show loading state while checking authentication
  if (loading) {
    return (
      <div className="p-4 w-72 bg-background text-foreground flex items-center justify-center">
        <div className="flex flex-col items-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mb-2"></div>
          <p className="text-sm text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-[300px] bg-background text-foreground overflow-hidden">
      {isAuthenticated ? (
        // Authenticated user view
        <div className="p-3">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xl font-bold">LinkNest</h3>
            {user?.username && (
              <div className="flex items-center gap-2 bg-primary rounded-full px-2 py-1">
                <div className="w-5 h-5 rounded-full bg-background text-primary flex items-center justify-center font-medium text-xs">
                  {user.username.charAt(0).toUpperCase()}
                </div>
                <span className="text-xs font-medium text-primary-foreground">
                  {user.username}
                </span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Row 1: Save Link and Collection */}
            <button
              className="flex flex-col items-center justify-center text-center bg-card hover:bg-muted/50 rounded-md p-3 transition-colors text-card-foreground"
              onClick={handleSaveLink}
              disabled={!currentTab?.url}
            >
              <div className="w-10 h-10 rounded-full bg-blue-500 flex items-center justify-center mb-2">
                <LinkIcon className="h-5 w-5 text-white" />
              </div>
              <span className="text-sm font-semibold mb-2">Save Link</span>
              <div className="flex items-center justify-center bg-muted px-2 py-1 rounded text-xs text-muted-foreground w-fit mx-auto">
                <Keyboard className="w-3 h-3 mr-1" />
                {shortcutsLoading
                  ? "Loading..."
                  : getFormattedShortcut("save-current-page")}
              </div>
            </button>

            <button
              className="flex flex-col items-center justify-center text-center bg-card hover:bg-muted/50 rounded-md p-3 transition-colors text-card-foreground"
              onClick={handleSaveToCollection}
              disabled={!currentTab?.url}
            >
              <div className="w-10 h-10 rounded-full bg-amber-500 flex items-center justify-center mb-2">
                <FolderPlus className="h-5 w-5 text-white" />
              </div>
              <span className="text-sm font-semibold mb-2">
                Save to Collection
              </span>
              <div className="flex items-center justify-center bg-muted px-2 py-1 rounded text-xs text-muted-foreground w-fit mx-auto">
                <Keyboard className="w-3 h-3 mr-1" />
                {shortcutsLoading
                  ? "Loading..."
                  : getFormattedShortcut("save-to-collection")}
              </div>
            </button>

            {/* Row 2: Screenshot and Area Screenshot */}
            <button
              className="flex flex-col items-center justify-center text-center bg-card hover:bg-muted/50 rounded-md p-3 transition-colors text-card-foreground"
              onClick={handleTakeScreenshot}
              disabled={!currentTab?.url}
            >
              <div className="w-10 h-10 rounded-full bg-indigo-500 flex items-center justify-center mb-2">
                <Camera className="h-5 w-5 text-white" />
              </div>
              <span className="text-sm font-semibold mb-2">
                Save Screenshot
              </span>
              <div className="flex items-center justify-center bg-muted px-2 py-1 rounded text-xs text-muted-foreground w-fit mx-auto">
                <Keyboard className="w-3 h-3 mr-1" />
                {shortcutsLoading
                  ? "Loading..."
                  : getFormattedShortcut("take-screenshot")}
              </div>
            </button>

            <button
              className="flex flex-col items-center justify-center text-center bg-card hover:bg-muted/50 rounded-md p-3 transition-colors text-card-foreground"
              onClick={handleTakeAreaScreenshot}
              disabled={!currentTab?.url}
            >
              <div className="w-10 h-10 rounded-full bg-violet-500 flex items-center justify-center mb-2">
                <Crop className="h-5 w-5 text-white" />
              </div>
              <span className="text-sm font-semibold mb-2">
                Save Area Screenshot
              </span>
              <div className="flex items-center justify-center bg-muted px-2 py-1 rounded text-xs text-muted-foreground w-fit mx-auto">
                <Keyboard className="w-3 h-3 mr-1" />
                {shortcutsLoading
                  ? "Loading..."
                  : getFormattedShortcut("take-area-screenshot")}
              </div>
            </button>
          </div>

          {/* Show a note if shortcuts are not set */}
          {shortcutsLoaded && hasUnassigned && (
            <div className="mt-3 p-2 bg-orange-100 dark:bg-orange-900/20 rounded-md">
              <p className="text-xs text-orange-700 dark:text-orange-300 text-center">
                Some shortcuts are not set. Configure them in{" "}
                <button
                  className="font-mono underline hover:no-underline"
                  onClick={openShortcutsSettings}
                >
                  Customize Hotkeys
                </button>
              </p>
            </div>
          )}

          {/* Customize Hotkeys Button */}
          <button
            onClick={openShortcutsSettings}
            className="w-full mt-3 bg-secondary hover:bg-secondary/80 text-secondary-foreground rounded-md p-2 transition-colors flex items-center justify-center gap-2 border border-border"
          >
            <Settings className="h-4 w-4" />
            Customize Hotkeys
          </button>

          <button
            onClick={openViewer}
            className="w-full mt-3 bg-primary hover:bg-primary/90 text-primary-foreground rounded-md p-2 transition-colors flex items-center justify-center gap-2"
          >
            <ExternalLinkIcon className="h-4 w-4" />
            Open LinkNest
          </button>
        </div>
      ) : (
        // Unauthenticated user view
        <div className="p-4 text-center">
          <h3 className="text-lg font-bold mb-2">Welcome to LinkNest</h3>
          <p className="text-sm text-muted-foreground mb-4">
            Please log in to start saving and organizing your links.
          </p>
          <Button onClick={openAuthPage} className="w-full">
            <LogIn className="h-4 w-4 mr-2" />
            Log In
          </Button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ModalProvider>
        <PopupContent />
        <Toaster position="top-right" closeButton richColors />
      </ModalProvider>
    </AuthProvider>
  );
}
