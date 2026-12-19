/**
 * Instagram Feature Detector for LinkNest
 * This script detects Instagram posts and adds save buttons to them
 */

// Constants
const INSTAGRAM_HOSTNAME = "instagram.com";

// Global state
let instagramObserver = null;
let processedPosts = new Set();
let floatingInstagramButton = null;

/**
 * Initializes Instagram features detection
 */
window.initInstagramFeatures = function () {
  // Only run on Instagram
  if (!window.location.hostname.includes(INSTAGRAM_HOSTNAME)) return;

  console.log("[Instagram] Initializing Instagram features");

  // Add Instagram class to body for CSS targeting
  document.body.classList.add("instagram");

  setupInstagramObserver();

  // Initial scan
  scanForInstagramPosts();

  // Scan periodically to ensure buttons are added
  setInterval(scanForInstagramPosts, 3000);
};

/**
 * Sets up the mutation observer for Instagram posts
 */
function setupInstagramObserver() {
  // Clean up existing observer if any
  if (instagramObserver) {
    instagramObserver.disconnect();
  }

  // Create a new observer with optimized configuration
  instagramObserver = new MutationObserver(
    debounce(() => {
      scanForInstagramPosts();
    }, 200)
  );

  // Start observing the document with optimized config
  instagramObserver.observe(document.body, {
    childList: true,
    subtree: true,
    attributeFilter: ["data-collector-processed"], // Only watch for relevant attribute changes
  });

  // Add a listener for URL changes
  window.addEventListener("popstate", () => {
    // Clear processed posts when URL changes to avoid missing posts
    processedPosts.clear();
    scanForInstagramPosts();
  });
}

/**
 * Debounce function to limit the rate at which a function can fire
 */
function debounce(func, wait) {
  let timeout = null;
  return function () {
    const context = this;
    const args = arguments;
    clearTimeout(timeout);
    timeout = window.setTimeout(() => {
      func.apply(context, args);
    }, wait);
  };
}

/**
 * Scans the page for Instagram posts and adds save buttons
 */
function scanForInstagramPosts() {
  console.log("[Instagram] Scanning for posts...");

  // Check if we're on the main feed - if so, don't add any buttons to avoid interference
  const isMainFeed =
    window.location.pathname === "/" ||
    window.location.pathname.startsWith("/feed/") ||
    window.location.pathname === "";

  if (isMainFeed) {
    console.log(
      "[Instagram] On main feed - skipping button injection to prevent double-tap interference"
    );
    return;
  }

  // Check for Instagram feed posts (articles) with multiple potential selectors
  const postSelectors = [
    "article:not([data-collector-processed])",
    'div[role="presentation"] article:not([data-collector-processed])',
    "div._aac4._aac5._aac6:not([data-collector-processed])", // Class-based selector
    'div[style*="max-width: 935px"]:not([data-collector-processed]) > div > article', // Post container
    'div[id^="mount_"] article:not([data-collector-processed])', // Mount point contains articles
  ];

  let posts = null;
  let selectorUsed = "";

  // Try each selector until we find posts
  for (const selector of postSelectors) {
    posts = document.querySelectorAll(selector);
    if (posts && posts.length > 0) {
      console.log(
        `[Instagram] Found ${posts.length} posts with selector: ${selector}`
      );
      selectorUsed = selector;
      break;
    }
  }

  // If no posts found with specific selectors, try a broader approach
  if (!posts || posts.length === 0) {
    // Try to find posts by looking for image containers
    posts = document.querySelectorAll(
      'div:has(img[alt*="Photo by"]):not([data-collector-processed])'
    );
    if (posts && posts.length > 0) {
      console.log(
        `[Instagram] Found ${posts.length} posts with image container selector`
      );
      selectorUsed =
        'div:has(img[alt*="Photo by"]:not([data-collector-processed]))';
    } else {
      // Debug: show total number of articles on the page
      const allArticles = document.querySelectorAll("article");
      console.log(
        `[Instagram] No posts found with selectors. Total articles on page: ${allArticles.length}`
      );
    }
  }

  // Process found posts - only on individual post pages
  if (posts && posts.length > 0) {
    // Only add buttons on individual post pages
    const isIndividualPost =
      (window.location.pathname.includes("/p/") ||
        window.location.pathname.includes("/reel/")) &&
      !window.location.pathname.includes("/feed/");

    if (isIndividualPost) {
      posts.forEach((post) => {
        const postId = generateElementId(post);

        if (!processedPosts.has(postId)) {
          processedPosts.add(postId);
          post.setAttribute("data-collector-processed", "true");
          addSaveButtonToPost(post);
        }
      });
    } else {
      console.log(
        "[Instagram] Skipping button injection - not on individual post page"
      );
    }
  }

  // Check for Instagram reels in the reels viewer with multiple potential selectors
  const reelSelectors = [
    'div[role="dialog"] section[data-visualcompletion="media-vc-image"]',
    'div[role="dialog"] section:has(video)',
    'div[role="dialog"] div:has(video[preload="auto"])',
    "div._aac4._aac5._aac6:has(video)",
  ];

  let reelsContainer = null;
  for (const selector of reelSelectors) {
    reelsContainer = document.querySelector(selector);
    if (reelsContainer) {
      console.log(
        `[Instagram] Found reels container with selector: ${selector}`
      );
      break;
    }
  }

  if (reelsContainer) {
    // Also try multiple selectors for the control bar
    const controlBarSelectors = [
      'div[class*="ReelPlayPauseControl"]:not([data-collector-processed])',
      "div.x1lliihq:not([data-collector-processed])", // X1 class control container
      'div:has(svg[aria-label="Play"]):not([data-collector-processed])',
      "div:has(div.x10l6tqk):not([data-collector-processed])",
    ];

    let controlBar = null;
    for (const selector of controlBarSelectors) {
      controlBar = reelsContainer.querySelector(selector);
      if (controlBar) {
        console.log(
          `[Instagram] Found reels control bar with selector: ${selector}`
        );
        break;
      }
    }

    // If still not found, try document-level search for the control bar
    if (!controlBar) {
      for (const selector of controlBarSelectors) {
        controlBar = document.querySelector(`div[role="dialog"] ${selector}`);
        if (controlBar) {
          console.log(
            `[Instagram] Found reels control bar with document-level selector: div[role="dialog"] ${selector}`
          );
          break;
        }
      }
    }

    if (controlBar && controlBar instanceof HTMLElement) {
      // Try multiple approaches to find the reel URL
      const urlSelectors = [
        'a[href*="/reel/"]',
        'a[href*="/p/"]',
        'link[rel="canonical"]',
      ];

      let reelUrl = "";
      for (const selector of urlSelectors) {
        const urlElement = document.querySelector(selector);
        if (urlElement) {
          const href = urlElement.getAttribute("href");
          if (href && (href.includes("/reel/") || href.includes("/p/"))) {
            reelUrl = href.startsWith("http")
              ? href
              : `https://instagram.com${href}`;
            console.log(
              `[Instagram] Found reel URL: ${reelUrl} with selector: ${selector}`
            );
            break;
          }
        }
      }

      // If still no URL, try to construct one from the URL
      if (!reelUrl && window.location.pathname.includes("/reel/")) {
        reelUrl = window.location.href;
        console.log(`[Instagram] Using page URL for reel: ${reelUrl}`);
      }

      if (reelUrl) {
        controlBar.setAttribute("data-collector-processed", "true");
        addSaveButtonToReelsView(controlBar, reelUrl);
      } else {
        console.log("[Instagram] Could not find reel URL");
      }
    } else {
      console.log("[Instagram] Could not find reels control bar");
    }
  }

  console.log("[Instagram] Scan complete");
}

/**
 * Generates a unique ID for an element based on its content and attributes
 * More efficient implementation using a hash-like approach
 */
function generateElementId(element) {
  const innerText = element.textContent?.slice(0, 20) || "";
  const href = element.getAttribute("href") || "";
  const classes = element.className || "";
  return `${innerText}-${href}-${classes.slice(0, 10)}-${Date.now()}`;
}

/**
 * Adds a save button to an Instagram post
 */
function addSaveButtonToPost(article) {
  try {
    // Try to find the post URL
    let postUrl = "";
    let username = "";

    // Check for a link to the post inside a time element (typical pattern)
    const timeElement = article.querySelector("time");
    if (timeElement) {
      const linkElement = timeElement.closest("a");
      if (linkElement) {
        const postPath = linkElement.getAttribute("href");
        if (postPath) {
          postUrl = postPath.startsWith("http")
            ? postPath
            : `https://instagram.com${postPath}`;
        }
      }
    }

    // If no URL found with time element, look for other links
    if (!postUrl) {
      const postLinks = article.querySelectorAll(
        'a[href*="/p/"], a[href*="/reel/"]'
      );
      if (postLinks.length > 0) {
        const postPath = postLinks[0].getAttribute("href");
        postUrl = postPath.startsWith("http")
          ? postPath
          : `https://instagram.com${postPath}`;
      }
    }

    // Last resort: use the canonical link if available
    if (!postUrl) {
      const canonicalLink = document.querySelector('link[rel="canonical"]');
      if (canonicalLink) {
        postUrl = canonicalLink.getAttribute("href");
      }
    }

    // If we still don't have a URL, give up
    if (!postUrl) {
      console.log("[Instagram] Could not find post URL");
      return;
    }

    // Create a completely separate container OUTSIDE the article to avoid any interference
    const buttonContainer = document.createElement("div");
    buttonContainer.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      z-index: 2000;
      background: rgba(0, 0, 0, 0.8);
      border-radius: 8px;
      padding: 8px;
      backdrop-filter: blur(10px);
      pointer-events: auto;
    `;

    // Create the save button
    const saveButton = window.createCollectorSaveButton();

    // Style adjustments for the floating button
    saveButton.style.cssText = `
      margin: 0;
      font-size: 12px;
      padding: 6px 10px;
      width: auto;
      max-width: 150px;
      background: rgba(255, 255, 255, 0.9);
      color: #000;
      border: none;
      border-radius: 6px;
      pointer-events: auto;
    `;

    // Get username
    const usernameElement = article.querySelector("a.x1i10hfl");
    if (usernameElement) {
      username = usernameElement.textContent || "";
    }

    // Extract the post path (everything after instagram.com)
    const postPath = postUrl.includes("instagram.com")
      ? postUrl.split("instagram.com")[1]
      : postUrl;

    // Determine if this is a photo post or a reel
    const isReel = postPath.includes("/reel/");
    const contentType = isReel ? "video" : "photo";

    // Get post description
    const captionElement = article.querySelector(
      'h1, div[role="button"] > span, div[dir="auto"] > span'
    );
    const description = captionElement?.textContent || "";

    // Extract hashtags
    const hashtagRegex = /#[\\w]+/g;
    const hashtags = description.match(hashtagRegex) || [];

    // Add click handler WITHOUT stopPropagation to avoid interfering with other events
    saveButton.addEventListener("click", (e) => {
      // Only prevent default, don't stop propagation
      e.preventDefault();
      saveInstagramPost(
        postUrl,
        `Instagram ${contentType} by ${username}`,
        chrome.runtime.getURL("icon16.png"),
        description,
        contentType,
        username,
        hashtags
      );
    });

    // Add the button to the container
    buttonContainer.appendChild(saveButton);

    // Add the container to the body (completely outside the post)
    document.body.appendChild(buttonContainer);

    // Auto-hide the button after 5 seconds to reduce visual clutter
    setTimeout(() => {
      if (buttonContainer && buttonContainer.parentNode) {
        buttonContainer.style.opacity = "0.3";
        buttonContainer.style.transition = "opacity 0.3s ease";
      }
    }, 5000);

    // Remove the button when navigating away
    const removeButton = () => {
      if (buttonContainer && buttonContainer.parentNode) {
        buttonContainer.remove();
      }
    };

    // Remove on URL change
    window.addEventListener("popstate", removeButton);
    window.addEventListener("beforeunload", removeButton);

    // Log successful button addition
    console.log(
      "[Instagram] Added floating save button (non-interfering):",
      postUrl
    );
  } catch (error) {
    console.error("[Instagram] Error adding save button to post:", error);
  }
}

/**
 * Adds a save button to the Instagram Reels view
 */
function addSaveButtonToReelsView(controlBar, reelUrl) {
  try {
    // Check if button already exists
    const existingButton = document.querySelector(
      ".linknest-save-button-reels"
    );
    if (existingButton) return;

    // Create the save button
    const saveButton = window.createCollectorSaveButton();
    saveButton.classList.add("linknest-save-button-reels");

    // Position it completely outside the video area to avoid interference
    saveButton.style.cssText = `
      position: fixed;
      top: 50%;
      right: 20px;
      transform: translateY(-50%);
      z-index: 2000;
      opacity: 0.8;
      background: rgba(0, 0, 0, 0.8);
      color: white;
      border: 1px solid rgba(255, 255, 255, 0.3);
      border-radius: 8px;
      padding: 8px 12px;
      font-size: 12px;
      backdrop-filter: blur(10px);
      pointer-events: auto;
    `;

    // Find username in reels view
    const usernameElement = document.querySelector(
      'div[role="dialog"] a[class*="notranslate"]'
    );
    const username = usernameElement?.textContent || "";

    // Get description
    const descriptionElement = document.querySelector(
      'div[role="dialog"] h1 + div, div[role="dialog"] div[dir="auto"] > span'
    );
    const description = descriptionElement?.textContent || "";

    // Extract hashtags
    const hashtagRegex = /#[\\w]+/g;
    const hashtags = description.match(hashtagRegex) || [];

    // Add click handler WITHOUT stopPropagation
    saveButton.addEventListener("click", (e) => {
      e.preventDefault();
      saveInstagramPost(
        reelUrl,
        `Instagram reel by ${username}`,
        chrome.runtime.getURL("icon16.png"),
        description,
        "video",
        username,
        hashtags
      );
    });

    // Add the button directly to body to avoid any interference
    document.body.appendChild(saveButton);

    // Auto-hide after a few seconds
    setTimeout(() => {
      if (saveButton && saveButton.parentNode) {
        saveButton.style.opacity = "0.3";
        saveButton.style.transition = "opacity 0.3s ease";
      }
    }, 5000);

    console.log("[Instagram] Added non-interfering reels save button");
  } catch (error) {
    console.error("[Instagram] Error adding save button to reels view:", error);
  }
}

/**
 * Gets the current Instagram post info from the page
 */
function getCurrentInstagramPostInfo() {
  // Get canonical URL if available
  const canonicalLink = document.querySelector('link[rel="canonical"]');
  const url = canonicalLink?.getAttribute("href") || window.location.href;

  // Try to get username
  let username = "Instagram User";
  const usernameElement = document.querySelector(
    'header h2, header a[role="link"], div.x1i10hfl'
  );
  if (usernameElement?.textContent) {
    username = usernameElement.textContent.trim().replace("@", "");
  }

  // Determine if this is a reel or post
  const isReel = url.includes("/reel/");
  const contentType = isReel ? "video" : "photo";

  // Try to get description
  const descriptionElement = document.querySelector(
    'h1, div[role="button"] > span, div[dir="auto"] > span, div._a9zs span'
  );
  const description = descriptionElement?.textContent || "";

  // Extract hashtags
  const hashtagRegex = /#[\\w]+/g;
  const hashtags = description.match(hashtagRegex) || [];

  return {
    url,
    title: `Instagram ${contentType} by ${username}`,
    username,
    description,
    contentType,
    hashtags,
  };
}

/**
 * Saves the current Instagram post
 */
function saveCurrentInstagramPost() {
  const postInfo = getCurrentInstagramPostInfo();

  saveInstagramPost(
    postInfo.url,
    postInfo.title,
    chrome.runtime.getURL("icon16.png"),
    postInfo.description,
    postInfo.contentType,
    postInfo.username,
    postInfo.hashtags
  );
}

/**
 * Saves an Instagram post to LinkNest
 */
function saveInstagramPost(
  url,
  title,
  favicon,
  description = "",
  contentType = "photo",
  username = "",
  hashtags = []
) {
  console.log("[Instagram] Saving post:", url, title);

  // Send message to background script to save the post
  chrome.runtime.sendMessage(
    {
      action: "saveLink",
      tab: {
        url,
        title,
        favIconUrl: favicon,
        description,
        contentType,
        username,
        tags: hashtags,
        source: "instagram",
      },
    },
    (response) => {
      console.log("[Instagram] Save response:", response);
    }
  );
}
