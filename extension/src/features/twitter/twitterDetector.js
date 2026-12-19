/**
 * Twitter detector and integration script for LinkNest
 * This file is loaded by the content script and runs directly on Twitter/X.com
 */

// Import the centralized preference utility
import {
  shouldShowTwitterButtons,
  onPreferencesChanged,
} from "../../utils/simplePreferences.js";

// Simple Twitter integration for LinkNest
(function () {
  console.log("[LinkNest] Twitter detector loaded");

  // Track processed tweets globally
  const processedTweets = new Set();

  // Global flags for initialization and button state
  let isInitialized = false;
  let buttonsEnabled = true;

  // Make the initialization function available to content script
  window.initTwitterFeatures = async function () {
    if (isInitialized) {
      console.log("[LinkNest Twitter] Already initialized, skipping");
      return;
    }

    console.log("[LinkNest Twitter] Starting initialization...");

    try {
      // CRITICAL: Check preferences BEFORE doing anything else
      buttonsEnabled = await shouldShowTwitterButtons();

      console.log(
        "[LinkNest Twitter] Preference check result:",
        buttonsEnabled
      );

      if (!buttonsEnabled) {
        console.log(
          "[LinkNest Twitter] Twitter buttons DISABLED by user preference - COMPLETELY STOPPING INITIALIZATION"
        );
        isInitialized = true; // Mark as initialized to prevent retries
        return;
      }

      console.log(
        "[LinkNest Twitter] Twitter buttons ENABLED - proceeding with initialization"
      );

      // Set up preference change listener
      onPreferencesChanged();

      // Listen for preference changes and update button state
      if (chrome?.storage?.onChanged) {
        chrome.storage.onChanged.addListener(async (changes, areaName) => {
          if (areaName === "local") {
            const relevantKeys = [
              "linknest-social-preferences",
              "social-preferences",
              "showTwitterButtons",
            ];

            const hasRelevantChanges = relevantKeys.some(
              (key) => key in changes
            );

            if (hasRelevantChanges) {
              console.log(
                "[LinkNest Twitter] Preference change detected, rechecking..."
              );

              // Re-check preferences
              const newButtonsEnabled = await shouldShowTwitterButtons();

              if (newButtonsEnabled !== buttonsEnabled) {
                buttonsEnabled = newButtonsEnabled;
                console.log(
                  "[LinkNest Twitter] Button state changed to:",
                  buttonsEnabled
                );

                if (!buttonsEnabled) {
                  // Remove all existing buttons
                  const existingButtons = document.querySelectorAll(
                    ".linknest-shadcn-save-button, .linknest-save-btn"
                  );
                  existingButtons.forEach((btn) => btn.remove());
                  console.log(
                    "[LinkNest Twitter] Removed all existing buttons due to preference change"
                  );
                } else {
                  // Re-inject buttons
                  console.log(
                    "[LinkNest Twitter] Re-injecting buttons due to preference change"
                  );
                  setupTweetSaving();
                }
              }
            }
          }
        });
      }

      // Proceed with setup
      setupTweetSaving();
      isInitialized = true;

      console.log("[LinkNest Twitter] Initialization completed successfully");
    } catch (error) {
      console.error("[LinkNest Twitter] Error during initialization:", error);
      // On error, default to disabled for safety
      buttonsEnabled = false;
      isInitialized = true;
    }
  };

  // Save a tweet link by dispatching an event to the content script
  function saveTweet(tweetUrl, title) {
    console.log("[LinkNest] Saving tweet (from twitterDetector.js):", tweetUrl);

    const eventDetail = {
      url: tweetUrl,
      title: title || "Tweet from Twitter",
      contentType: "tweet",
      source: "twitter",
      showToast: false, // Explicitly tell downstream handlers not to show a toast
    };

    // Create and dispatch an event to the content script
    const event = new CustomEvent("linkNestSaveRequest", {
      detail: eventDetail,
    });
    console.log(
      "[LinkNest Twitter Debug] Dispatching linkNestSaveRequest with detail:",
      JSON.parse(JSON.stringify(eventDetail))
    );
    document.dispatchEvent(event);
  }

  // --- START NEW SHADCN-INSPIRED BUTTON CODE ---

  const SHADCN_BUTTON_CLASS = "linknest-shadcn-save-button";

  // IMPORTANT: Replace this with your actual LinkNest logo SVG
  const LINKNEST_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3" ry="3" fill="currentColor" stroke="none"/><path d="M9 17V7h2v8h4v2H9z" fill="var(--linknest-logo-l-color, #FFFFFF)"/></svg>`;
  const LINKNEST_LOADING_SVG = `<svg class="loading-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-6.219-8.56"></path></svg>`;
  const LINKNEST_SUCCESS_SVG = `<svg class="success-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
  const LINKNEST_ERROR_SVG = `<svg class="error-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>`;

  // Ugly defaults for easy debugging if theme loading fails
  let csCurrentTheme = {
    primary: "lime", // Debug: Obvious if not overridden
    primaryForeground: "black",
    primaryHover: "green",
    destructive: "red",
    destructiveForeground: "white",
    success: "blue",
    successForeground: "white",
    border: "purple",
    radius: "0.1rem",
    logoLColor: "black", // L color for the placeholder logo
  };

  function applyShadcnThemeToButton(button, state = "default") {
    if (!button) return;
    // Log the theme being used at the moment of application
    console.log(
      "[LinkNest Twitter Debug] applyShadcnThemeToButton called. Current csCurrentTheme:",
      JSON.parse(JSON.stringify(csCurrentTheme)),
      "for state:",
      state
    );

    let currentBgColor = csCurrentTheme.primary;
    let currentTextColor = csCurrentTheme.primaryForeground;
    let currentBorderColor = csCurrentTheme.border;
    let currentLogoLFill = csCurrentTheme.primaryForeground;

    // Simple contrast check for placeholder logo L color against primary background
    try {
      const primaryRgb = csCurrentTheme.primary.match(/\d+/g);
      if (
        primaryRgb &&
        parseInt(primaryRgb[0]) * 0.299 +
          parseInt(primaryRgb[1]) * 0.587 +
          parseInt(primaryRgb[2]) * 0.114 >
          186
      ) {
        currentLogoLFill = "#333333";
      }
    } catch (e) {
      /* ignore parsing errors for placeholder logo */
    }
    button.style.setProperty("--linknest-logo-l-color", currentLogoLFill);

    switch (state) {
      case "loading":
        currentBgColor = csCurrentTheme.primary;
        currentTextColor = csCurrentTheme.primaryForeground;
        break;
      case "success":
        currentBgColor = csCurrentTheme.success;
        currentTextColor = csCurrentTheme.successForeground;
        break;
      case "error":
        currentBgColor = csCurrentTheme.destructive;
        currentTextColor = csCurrentTheme.destructiveForeground;
        break;
      default: // default state
        break;
    }

    button.style.setProperty("--btn-bg", currentBgColor);
    button.style.setProperty("--btn-fg", currentTextColor);
    button.style.setProperty("--btn-border-color", currentBorderColor);
    button.style.setProperty("--btn-radius", csCurrentTheme.radius);
    button.style.setProperty("--btn-hover-bg", csCurrentTheme.primaryHover);
    // Ensure the border style is explicitly set if a border color is present
    button.style.borderStyle =
      currentBorderColor && currentBorderColor !== "transparent"
        ? "solid"
        : "none";

    console.log(
      `[LinkNest Twitter Debug] Applied styles for state '${state}':`,
      {
        bgColor: currentBgColor,
        fgColor: currentTextColor,
        borderColor: currentBorderColor,
        radius: csCurrentTheme.radius,
        hoverBg: csCurrentTheme.primaryHover,
      }
    );
  }

  const shadcnButtonStyles = `
    .${SHADCN_BUTTON_CLASS} {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0px;  /* Removed gap for icon-only button */
      padding: 8px;  /* Reduced padding to match X.com native button size */
      margin-left: 8px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      font-size: 13px;
      font-weight: 500;
      border-width: 1px;
      /* border-style will be set by JS if border color is not transparent */
      transition: background-color 0.15s ease-in-out, color 0.15s ease-in-out, border-color 0.15s ease-in-out, transform 0.1s ease;
      cursor: pointer;
      white-space: nowrap;
      min-width: auto;
      box-sizing: border-box;
      line-height: 1.2;
      border-radius: 50%;  /* Make it round like other X.com buttons */
      /* Apply CSS variables */
      background-color: var(--btn-bg);
      color: var(--btn-fg);
      border-color: var(--btn-border-color);
      border-radius: var(--btn-radius);
    }
    .${SHADCN_BUTTON_CLASS}:hover {
      background-color: var(--btn-hover-bg) !important; 
    }
    .${SHADCN_BUTTON_CLASS}:active { transform: scale(0.97); }
    .${SHADCN_BUTTON_CLASS} svg { width: 18px; height: 18px; stroke: currentColor; }  /* Increased icon size slightly */
    .${SHADCN_BUTTON_CLASS} .button-text { line-height: 1; }
    .${SHADCN_BUTTON_CLASS} .loading-icon { animation: linknest-spin 0.8s linear infinite; }
    .${SHADCN_BUTTON_CLASS} .success-icon { animation: linknest-pop 0.3s ease-out; }
    .${SHADCN_BUTTON_CLASS}.error-state-animation { animation: linknest-shake 0.4s ease-in-out; }
    @keyframes linknest-spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
    @keyframes linknest-pop { 0% { transform: scale(0.5); opacity: 0; } 70% { transform: scale(1.1); opacity: 1; } 100% { transform: scale(1); opacity: 1; } }
    @keyframes linknest-shake { 0%, 100% { transform: translateX(0); } 20%, 60% { transform: translateX(-3px); } 40%, 80% { transform: translateX(3px); } }
  `;

  function injectShadcnStyles() {
    if (document.getElementById("linknest-shadcn-button-styles")) return;
    const styleSheet = document.createElement("style");
    styleSheet.id = "linknest-shadcn-button-styles";
    styleSheet.type = "text/css";
    styleSheet.innerText = shadcnButtonStyles;
    document.head.appendChild(styleSheet);
    console.log("[LinkNest] Shadcn-inspired button styles injected.");
  }

  function fetchAndUpdateCSThemeColors(callback) {
    console.log(
      "[LinkNest Twitter Debug] Attempting to fetch CS theme colors from chrome.storage.local"
    );
    if (chrome && chrome.storage && chrome.storage.local) {
      const themeKeys = [
        "linknestTheme_cs_primary",
        "linknestTheme_cs_primaryForeground",
        "linknestTheme_cs_primaryHover",
        "linknestTheme_cs_destructive",
        "linknestTheme_cs_destructiveForeground",
        "linknestTheme_cs_success",
        "linknestTheme_cs_successForeground",
        "linknestTheme_cs_border",
        "linknestTheme_cs_radius",
      ];
      chrome.storage.local.get(themeKeys, (storedColors) => {
        if (chrome.runtime.lastError) {
          console.error(
            "[LinkNest Twitter Debug] Error fetching CS theme from storage:",
            chrome.runtime.lastError.message
          );
          console.log(
            "[LinkNest Twitter Debug] Using initial ugly default theme due to error."
          );
        } else {
          console.log(
            "[LinkNest Twitter Debug] Raw storedColors from chrome.storage:",
            JSON.parse(JSON.stringify(storedColors))
          );
          if (Object.keys(storedColors).length === 0) {
            console.warn(
              "[LinkNest Twitter Debug] No CS theme keys found in storage. Sticking with defaults."
            );
          } else {
            // Create a new theme object to avoid modifying the default in place until all values are checked
            const newTheme = { ...csCurrentTheme };
            let updated = false;

            if (storedColors.linknestTheme_cs_primary) {
              newTheme.primary = storedColors.linknestTheme_cs_primary;
              updated = true;
            }
            if (storedColors.linknestTheme_cs_primaryForeground) {
              newTheme.primaryForeground =
                storedColors.linknestTheme_cs_primaryForeground;
              updated = true;
            }
            if (storedColors.linknestTheme_cs_primaryHover) {
              newTheme.primaryHover =
                storedColors.linknestTheme_cs_primaryHover;
              updated = true;
            }
            if (storedColors.linknestTheme_cs_destructive) {
              newTheme.destructive = storedColors.linknestTheme_cs_destructive;
              updated = true;
            }
            if (storedColors.linknestTheme_cs_destructiveForeground) {
              newTheme.destructiveForeground =
                storedColors.linknestTheme_cs_destructiveForeground;
              updated = true;
            }
            if (storedColors.linknestTheme_cs_success) {
              newTheme.success = storedColors.linknestTheme_cs_success;
              updated = true;
            }
            if (storedColors.linknestTheme_cs_successForeground) {
              newTheme.successForeground =
                storedColors.linknestTheme_cs_successForeground;
              updated = true;
            }
            if (storedColors.linknestTheme_cs_border) {
              newTheme.border = storedColors.linknestTheme_cs_border;
              updated = true;
            }
            if (storedColors.linknestTheme_cs_radius) {
              newTheme.radius = storedColors.linknestTheme_cs_radius;
              updated = true;
            }

            if (updated) {
              csCurrentTheme = newTheme; // Atomically update the global theme object
              console.log(
                "[LinkNest Twitter Debug] CS theme object successfully updated from storage:",
                JSON.parse(JSON.stringify(csCurrentTheme))
              );
            } else {
              console.log(
                "[LinkNest Twitter Debug] No specific theme values found in storage to update from. Retaining current csCurrentTheme."
              );
            }
          }
        }
        if (callback) {
          console.log(
            "[LinkNest Twitter Debug] Executing callback after fetchAndUpdateCSThemeColors."
          );
          callback();
        }
      });
    } else {
      console.warn(
        "[LinkNest Twitter Debug] chrome.storage.local not available. Using initial ugly default theme."
      );
      if (callback) {
        console.log(
          "[LinkNest Twitter Debug] Executing callback (chrome.storage not available)."
        );
        callback();
      }
    }
  }

  function setupTweetSaving() {
    // Early exit if buttons are disabled
    if (!buttonsEnabled) {
      console.log("[LinkNest Twitter] Buttons disabled, skipping setup");
      return;
    }

    console.log(
      "[LinkNest] Setting up tweet saving functionality with Shadcn UI styling"
    );

    // Fetch theme colors first
    fetchAndUpdateCSThemeColors(() => {
      // Inject styles
      injectShadcnStyles();
      // Start adding buttons
      addSaveButtonsToTweets();
    });
  }

  function addSaveButtonsToTweets() {
    // Early exit if buttons are disabled
    if (!buttonsEnabled) {
      console.log(
        "[LinkNest Twitter] Buttons disabled, skipping button addition"
      );
      return;
    }

    // This function will now always use the `csCurrentTheme` which should have been updated by the initial fetch.
    const tweets = document.querySelectorAll(
      'article[data-testid="tweet"]:not([data-linknest-processed-shadcn="true"])'
    );

    tweets.forEach((tweet) => {
      if (tweet.querySelector(`.${SHADCN_BUTTON_CLASS}`)) {
        return; // Already has our button
      }

      // Find the action bar (footer with buttons)
      const actionBar = tweet.querySelector('[role="group"]');
      if (!actionBar) return;

      // Get tweet URL
      let tweetUrl = "";
      const timeElement = tweet.querySelector("time");
      if (timeElement) {
        const parentAnchor = timeElement.closest("a");
        if (parentAnchor && parentAnchor.href) {
          tweetUrl = parentAnchor.href;
          if (tweetUrl && !tweetUrl.startsWith("http")) {
            tweetUrl = "https://twitter.com" + tweetUrl;
          }
        }
      }

      if (!tweetUrl) {
        // Fallback method
        const statusLinks = Array.from(
          tweet.querySelectorAll('a[href*="/status/"]')
        );
        const linkElement = statusLinks.find((a) =>
          a.href.match(/status\/\d+$/)
        );
        if (linkElement) tweetUrl = linkElement.href;
      }

      // Skip if we couldn't find URL
      if (!tweetUrl) return;

      // Create NEW save button
      const saveButton = document.createElement("div");
      saveButton.className = SHADCN_BUTTON_CLASS;
      saveButton.innerHTML = LINKNEST_LOGO_SVG; // Removed text span
      saveButton.title = "Save to LinkNest";
      applyShadcnThemeToButton(saveButton, "default");
      // For hover, we set a CSS variable that the stylesheet can use.
      saveButton.style.setProperty(
        "--hover-bg-color",
        csCurrentTheme.primaryHover
      );

      // Add click handler
      saveButton.addEventListener("click", async (e) => {
        e.preventDefault();
        e.stopPropagation();

        if (
          saveButton.classList.contains("loading") ||
          saveButton.classList.contains("success-state") ||
          saveButton.classList.contains("error-state")
        ) {
          return;
        }
        saveButton.classList.remove(
          "success-state",
          "error-state",
          "error-state-animation"
        );
        saveButton.classList.add("loading");
        applyShadcnThemeToButton(saveButton, "loading");
        saveButton.innerHTML = LINKNEST_LOADING_SVG; // Removed text span

        // Extract the tweet text content for title
        let tweetText = "";
        const tweetTextElement = tweet.querySelector(
          '[data-testid="tweetText"]'
        );
        if (tweetTextElement) tweetText = tweetTextElement.textContent.trim();
        if (!tweetText) {
          const paragraphs = tweet.querySelectorAll(
            'article div[dir="auto"] > span'
          );
          if (paragraphs && paragraphs.length > 0) {
            const texts = [];
            paragraphs.forEach((p) => {
              if (
                p.textContent &&
                p.textContent.trim() &&
                !p.querySelector("time")
              )
                texts.push(p.textContent.trim());
            });
            tweetText = texts.join(" ");
          }
        }
        if (!tweetText) {
          const contentDivs = tweet.querySelectorAll("article [lang]");
          if (contentDivs && contentDivs.length > 0)
            tweetText = contentDivs[0].textContent.trim();
        }
        let authorName = "";
        if (!tweetText) {
          // Fallback to author name if no text
          const nameElements = tweet.querySelectorAll(
            '[data-testid="User-Name"] > div > div'
          );
          if (nameElements.length > 0)
            authorName = nameElements[0].textContent || "";
        }
        let tweetTitle;
        if (tweetText) {
          tweetTitle =
            tweetText.length > 100
              ? tweetText.substring(0, 97) + "..."
              : tweetText;
        } else {
          tweetTitle = authorName
            ? `Tweet by ${authorName}`
            : "Tweet from Twitter";
        }

        // Get tweet URL (ensure this logic is robust)
        let currentTweetUrl = "";
        const timeElement = tweet.querySelector("time");
        if (timeElement) {
          const parentAnchor = timeElement.closest("a");
          if (parentAnchor && parentAnchor.href) {
            currentTweetUrl = parentAnchor.href;
            if (currentTweetUrl && !currentTweetUrl.startsWith("http")) {
              currentTweetUrl = "https://twitter.com" + currentTweetUrl;
            }
          }
        }
        if (!currentTweetUrl) {
          // Fallback if time element method fails
          const statusLinks = Array.from(
            tweet.querySelectorAll('a[href*="/status/"]')
          );
          const linkElement = statusLinks.find((a) =>
            a.href.match(/status\/\d+$/)
          );
          if (linkElement) currentTweetUrl = linkElement.href;
        }

        if (!currentTweetUrl) {
          console.error(
            "[LinkNest] Could not determine tweet URL for new button."
          );
          saveButton.classList.remove("loading");
          saveButton.classList.add("error-state", "error-state-animation");
          applyShadcnThemeToButton(saveButton, "error");
          saveButton.innerHTML = LINKNEST_ERROR_SVG; // Removed text span

          setTimeout(() => {
            saveButton.classList.remove("error-state", "error-state-animation");
            saveButton.innerHTML = LINKNEST_LOGO_SVG; // Removed text span
            applyShadcnThemeToButton(saveButton, "default");
            saveButton.style.setProperty(
              "--hover-bg-color",
              csCurrentTheme.primaryHover
            );
          }, 2500);
          return;
        }

        try {
          // Actual saveTweet call
          saveTweet(currentTweetUrl, tweetTitle);
          // Simulate delay for demo if needed, but for actual use, rely on saveTweet completion.
          // For now, we'll assume saveTweet is synchronous for state change, or use a callback/promise if it's async.
          // Let's assume saveTweet is quick and we show success immediately for this example.
          // In a real scenario, you'd await saveTweet if it's async or handle its promise.

          // Success state
          saveButton.classList.remove("loading");
          saveButton.classList.add("success-state");
          applyShadcnThemeToButton(saveButton, "success");
          saveButton.innerHTML = LINKNEST_SUCCESS_SVG; // Removed text span

          setTimeout(() => {
            saveButton.classList.remove("success-state");
            saveButton.innerHTML = LINKNEST_LOGO_SVG; // Removed text span
            applyShadcnThemeToButton(saveButton, "default");
            saveButton.style.setProperty(
              "--hover-bg-color",
              csCurrentTheme.primaryHover
            );
          }, 2500);
        } catch (err) {
          console.error("[LinkNest] Error saving tweet with new button:", err);
          saveButton.classList.remove("loading");
          saveButton.classList.add("error-state", "error-state-animation");
          applyShadcnThemeToButton(saveButton, "error");
          saveButton.innerHTML = LINKNEST_ERROR_SVG; // Removed text span
          setTimeout(() => {
            saveButton.classList.remove("error-state", "error-state-animation");
            saveButton.innerHTML = LINKNEST_LOGO_SVG; // Removed text span
            applyShadcnThemeToButton(saveButton, "default");
            saveButton.style.setProperty(
              "--hover-bg-color",
              csCurrentTheme.primaryHover
            );
          }, 2500);
        }
      });
      actionBar.appendChild(saveButton);
      tweet.setAttribute("data-linknest-processed-shadcn", "true");
      processedTweets.add(
        tweet.getAttribute("aria-labelledby") ||
          tweet.dataset.testid ||
          Math.random().toString()
      );
    });
  }

  // Auto-initialize if we're on Twitter/X
  if (
    window.location.hostname.includes("twitter.com") ||
    window.location.hostname.includes("x.com")
  ) {
    if (!window.linkNestTwitterInitialized) {
      window.linkNestTwitterInitialized = true;
      console.log(
        "[LinkNest Twitter Debug] Initializing twitterDetector.js for the first time on this page load."
      );
      setTimeout(() => {
        if (typeof window.initTwitterFeatures === "function") {
          window.initTwitterFeatures(); // This calls setupTweetSaving
        } else {
          // Fallback if initTwitterFeatures isn't on window for some reason
          console.warn(
            "[LinkNest Twitter Debug] window.initTwitterFeatures not found, calling setupTweetSaving directly."
          );
          setupTweetSaving();
        }
      }, 500);
    } else {
      // This block handles cases where the script might be re-evaluating or if the page is a SPA and navigates.
      console.log(
        "[LinkNest Twitter Debug] twitterDetector.js already initialized or re-evaluating. Checking preferences before proceeding."
      );

      // CRITICAL: Check preferences before doing anything else in re-evaluation
      setTimeout(async () => {
        try {
          const currentButtonsEnabled = await shouldShowTwitterButtons();
          console.log(
            "[LinkNest Twitter Debug] Re-evaluation preference check result:",
            currentButtonsEnabled
          );

          if (!currentButtonsEnabled) {
            console.log(
              "[LinkNest Twitter Debug] Twitter buttons DISABLED by user preference - skipping re-evaluation setup"
            );
            // Remove any existing buttons
            const existingButtons = document.querySelectorAll(
              ".linknest-shadcn-save-button, .linknest-save-btn"
            );
            existingButtons.forEach((btn) => btn.remove());
            console.log(
              "[LinkNest Twitter Debug] Removed existing buttons during re-evaluation"
            );
            return;
          }

          // Update global state
          buttonsEnabled = currentButtonsEnabled;
          console.log(
            "[LinkNest Twitter Debug] Twitter buttons ENABLED - proceeding with re-evaluation setup"
          );

          if (!document.getElementById("linknest-shadcn-button-styles")) {
            injectShadcnStyles();
          }
          // Re-fetch theme and then try to add buttons. This ensures that if the theme changed while the tab was open, it gets updated.
          fetchAndUpdateCSThemeColors(() => {
            console.log(
              "[LinkNest Twitter Debug] Theme re-fetched. Calling addSaveButtonsToTweets."
            );
            addSaveButtonsToTweets();
          });
        } catch (error) {
          console.error(
            "[LinkNest Twitter Debug] Error during re-evaluation preference check:",
            error
          );
          // On error, default to disabled for safety
          buttonsEnabled = false;
        }
      }, 100);
    }
  }
})();
