/**
 * LinkNest screenshot handler
 * Handles the screenshot button UI and interactions with the extension
 */

// Initialize screenshot features in the content script
window.initScreenshotFeatures = function () {
  console.log("[screenshotHandler.js] Initializing screenshot features");

  // Create a floating screenshot button using the proper implementation
  createScreenshotButton();
};

/**
 * Creates a floating screenshot button that uses the proper screenshot implementation
 */
function createScreenshotButton() {
  console.log("[screenshotHandler.js] Creating screenshot button");

  try {
    // Create button container with proper namespacing
    const container = document.createElement("div");
    container.id = "linknest-container"; // Root container with CSS reset
    container.setAttribute("data-linknest-element", "container");
    container.style.cssText = `
      position: fixed;
      bottom: 24px;
      right: 24px;
      z-index: 999999;
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 12px;
    `;

    // Create the button with proper data attributes
    const button = document.createElement("button");
    button.setAttribute("data-linknest-element", "screenshot-button");
    button.style.cssText = `
      display: flex;
      align-items: center;
      justify-content: center;
      background-color: #2563eb;
      color: white;
      width: 48px;
      height: 48px;
      border-radius: 50%;
      border: none;
      box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
      cursor: pointer;
      transition: transform 0.2s, background-color 0.2s;
    `;
    button.innerHTML =
      '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"></path><circle cx="12" cy="13" r="3"></circle></svg>';

    // Button hover effect
    button.onmouseenter = () => {
      button.style.transform = "scale(1.05)";
      button.style.backgroundColor = "#1d4ed8";
    };
    button.onmouseleave = () => {
      button.style.transform = "scale(1)";
      button.style.backgroundColor = "#2563eb";
    };

    // Add styles with scoped class names to prevent leaking
    const style = document.createElement("style");
    style.textContent = `
      /* Ensure our animations and styles are scoped with unique names */
      @keyframes linknest-spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
      }
      @keyframes linknest-fadeIn {
        from { opacity: 0; transform: translateY(10px); }
        to { opacity: 1; transform: translateY(0); }
      }
      @keyframes linknest-fadeOut {
        from { opacity: 1; transform: translateY(0); }
        to { opacity: 0; transform: translateY(-10px); }
      }
      
      /* Scoped element styles */
      [data-linknest-element="spinner"] {
        border: 2px solid rgba(255, 255, 255, 0.3);
        border-top: 2px solid white;
        border-radius: 50%;
        width: 20px;
        height: 20px;
        animation: linknest-spin 1s linear infinite;
      }
      [data-linknest-element="toast"] {
        padding: 8px 16px;
        border-radius: 8px;
        color: white;
        font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 14px;
        margin-bottom: 10px;
        box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
        display: flex;
        align-items: center;
        animation: linknest-fadeIn 0.3s, linknest-fadeOut 0.3s 1.7s;
        opacity: 0;
        animation-fill-mode: forwards;
      }
      
      /* Legacy class support */
      .linknest-spinner {
        border: 2px solid rgba(255, 255, 255, 0.3);
        border-top: 2px solid white;
        border-radius: 50%;
        width: 20px;
        height: 20px;
        animation: linknest-spin 1s linear infinite;
      }
      .linknest-toast {
        padding: 8px 16px;
        border-radius: 8px;
        color: white;
        font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 14px;
        margin-bottom: 10px;
        box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
        display: flex;
        align-items: center;
        animation: linknest-fadeIn 0.3s, linknest-fadeOut 0.3s 1.7s;
        opacity: 0;
        animation-fill-mode: forwards;
      }
    `;
    document.head.appendChild(style);

    // Capture event
    button.onclick = () => {
      captureVisibleAreaScreenshot(button, container);
    };

    // Add to page
    container.appendChild(button);
    document.body.appendChild(container);

    console.log("[screenshotHandler.js] Screenshot button added successfully");
    return container;
  } catch (error) {
    console.error(
      "[screenshotHandler.js] Error creating screenshot button:",
      error
    );
    return null;
  }
}

/**
 * Captures a screenshot of the visible area and sends it to the background script
 */
function captureVisibleAreaScreenshot(button, container) {
  // Show capturing state
  button.disabled = true;
  button.style.backgroundColor = "#4b5563";

  // Create spinner with proper data attribute
  const spinner = document.createElement("div");
  spinner.setAttribute("data-linknest-element", "spinner");
  spinner.className = "linknest-spinner"; // Keep for backward compatibility
  button.innerHTML = "";
  button.appendChild(spinner);

  // Current tab info to pass to background
  const currentTab = {
    url: window.location.href,
    title: document.title,
    favIconUrl: getFavicon(),
  };

  // Send message to background script to take screenshot
  chrome.runtime.sendMessage(
    {
      action: "takeScreenshot",
      options: {
        visibleAreaOnly: true,
        quality: 90,
      },
    },
    (response) => {
      setTimeout(() => {
        // Reset button state
        button.disabled = false;
        button.style.backgroundColor = "#2563eb";
        button.innerHTML =
          '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"></path><circle cx="12" cy="13" r="3"></circle></svg>';

        // Show toast message
        showToast(container, response && response.success);
      }, 1000);
    }
  );
}

/**
 * Get the website's favicon
 */
function getFavicon() {
  // Try to get the favicon from link tags
  const linkIcon = document.querySelector(
    'link[rel="icon"], link[rel="shortcut icon"]'
  );
  if (linkIcon) {
    return linkIcon.href;
  }

  // Default favicon location
  return `${window.location.origin}/favicon.ico`;
}

/**
 * Show a toast notification
 */
function showToast(container, success) {
  const toast = document.createElement("div");
  // Use data attributes for proper CSS isolation
  toast.setAttribute("data-linknest-element", "toast");
  toast.className = `linknest-toast linknest-toast-${
    success ? "success" : "error"
  }`; // Keep class for backward compatibility

  if (success) {
    toast.innerHTML = `
      <span style="margin-right: 8px;">
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="20 6 9 17 4 12"></polyline>
        </svg>
      </span>
      Screenshot saved to LinkNest!
    `;
    toast.style.backgroundColor = "#4CAF50";
  } else {
    toast.innerHTML = `
      <span style="margin-right: 8px;">
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <line x1="18" y1="6" x2="6" y2="18"></line>
          <line x1="6" y1="6" x2="18" y2="18"></line>
        </svg>
      </span>
      Failed to save screenshot
    `;
    toast.style.backgroundColor = "#f44336";
  }

  container.insertBefore(toast, container.firstChild);

  // Remove after animation completes
  setTimeout(() => {
    toast.remove();
  }, 2000);
}

console.log("[screenshotHandler.js] Screenshot handler loaded successfully");
