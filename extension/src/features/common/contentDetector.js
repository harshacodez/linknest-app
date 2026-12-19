/**
 * LinkNest Content Detector
 * This file contains utility functions to detect social media content and manage save buttons
 */

/**
 * Detects the current platform based on hostname
 */
export function detectPlatform(hostname) {
  hostname = hostname.toLowerCase();

  if (hostname.includes("twitter.com") || hostname.includes("x.com")) {
    return "twitter";
  } else if (
    hostname.includes("youtube.com") ||
    hostname.includes("youtu.be")
  ) {
    return "youtube";
  } else if (hostname.includes("instagram.com")) {
    return "instagram";
  }

  return "unknown";
}

/**
 * Creates a MutationObserver with debounce functionality
 */
export function createDebouncedObserver(callback, debounceTime = 250) {
  let timer = null;

  return new MutationObserver(() => {
    if (timer) {
      clearTimeout(timer);
    }

    timer = window.setTimeout(() => {
      callback();
    }, debounceTime);
  });
}

/**
 * Creates a styled save button that matches the platform's UI
 */
export function createSaveButton(
  platform,
  clickHandler,
  additionalClasses = ""
) {
  // Create button container
  const buttonContainer = document.createElement("div");
  buttonContainer.className = `linknest-save-btn-container ${platform} ${additionalClasses}`;
  buttonContainer.style.display = "inline-flex";
  buttonContainer.style.alignItems = "center";
  buttonContainer.style.justifyContent = "center";

  // Create the button
  const button = document.createElement("button");
  button.className = `linknest-save-btn ${platform}`;
  button.type = "button";
  button.setAttribute("aria-label", "Save to LinkNest");

  // Style the button to be platform-specific and non-intrusive
  applyPlatformStyles(button, platform);

  // Create icon
  const icon = document.createElement("span");
  icon.className = "linknest-save-icon";
  icon.innerHTML = createBookmarkIcon();

  button.appendChild(icon);
  buttonContainer.appendChild(button);

  // Add click handler
  button.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    clickHandler();

    // Add saved visual feedback
    button.classList.add("saved");

    // Reset state after animation
    setTimeout(() => {
      button.classList.remove("saved");
    }, 2000);
  });

  return buttonContainer;
}

/**
 * Apply platform-specific styles to make buttons blend in
 */
function applyPlatformStyles(button, platform) {
  // Reset styles for clean slate
  button.style.margin = "0";
  button.style.padding = "0";
  button.style.background = "none";
  button.style.border = "none";
  button.style.cursor = "pointer";
  button.style.transition = "all 0.2s ease";

  // Add platform-specific styling
  switch (platform) {
    case "twitter":
      button.style.width = "34px";
      button.style.height = "34px";
      button.style.borderRadius = "50%";
      button.style.display = "flex";
      button.style.alignItems = "center";
      button.style.justifyContent = "center";
      break;

    case "youtube":
      button.style.width = "36px";
      button.style.height = "36px";
      button.style.borderRadius = "50%";
      button.style.display = "flex";
      button.style.alignItems = "center";
      button.style.justifyContent = "center";
      break;

    case "instagram":
      button.style.width = "30px";
      button.style.height = "30px";
      button.style.display = "flex";
      button.style.alignItems = "center";
      button.style.justifyContent = "center";
      break;

    default:
      // Generic styling for unknown platforms
      button.style.padding = "6px";
      button.style.display = "flex";
      button.style.alignItems = "center";
      button.style.justifyContent = "center";
      break;
  }

  // Add hover effect
  button.addEventListener("mouseenter", () => {
    button.style.transform = "scale(1.1)";
    button.style.opacity = "1";
  });

  button.addEventListener("mouseleave", () => {
    button.style.transform = "scale(1)";
    button.style.opacity = "0.9";
  });
}

/**
 * Creates SVG bookmark icon for the save button
 */
function createBookmarkIcon() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path>
  </svg>`;
}

/**
 * Creates a checkmark icon for success feedback
 */
export function createCheckmarkIcon() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <polyline points="20 6 9 17 4 12"></polyline>
  </svg>`;
}

/**
 * Saves content to LinkNest
 */
export function saveContent(metadata) {
  console.log(`[LinkNest] Saving ${metadata.platform} content:`, metadata);

  // Send message to background script to save the content
  chrome.runtime.sendMessage(
    {
      action: "saveLink",
      tab: {
        url: metadata.url,
        title: metadata.title,
        description: metadata.description || "",
        contentType: metadata.contentType || "link",
        username: metadata.username || "",
        tags: metadata.tags || [],
        source: metadata.platform,
      },
    },
    (response) => {
      console.log(`[LinkNest] Save response:`, response);
    }
  );
}
