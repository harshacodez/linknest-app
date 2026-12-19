/**
 * LinkNest Instagram Injector – May 2025 «bookmark-driven» build
 * ---------------------------------------------------------------------------
 * 🟢 Guaranteed to inject **exactly one** LinkNest "Save" button per post.
 * 🟢 Key change: we **drive injection off Instagram's native bookmark icon**
 *    instead of brittle action-bar class names, so it works across UI updates.
 * ---------------------------------------------------------------------------
 */

/**
 * LinkNest Instagram Injection Script - Standalone Version
 */

/* eslint-disable @typescript-eslint/consistent-type-assertions */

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
    _linkNestInstagramInjected?: boolean;
  }
}

const ICON_URL = chrome.runtime.getURL("icon16.png");

type Nullable<T> = T | null;

// Global flag to prevent multiple initializations
let isInitialized = false;

// Global flag to track if buttons are enabled
let buttonsEnabled = true;

// -----------------------------------------------------------------------------
// Helpers – URL + title extraction
// -----------------------------------------------------------------------------
function getPostUrl(fromEl: Element): Nullable<string> {
  const article = fromEl.closest("article");
  if (!article) return null;

  const timeAnchor = article.querySelector("time")
    ?.parentElement as Nullable<HTMLAnchorElement>;
  if (timeAnchor?.href) return timeAnchor.href;

  const altAnchor = article.querySelector<HTMLAnchorElement>(
    "a[href*='/p/'], a[href*='/reel/']"
  );
  if (altAnchor?.href) return altAnchor.href;

  if (
    location.pathname.includes("/p/") ||
    location.pathname.includes("/reel/")
  ) {
    return location.href;
  }
  return null;
}

function getUsername(fromEl: Element): string {
  const article = fromEl.closest("article");
  if (!article) return "";

  // Try multiple selectors to find username
  const usernameSelectors = [
    // Profile link in header
    "header a[href^='/']",
    // Username in post header
    "header h2",
    // For new Instagram UI
    "[role='presentation'] a[href^='/']",
    // Generic username selectors
    "a[role='link'][href^='/']",
    "a[href^='/']:not([href*='/p/'])",
  ];

  for (const selector of usernameSelectors) {
    const usernameEl = article.querySelector(selector);
    if (usernameEl && usernameEl.textContent) {
      // Clean up username (remove @ if present)
      return usernameEl.textContent.trim().replace(/^@/, "");
    }
  }

  return "";
}

function getPostCaption(fromEl: Element): string {
  const article = fromEl.closest("article");
  if (!article) return "";

  // Try multiple selectors for caption
  const captionSelectors = [
    // Traditional caption
    "h1, span._aacl, div._a9zs span, div._a9zs",
    // Newer UIs
    "[role='button'] + div span",
    "div[role='menuitem'] ~ div:not([role]) span",
    "ul + div span:not(:empty)",
    // More generic but could work
    "div:not([role]) > span:not(:empty)",
    "div > span > span:not(:empty)",
  ];

  for (const selector of captionSelectors) {
    const captionEl = article.querySelector(selector);
    if (
      captionEl &&
      captionEl.textContent &&
      captionEl.textContent.trim().length > 0
    ) {
      return captionEl.textContent.trim();
    }
  }

  return "";
}

function getPostTitle(fromEl: Element): string {
  const username = getUsername(fromEl);
  const caption = getPostCaption(fromEl);

  // Format: @username: First part of caption
  let title = "";

  if (username) {
    title = `@${username}`;
    if (caption) {
      title += `: ${caption}`;
    }
  } else if (caption) {
    title = caption;
  } else {
    title = "Instagram Post";
  }

  // Truncate if too long for UI display
  if (title.length > 120) {
    title = `${title.slice(0, 120)}…`;
  }

  return title;
}

// Function to get full description for saving the post
function getPostDescription(fromEl: Element): string {
  const username = getUsername(fromEl);
  const caption = getPostCaption(fromEl);

  let description = "";

  if (username) {
    description += `Posted by @${username}\n\n`;
  }

  if (caption) {
    description += caption;
  }

  return description || "Instagram Post";
}

// -----------------------------------------------------------------------------
// Core – inject beside each native bookmark icon
// -----------------------------------------------------------------------------
async function injectButtons(): Promise<void> {
  // Early exit if buttons are disabled
  if (!buttonsEnabled) {
    return;
  }


  // Locate every bookmark <svg>. Using case-insensitive attr selector so both
  // "Save" and "save" match.
  const saveIcons = document.querySelectorAll<SVGSVGElement>(
    'svg[aria-label*="save" i]'
  );

  saveIcons.forEach((icon) => {
    const bookmarkBtn = icon.parentElement; // <button>
    const container = bookmarkBtn?.parentElement; // flex row containing icons
    if (!bookmarkBtn || !container) return;

    // Avoid duplicate injection in this container
    if (container.querySelector(".linknest-wrapper")) return;

    const url = getPostUrl(container);
    if (!url) return;
    const title = getPostTitle(container);

    // Build LinkNest button
    const btn = document.createElement("button");
    btn.className = "linknest-save-btn";
    btn.setAttribute("type", "button");
    btn.setAttribute("aria-label", "Save to LinkNest");
    btn.style.cssText = `
      display:flex;align-items:center;justify-content:center;padding:6px;border:none;
      border-radius:6px;background:#efefef;color:#000;font:600 13px system-ui;
      cursor:pointer;transition:background .2s;width:32px;height:32px;
    `;
    btn.innerHTML = `<img src="${ICON_URL}" width="16" height="16">`;

    btn.addEventListener(
      "mouseenter",
      () => (btn.style.background = "#dbdbdb")
    );
    btn.addEventListener(
      "mouseleave",
      () => (btn.style.background = "#efefef")
    );

    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();

      btn.style.background = "#0095f6";
      btn.style.color = "#fff";
      (btn.querySelector("img") as HTMLImageElement).style.filter =
        "brightness(0) invert(1)";

      const description = getPostDescription(container);

      chrome.runtime.sendMessage({
        action: "saveLink",
        data: {
          url,
          title,
          description,
          contentType: "post",
          source: "instagram",
        },
      });

      setTimeout(() => {
        btn.style.background = "#efefef";
        btn.style.color = "#000";
        (btn.querySelector("img") as HTMLImageElement).style.filter = "";
      }, 1800);
    });

    // Wrap + insert right after Instagram bookmark button
    const wrap = document.createElement("div");
    wrap.className = "linknest-wrapper";
    wrap.style.cssText = "display:flex;align-items:center;margin-left:6px;";
    wrap.appendChild(btn);

    container.insertBefore(wrap, bookmarkBtn.nextSibling);
  });
}

// -----------------------------------------------------------------------------
// Observer – watch for new posts / SPA nav
// -----------------------------------------------------------------------------
function startObserver(): void {
  const mo = new MutationObserver(() => {
    if (buttonsEnabled) {
      setTimeout(injectButtons, 100);
    }
  });
  mo.observe(document.body, { childList: true, subtree: true });

  // Initial injection if enabled
  if (buttonsEnabled) {
    injectButtons();
  }
}

// -----------------------------------------------------------------------------
// Initialization with robust preference checking
// -----------------------------------------------------------------------------
async function init(): Promise<void> {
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
      buttonsEnabled = true; // Default to enabled if preferences system fails
    } else {
      // Check if Instagram buttons should be shown with retry logic
      let prefsRetryCount = 0;
      const maxPrefsRetries = 3;

      while (prefsRetryCount < maxPrefsRetries) {
        try {
          buttonsEnabled =
            await window.LinkNestPreferences.shouldShowInstagramButtons();
          break; // Success, exit retry loop
        } catch (error) {
          prefsRetryCount++;

          if (prefsRetryCount >= maxPrefsRetries) {
            buttonsEnabled = true; // Default to enabled on error
          } else {
            await new Promise((resolve) =>
              setTimeout(resolve, 200 * prefsRetryCount)
            );
          }
        }
      }
    }

    if (!buttonsEnabled) {
      isInitialized = true; // Mark as initialized to prevent retries
      return;
    }


    // Set up preference change listener if available
    if (window.LinkNestPreferences?.onPreferencesChanged) {
      window.LinkNestPreferences.onPreferencesChanged(async () => {

        try {
          const newButtonsEnabled =
            await window.LinkNestPreferences.shouldShowInstagramButtons(true); // Force refresh

          if (newButtonsEnabled !== buttonsEnabled) {
            buttonsEnabled = newButtonsEnabled;

            if (!buttonsEnabled) {
              // Remove all existing buttons
              const existingButtons = document.querySelectorAll(
                ".linknest-wrapper, .linknest-save-btn"
              );
              existingButtons.forEach((btn) => btn.remove());
            } else {
              // Re-inject buttons
              injectButtons();
            }
          }
        } catch (error) {
        }
      });
    } else {
    }

    // Start the observer and initial injection
    startObserver();
    isInitialized = true;

  } catch (error) {
    // On error, default to enabled for safety
    buttonsEnabled = true;
    isInitialized = true;

    // Still try to start the observer
    try {
      startObserver();
    } catch (observerError) {
    }
  }
}

// -----------------------------------------------------------------------------
// Auto-start with proper error handling
// -----------------------------------------------------------------------------
if (!(window as any)._linkNestInstagramInjected) {
  (window as any)._linkNestInstagramInjected = true;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
}

export {};
