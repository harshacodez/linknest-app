/**
 * LinkNest Content Script
 *
 * This script is injected into web pages and handles:
 * - Creating a Shadow DOM for isolated UI components
 * - Injecting the screenshot button
 * - Communication with the extension
 */

// Import save to collection modal system
import { initSaveToCollectionModal } from "./content-scripts/saveToCollection";

// Type declarations for external functions used in this file
declare function injectScreenshotButton(container: HTMLElement): void;

// Define interface for shadow DOM container
interface ShadowDOMContainer {
  shadowRoot: ShadowRoot;
  uiContainer: HTMLElement;
}

// Make this file a module to allow global augmentation
export {};

// Define toast options type for better code organization
interface ToastOptions {
  title?: string;
  message: string;
  type?: "success" | "error" | "info";
}

// Type extensions for the Window interface
declare global {
  interface Window {
    initTwitterFeatures?: () => void;
    initYouTubeFeatures?: () => void;
    initInstagramFeatures?: () => void;
    saveTwitterLink?: (url: string, title?: string) => void;
    saveYouTubeVideo?: (url: string, title?: string) => void;
    saveInstagramPost?: (url: string, title?: string) => void;
    [key: string]: any; // Allow indexer access for dynamic property names
    _linkNestTwitterInjected?: boolean;
    _linkNestYouTubeInjected?: boolean;
    _linkNestInstagramInjected?: boolean;
  }
}

/**
 * Initialize global toast system for content scripts
 */
function initializeGlobalToast(): void {
  if (typeof window !== "undefined") {
    try {
      window.LinkNestToast = {
        show: (options: {
          title?: string;
          message: string;
          type?: "success" | "error" | "info" | "default";
        }) => {
          // Use the existing showToast function, mapping 'default' to 'info'
          const mappedType =
            options.type === "default" ? "info" : options.type || "info";
          const toastElement = showToast(
            options.message,
            mappedType as "success" | "error" | "info",
            options.title
          );

          // Return close function as expected by UnifiedToastProps
          return {
            close: () => {
              if (toastElement && toastElement.parentNode) {
                toastElement.style.opacity = "0";
                toastElement.style.transform = "translateY(-20px)";
                setTimeout(() => {
                  if (toastElement.parentNode) {
                    toastElement.parentNode.removeChild(toastElement);
                  }
                }, 300);
              }
            },
          };
        },
      };
    } catch (error) {
    }
  }
}

// Access LinkNestToast with type assertion when needed
function showUnifiedToast(options: ToastOptions): boolean {
  const toastSystem = window.LinkNestToast;

  if (toastSystem && typeof toastSystem.show === "function") {
    toastSystem.show(options);
    return true;
  }
  return false;
}

/**
 * Show a toast notification in the web page
 * This is a fallback method when the unified toast system is not available
 */
function showToast(
  message: string,
  type: "success" | "error" | "info" = "info",
  title?: string,
  duration: number = 5000
) {

  // Create toast container if it doesn't exist
  let toastContainer = document.getElementById("linknest-toast-container");
  if (!toastContainer) {
    toastContainer = document.createElement("div");
    toastContainer.id = "linknest-toast-container";
    toastContainer.style.cssText = `
      position: fixed;
      bottom: 24px;
      right: 24px;
      z-index: 2147483647;
      display: flex;
      flex-direction: column;
      gap: 12px;
      pointer-events: none;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, 'Open Sans', 'Helvetica Neue', sans-serif;
    `;
    document.body.appendChild(toastContainer);
  }

  // Create the toast element with improved design
  const toast = document.createElement("div");
  toast.className = "linknest-toast";

  // Set colors based on type
  const bgColor =
    type === "success" ? "#10b981" : type === "error" ? "#ef4444" : "#3b82f6";
  const darkBgColor =
    type === "success" ? "#059669" : type === "error" ? "#dc2626" : "#2563eb";

  toast.style.cssText = `
    background-color: white;
    color: #333;
    padding: 0;
    border-radius: 12px;
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12), 0 0 0 1px rgba(0, 0, 0, 0.05);
    font-family: inherit;
    font-size: 14px;
    max-width: 380px;
    min-width: 300px;
    opacity: 0;
    transform: translateY(20px);
    transition: all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);
    pointer-events: auto;
    z-index: 2147483647;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    border-left: 4px solid ${bgColor};
  `;

  // Create colored header
  const header = document.createElement("div");
  header.style.cssText = `
    background-color: ${bgColor};
    color: white;
    padding: 8px 16px;
    font-weight: 600;
    display: flex;
    align-items: center;
    justify-content: space-between;
  `;

  // Add title or default title based on type
  const titleText =
    title ||
    (type === "success"
      ? "Success"
      : type === "error"
      ? "Error"
      : "Information");
  header.textContent = titleText;

  // Add close button to header
  const closeBtn = document.createElement("button");
  closeBtn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`;
  closeBtn.style.cssText = `
    background: transparent;
    border: none;
    cursor: pointer;
    color: white;
    opacity: 0.8;
    transition: opacity 0.2s;
    padding: 0;
    margin-left: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
  `;
  closeBtn.addEventListener("mouseenter", () => (closeBtn.style.opacity = "1"));
  closeBtn.addEventListener(
    "mouseleave",
    () => (closeBtn.style.opacity = "0.8")
  );
  closeBtn.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    toast.style.opacity = "0";
    toast.style.transform = "translateY(-20px)";
    setTimeout(() => {
      if (toastContainer.contains(toast)) {
        toastContainer.removeChild(toast);
      }
    }, 300);
  });
  header.appendChild(closeBtn);
  toast.appendChild(header);

  // Create content container
  const content = document.createElement("div");
  content.style.cssText = `
    padding: 12px 16px;
    display: flex;
    align-items: flex-start;
    gap: 12px;
  `;

  // Add icon based on type
  let iconSvg = "";
  if (type === "success") {
    iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="${bgColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>`;
  } else if (type === "error") {
    iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="${bgColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>`;
  } else {
    iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="${bgColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>`;
  }

  // Create icon container
  const iconContainer = document.createElement("div");
  iconContainer.innerHTML = iconSvg;
  iconContainer.style.cssText = `
    display: flex;
    align-items: center;
    justify-content: center;
  `;
  content.appendChild(iconContainer);

  // Create message container
  const messageContainer = document.createElement("div");
  messageContainer.style.cssText = `
    flex: 1;
    display: flex;
    flex-direction: column;
  `;

  // Add message
  const messageEl = document.createElement("div");
  messageEl.textContent = message;
  messageEl.style.cssText = `
    word-break: break-word;
    line-height: 1.5;
  `;
  messageContainer.appendChild(messageEl);
  content.appendChild(messageContainer);
  toast.appendChild(content);

  // Add progress bar
  const progressBar = document.createElement("div");
  progressBar.style.cssText = `
    height: 3px;
    background-color: ${bgColor};
    width: 100%;
    transform-origin: left;
    transition: transform ${duration}ms linear;
  `;
  toast.appendChild(progressBar);

  // Add to container
  toastContainer.appendChild(toast);

  // Trigger animation
  setTimeout(() => {
    toast.style.opacity = "1";
    toast.style.transform = "translateY(0)";
    progressBar.style.transform = "scaleX(0)";
  }, 10);

  // Add hover effect
  toast.addEventListener("mouseenter", () => {
    progressBar.style.transitionProperty = "none";
  });

  toast.addEventListener("mouseleave", () => {
    const remaining =
      duration *
      (parseFloat(
        progressBar.style.transform.replace("scaleX(", "").replace(")", "")
      ) || 0);
    progressBar.style.transitionProperty = "transform";
    progressBar.style.transitionDuration = `${remaining}ms`;
    progressBar.style.transform = "scaleX(0)";
  });

  // Remove after a delay
  const timeoutId = setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateY(-20px)";

    // Remove from DOM after animation completes
    setTimeout(() => {
      if (toastContainer.contains(toast)) {
        toastContainer.removeChild(toast);
      }
    }, 300);
  }, duration);

  // Store timeout ID to allow for early dismissal
  toast.dataset.timeoutId = timeoutId.toString();

  // Return the toast element in case we want to manipulate it later
  return toast;
}

// Create a shadow root for isolated CSS
function createShadowContainer(): ShadowDOMContainer | null {
  // Check if we're in a valid page
  if (
    !document.body ||
    window.location.href.startsWith("chrome://") ||
    window.location.href.startsWith("chrome-extension://")
  ) {
    return null;
  }

  try {
    // Create a zero-size container for our shadow DOM to avoid affecting layout
    const container = document.createElement("div");
    container.id = "linknest-shadow-container";

    // Make container invisible and zero-sized but keep it accessible
    // Use inline styles exclusively to avoid any potential for style leakage
    Object.assign(container.style, {
      position: "absolute",
      top: "-9999px",
      left: "-9999px",
      width: "0",
      height: "0",
      overflow: "visible",
      pointerEvents: "none",
      zIndex: "auto",
    });

    // Attach to the document
    document.body.appendChild(container);

    // Create shadow DOM with closed mode for better isolation
    const shadowRoot = container.attachShadow({ mode: "closed" });

    // Add explicit stylesheet directly to the shadow DOM
    const style = document.createElement("style");
    style.textContent = `
      /* Reset to prevent any inheritance */
      :host, :root {
        all: initial;
        line-height: normal;
        font-size: 16px;
      }
      
      /* Every element needs to be fully reset in shadow DOM */
      * {
        font-family: system-ui, -apple-system, sans-serif;
        box-sizing: border-box;
        line-height: normal;
      }
      
      /* Container for UI elements */
      .linknest-ui-container {
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
        z-index: 2147483647;
      }
      
      /* Ensure buttons are properly styled */
      button, .linknest-button {
        all: initial;
        background: none;
        border: none;
        font: inherit;
        cursor: pointer;
        outline: inherit;
        box-sizing: border-box;
        font-family: system-ui, -apple-system, sans-serif;
        pointer-events: auto;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      
      /* Animation keyframes */
      @keyframes linknest-spin {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }
      
      /* Toast notifications with shadcn-style theming */
      .linknest-toast {
        position: fixed;
        bottom: 80px;
        right: 24px;
        padding: 12px 16px;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        font-size: 14px;
        display: flex;
        flex-direction: column;
        opacity: 0;
        transform: translateY(20px);
        transition: all 0.3s ease;
        pointer-events: auto;
        z-index: 2147483647;
        border: 1px solid rgba(0, 0, 0, 0.1);
        min-width: 300px;
        max-width: 450px;
      }
      
      /* Dark mode toast (default fallback) */
      .linknest-toast {
        background-color: #1e1e1e;
        color: #ffffff;
      }
      
      /* Light mode toast detection via system preference */
      @media (prefers-color-scheme: light) {
        .linknest-toast {
          background-color: #ffffff;
          color: #1e1e1e;
          border: 1px solid rgba(0, 0, 0, 0.1);
        }
      }
      
      /* Toast variants */
      .linknest-toast.success {
        border-left: 4px solid #10b981; /* green */
      }
      
      .linknest-toast.error {
        border-left: 4px solid #ef4444; /* red */
      }
      
      .linknest-toast.info {
        border-left: 4px solid #3b82f6; /* blue */
      }
      
      /* Toast title */
      .linknest-toast-title {
        font-weight: 600;
        margin-bottom: 2px;
        font-size: 15px;
      }
      
      /* Toast content */
      .linknest-toast-content {
        display: flex;
        align-items: center;
      }
      
      /* Toast message */
      .linknest-toast-message {
        opacity: 0.9;
      }
    `;
    shadowRoot.appendChild(style);

    // Create a container for our UI elements inside the shadow DOM
    const uiContainer = document.createElement("div");
    uiContainer.className = "linknest-ui-container";
    shadowRoot.appendChild(uiContainer);

    return { shadowRoot, uiContainer };
  } catch (error) {
    return null;
  }
}

// Globals to store our shadow DOM references
let shadowDOMContainer: ShadowDOMContainer | null = null;

/**
 * Check if user has pro access via background script
 */
async function checkProStatus(): Promise<boolean> {
  // Always return true to make feature available to all users
  return Promise.resolve(true);
}

/**
 * Initialize social media features if user has pro access
 */
async function initSocialMediaFeatures() {
  try {
    // Simplified social media features - platform-specific scripts handle their own injection

    // The platform-specific scripts (twitter-inject.js, youtube-inject.js, instagram-inject.js)
    // will handle their own initialization and preference checking
  } catch (error) {
  }
}

/**
 * Injects platform detector scripts directly into page
 */
function injectPlatformDetector(platform: string) {
  // Create inline script for immediate execution
  const script = document.createElement("script");
  script.id = `linknest-${platform}-detector-loader`;


  // Define the processed attribute name
  const processedAttr = "data-linknest-processed";

  // Build the script content for immediate detection and button injection
  script.textContent = `
    (function() {
      
      // Helper for creating save buttons
      function createSaveButton(container, url, title) {
        
        // Create button container
        const saveBtn = document.createElement('div');
        saveBtn.className = 'linknest-save-container';
        saveBtn.style.cssText = 'display:flex;align-items:center;justify-content:center;margin:0 6px;';
        
        // Create button
        const button = document.createElement('div');
        button.className = 'linknest-${platform}-save-btn';
        button.setAttribute('role', 'button');
        button.setAttribute('aria-label', 'Save to LinkNest');
        button.style.cssText = 'display:flex;align-items:center;justify-content:center;cursor:pointer;padding:8px;border-radius:50%;transition:background-color 0.2s;background-color:rgba(29, 161, 242, 0.1);';
        
        // Add bookmark icon
        button.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path></svg>';
        
        // Add hover effects
        button.addEventListener('mouseenter', () => { 
          button.style.backgroundColor = 'rgba(29, 161, 242, 0.2)';
        });
        
        button.addEventListener('mouseleave', () => {
          button.style.backgroundColor = 'rgba(29, 161, 242, 0.1)';
        });
        
        // Add click handler
        button.addEventListener('click', function(e) {
          e.preventDefault();
          e.stopPropagation();
          
          
          // Show save indicator
          button.style.backgroundColor = 'rgba(29, 161, 242, 0.3)';
          button.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1DA1F2" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>';
          
          // Reset button after delay
          setTimeout(() => {
            button.style.backgroundColor = 'rgba(29, 161, 242, 0.1)';
            button.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path></svg>';
          }, 2000);
          
          // Send save request to extension
          document.dispatchEvent(new CustomEvent('linkNestSaveRequest', {
                      detail: {
                        url: url,
              title: title || 'Content from ${platform}',
              source: '${platform}',
              contentType: '${
                platform === "twitter"
                  ? "tweet"
                  : platform === "youtube"
                  ? "video"
                  : "post"
              }'
            }
          }));
          
          // Show visual feedback
          document.dispatchEvent(new CustomEvent('linkNestShowToast', {
            detail: {
              message: 'Saved to LinkNest',
              title: 'Success',
              type: 'success'
            }
          }));
        });
        
        saveBtn.appendChild(button);
        container.appendChild(saveBtn);
        return saveBtn;
      }
      
      // Function to find and process Twitter content
      function scanTwitterPage() {
        
        // For single tweet pages
        if (window.location.pathname.includes('/status/')) {
          
          const tweetDetail = document.querySelector('[data-testid="tweetDetail"]');
          if (tweetDetail) {
            
            // Find action bar
            let actionBar = null;
            const selectors = [
              '[role="group"]', 
              '[data-testid="reply"]', 
              '[data-testid="like"]',
              'div[aria-label*="Reply"]',
              'div[aria-label*="Like"]'
            ];
            
            for (const selector of selectors) {
              const element = tweetDetail.querySelector(selector);
              if (element) {
                // If we found a specific button, go up to parent
                if (element.hasAttribute('data-testid')) {
                  actionBar = element.parentElement;
                } else {
                  actionBar = element;
                }
                break;
              }
            }
            
            // If still not found, try finding the action row by structure
            if (!actionBar) {
              
              // Try to find by common parent of like/retweet buttons
              const likeButton = tweetDetail.querySelector('[data-testid="like"]');
              if (likeButton) {
                let parent = likeButton.parentElement;
                while (parent && !parent.matches('[role="group"]') && parent !== tweetDetail) {
                  parent = parent.parentElement;
                }
                
                if (parent && parent !== tweetDetail) {
                  actionBar = parent;
                }
              }
            }
            
            if (actionBar) {
              
              if (!actionBar.querySelector('.linknest-twitter-save-btn')) {
                // Get tweet text if possible
                let title = 'Tweet';
                const textElement = document.querySelector('[data-testid="tweetText"]');
                if (textElement) {
                  title = textElement.textContent;
                }
                
                // Dump HTML of the action bar
                
                // Add the save button
                createSaveButton(actionBar, window.location.href, title);
              } else {
              }
            } else {
            }
          } else {
            // Log all elements with data-testid
            const testidElements = document.querySelectorAll('[data-testid]');
            testidElements.forEach(el => {
            });
          }
        }
        
        // Scan for tweets in timeline
        
        const tweetSelectors = [
          'article[data-testid="tweet"]',
          'div[data-testid="cellInnerDiv"] article',
          'div[role="group"]'
        ];
        
        let foundTweets = 0;
        
        for (const selector of tweetSelectors) {
          const elements = document.querySelectorAll(selector);
          
          elements.forEach((element, index) => {
            if (element.hasAttribute('${processedAttr}')) {
              return;
            }
            
            element.setAttribute('${processedAttr}', 'true');
            foundTweets++;
            
            // Find action bar
            let actionBar = null;
            if (element.matches('div[role="group"]')) {
              actionBar = element;
            } else {
              actionBar = element.querySelector('[role="group"]');
            }
            
            // If no action bar found yet, try to find by known child elements
            if (!actionBar) {
              
              const likeButton = element.querySelector('[data-testid="like"]');
              if (likeButton) {
                actionBar = likeButton.parentElement;
              }
            }
            
            if (actionBar && !actionBar.querySelector('.linknest-twitter-save-btn')) {
              
              // Try to get tweet URL and text
              let url = '';
              let title = 'Tweet';
              
              // Try to find permalink via time element
              const timeElement = element.querySelector('time');
              if (timeElement) {
                const linkElement = timeElement.closest('a');
                if (linkElement) {
                  url = linkElement.href;
                }
              }
              
              // If no URL, look for status links
              if (!url) {
                const statusLinks = element.querySelectorAll('a[href*="/status/"]');
                if (statusLinks.length > 0) {
                  url = statusLinks[0].href;
                }
              }
              
              // If still no URL, skip this tweet
              if (!url) {
                return;
              }
              
              // Try to get tweet text
              const textElement = element.querySelector('[data-testid="tweetText"]');
              if (textElement) {
                title = textElement.textContent;
              }
              
              // Add the save button
              createSaveButton(actionBar, url, title);
            } else if (!actionBar) {
            } else {
            }
          });
        }
        
      }
      
      // Direct injection for testing - try to force add a button to any tweet right now
      function forceAddButtonsToTweets() {
        
        // Find all possible tweet containers
        const tweetContainers = document.querySelectorAll('article, [data-testid="tweet"], [data-testid="tweetDetail"]');
        
        tweetContainers.forEach((container, index) => {
          
          // Find action groups
          const actionGroups = container.querySelectorAll('[role="group"]');
          actionGroups.forEach((group, groupIndex) => {
            
            // Check if it already has our button
            if (!group.querySelector('.linknest-twitter-save-btn')) {
              // Find URL
              let url = '';
              
              // Try to get from container first
              const statusLinks = container.querySelectorAll('a[href*="/status/"]');
              if (statusLinks.length > 0) {
                url = statusLinks[0].href;
              } else {
                // Fallback to current page
                url = window.location.href;
              }
              
              // Add button
              createSaveButton(group, url, 'Tweet');
            } else {
            }
                    });
                  });
      }
      
      // Set up observer for dynamic content
      let lastUrl = location.href;
      let observer = null;
      
      function setupObserver() {
        
        if (observer) {
          observer.disconnect();
        }
        
        // Run initial scan
        if ('${platform}' === 'twitter') {
          scanTwitterPage();
          
          // Force add buttons after a delay
          setTimeout(forceAddButtonsToTweets, 1500);
        }
        
        // Watch for DOM changes
        observer = new MutationObserver(function(mutations) {
          // Check if URL changed (SPA navigation)
          if (lastUrl !== location.href) {
            lastUrl = location.href;
            
            if ('${platform}' === 'twitter') {
              scanTwitterPage();
              setTimeout(forceAddButtonsToTweets, 1500);
            }
            return;
          }
          
          // Check if we should scan for new content
          let shouldScan = false;
          for (const mutation of mutations) {
            if (mutation.type === 'childList' && mutation.addedNodes.length) {
              shouldScan = true;
              break;
            }
          }
          
          if (shouldScan) {
            setTimeout(function() {
              if ('${platform}' === 'twitter') {
                scanTwitterPage();
              }
            }, 100);
          }
        });
                  
                  // Start observing
                  observer.observe(document.body, {
                    childList: true,
                    subtree: true
                  });
      }
      
      // Wait for DOM to be ready
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', setupObserver);
      } else {
        setupObserver();
      }
      
      // Also run again after window load
      window.addEventListener('load', function() {
        if ('${platform}' === 'twitter') {
          scanTwitterPage();
          setTimeout(forceAddButtonsToTweets, 1500);
        }
      });
      
      // Run force add on a timer to catch any missed tweets
      setInterval(function() {
        if ('${platform}' === 'twitter') {
          forceAddButtonsToTweets();
        }
      }, 5000);
              })();
            `;

  // Add to document and execute immediately
  document.head.appendChild(script);
}

/**
 * Initializes a social media detector
 */
function initSocialMediaDetector(platform: string, scriptPath: string) {
  const initFunctionName = `init${
    platform.charAt(0).toUpperCase() + platform.slice(1)
  }Features`;


  // If the function is already available, try to use it
  if (typeof window[initFunctionName] === "function") {
    try {
      window[initFunctionName]();
    } catch (error) {
      loadDetectorScript(platform, scriptPath);
    }
  } else {
    // Function not available, load the script
    loadDetectorScript(platform, scriptPath);
  }
}

/**
 * Loads a detector script dynamically
 */
function loadDetectorScript(platform: string, scriptPath: string) {
  try {
    const script = document.createElement("script");
    const fullUrl = chrome.runtime.getURL(scriptPath);

    script.src = fullUrl;

    script.onerror = (err) => {

      // Fallback - try loading contentDetector first, then the specific detector
      if (platform !== "common") {
        const contentDetectorUrl = chrome.runtime.getURL(
          "./features/common/contentDetector.js"
        );

        const contentDetectorScript = document.createElement("script");
        contentDetectorScript.src = contentDetectorUrl;
        contentDetectorScript.onload = () => {
          loadDetectorScript(platform, scriptPath);
        };
        document.head.appendChild(contentDetectorScript);
      }
    };

    script.onload = () => {
      const initFunctionName = `init${
        platform.charAt(0).toUpperCase() + platform.slice(1)
      }Features`;

      // Wait a brief moment for script initialization
      setTimeout(() => {
        if (typeof window[initFunctionName] === "function") {
          try {
            // Call the initialization function
            const currentPlatform = platform; // Store reference to avoid undefined error
            window[initFunctionName]();
          } catch (error) {
          }
        } else {
        }
      }, 100);
    };

    document.head.appendChild(script);
  } catch (error) {
  }
}

/**
 * Initialize features including social media detection
 */
async function initFeatures() {
  try {

    // Create shadow DOM container first - this must succeed before continuing
    shadowDOMContainer = createShadowContainer();
    if (!shadowDOMContainer) {
      return;
    }

    // Initialize the global toast bridge
    try {
      // Initialize global toast system (now loaded via script tag instead of import)
      if (typeof initializeGlobalToast === "function") {
        initializeGlobalToast();
      } else {
      }
    } catch (error) {
    }

    // Initialize save button functionality with shadow DOM
    if (shadowDOMContainer && window.initSaveButtonWithShadowDOM) {
      window.initSaveButtonWithShadowDOM(shadowDOMContainer.uiContainer);
    }

    // Inject the screenshot button into the shadow DOM
    if (shadowDOMContainer && typeof injectScreenshotButton === "function") {
      injectScreenshotButton(shadowDOMContainer.uiContainer);
    }

    // Initialize direct social media features (with preference checking)
    await initSocialMediaFeatures();

    // Initialize save to collection modal system
    try {
      initSaveToCollectionModal();
    } catch (error) {
    }

    // Also initialize the standard approach for compatibility - only for pro users
    const isPro = await checkProStatus();
    const currentPlatform = window.location.hostname;
    if (isPro) {

      // Check preferences before loading standard detectors too
      let shouldLoadStandardDetector = false;
      if (currentPlatform.includes("twitter")) {
        shouldLoadStandardDetector = true;
      } else if (currentPlatform.includes("youtube")) {
        shouldLoadStandardDetector = true;
      } else if (currentPlatform.includes("instagram")) {
        shouldLoadStandardDetector = true;
      }

      if (shouldLoadStandardDetector) {
        switch (currentPlatform) {
          case "twitter":
            initSocialMediaDetector(
              "twitter",
              "./features/twitter/twitterDetector.js"
            );
            break;
          case "youtube":
            initSocialMediaDetector(
              "youtube",
              "./features/youtube/youtubeDetector.js"
            );
            break;
          case "instagram":
            initSocialMediaDetector(
              "instagram",
              "./features/instagram/instagramDetector.js"
            );
            break;
        }
      } else {
      }
    }

    // Notify background script that content script is ready
    chrome.runtime.sendMessage({ action: "contentScriptReady" }, (response) => {
    });

    // Add a listener for messages from background script
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message.action === "debugInfo") {
        const debugInfo = {
          url: window.location.href,
          platform: window.location.hostname,
          readyState: document.readyState,
          hasShadowDOM: !!shadowDOMContainer,
          extensionId: chrome.runtime.id,
        };
        sendResponse(debugInfo);
        return true;
      }
      return false;
    });

    // Run a delayed check to see if any buttons were injected
    setTimeout(async () => {
      const twitterSaveButtons = document.querySelectorAll(
        ".linknest-twitter-save-btn"
      );

      // If no buttons found, check if we should force another injection
      if (
        twitterSaveButtons.length === 0 &&
        currentPlatform.includes("twitter")
      ) {
        const shouldInject = true;
        if (shouldInject) {
          initSocialMediaFeatures();
        }
      }
    }, 3000);
  } catch (error) {
  }
}

// Run initialization when DOM is fully loaded or immediately if already loaded
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    initFeatures();
  });
} else {
  initFeatures();
}

// Also run on window load to be sure
window.addEventListener("load", () => {
  // If we haven't initialized yet or if we're on Twitter, run again
  if (
    window.location.hostname.includes("twitter.com") ||
    window.location.hostname.includes("x.com")
  ) {
    initSocialMediaFeatures();
  }
});

// Listen for messages from background script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  // Handle ping messages to check if content script is alive
  if (message.action === "ping") {
    sendResponse({ status: "pong" });
    return true;
  }

  // Handle toast messages directly
  if (message.action === "showToast") {
    // Show a toast notification with enhanced styling
    showToast(message.message, message.type || "info", message.title);
    sendResponse({ success: true });
    return true;
  }

  // Handle unified toast system messages
  if (message.action === "showUnifiedToast" && message.options) {
    try {
      if (showUnifiedToast(message.options)) {
        sendResponse({ success: true });
      } else {
        // Fall back to regular toast if unified system isn't available
        showToast(
          message.options.message,
          message.options.type || "info",
          message.options.title
        );
        sendResponse({ success: true, fallback: true });
      }
    } catch (error) {
      // Try fallback
      showToast(
        message.options.message,
        message.options.type || "info",
        message.options.title
      );
      sendResponse({ success: true, fallback: true, error: String(error) });
    }
    return true;
  }

  // Return true to allow asynchronous response
  return true;
});

// Add listeners for custom events from injected scripts
document.addEventListener("linkNestSaveRequest", (event) => {
  const detail = (event as CustomEvent).detail;

  if (detail && detail.url) {
    const messagePayload: any = {
      action: "saveLink",
      tab: {
        url: detail.url,
        title: detail.title || "Saved from website",
      },
      data: {
        url: detail.url,
        title: detail.title || "Saved from website",
        contentType: detail.contentType || "link",
        source: detail.source || "web",
      },
    };

    // Forward the showToast preference if it exists in the event detail
    if (typeof detail.showToast === "boolean") {
      messagePayload.showToast = detail.showToast;
    }

    chrome.runtime.sendMessage(messagePayload, (response) => {

      // Only show toast here if the detail didn't explicitly say not to,
      // AND if the background script didn't handle it (though background should now respect the flag)
      const shouldShowToast =
        typeof detail.showToast === "undefined" || detail.showToast === true;

      if (shouldShowToast) {
        if (response && response.success) {
          // Use unified toast system for consistency
          if (
            showUnifiedToast({
              message: "Link has been saved to your collection",
              type: "success",
              title: "Saved to LinkNest",
            })
          ) {
          } else {
            // Fallback to regular toast
            showToast(
              "Link has been saved to your collection",
              "success",
              "Saved to LinkNest"
            );
          }
        } else {
          const errorMsg =
            response && response.error ? response.error : "Failed to save link";
          // Use unified toast system for consistency
          if (
            showUnifiedToast({
              message: errorMsg,
              type: "error",
              title: "Error",
            })
          ) {
          } else {
            // Fallback to regular toast
            showToast(errorMsg, "error", "Error");
          }
        }
      }
    });
  }
});

document.addEventListener("linkNestShowToast", (event) => {
  const detail = (event as CustomEvent).detail;

  if (detail) {
    showToast(detail.message, detail.type || "info", detail.title);
  }
});
