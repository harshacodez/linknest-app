/**
 * Button style constants
 */
const BUTTON_STYLES = {
  container: `
    display: flex;
    align-items: center;
    justify-content: center;
    background: linear-gradient(to right, rgba(74, 118, 221, 0.95), rgba(35, 88, 213, 0.95));
    color: white;
    border-radius: 12px;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    font-size: 14px;
    margin: 8px 0;
    padding: 8px 12px;
    cursor: pointer;
    transition: all 0.2s ease;
    box-shadow: 0 2px 5px rgba(0, 0, 0, 0.2);
    position: relative;
    z-index: 9999;
    border: 1px solid rgba(255, 255, 255, 0.2);
    font-weight: 500;
    pointer-events: auto;
  `,
  innerContainer: `
    display: flex;
    align-items: center;
    gap: 6px;
  `,
  iconContainer: `
    display: flex;
    align-items: center;
    justify-content: center;
    width: 20px;
    height: 20px;
    border-radius: 6px;
    background-color: rgba(255, 255, 255, 0.2);
  `,
};

// Get access to the shadow DOM container
let shadowDOM = null;

/**
 * Initialize the save button functionality with Shadow DOM
 * Exposed as global method for content scripts to call
 */
window.initSaveButtonWithShadowDOM = function (shadowContainer) {
  shadowDOM = shadowContainer;
};

/**
 * Creates a styled save button for use in content scripts
 * @returns {HTMLDivElement} The styled button element
 */
window.createCollectorSaveButton = function () {
  // If we have access to the shadow DOM, create the button there
  if (shadowDOM) {
    return createButtonInShadowDOM();
  }

  // Fallback to the old approach with inline styles (should no longer be used)
  const button = createButtonWithInlineStyles();
  return button;
};

/**
 * Creates a save button in the shadow DOM for complete style isolation
 */
function createButtonInShadowDOM() {
  // Create button element
  const button = document.createElement("div");
  button.style.cssText = BUTTON_STYLES.container;

  // Create inner container
  const innerContainer = document.createElement("div");
  innerContainer.style.cssText = BUTTON_STYLES.innerContainer;

  // Add logo/icon
  const iconContainer = document.createElement("div");
  iconContainer.style.cssText = BUTTON_STYLES.iconContainer;

  // Add bookmark icon
  const bookmarkIcon = document.createElementNS(
    "http://www.w3.org/2000/svg",
    "svg"
  );
  bookmarkIcon.setAttribute("width", "14");
  bookmarkIcon.setAttribute("height", "14");
  bookmarkIcon.setAttribute("viewBox", "0 0 24 24");
  bookmarkIcon.setAttribute("fill", "none");
  bookmarkIcon.setAttribute("stroke", "currentColor");
  bookmarkIcon.setAttribute("stroke-width", "2");
  bookmarkIcon.setAttribute("stroke-linecap", "round");
  bookmarkIcon.setAttribute("stroke-linejoin", "round");

  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", "M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z");
  bookmarkIcon.appendChild(path);
  iconContainer.appendChild(bookmarkIcon);

  // Add text
  const textSpan = document.createElement("span");
  textSpan.textContent = "Save to LinkNest";
  textSpan.style.fontWeight = "500";

  // Assemble the button
  innerContainer.appendChild(iconContainer);
  innerContainer.appendChild(textSpan);
  button.appendChild(innerContainer);

  // Add hover effects with passive event listeners for better performance
  button.addEventListener(
    "mouseenter",
    () => {
      button.style.transform = "scale(1.05)";
      button.style.boxShadow = "0 3px 10px rgba(0, 0, 0, 0.25)";
      button.style.background =
        "linear-gradient(to right, rgba(74, 118, 221, 1), rgba(35, 88, 213, 1))";
    },
    { passive: true }
  );

  button.addEventListener(
    "mouseleave",
    () => {
      button.style.transform = "scale(1)";
      button.style.boxShadow = "0 2px 5px rgba(0, 0, 0, 0.2)";
      button.style.background =
        "linear-gradient(to right, rgba(74, 118, 221, 0.95), rgba(35, 88, 213, 0.95))";
    },
    { passive: true }
  );

  // Add click effect
  button.addEventListener(
    "mousedown",
    () => {
      button.style.transform = "scale(0.98)";
      button.style.boxShadow = "0 1px 3px rgba(0, 0, 0, 0.2)";
    },
    { passive: true }
  );

  button.addEventListener(
    "mouseup",
    () => {
      button.style.transform = "scale(1.05)";
      button.style.boxShadow = "0 3px 10px rgba(0, 0, 0, 0.25)";
    },
    { passive: true }
  );

  return button;
}

/**
 * Legacy method for creating a save button with inline styles
 * This is kept for backward compatibility but should be phased out
 */
function createButtonWithInlineStyles() {
  console.warn(
    "[LinkNest] Using legacy button creation method. Update to shadow DOM approach."
  );

  // Create the button with all styles inline
  const button = document.createElement("div");
  button.style.cssText = BUTTON_STYLES.container;

  // Create inner container
  const innerContainer = document.createElement("div");
  innerContainer.style.cssText = BUTTON_STYLES.innerContainer;

  // Add logo/icon
  const iconContainer = document.createElement("div");
  iconContainer.style.cssText = BUTTON_STYLES.iconContainer;

  // Add bookmark icon
  const bookmarkIcon = document.createElementNS(
    "http://www.w3.org/2000/svg",
    "svg"
  );
  bookmarkIcon.setAttribute("width", "14");
  bookmarkIcon.setAttribute("height", "14");
  bookmarkIcon.setAttribute("viewBox", "0 0 24 24");
  bookmarkIcon.setAttribute("fill", "none");
  bookmarkIcon.setAttribute("stroke", "currentColor");
  bookmarkIcon.setAttribute("stroke-width", "2");
  bookmarkIcon.setAttribute("stroke-linecap", "round");
  bookmarkIcon.setAttribute("stroke-linejoin", "round");

  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", "M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z");
  bookmarkIcon.appendChild(path);
  iconContainer.appendChild(bookmarkIcon);

  // Add text
  const textSpan = document.createElement("span");
  textSpan.textContent = "Save to LinkNest";
  textSpan.style.fontWeight = "500";

  // Assemble the button
  innerContainer.appendChild(iconContainer);
  innerContainer.appendChild(textSpan);
  button.appendChild(innerContainer);

  // Add hover effects with passive event listeners for better performance
  button.addEventListener(
    "mouseenter",
    () => {
      button.style.transform = "scale(1.05)";
      button.style.boxShadow = "0 3px 10px rgba(0, 0, 0, 0.25)";
      button.style.background =
        "linear-gradient(to right, rgba(74, 118, 221, 1), rgba(35, 88, 213, 1))";
    },
    { passive: true }
  );

  button.addEventListener(
    "mouseleave",
    () => {
      button.style.transform = "scale(1)";
      button.style.boxShadow = "0 2px 5px rgba(0, 0, 0, 0.2)";
      button.style.background =
        "linear-gradient(to right, rgba(74, 118, 221, 0.95), rgba(35, 88, 213, 0.95))";
    },
    { passive: true }
  );

  // Add click effect
  button.addEventListener(
    "mousedown",
    () => {
      button.style.transform = "scale(0.98)";
      button.style.boxShadow = "0 1px 3px rgba(0, 0, 0, 0.2)";
    },
    { passive: true }
  );

  button.addEventListener(
    "mouseup",
    () => {
      button.style.transform = "scale(1.05)";
      button.style.boxShadow = "0 3px 10px rgba(0, 0, 0, 0.25)";
    },
    { passive: true }
  );

  return button;
}
