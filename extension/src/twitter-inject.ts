/**
 * LinkNest Twitter Injection Script - Standalone Version
 */

// Type declarations for global preferences functions
declare global {
  interface Window {
    LinkNestPreferences: {
      shouldShowTwitterButtons(forceRefresh?: boolean): Promise<boolean>;
      shouldShowInstagramButtons(forceRefresh?: boolean): Promise<boolean>;
      shouldShowYouTubeButtons(forceRefresh?: boolean): Promise<boolean>;
      onPreferencesChanged(callback: () => void): void;
      getPreferences(forceRefresh?: boolean): Promise<{
        showTwitterButtons: boolean;
        showInstagramButtons: boolean;
        showYouTubeButtons: boolean;
      }>;
      refreshAllPreferences(): Promise<{
        showTwitterButtons: boolean;
        showInstagramButtons: boolean;
        showYouTubeButtons: boolean;
      }>;
    };
    _linkNestTwitterInjected?: boolean;
    linkNestForceTwitterButtons?: () => Promise<void>;
  }
}

// Track if script is initialized
let isInitialized = false;
let currentlyEnabled = true;

// Main function to inject save buttons
async function injectSaveButtons() {

  // Check preferences first using global function
  const enabled = await window.LinkNestPreferences.shouldShowTwitterButtons();

  if (!enabled) {
    removeAllButtons();
    return;
  }

  // Find tweets and add buttons
  const tweets = findTweets();

  let addedCount = 0;
  for (const tweet of tweets) {
    if (addButtonToTweet(tweet)) {
      addedCount++;
    }
  }

}

// Find all tweets on the page
function findTweets(): Element[] {
  const tweets: Element[] = [];

  // Multiple selectors for different Twitter layouts
  const selectors = [
    'article[data-testid="tweet"]',
    'div[data-testid="tweetDetail"]',
    'article[role="article"]',
  ];

  for (const selector of selectors) {
    const elements = document.querySelectorAll(selector);
    tweets.push(...Array.from(elements));
  }

  // Remove duplicates
  return tweets.filter((tweet, index, self) => self.indexOf(tweet) === index);
}

// Add save button to a specific tweet
function addButtonToTweet(tweet: Element): boolean {
  // Check if already has our button
  if (tweet.querySelector(".linknest-save-btn")) {
    return false;
  }

  // Find the action bar (like, retweet, etc.)
  const actionBar = tweet.querySelector('[role="group"]');
  if (!actionBar) {
    return false;
  }

  // Get tweet URL
  const tweetUrl = getTweetUrl(tweet);
  if (!tweetUrl) {
    return false;
  }

  // Get tweet text
  const tweetText = getTweetText(tweet);

  // Create and add the save button
  const saveButton = createSaveButton(tweetUrl, tweetText);
  actionBar.appendChild(saveButton);

  return true;
}

// Get tweet URL
function getTweetUrl(tweet: Element): string | null {
  // Try to find URL from time element
  const timeElement = tweet.querySelector("time");
  if (timeElement) {
    const linkElement = timeElement.closest("a") as HTMLAnchorElement;
    if (linkElement?.href) {
      return linkElement.href;
    }
  }

  // Try to find status links
  const statusLinks = tweet.querySelectorAll('a[href*="/status/"]');
  if (statusLinks.length > 0) {
    const link = statusLinks[0] as HTMLAnchorElement;
    return link.href;
  }

  // Fallback to current page if it's a status page
  if (window.location.pathname.includes("/status/")) {
    return window.location.href;
  }

  return null;
}

// Get tweet text
function getTweetText(tweet: Element): string {
  const textElement = tweet.querySelector('[data-testid="tweetText"]');
  return textElement?.textContent || "Tweet";
}

// Create save button element
function createSaveButton(url: string, title: string): HTMLElement {
  const container = document.createElement("div");
  container.className = "linknest-save-btn-container";
  container.style.cssText = `
    display: inline-flex;
    align-items: center;
    justify-content: center;
    margin: 0 8px;
  `;

  const button = document.createElement("button");
  button.className = "linknest-save-btn";
  button.setAttribute("aria-label", "Save to LinkNest");
  button.style.cssText = `
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0px;  /* Removed gap for icon-only button */
    padding: 8px;  /* Reduced padding to match X.com native buttons */
    border-radius: 50%;  /* Make it round like other X.com buttons */
    background-color: transparent;  /* Start with transparent background */
    color: rgb(83, 100, 113);
    font-weight: 500;
    font-size: 14px;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    border: none;
    cursor: pointer;
    transition: background-color 0.2s;
    width: 34px;  /* Fixed width to match other X.com buttons */
    height: 34px;  /* Fixed height to match other X.com buttons */
  `;

  // Use the actual LinkNest icon image like Instagram does
  const icon = document.createElement("img");
  icon.src = chrome.runtime.getURL("icon16.png");
  icon.alt = "LinkNest";
  icon.style.cssText = `
    width: 16px;
    height: 16px;
    pointer-events: none;
  `;

  button.appendChild(icon);

  // Add hover effects to match X.com style
  button.addEventListener("mouseenter", () => {
    button.style.backgroundColor = "rgba(29, 161, 242, 0.1)";
  });

  button.addEventListener("mouseleave", () => {
    button.style.backgroundColor = "transparent";
  });

  // Add click handler
  button.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();

    // Show saved state with checkmark icon
    button.style.backgroundColor = "rgba(29, 161, 242, 0.2)";
    button.style.color = "#1DA1F2";
    button.innerHTML = `
      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="20 6 9 17 4 12"></polyline>
      </svg>
    `;

    // Send save message
    chrome.runtime.sendMessage({
      action: "saveLink",
      data: {
        url: url,
        title: title,
        contentType: "tweet",
        source: "twitter",
      },
    });

    // Reset button after delay with LinkNest icon
    setTimeout(() => {
      button.style.backgroundColor = "transparent";
      button.style.color = "rgb(83, 100, 113)";
      button.innerHTML = "";
      button.appendChild(icon);
    }, 2000);
  });

  container.appendChild(button);
  return container;
}

// Remove all LinkNest buttons
function removeAllButtons() {
  const buttons = document.querySelectorAll(
    ".linknest-save-btn-container, .linknest-save-btn"
  );
  buttons.forEach((button) => button.remove());
}

// Set up mutation observer for dynamic content
function setupObserver() {
  const observer = new MutationObserver((mutations) => {
    let shouldCheck = false;

    for (const mutation of mutations) {
      if (mutation.type === "childList" && mutation.addedNodes.length > 0) {
        for (const node of mutation.addedNodes) {
          if (node instanceof HTMLElement) {
            // Check if new tweets were added
            if (
              node.tagName === "ARTICLE" ||
              node.querySelector("article") ||
              node.querySelector('[data-testid="tweet"]')
            ) {
              shouldCheck = true;
              break;
            }
          }
        }
      }
      if (shouldCheck) break;
    }

    if (shouldCheck) {
      setTimeout(injectSaveButtons, 100);
    }
  });

  if (document.body) {
    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });
  }

  return observer;
}

// Handle preference changes
async function handlePreferenceChange() {

  try {
    const newEnabled =
      await window.LinkNestPreferences.shouldShowTwitterButtons(true); // Force refresh

    if (newEnabled !== currentlyEnabled) {
      currentlyEnabled = newEnabled;

      if (newEnabled) {
        // Re-inject buttons
        setTimeout(injectSaveButtons, 100);
      } else {
        // Remove all buttons
        removeAllButtons();
      }
    }
  } catch (error) {
  }
}

// Initialize the script
async function init() {
  if (isInitialized) {
    return;
  }


  try {
    // Wait for preferences system to be available with retry logic
    let retryCount = 0;
    const maxRetries = 10;

    while (!window.LinkNestPreferences && retryCount < maxRetries) {
      await new Promise((resolve) =>
        setTimeout(resolve, 100 * (retryCount + 1))
      ); // Exponential backoff
      retryCount++;
    }

    if (!window.LinkNestPreferences) {
      currentlyEnabled = true; // Default to enabled if preferences system fails
    } else {
      // Check initial state with retry logic
      let prefsRetryCount = 0;
      const maxPrefsRetries = 3;

      while (prefsRetryCount < maxPrefsRetries) {
        try {
          currentlyEnabled =
            await window.LinkNestPreferences.shouldShowTwitterButtons();
          break; // Success, exit retry loop
        } catch (error) {
          prefsRetryCount++;

          if (prefsRetryCount >= maxPrefsRetries) {
            currentlyEnabled = true; // Default to enabled on error
          } else {
            await new Promise((resolve) =>
              setTimeout(resolve, 200 * prefsRetryCount)
            );
          }
        }
      }
    }

    // Set up preference change listener if available
    if (window.LinkNestPreferences?.onPreferencesChanged) {
      window.LinkNestPreferences.onPreferencesChanged(handlePreferenceChange);
    } else {
    }

    // Set up mutation observer
    setupObserver();

    // Initial injection
    if (currentlyEnabled) {
      // Wait for DOM to be ready
      if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", () => {
          setTimeout(injectSaveButtons, 500);
        });
      } else {
        setTimeout(injectSaveButtons, 500);
      }

      // Also inject on window load
      window.addEventListener("load", () => {
        setTimeout(injectSaveButtons, 1000);
      });

      // Periodic injection for missed tweets
      setInterval(injectSaveButtons, 3000);
    }

    // Handle URL changes (SPA navigation)
    let lastUrl = location.href;
    setInterval(() => {
      if (lastUrl !== location.href) {
        lastUrl = location.href;
        if (currentlyEnabled) {
          setTimeout(injectSaveButtons, 500);
        }
      }
    }, 1000);

    isInitialized = true;

    // Add global function for manual testing
    window.linkNestForceTwitterButtons = async () => {
      await injectSaveButtons();
    };

  } catch (error) {
    // On error, default to enabled for safety
    currentlyEnabled = true;
    isInitialized = true;

    // Still try to start the observer
    try {
      setupObserver();
    } catch (observerError) {
    }
  }
}

// Start the script
if (!window._linkNestTwitterInjected) {
  window._linkNestTwitterInjected = true;
  init().catch(console.error);
}

// Export empty object to make this a module
export {};
