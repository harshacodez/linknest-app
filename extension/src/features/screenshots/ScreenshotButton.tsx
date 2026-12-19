import React, { useState } from "react";
import { Button } from "../../components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../../components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../../components/ui/tooltip";
import { Loader2, Camera, Check, X, Scan, Maximize } from "lucide-react";
import { cn } from "../../lib/utils";
import { toasts } from "../../lib/toast-unified";

interface ScreenshotButtonProps {
  onCapture: (options?: { visibleAreaOnly?: boolean }) => Promise<void>;
}

/**
 * Enhanced floating screenshot button with visible area option using Shadcn UI
 */
export function ScreenshotButton({ onCapture }: ScreenshotButtonProps) {
  const [isCapturing, setIsCapturing] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [showError, setShowError] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleCapture = async (visibleAreaOnly: boolean = false) => {
    if (isCapturing) return;

    setIsCapturing(true);
    setShowSuccess(false);
    setShowError(false);
    setErrorMessage("");

    try {
      await onCapture({ visibleAreaOnly });
      setShowSuccess(true);
      toasts.screenshotSaved();
      setTimeout(() => setShowSuccess(false), 3000);
    } catch (error) {
      setShowError(true);
      const errorMsg =
        error instanceof Error ? error.message : "Failed to capture screenshot";
      setErrorMessage(errorMsg);
      toasts.error(errorMsg);
      setTimeout(() => setShowError(false), 3000);
    } finally {
      setIsCapturing(false);
    }
  };

  return (
    <div className="fixed bottom-6 right-6 flex flex-col items-end gap-3 z-[9999]">
      {/* Status messages */}
      {showSuccess && (
        <div className="flex items-center gap-2 bg-green-600 text-white px-3 py-2 rounded-md shadow-md animate-in fade-in slide-in-from-bottom-5">
          <Check className="w-4 h-4" />
          <span className="text-sm font-medium">
            Screenshot saved successfully!
          </span>
        </div>
      )}

      {showError && (
        <div className="flex items-center gap-2 bg-destructive text-destructive-foreground px-3 py-2 rounded-md shadow-md animate-in fade-in slide-in-from-bottom-5">
          <X className="w-4 h-4" />
          <span className="text-sm font-medium">
            {errorMessage || "Failed to capture screenshot"}
          </span>
        </div>
      )}

      {/* Capture button with dropdown */}
      <DropdownMenu>
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <DropdownMenuTrigger asChild>
                <Button
                  size="icon"
                  className={cn(
                    "h-14 w-14 rounded-full shadow-lg transition-transform hover:scale-105",
                    isCapturing
                      ? "bg-secondary"
                      : showSuccess
                      ? "bg-green-600"
                      : showError
                      ? "bg-destructive"
                      : "bg-primary"
                  )}
                  disabled={isCapturing}
                >
                  {isCapturing ? (
                    <Loader2 className="h-6 w-6 animate-spin" />
                  ) : (
                    <Camera className="h-6 w-6" />
                  )}
                </Button>
              </DropdownMenuTrigger>
            </TooltipTrigger>
            <TooltipContent side="left">
              <p>Take screenshot</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <DropdownMenuContent align="end">
          <DropdownMenuItem
            onClick={() => handleCapture(true)}
            className="cursor-pointer"
          >
            <Scan className="mr-2 h-4 w-4" />
            <span>Visible area only</span>
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => handleCapture(false)}
            className="cursor-pointer"
          >
            <Maximize className="mr-2 h-4 w-4" />
            <span>Full page</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

/**
 * A content script version of the button - implementation remains the same
 * as it's handled via DOM API directly
 */
export function createScreenshotButtonInPage() {
  // Create styles
  const style = document.createElement("style");
  style.textContent = `
    .linknest-screenshot-container {
      position: fixed;
      bottom: 24px;
      right: 24px;
      z-index: 999999;
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 12px;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, 'Open Sans', 'Helvetica Neue', sans-serif;
    }
    .linknest-screenshot-button {
      display: flex;
      align-items: center;
      justify-content: center;
      background-color: #2196F3;
      color: white;
      width: 56px;
      height: 56px;
      border-radius: 50%;
      border: none;
      box-shadow: 0 3px 5px -1px rgba(0,0,0,.2), 0 6px 10px 0 rgba(0,0,0,.14), 0 1px 18px 0 rgba(0,0,0,.12);
      cursor: pointer;
      transition: transform 0.2s, background-color 0.2s, box-shadow 0.2s;
      outline: none;
    }
    .linknest-screenshot-button:hover {
      transform: scale(1.05);
      background-color: #1976D2;
      box-shadow: 0 5px 5px -3px rgba(0,0,0,.2), 0 8px 10px 1px rgba(0,0,0,.14), 0 3px 14px 2px rgba(0,0,0,.12);
    }
    .linknest-screenshot-button:active {
      transform: scale(0.98);
    }
    .linknest-screenshot-button.loading {
      background-color: #9E9E9E;
      pointer-events: none;
    }
    .linknest-screenshot-button.success {
      background-color: #4CAF50;
    }
    .linknest-screenshot-button.error {
      background-color: #F44336;
    }
    .linknest-spinner {
      border: 2px solid rgba(255, 255, 255, 0.3);
      border-top: 2px solid white;
      border-radius: 50%;
      width: 24px;
      height: 24px;
      animation: linknest-spin 1s linear infinite;
    }
    @keyframes linknest-spin {
      0% { transform: rotate(0deg); }
      100% { transform: rotate(360deg); }
    }
    .linknest-toast {
      padding: 8px 16px;
      border-radius: 8px;
      color: white;
      box-shadow: 0 3px 5px -1px rgba(0,0,0,.2), 0 6px 10px 0 rgba(0,0,0,.14), 0 1px 18px 0 rgba(0,0,0,.12);
      font-size: 14px;
      font-weight: 500;
      display: flex;
      align-items: center;
      opacity: 0;
      transform: translateY(20px);
      transition: opacity 0.3s, transform 0.3s;
    }
    .linknest-toast.visible {
      opacity: 1;
      transform: translateY(0);
    }
    .linknest-toast-success {
      background-color: #4CAF50;
    }
    .linknest-toast-error {
      background-color: #F44336;
    }
    .linknest-icon {
      margin-right: 8px;
      display: flex;
      align-items: center;
    }
    .linknest-menu {
      position: absolute;
      bottom: 65px;
      right: 0;
      background-color: white;
      border-radius: 4px;
      box-shadow: 0 5px 5px -3px rgba(0,0,0,.2), 0 8px 10px 1px rgba(0,0,0,.14), 0 3px 14px 2px rgba(0,0,0,.12);
      overflow: hidden;
      transform: scale(0);
      transform-origin: bottom right;
      transition: transform 0.2s;
      z-index: 999999;
    }
    .linknest-menu.visible {
      transform: scale(1);
    }
    .linknest-menu-item {
      padding: 10px 16px;
      min-width: 180px;
      display: flex;
      align-items: center;
      color: rgba(0, 0, 0, 0.87);
      cursor: pointer;
      transition: background-color 0.2s;
      font-size: 14px;
    }
    .linknest-menu-item:hover {
      background-color: rgba(0, 0, 0, 0.04);
    }
    .linknest-menu-item-icon {
      margin-right: 8px;
      opacity: 0.7;
    }
  `;
  document.head.appendChild(style);

  // Create container
  const container = document.createElement("div");
  container.className = "linknest-screenshot-container";

  // Create toast (initially hidden)
  const toast = document.createElement("div");
  toast.className = "linknest-toast";
  container.appendChild(toast);

  // Create menu
  const menu = document.createElement("div");
  menu.className = "linknest-menu";

  // Create menu items
  const visibleAreaItem = document.createElement("div");
  visibleAreaItem.className = "linknest-menu-item";
  visibleAreaItem.innerHTML = `
    <span class="linknest-menu-item-icon">
      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
        <path d="M4 6H2v14c0 1.1.9 2 2 2h14v-2H4V6zm16-4H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H8V4h12v12z"/>
      </svg>
    </span>
    Visible area only
  `;

  const fullPageItem = document.createElement("div");
  fullPageItem.className = "linknest-menu-item";
  fullPageItem.innerHTML = `
    <span class="linknest-menu-item-icon">
      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
        <path d="M21 3H3c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H3V5h18v14z"/>
      </svg>
    </span>
    Full page
  `;

  menu.appendChild(visibleAreaItem);
  menu.appendChild(fullPageItem);
  container.appendChild(menu);

  // Create button
  const button = document.createElement("button");
  button.className = "linknest-screenshot-button";
  button.title = "Take screenshot";
  button.innerHTML = `
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"></path>
      <circle cx="12" cy="13" r="3"></circle>
    </svg>
  `;

  // Show/hide menu on click
  let menuVisible = false;
  button.onclick = () => {
    if (button.classList.contains("loading")) return;

    menuVisible = !menuVisible;
    if (menuVisible) {
      menu.classList.add("visible");

      // Close menu when clicking elsewhere
      const closeMenu = (e: MouseEvent) => {
        if (!container.contains(e.target as Node) || e.target === button) {
          menuVisible = false;
          menu.classList.remove("visible");
          document.removeEventListener("click", closeMenu);
        }
      };

      // Add event listener after a short delay to prevent immediate closing
      setTimeout(() => {
        document.addEventListener("click", closeMenu);
      }, 10);
    } else {
      menu.classList.remove("visible");
    }
  };

  // Capture logic for both menu items
  const captureScreenshot = (visibleAreaOnly: boolean) => {
    // Hide menu
    menuVisible = false;
    menu.classList.remove("visible");

    // Show loading state
    button.classList.add("loading");
    button.innerHTML = '<div class="linknest-spinner"></div>';

    // Send message to background script
    chrome.runtime.sendMessage(
      {
        action: "takeScreenshot",
        options: { visibleAreaOnly },
      },
      (response) => {
        setTimeout(() => {
          // Reset button state
          button.classList.remove("loading");

          // Show appropriate success/error state
          if (response && response.success) {
            button.classList.add("success");
            showToast("success", "Screenshot saved!");
          } else {
            button.classList.add("error");
            showToast(
              "error",
              response?.error || "Failed to capture screenshot"
            );
          }

          // Reset button icon
          button.innerHTML = `
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"></path>
            <circle cx="12" cy="13" r="3"></circle>
          </svg>
        `;

          // Reset success/error state after a delay
          setTimeout(() => {
            button.classList.remove("success", "error");
          }, 2000);
        }, 1000);
      }
    );
  };

  // Function to show toast message
  const showToast = (type: "success" | "error", message: string) => {
    toast.className = `linknest-toast linknest-toast-${type}`;

    if (type === "success") {
      toast.innerHTML = `
        <span class="linknest-icon">
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
        </span>
        ${message}
      `;
    } else {
      toast.innerHTML = `
        <span class="linknest-icon">
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </span>
        ${message}
      `;
    }

    // Show and then hide toast
    requestAnimationFrame(() => {
      toast.classList.add("visible");

      setTimeout(() => {
        toast.classList.remove("visible");
      }, 3000);
    });
  };

  // Set up click handlers for menu items
  visibleAreaItem.onclick = () => captureScreenshot(true);
  fullPageItem.onclick = () => captureScreenshot(false);

  // Add to page
  container.appendChild(button);
  document.body.appendChild(container);

  return container;
}
