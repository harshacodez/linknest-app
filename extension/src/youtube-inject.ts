/**
 * LinkNest YouTube Injection Script - Standalone Version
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
  }
}

// Track if script is already injected
let isInjected = false;

// Global flag to track if buttons are enabled
let buttonsEnabled = true;

// Global class to identify our buttons - used for both duplicate detection methods
const LINKNEST_BUTTON_CLASS = "linknest-feed-button";

// Store processed elements to avoid reprocessing
const processedElements = new Set();

// Original history methods
const originalPushState = history.pushState;
const originalReplaceState = history.replaceState;

// Function to inject custom CSS styles
function injectCustomCSS() {
  // Wait for document.head to be available
  if (!document.head) {
    setTimeout(injectCustomCSS, 100);
    return;
  }

  // Check if styles are already injected
  if (document.getElementById("linknest-custom-styles")) {
    return;
  }

  const customStyles = document.createElement("style");
  customStyles.id = "linknest-custom-styles";
  customStyles.textContent = `
    /* LinkNest button styles only - no layout modifications */
    .${LINKNEST_BUTTON_CLASS} {
      pointer-events: all !important;
    }
  `;

  try {
    document.head.appendChild(customStyles);
  } catch (error) {
    // Fallback: try appending to document.documentElement
    try {
      document.documentElement.appendChild(customStyles);
    } catch (fallbackError) {
    }
  }
}

// Function to check if user has pro access
async function hasProAccess(): Promise<boolean> {
  // Always return true to make feature available to all users
  return Promise.resolve(true);
}

// Wrapping the history API for navigation detection
function setupNavigationMonitoring(callback: () => void) {
  // Override pushState
  history.pushState = function (...args) {
    originalPushState.apply(this, args);
    callback();
  };

  // Override replaceState
  history.replaceState = function (...args) {
    originalReplaceState.apply(this, args);
    callback();
  };

  // Listen for popstate event (browser back/forward)
  window.addEventListener("popstate", () => {
    callback();
  });

  // Monitor clicks on links and thumbnails
  document.addEventListener(
    "click",
    (e) => {
      const target = e.target as HTMLElement;
      const navLink = target.closest("a[href], ytd-thumbnail");

      if (navLink) {
        // Wait for navigation to complete
        setTimeout(callback, 500);
      }
    },
    true
  );
}

// Main function to add save button to YouTube video
async function addSaveButtonToVideo() {
  if (!isVideoPage()) {
    return;
  }

  // Early exit if buttons are disabled
  if (!buttonsEnabled) {
    return;
  }


  // Remove any existing buttons first
  removeExistingButtons();

  // Try multiple ways to find the subscribe button
  const selectors = [
    "ytd-subscribe-button-renderer",
    'yt-button-shape[aria-label*="subscribe" i]',
    "#subscribe-button",
    "#top-row ytd-subscribe-button-renderer",
  ];

  let subscribeButton = null;
  for (const selector of selectors) {
    subscribeButton = document.querySelector(selector);
    if (subscribeButton) break;
  }

  if (!subscribeButton) {
    setTimeout(addSaveButtonToVideo, 1000);
    return;
  }

  // Get video metadata
  const videoUrl = window.location.href;
  let videoTitle = "";

  // Try multiple ways to get the title
  const titleSelectors = [
    "h1.ytd-video-primary-info-renderer",
    "#title h1",
    ".title .ytd-video-primary-info-renderer",
  ];

  for (const selector of titleSelectors) {
    const titleElement = document.querySelector(selector);
    if (titleElement && titleElement.textContent) {
      videoTitle = titleElement.textContent.trim();
      break;
    }
  }

  if (!videoTitle) {
    videoTitle = document.title.replace(" - YouTube", "").trim();
  }

  const iconURL = chrome.runtime.getURL("icon48.png");

  // Create button
  const saveButton = document.createElement("button");
  saveButton.className = `${LINKNEST_BUTTON_CLASS} linknest-video-btn`;
  saveButton.setAttribute("aria-label", "Save to LinkNest");

  // Style the button to match YouTube's UI
  saveButton.style.cssText = `
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    width: 36px !important;
    height: 36px !important;
    min-width: 36px !important;
    min-height: 36px !important;
    border-radius: 50% !important;
    background-color: rgba(0, 122, 255, 0.1) !important;
    color: #065fd4 !important;
    border: none !important;
    cursor: pointer !important;
    margin-left: 8px !important;
    padding: 0 !important;
    transition: all 0.2s ease !important;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1) !important;
    position: relative !important;
    overflow: hidden !important;
  `;

  // Add icon with enhanced styling
  saveButton.innerHTML = `
    <img src="${iconURL}" width="20" height="20" style="
      opacity: 1 !important;
      transform: scale(1.1) !important;
      transition: transform 0.2s ease !important;
      filter: brightness(0.9) contrast(1.1) !important;
    ">
  `;

  // Enhanced hover effects
  saveButton.addEventListener("mouseenter", () => {
    saveButton.style.backgroundColor = "rgba(0, 122, 255, 0.2)";
    saveButton.style.transform = "scale(1.05)";
    saveButton.style.boxShadow = "0 4px 8px rgba(0, 0, 0, 0.15)";
    const img = saveButton.querySelector("img");
    if (img instanceof HTMLElement) {
      img.style.transform = "scale(1.2)";
    }
  });

  saveButton.addEventListener("mouseleave", () => {
    saveButton.style.backgroundColor = "rgba(0, 122, 255, 0.1)";
    saveButton.style.transform = "scale(1)";
    saveButton.style.boxShadow = "0 2px 4px rgba(0, 0, 0, 0.1)";
    const img = saveButton.querySelector("img");
    if (img instanceof HTMLElement) {
      img.style.transform = "scale(1.1)";
    }
  });

  // Enhanced click handler with animation
  saveButton.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();

    // Create ripple effect
    saveButton.style.backgroundColor = "rgba(0, 122, 255, 0.3)";
    saveButton.style.transform = "scale(0.95)";

    // Save the video
    chrome.runtime.sendMessage(
      {
        action: "saveLink",
        data: {
          url: videoUrl,
          title: videoTitle,
          contentType: "video",
          source: "youtube",
        },
      },
      (response) => {
        showToast(
          `Saved "${videoTitle.slice(0, 50)}${
            videoTitle.length > 50 ? "..." : ""
          }" to LinkNest`
        );
      }
    );

    // Reset with animation
    setTimeout(() => {
      saveButton.style.backgroundColor = "rgba(0, 122, 255, 0.1)";
      saveButton.style.transform = "scale(1)";
    }, 200);
  });

  // Create wrapper for proper positioning
  const wrapper = document.createElement("div");
  wrapper.className = "linknest-wrapper";
  wrapper.style.cssText = `
    display: inline-flex !important;
    align-items: center !important;
    vertical-align: middle !important;
    margin-left: 8px !important;
    position: relative !important;
    top: 0 !important;
    height: 36px !important;
  `;
  wrapper.appendChild(saveButton);

  // Try to find the best parent container
  let parentContainer = null;

  // First, try the subscribe button's parent
  if (subscribeButton.parentElement) {
    parentContainer = subscribeButton.parentElement;

    // Force the parent to use flexbox layout
    parentContainer.style.cssText += `
      display: flex !important;
      flex-direction: row !important;
      align-items: center !important;
      gap: 8px !important;
    `;
  }

  // If we couldn't find a parent, try alternatives
  if (!parentContainer) {
    // Try to find any nearby container
    const containers = [
      "#top-row",
      "#top-level-buttons-computed",
      ".ytd-video-primary-info-renderer",
    ];

    for (const selector of containers) {
      const container = document.querySelector(selector);
      if (container) {
        parentContainer = container;
        break;
      }
    }
  }

  // Insert button at the appropriate location
  if (parentContainer) {
    if (subscribeButton.nextSibling) {
      parentContainer.insertBefore(wrapper, subscribeButton.nextSibling);
    } else {
      parentContainer.appendChild(wrapper);
    }
  } else {
    setTimeout(addSaveButtonToVideo, 1000);
  }

  // Setup a more aggressive retry in case the button disappears
  const ensureButtonExists = () => {
    const button = document.querySelector(".linknest-video-btn");
    if (!button && isVideoPage()) {
      addSaveButtonToVideo();
    }
  };

  // Check every second to ensure the button remains visible
  const buttonCheckInterval = setInterval(ensureButtonExists, 1000);

  // Clear interval when navigating away
  window.addEventListener("beforeunload", () => {
    clearInterval(buttonCheckInterval);
  });
}

// Check if current page is a video page
function isVideoPage(): boolean {
  return (
    window.location.pathname === "/watch" ||
    window.location.pathname.includes("/shorts/")
  );
}

// Remove any existing LinkNest buttons
function removeExistingButtons() {
  const existingButtons = document.querySelectorAll(
    ".linknest-save-btn, .linknest-wrapper, .linknest-thumbnail-btn"
  );
  existingButtons.forEach((button) => button.remove());
}

// Add the missing showToast function after removeExistingButtons function
// Create and show a toast notification
function showToast(message: string, type: "success" | "error" = "success") {
  // Remove any existing toasts
  const existingToast = document.querySelector(".linknest-toast");
  if (existingToast) {
    existingToast.remove();
  }

  // Create toast container
  const toast = document.createElement("div");
  toast.className = "linknest-toast";
  toast.style.cssText = `
    position: fixed !important;
    bottom: 24px !important;
    left: 50% !important;
    transform: translateX(-50%) translateY(150%) !important;
    background-color: ${type === "success" ? "#0f0f0f" : "#cc0000"} !important;
    color: white !important;
    padding: 12px 24px !important;
    border-radius: 8px !important;
    font-family: "Roboto", "Arial", sans-serif !important;
    font-size: 14px !important;
    font-weight: 500 !important;
    z-index: 9999999 !important;
    display: flex !important;
    align-items: center !important;
    gap: 8px !important;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15) !important;
    transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1) !important;
    border: 1px solid rgba(255, 255, 255, 0.1) !important;
  `;

  // Add icon based on type
  const icon =
    type === "success"
      ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>'
      : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>';

  // Set toast content with icon
  toast.innerHTML = `
    <div style="display: flex; align-items: center; gap: 8px;">
      ${icon}
      <span>${message}</span>
    </div>
  `;

  // Add to page
  document.body.appendChild(toast);

  // Trigger animation
  requestAnimationFrame(() => {
    toast.style.transform = "translateX(-50%) translateY(0)";
  });

  // Remove after delay
  setTimeout(() => {
    toast.style.transform = "translateX(-50%) translateY(150%)";
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// COMPLETELY NEW APPROACH - Direct thumbnail button injection with improved reliability
function addFeedButtons() {
  // Early exit if buttons are disabled
  if (!buttonsEnabled) {
    return;
  }


  // Define all possible container types for videos in feed
  const videoCardSelectors = `
    ytd-rich-grid-media:not([data-linknest-processed]), 
    ytd-rich-item-renderer:not([data-linknest-processed]),
    ytd-grid-video-renderer:not([data-linknest-processed]), 
    ytd-compact-video-renderer:not([data-linknest-processed]), 
    ytd-video-renderer:not([data-linknest-processed]), 
    ytd-reel-item-renderer:not([data-linknest-processed]), 
    ytd-grid-movie-renderer:not([data-linknest-processed]), 
    ytd-movie-renderer:not([data-linknest-processed]),
    ytd-rich-grid-row:not([data-linknest-processed]) ytd-rich-item-renderer
  `;

  // Direct approach: Target all video containers using the not-processed selector
  const videoContainers = document.querySelectorAll(videoCardSelectors);


  // Process each container
  videoContainers.forEach((container) => {
    try {
      // Mark as processed immediately to avoid duplicate processing
      container.setAttribute("data-linknest-processed", "true");

      // Find the thumbnail within this container
      const thumbnail = container.querySelector(
        'ytd-thumbnail, [id*="thumbnail"]'
      );
      if (!thumbnail) {
        // Try to find all anchor elements that might be relevant
        const links = container.querySelectorAll('a[href*="/watch"]');
        if (links.length > 0) {
          links.forEach((link) => {
            // Try to find a parent element that could serve as a thumbnail container
            const thumbnailParent = link.closest(
              '[id*="thumbnail"], [class*="thumbnail"]'
            );
            if (
              thumbnailParent &&
              !thumbnailParent.querySelector(`.${LINKNEST_BUTTON_CLASS}`)
            ) {
              addButtonToElement(thumbnailParent, link as HTMLAnchorElement);
            }
          });
        }
        return;
      }

      // Skip if already has a button
      if (thumbnail.querySelector(`.${LINKNEST_BUTTON_CLASS}`)) {
        return;
      }

      // Find the link and image
      const link = container.querySelector(
        'a[href*="/watch"]'
      ) as HTMLAnchorElement;
      if (!link || !link.href) {
        return;
      }

      addButtonToElement(thumbnail, link);
    } catch (error) {
    }
  });

  // Try an alternative approach - look for any unprocessed thumbnails
  const allThumbnails = document.querySelectorAll(
    'ytd-thumbnail:not([data-linknest-processed]), [id*="thumbnail"]:not([data-linknest-processed])'
  );


  allThumbnails.forEach((thumbnail) => {
    try {
      // Mark as processed
      thumbnail.setAttribute("data-linknest-processed", "true");

      // Skip if already has a button
      if (thumbnail.querySelector(`.${LINKNEST_BUTTON_CLASS}`)) {
        return;
      }

      // Find a link inside or in a parent element
      let link = thumbnail.querySelector(
        'a[href*="/watch"]'
      ) as HTMLAnchorElement;
      if (!link || !link.href) {
        // Try to find link in parent
        const parent = thumbnail.closest(
          '[id*="dismissible"], [id*="content"]'
        );
        if (parent) {
          link = parent.querySelector('a[href*="/watch"]') as HTMLAnchorElement;
        }
      }

      if (link && link.href) {
        addButtonToElement(thumbnail, link);
      }
    } catch (error) {
    }
  });

  // Also try the image-based approach to catch any missed thumbnails
  processUnhandledThumbnails();
}

// Helper function to add a button to a thumbnail element
function addButtonToElement(thumbnail: Element, link: HTMLAnchorElement) {
  // Check thumbnail size - only add button to thumbnails >= 200px wide
  const rect = thumbnail.getBoundingClientRect();
  if (rect.width < 200) {
    return;
  }

  // Get title
  let videoTitle = "";
  // Find title in the link's parent container
  const container = link.closest(
    "ytd-rich-grid-media, ytd-rich-item-renderer, ytd-grid-video-renderer, ytd-compact-video-renderer, ytd-video-renderer"
  );

  if (container) {
    const titleElement = container.querySelector(
      '[id*="title"], .title, #video-title'
    );
    if (titleElement && titleElement.textContent) {
      videoTitle = titleElement.textContent.trim();
    }
  }

  // Fallback to link attributes if no title found
  if (!videoTitle) {
    videoTitle =
      link.getAttribute("title") ||
      link.getAttribute("aria-label") ||
      "YouTube Video";
  }

  // Create button
  const btnWrapper = document.createElement("div");
  btnWrapper.className = `${LINKNEST_BUTTON_CLASS} linknest-thumbnail-btn`;

  // Use the same styling as above
  btnWrapper.style.cssText = `
    position: absolute !important;
    top: 8px !important;
    left: 8px !important;
    z-index: 20 !important;
    width: 32px !important;
    height: 32px !important;
    border-radius: 50% !important;
    background-color: rgba(20, 20, 20, 0.9) !important;
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    cursor: pointer !important;
    border: 2px solid rgba(255, 255, 255, 0.5) !important;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.4) !important;
    transition: all 0.2s !important;
    pointer-events: all !important;
  `;

  // Get icon URL
  const iconURL = chrome.runtime.getURL("icon48.png");

  // Add icon to button
  btnWrapper.innerHTML = `
    <img src="${iconURL}" width="18" height="18" style="
      filter: brightness(10) !important;
      opacity: 1 !important;
    ">
  `;

  // Add hover and click handlers
  btnWrapper.addEventListener("mouseenter", () => {
    btnWrapper.style.transform = "scale(1.15)";
    btnWrapper.style.borderColor = "rgba(255, 255, 255, 0.8)";
  });

  btnWrapper.addEventListener("mouseleave", () => {
    btnWrapper.style.transform = "scale(1)";
    btnWrapper.style.borderColor = "rgba(255, 255, 255, 0.5)";
  });

  btnWrapper.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();

    btnWrapper.style.backgroundColor = "rgba(0, 122, 255, 0.9)";

    chrome.runtime.sendMessage(
      {
        action: "saveLink",
        data: {
          url: link.href,
          title: videoTitle,
          contentType: "video",
          source: "youtube",
        },
      },
      () => {
        showToast(
          `Saved "${videoTitle.slice(0, 50)}${
            videoTitle.length > 50 ? "..." : ""
          }" to LinkNest`
        );

        setTimeout(() => {
          btnWrapper.style.backgroundColor = "rgba(20, 20, 20, 0.9)";
        }, 500);
      }
    );
  });

  // Position the thumbnail for absolute positioning
  if (thumbnail instanceof HTMLElement) {
    const computedStyle = window.getComputedStyle(thumbnail);
    if (computedStyle.position === "static") {
      thumbnail.style.position = "relative";
    }

    // Add button
    thumbnail.appendChild(btnWrapper);
  }
}

// Process thumbnails that weren't caught by the container approach
function processUnhandledThumbnails() {
  // Look for all thumbnail links that aren't in processed containers
  const allThumbnailLinks = document.querySelectorAll('a[href*="/watch"]');

  let unprocessedCount = 0;

  // Filter to find thumbnail links that aren't in processed containers
  allThumbnailLinks.forEach((link) => {
    try {
      // Skip links that are inside already processed containers and have buttons
      const closestProcessed = link.closest("[data-linknest-processed]");
      if (
        closestProcessed &&
        closestProcessed.querySelector(`.${LINKNEST_BUTTON_CLASS}`)
      ) {
        return;
      }

      // Find an image inside this link
      const img = link.querySelector("img");
      if (!img) return;

      // Skip thumbnails that are less than 200px wide (likely profile pics or small thumbnails)
      const rect = img.getBoundingClientRect();
      if (rect.width < 200) {
        return;
      }

      // Get the proper container element for the button
      let buttonContainer = null;

      // Try several possible containers
      const possibleContainers = [
        link.closest('[id*="thumbnail"]'),
        link.closest("ytd-thumbnail"),
        link.closest('[class*="thumbnail"]'),
        link,
        img.parentElement,
      ];

      // Find first viable container
      for (const container of possibleContainers) {
        if (
          container &&
          !container.querySelector(`.${LINKNEST_BUTTON_CLASS}`)
        ) {
          buttonContainer = container;
          break;
        }
      }

      if (!buttonContainer) return;

      // Make sure the container has the right positioning for absolute elements
      if (buttonContainer instanceof HTMLElement) {
        const computedStyle = window.getComputedStyle(buttonContainer);
        if (computedStyle.position === "static") {
          buttonContainer.style.position = "relative";
        }
      }

      // Get video title and URL
      const videoUrl = (link as HTMLAnchorElement).href;
      let videoTitle = "";

      // First try to get title from surrounding elements
      const parentContainer = link.closest(
        "ytd-rich-grid-media, ytd-rich-item-renderer, ytd-grid-video-renderer, ytd-compact-video-renderer, ytd-video-renderer"
      );

      if (parentContainer) {
        const titleElement = parentContainer.querySelector(
          '[id*="title"], .title, #video-title'
        );
        if (titleElement && titleElement.textContent) {
          videoTitle = titleElement.textContent.trim();
        }
      }

      // Fallback to link attributes
      if (!videoTitle) {
        videoTitle =
          link.getAttribute("title") ||
          link.getAttribute("aria-label") ||
          "YouTube Video";
      }

      // Create button
      const btnWrapper = document.createElement("div");
      btnWrapper.className = `${LINKNEST_BUTTON_CLASS} linknest-thumbnail-btn`;

      // Style button
      btnWrapper.style.cssText = `
        position: absolute !important;
        top: 8px !important;
        left: 8px !important;
        z-index: 20 !important;
        width: 32px !important;
        height: 32px !important;
        border-radius: 50% !important;
        background-color: rgba(20, 20, 20, 0.9) !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        cursor: pointer !important;
        border: 2px solid rgba(255, 255, 255, 0.5) !important;
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.4) !important;
        transition: all 0.2s !important;
        pointer-events: all !important;
      `;

      // Get icon URL
      const iconURL = chrome.runtime.getURL("icon48.png");

      // Add icon to button
      btnWrapper.innerHTML = `
        <img src="${iconURL}" width="18" height="18" style="
          filter: brightness(10) !important;
          opacity: 1 !important;
        ">
      `;

      // Add hover and click effects
      btnWrapper.addEventListener("mouseenter", () => {
        btnWrapper.style.transform = "scale(1.15)";
        btnWrapper.style.borderColor = "rgba(255, 255, 255, 0.8)";
      });

      btnWrapper.addEventListener("mouseleave", () => {
        btnWrapper.style.transform = "scale(1)";
        btnWrapper.style.borderColor = "rgba(255, 255, 255, 0.5)";
      });

      btnWrapper.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();

        btnWrapper.style.backgroundColor = "rgba(0, 122, 255, 0.9)";

        chrome.runtime.sendMessage(
          {
            action: "saveLink",
            data: {
              url: videoUrl,
              title: videoTitle,
              contentType: "video",
              source: "youtube",
            },
          },
          () => {
            showToast(
              `Saved "${videoTitle.slice(0, 50)}${
                videoTitle.length > 50 ? "..." : ""
              }" to LinkNest`
            );

            setTimeout(() => {
              btnWrapper.style.backgroundColor = "rgba(20, 20, 20, 0.9)";
            }, 500);
          }
        );
      });

      // Add button to container
      buttonContainer.appendChild(btnWrapper);
      unprocessedCount++;

      // Mark parent as processed
      const parents = [
        buttonContainer,
        buttonContainer.closest("ytd-rich-grid-media"),
        buttonContainer.closest("ytd-rich-item-renderer"),
        buttonContainer.closest("ytd-thumbnail"),
        buttonContainer.closest('[id*="dismissible"]'),
      ];

      parents.forEach((parent) => {
        if (parent) {
          parent.setAttribute("data-linknest-processed", "true");
        }
      });
    } catch (error) {
    }
  });

  if (unprocessedCount > 0) {
  }
}

// Add save button to YouTube Shorts
function addShortsButton() {
  // Early exit if buttons are disabled
  if (!buttonsEnabled) {
    return;
  }


  // Check if we're on a shorts page
  if (!window.location.pathname.includes("/shorts/")) return;


  // Remove any existing shorts buttons first
  const existingButtons = document.querySelectorAll(".linknest-shorts-btn");
  existingButtons.forEach((button) => button.remove());

  // Get the shorts video URL and title
  const videoUrl = window.location.href;
  let videoTitle = document.title.replace(" - YouTube Shorts", "").trim();

  // Try multiple selectors to find the like button container or actions area
  let actionsContainer = null;

  // List of possible selectors to find the actions container
  const possibleSelectors = [
    // Main selectors
    "ytd-like-button-renderer",
    "#like-button",
    "#actions-inner",
    "#actions",
    "#buttons",
    "#shorts-actions",

    // Additional selectors based on YouTube's changing UI
    "ytd-shorts-action-buttons-renderer",
    "ytd-shorts-compact-action-buttons-renderer",
    "ytd-shorts-action-buttons-renderer #actions-inner",
    "ytd-reel-video-renderer #actions",
    "ytd-shorts #actions",

    // More generic selectors
    "[id*='like-button']",
    "[id*='actions']",
    "[class*='shorts-action']",
    ".shorts-action-buttons",
  ];

  // Try each selector
  for (const selector of possibleSelectors) {
    const element = document.querySelector(selector);
    if (element) {
      actionsContainer = element;
      break;
    }
  }

  // If still not found, try to find through related elements
  if (!actionsContainer) {

    // Look for like button through SVG attributes
    const likeButton = document.querySelector(
      'button svg[d*="M18.77"][aria-label*="like" i]'
    );
    if (likeButton) {
      const button = likeButton.closest("button");
      if (button) {
        actionsContainer = button.parentElement;
      }
    }

    // Try by looking for comment button
    if (!actionsContainer) {
      const commentButton = document.querySelector(
        'button[aria-label*="comment" i]'
      );
      if (commentButton) {
        actionsContainer = commentButton.parentElement;
      }
    }
  }

  // If still not found, use a broader approach
  if (!actionsContainer) {
    // Look for any vertical action container in shorts
    const shortElements = document.querySelectorAll(
      "ytd-shorts, ytd-reel-video-renderer, [id*='shorts']"
    );

    for (const element of shortElements) {
      // Find a likely action container
      const verticalButtonsContainer = element.querySelector(
        "div[class*='actions'], div[id*='actions'], div[style*='display: flex'][style*='flex-direction: column']"
      );

      if (verticalButtonsContainer) {
        actionsContainer = verticalButtonsContainer;
        break;
      }
    }
  }

  if (!actionsContainer) {
    setTimeout(addShortsButton, 1000);
    return;
  }

  // Create shorts save button
  const shortsButton = document.createElement("div");
  shortsButton.className = `${LINKNEST_BUTTON_CLASS} linknest-shorts-btn`;
  shortsButton.style.cssText = `
  display: flex !important;
  flex-direction: column !important;
  align-items: center !important;
  margin-bottom: 16px !important;
  cursor: pointer !important;
  opacity: 1 !important;
  transition: transform 0.2s !important;
  width: 48px !important;
`;

  // Get icon URL
  const iconURL = chrome.runtime.getURL("icon48.png");

  // Create button inner content (removed text)
  shortsButton.innerHTML = `
  <div style="
    width: 40px !important;
    height: 40px !important;
    border-radius: 50% !important;
    background-color: rgba(30, 30, 30, 0.7) !important;
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    margin-bottom: 6px !important;
    border: 2px solid rgba(255, 255, 255, 0.3) !important;
  ">
    <img src="${iconURL}" width="24" height="24" style="
      filter: brightness(10) !important;
      opacity: 1 !important;
    ">
  </div>
`;

  // Add hover effect
  shortsButton.addEventListener("mouseenter", () => {
    shortsButton.style.transform = "scale(1.1)";
  });

  shortsButton.addEventListener("mouseleave", () => {
    shortsButton.style.transform = "scale(1)";
  });

  // Add click handler
  shortsButton.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();

    // Visual feedback
    const buttonIcon = shortsButton.querySelector("div");
    if (buttonIcon instanceof HTMLElement) {
      buttonIcon.style.backgroundColor = "rgba(0, 122, 255, 0.9)";
    }

    // Save the shorts video
    chrome.runtime.sendMessage(
      {
        action: "saveLink",
        data: {
          url: videoUrl,
          title: videoTitle,
          contentType: "shortsVideo",
          source: "youtube",
        },
      },
      () => {
        showToast(
          `Saved "${videoTitle.slice(0, 50)}${
            videoTitle.length > 50 ? "..." : ""
          }" to LinkNest`
        );

        // Reset button
        setTimeout(() => {
          if (buttonIcon instanceof HTMLElement) {
            buttonIcon.style.backgroundColor = "rgba(30, 30, 30, 0.7)";
          }
        }, 500);
      }
    );
  });

  // Insert the button in the appropriate location
  const isFirstChild =
    actionsContainer.firstChild &&
    (actionsContainer.firstChild as HTMLElement).tagName !== "BUTTON" &&
    !(actionsContainer.firstChild as HTMLElement).classList?.contains(
      "linknest-shorts-btn"
    );

  // Try several insertion methods
  try {
    // First try to insert at the beginning of the actions container
    if (isFirstChild) {
      actionsContainer.insertBefore(shortsButton, actionsContainer.firstChild);
    } else {
      // Then try to insert before first button
      const firstButton = actionsContainer.querySelector("button");
      if (firstButton) {
        actionsContainer.insertBefore(shortsButton, firstButton);
      } else {
        // Finally, just append to the container
        actionsContainer.appendChild(shortsButton);
      }
    }
  } catch (error) {

    // As a fallback, try to insert as a direct child of the parent
    try {
      const parent = actionsContainer.parentElement;
      if (parent) {
        parent.insertBefore(shortsButton, actionsContainer);
      }
    } catch (fallbackError) {
    }
  }

  // Setup an interval to make sure the button stays visible
  // (YouTube tends to remove custom elements in Shorts)
  const shortsButtonCheckInterval = setInterval(() => {
    if (
      !document.body.contains(shortsButton) &&
      window.location.pathname.includes("/shorts/")
    ) {
      addShortsButton();
      clearInterval(shortsButtonCheckInterval);
    }
  }, 1000);
}

// Initialize and inject buttons with more reliable approach
async function init() {
  try {

    if (isInjected) return;
    isInjected = true;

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
      // Check if YouTube buttons should be shown with retry logic
      let prefsRetryCount = 0;
      const maxPrefsRetries = 3;

      while (prefsRetryCount < maxPrefsRetries) {
        try {
          buttonsEnabled =
            await window.LinkNestPreferences.shouldShowYouTubeButtons();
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
      return;
    }


    // Set up preference change listener if available
    if (window.LinkNestPreferences?.onPreferencesChanged) {
      window.LinkNestPreferences.onPreferencesChanged(async () => {

        try {
          // Force refresh to get the latest preferences
          const newButtonsEnabled =
            await window.LinkNestPreferences.shouldShowYouTubeButtons(true);

          if (newButtonsEnabled !== buttonsEnabled) {
            buttonsEnabled = newButtonsEnabled;

            if (!buttonsEnabled) {
              // Remove all existing buttons
              const existingButtons = document.querySelectorAll(
                ".linknest-feed-button, .linknest-video-btn, .linknest-shorts-btn, .linknest-thumbnail-btn"
              );
              existingButtons.forEach((btn) => btn.remove());
            } else {
              // Re-inject buttons
              fullPageInjection(true);
            }
          }
        } catch (error) {
        }
      });
    } else {
    }

    // Wait for DOM to be ready before injecting CSS
    const waitForDOM = () => {
      return new Promise<void>((resolve) => {
        if (document.head && document.body) {
          resolve();
        } else {
          setTimeout(() => {
            waitForDOM().then(resolve);
          }, 50);
        }
      });
    };

    // Ensure DOM is ready
    await waitForDOM();

    // Inject custom CSS for grid layout
    injectCustomCSS();


    // Function to handle injection on all pages
    const fullPageInjection = (forceRefresh = false) => {
      // Early exit if buttons are disabled
      if (!buttonsEnabled) {
        return;
      }

      // Remove any existing buttons before starting to prevent duplicates
      if (forceRefresh) {
        removeExistingButtons();

        // Clear the processed elements set when doing a full refresh
        processedElements.clear();

        // Also clear data-linknest-processed attributes to allow reprocessing
        document.querySelectorAll("[data-linknest-processed]").forEach((el) => {
          el.removeAttribute("data-linknest-processed");
        });
      }

      if (isVideoPage()) {
        if (window.location.pathname.includes("/shorts/")) {
          // Try multiple times to ensure the button is added as the page loads
          addShortsButton();
          setTimeout(addShortsButton, 500);
          setTimeout(addShortsButton, 1500);
        } else {
          addSaveButtonToVideo();
        }
      }

      // Add feed buttons
      addFeedButtons();
    };

    // Initial injection timing based on readiness
    if (document.readyState === "complete") {
      fullPageInjection(true);
    } else {
      window.addEventListener("load", () => {
        fullPageInjection(true);
        // Add a second injection after a delay to catch late-loading content
        setTimeout(() => fullPageInjection(true), 1000);
      });
    }

    // ENHANCED LAZY LOAD DETECTION

    // Create a new IntersectionObserver to detect when videos come into view
    const loadObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            // When a video container comes into view, check for missing buttons
            const container = entry.target;
            const hasButton = container.querySelector(
              `.${LINKNEST_BUTTON_CLASS}`
            );

            if (!hasButton) {

              // Remove processed flag to allow reprocessing
              if (container.hasAttribute("data-linknest-processed")) {
                container.removeAttribute("data-linknest-processed");
              }

              // Look for thumbnails inside this container
              const thumbnails = container.querySelectorAll(
                'ytd-thumbnail, [id*="thumbnail"]'
              );
              thumbnails.forEach((thumbnail) => {
                if (thumbnail.hasAttribute("data-linknest-processed")) {
                  thumbnail.removeAttribute("data-linknest-processed");
                }
              });

              // Process the container
              if (isVideoPage()) {
                if (window.location.pathname.includes("/shorts/")) {
                  addShortsButton();
                } else {
                  addSaveButtonToVideo();
                }
              } else {
                addFeedButtons();
              }
            }
          }
        });
      },
      {
        threshold: 0.05, // Trigger when just 5% of the element is visible - more aggressive
        rootMargin: "200px", // Start loading further before it comes into view
      }
    );

    // Function to observe all video containers
    function observeVideoContainers() {
      // Select all video containers
      const containers = document.querySelectorAll(`
        ytd-rich-grid-media, 
        ytd-rich-item-renderer,
        ytd-grid-video-renderer, 
        ytd-compact-video-renderer, 
        ytd-video-renderer, 
        ytd-reel-item-renderer,
        ytd-grid-movie-renderer,
        ytd-movie-renderer
      `);

      // Observe each container
      containers.forEach((container) => {
        loadObserver.observe(container);
      });
    }

    // Initial observation
    observeVideoContainers();

    // Regular refresh to catch newly loaded contents
    const containerCheckInterval = setInterval(observeVideoContainers, 1000);

    // Setup navigation monitoring
    setupNavigationMonitoring(() => {
      setTimeout(() => fullPageInjection(true), 300);
    });

    // Create a smarter mutation observer for content changes
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const observer = new MutationObserver((mutations) => {
      let shouldUpdate = false;
      let newContentDetected = false;

      // Look for specific changes that indicate new content
      for (const mutation of mutations) {
        // Check for added nodes that match video container patterns
        if (mutation.addedNodes.length > 0) {
          for (const node of mutation.addedNodes) {
            if (node instanceof HTMLElement) {
              // Check if this is a video component
              if (node.tagName?.toLowerCase().startsWith("ytd-")) {
                newContentDetected = true;
                break;
              }

              // Check if it contains video elements
              const hasVideoElement = node.querySelector(
                'ytd-thumbnail, a[href*="/watch"]'
              );
              if (hasVideoElement) {
                newContentDetected = true;
                break;
              }

              // Also check deeper child elements that might be dynamically loaded thumbnails
              const videoContainers = node.querySelectorAll(`
                ytd-rich-grid-media, 
                ytd-rich-item-renderer,
                ytd-grid-video-renderer, 
                ytd-compact-video-renderer, 
                ytd-video-renderer, 
                ytd-reel-item-renderer,
                ytd-grid-movie-renderer,
                ytd-movie-renderer
              `);

              if (videoContainers.length > 0) {
                newContentDetected = true;
                // Process these containers immediately
                videoContainers.forEach((container) => {
                  // Clear any previous processing flags
                  if (container.hasAttribute("data-linknest-processed")) {
                    container.removeAttribute("data-linknest-processed");
                  }
                  // Ensure the container is observed
                  loadObserver.observe(container);
                });
                break;
              }
            }
          }
        }

        if (newContentDetected) {
          shouldUpdate = true;
          break;
        }
      }

      // Debounce the update
      if (shouldUpdate) {
        if (debounceTimer) {
          clearTimeout(debounceTimer);
        }

        debounceTimer = setTimeout(() => {
          addFeedButtons();
          observeVideoContainers(); // Re-observe for new containers

          // Add a second delayed check to catch any elements that might have been missed
          setTimeout(() => {
            addFeedButtons();
          }, 500);
        }, 50); // Even shorter debounce when new content is detected
      }
    });

    // Observe with a more targeted configuration
    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    // Handle scroll events with better debouncing
    let scrollTimer: ReturnType<typeof setTimeout> | null = null;
    let lastScrollTime = Date.now();

    window.addEventListener(
      "scroll",
      () => {
        // Cancel any pending updates
        if (scrollTimer) {
          clearTimeout(scrollTimer);
        }

        // Check if we should process immediate or wait
        const now = Date.now();
        const timeSinceLastScroll = now - lastScrollTime;
        lastScrollTime = now;

        // If user stopped scrolling for a moment, process immediately
        if (timeSinceLastScroll > 500) {
          addFeedButtons();
        }

        // Always schedule a check for when scrolling stops
        scrollTimer = setTimeout(() => {
          addFeedButtons();
          observeVideoContainers(); // Re-observe for new containers
        }, 200); // Shorter timeout to be more responsive
      },
      { passive: true }
    );

    // Handle SPA navigation with URL checking as a backup
    let lastUrl = location.href;
    const urlCheckInterval = setInterval(() => {
      const currentUrl = location.href;
      if (lastUrl !== currentUrl) {
        lastUrl = currentUrl;

        // Different handling for Shorts vs other content
        if (currentUrl.includes("/shorts/")) {
          // For Shorts, apply multiple times as they can be slow to load UI components
          setTimeout(() => addShortsButton(), 100);
          setTimeout(() => addShortsButton(), 500);
          setTimeout(() => addShortsButton(), 1500);
        } else {
          setTimeout(() => fullPageInjection(true), 300);
        }
      }
    }, 250);

    // Periodic check for missed content
    const periodicCheck = setInterval(() => {
      // First check for unhandled containers
      const allContainers = document.querySelectorAll(`
        ytd-rich-grid-media, 
        ytd-rich-item-renderer,
        ytd-grid-video-renderer, 
        ytd-compact-video-renderer, 
        ytd-video-renderer, 
        ytd-reel-item-renderer,
        ytd-grid-movie-renderer,
        ytd-movie-renderer
      `);

      let missingButtons = 0;

      allContainers.forEach((container) => {
        if (!container.querySelector(`.${LINKNEST_BUTTON_CLASS}`)) {
          missingButtons++;
          // Remove processed attribute to allow reprocessing
          if (container.hasAttribute("data-linknest-processed")) {
            container.removeAttribute("data-linknest-processed");
          }
        }
      });

      // Then check for any thumbnails that might be missing buttons
      const allThumbnails = document.querySelectorAll(
        'ytd-thumbnail, [id*="thumbnail"]'
      );

      allThumbnails.forEach((thumbnail) => {
        if (!thumbnail.querySelector(`.${LINKNEST_BUTTON_CLASS}`)) {
          // The container doesn't have a button, force reprocessing
          missingButtons++;
          if (thumbnail.hasAttribute("data-linknest-processed")) {
            thumbnail.removeAttribute("data-linknest-processed");
          }

          // Also check parent containers
          const parent = thumbnail.closest(
            "ytd-rich-grid-media, ytd-rich-item-renderer"
          );
          if (parent && parent.hasAttribute("data-linknest-processed")) {
            parent.removeAttribute("data-linknest-processed");
          }
        }
      });

      if (missingButtons > 0) {
        addFeedButtons();

        // Add a second delayed pass to catch any elements that might still be loading
        setTimeout(() => {
          addFeedButtons();
          processUnhandledThumbnails();
        }, 250);
      }

      if (isVideoPage()) {
        const hasVideoButton = document.querySelector(
          ".linknest-video-btn, .linknest-shorts-btn"
        );
        if (!hasVideoButton) {
          if (window.location.pathname.includes("/shorts/")) {
            addShortsButton();
          } else {
            addSaveButtonToVideo();
          }
        }
      }
    }, 800); // Slightly faster check interval

    // Cleanup on unload
    window.addEventListener("beforeunload", () => {
      clearInterval(urlCheckInterval);
      clearInterval(periodicCheck);
      clearInterval(containerCheckInterval);
      observer.disconnect();
      loadObserver.disconnect();

      // Restore original history methods
      history.pushState = originalPushState;
      history.replaceState = originalReplaceState;
    });
  } catch (error) {
  }
}

// Start the script with proper error handling for the Promise
if (!window._linkNestYouTubeInjected) {
  window._linkNestYouTubeInjected = true;
  init();
}

// Export empty object to make this a module
export {};
