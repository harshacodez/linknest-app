import { useCollectionsStore } from "@/stores/useCollectionsStore";

// Save to Collection Modal state
let saveToCollectionModal: HTMLElement | null = null;
let modalShadowRoot: ShadowRoot | null = null;
let isModalOpen = false;
let collectionsData: any[] = [];
let selectedCollectionId: string | null = null;
let isLoading = false;

// Debug function to log everything
const debugLog = (message: string, data?: any) => {
  const logMessage = `[LinkNest Modal] ${message}`;

  // Store logs for debugging
  if ((window as any).LinkNestDebug && (window as any).LinkNestDebug.logs) {
    (window as any).LinkNestDebug.logs.push(
      `${new Date().toISOString()}: ${logMessage}`
    );

    // Keep only last 50 logs
    if ((window as any).LinkNestDebug.logs.length > 50) {
      (window as any).LinkNestDebug.logs = (
        window as any
      ).LinkNestDebug.logs.slice(-50);
    }
  }

  // Verbose logging if enabled
  if ((window as any).LinkNestVerboseLogging && data) {
  }
};

/**
 * Save to Collection Modal System - Completely Rewritten
 * Ultra-robust modal that works on any website including ChatGPT
 */

// Type definitions
interface Collection {
  id: string;
  name: string;
  color?: string;
  icon?: string;
}

/**
 * Clean up any existing modals completely
 */
function cleanupExistingModals() {
  debugLog("Cleaning up existing modals");

  // Remove any existing modal containers
  const existing = document.querySelectorAll(
    '[id*="linknest"], [id*="LinkNest"], [class*="linknest"], [class*="LinkNest"]'
  );
  existing.forEach((el) => {
    if (
      el.id.includes("modal") ||
      el.id.includes("save") ||
      el.id.includes("collection")
    ) {
      debugLog(`Removing existing element: ${el.id}`);
      el.remove();
    }
  });

  // Reset state
  saveToCollectionModal = null;
  modalShadowRoot = null;
  isModalOpen = false;

  // Clear any window references
  delete (window as any).LinkNestModal;
  delete (window as any).LinknestSaveToCollectionDialog;
  delete (window as any).LinkNestSaveModal;
  delete (window as any).LinknestDebug;

  debugLog("Cleanup complete");
}

/**
 * Create a completely isolated modal that can't be interfered with by page styles
 */
function createIsolatedModal(): HTMLElement {
  debugLog("Creating isolated modal container");

  // Create the main container with maximum z-index and protection
  const container = document.createElement("div");
  container.id = "linknest-ultimate-modal-container-" + Date.now();

  // Apply ultra-protective styles that override everything
  const containerStyle = `
    position: fixed !important;
    top: 0 !important;
    left: 0 !important;
    width: 100vw !important;
    height: 100vh !important;
    z-index: 2147483647 !important;
    margin: 0 !important;
    padding: 0 !important;
    border: none !important;
    background: transparent !important;
    pointer-events: none !important;
    display: none !important;
    font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif !important;
    font-size: 14px !important;
    line-height: 1.5 !important;
    color: #000 !important;
    box-sizing: border-box !important;
    transform: none !important;
    filter: none !important;
    opacity: 1 !important;
    visibility: visible !important;
  `;

  container.style.cssText = containerStyle;

  // Force the styles using setAttribute as well for maximum compatibility
  container.setAttribute("style", containerStyle);

  debugLog("Container created with ID:", container.id);

  // Insert at the very end of body to ensure highest stacking
  document.body.appendChild(container);

  return container;
}

/**
 * Create the shadow DOM with all styles and content
 */
function createModalContent(container: HTMLElement): ShadowRoot {
  debugLog("Creating shadow DOM content");

  const shadowRoot = container.attachShadow({ mode: "open" });

  // Get the dynamic keyboard shortcut
  let dynamicShortcut = "Alt+Shift+S"; // fallback

  // Try to get the actual shortcut from Chrome
  try {
    chrome.commands.getAll((commands) => {
      const saveToCollectionCommand = commands.find(
        (cmd) => cmd.name === "save-to-collection"
      );
      if (saveToCollectionCommand && saveToCollectionCommand.shortcut) {
        const shortcut = saveToCollectionCommand.shortcut;
        // Format for display
        const isMac = /Mac|iPod|iPhone|iPad/.test(navigator.platform);
        const formattedShortcut = isMac
          ? shortcut
              .replace(/Command/g, "⌘")
              .replace(/Ctrl/g, "⌃")
              .replace(/Alt/g, "⌥")
              .replace(/Shift/g, "⇧")
              .replace(/\+/g, "")
          : shortcut;

        // Update the shortcut display if modal exists
        const hotKeyElement = shadowRoot.getElementById("modal-hotkey");
        if (hotKeyElement) {
          hotKeyElement.textContent = formattedShortcut;
        }
      }
    });
  } catch (error) {
    debugLog("Failed to get dynamic shortcut:", error);
  }

  // Create styles
  const style = document.createElement("style");
  style.textContent = `
    /* Reset everything */
    *, *::before, *::after {
      box-sizing: border-box !important;
      margin: 0 !important;
      padding: 0 !important;
      border: none !important;
      outline: none !important;
      text-decoration: none !important;
      list-style: none !important;
      background: transparent !important;
      color: inherit !important;
      font: inherit !important;
      vertical-align: baseline !important;
      transform: none !important;
      filter: none !important;
      clip: none !important;
      clip-path: none !important;
      mask: none !important;
    }
    
    /* Main backdrop */
    .modal-backdrop {
      position: fixed !important;
      top: 0 !important;
      left: 0 !important;
      width: 100vw !important;
      height: 100vh !important;
      background: rgba(0, 0, 0, 0.8) !important;
      backdrop-filter: blur(8px) !important;
      z-index: 2147483647 !important;
      display: flex !important;
      align-items: center !important;
      justify-content: center !important;
      padding: 20px !important;
      opacity: 0 !important;
      transition: opacity 0.3s ease !important;
      pointer-events: auto !important;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif !important;
    }
    
    .modal-backdrop.visible {
      opacity: 1 !important;
    }
    
    /* Modal container - Beautiful Dark Theme */
    .modal {
      background: linear-gradient(145deg, #1a1a1a 0%, #2d2d2d 100%) !important;
      border: 1px solid #404040 !important;
      border-radius: 16px !important;
      box-shadow: 
        0 25px 50px -12px rgba(0, 0, 0, 0.8),
        0 0 0 1px rgba(255, 255, 255, 0.05),
        inset 0 1px 0 rgba(255, 255, 255, 0.1) !important;
      width: 100% !important;
      max-width: 520px !important;
      max-height: 90vh !important;
      overflow: hidden !important;
      transform: scale(0.95) translateY(20px) !important;
      transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1) !important;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif !important;
      color: #ffffff !important;
      position: relative !important;
      margin: 0 !important;
      padding: 0 !important;
    }
    
    .modal-backdrop.visible .modal {
      transform: scale(1) translateY(0) !important;
    }
    
    /* Header */
    .modal-header {
      padding: 28px 28px 20px 28px !important;
      border-bottom: 1px solid #404040 !important;
      background: linear-gradient(180deg, #2a2a2a 0%, #252525 100%) !important;
      border-radius: 16px 16px 0 0 !important;
    }
    
    .modal-title {
      font-size: 22px !important;
      font-weight: 700 !important;
      margin: 0 0 10px 0 !important;
      color: #ffffff !important;
      display: flex !important;
      align-items: center !important;
      gap: 12px !important;
      letter-spacing: -0.02em !important;
    }
    
    .modal-title::before {
      content: "🔗" !important;
      font-size: 20px !important;
    }
    
    .modal-subtitle {
      font-size: 15px !important;
      color: #a0a0a0 !important;
      margin: 0 0 6px 0 !important;
      font-weight: 400 !important;
    }
    
    .modal-hotkey {
      font-size: 12px !important;
      color: #606060 !important;
      margin: 0 !important;
      font-weight: 500 !important;
      background: #1a1a1a !important;
      padding: 4px 8px !important;
      border-radius: 6px !important;
      display: inline-block !important;
      border: 1px solid #333 !important;
    }
    
    /* Search section */
    .search-section {
      padding: 20px 28px !important;
      border-bottom: 1px solid #404040 !important;
      background: #222222 !important;
    }
    
    .search-input {
      width: 100% !important;
      padding: 14px 16px !important;
      border: 2px solid #404040 !important;
      border-radius: 10px !important;
      font-size: 15px !important;
      background: #1a1a1a !important;
      color: #ffffff !important;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif !important;
      transition: all 0.2s ease !important;
      font-weight: 500 !important;
    }
    
    .search-input::placeholder {
      color: #888888 !important;
    }
    
    .search-input:focus {
      border-color: #0ea5e9 !important;
      box-shadow: 0 0 0 4px rgba(14, 165, 233, 0.15) !important;
      background: #0a0a0a !important;
    }
    
    /* Collections section */
    .collections-section {
      max-height: 320px !important;
      overflow-y: auto !important;
      background: #1e1e1e !important;
    }
    
    .loading-state {
      padding: 60px 28px !important;
      text-align: center !important;
      color: #a0a0a0 !important;
      background: #1e1e1e !important;
    }
    
    .spinner {
      width: 28px !important;
      height: 28px !important;
      border: 3px solid #404040 !important;
      border-top-color: #0ea5e9 !important;
      border-radius: 50% !important;
      animation: spin 1s linear infinite !important;
      margin: 0 auto 20px auto !important;
    }
    
    @keyframes spin {
      to { transform: rotate(360deg) !important; }
    }
    
    .empty-state {
      padding: 60px 40px !important;
      text-align: center !important;
      color: #888888 !important;
      background: #1e1e1e !important;
      font-size: 15px !important;
    }
    
    .collection-item {
      padding: 18px 28px !important;
      border-bottom: 1px solid #2a2a2a !important;
      cursor: pointer !important;
      display: flex !important;
      align-items: center !important;
      gap: 16px !important;
      transition: all 0.2s ease !important;
      min-height: 70px !important;
      background: #1e1e1e !important;
      color: #ffffff !important;
      position: relative !important;
    }
    
    .collection-item:hover {
      background: #2a2a2a !important;
      border-left: 4px solid #404040 !important;
      padding-left: 24px !important;
    }
    
    .collection-item.selected {
      background: linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%) !important;
      border-left: 4px solid #0284c7 !important;
      padding-left: 24px !important;
      color: #ffffff !important;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.2) !important;
    }
    
    .collection-checkbox {
      width: 22px !important;
      height: 22px !important;
      border: 2px solid #606060 !important;
      border-radius: 6px !important;
      display: flex !important;
      align-items: center !important;
      justify-content: center !important;
      background: #333333 !important;
      flex-shrink: 0 !important;
      transition: all 0.2s ease !important;
      font-size: 14px !important;
      font-weight: bold !important;
    }
    
    .collection-checkbox.checked {
      background: #0ea5e9 !important;
      border-color: #0ea5e9 !important;
      color: #ffffff !important;
      box-shadow: 0 0 0 2px rgba(14, 165, 233, 0.2) !important;
    }
    
    .collection-content {
      flex: 1 !important;
      display: flex !important;
      flex-direction: column !important;
      gap: 6px !important;
    }
    
    .collection-name {
      font-size: 16px !important;
      font-weight: 600 !important;
      color: #ffffff !important;
      line-height: 1.3 !important;
    }
    
    /* Footer */
    .modal-footer {
      padding: 24px 28px !important;
      border-top: 1px solid #404040 !important;
      display: flex !important;
      justify-content: space-between !important;
      align-items: center !important;
      gap: 16px !important;
      background: linear-gradient(180deg, #252525 0%, #1a1a1a 100%) !important;
      border-radius: 0 0 16px 16px !important;
    }
    
    .btn {
      padding: 12px 24px !important;
      border-radius: 10px !important;
      font-size: 15px !important;
      font-weight: 600 !important;
      cursor: pointer !important;
      transition: all 0.2s ease !important;
      border: none !important;
      display: flex !important;
      align-items: center !important;
      gap: 8px !important;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif !important;
      letter-spacing: -0.01em !important;
      min-height: 44px !important;
    }
    
    .btn-secondary {
      background: #404040 !important;
      color: #ffffff !important;
      border: 1px solid #606060 !important;
    }
    
    .btn-secondary:hover {
      background: #4a4a4a !important;
      border-color: #707070 !important;
      transform: translateY(-1px) !important;
    }
    
    .btn-primary {
      background: linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%) !important;
      color: #ffffff !important;
      box-shadow: 0 4px 12px rgba(14, 165, 233, 0.3) !important;
    }
    
    .btn-primary:hover {
      background: linear-gradient(135deg, #0284c7 0%, #0369a1 100%) !important;
      box-shadow: 0 6px 16px rgba(14, 165, 233, 0.4) !important;
      transform: translateY(-1px) !important;
    }
    
    .btn:disabled {
      opacity: 0.5 !important;
      cursor: not-allowed !important;
      transform: none !important;
      box-shadow: none !important;
    }
    
    .btn:disabled:hover {
      transform: none !important;
    }
    
    /* Custom scrollbar */
    .collections-section::-webkit-scrollbar {
      width: 8px !important;
    }
    
    .collections-section::-webkit-scrollbar-track {
      background: #1a1a1a !important;
    }
    
    .collections-section::-webkit-scrollbar-thumb {
      background: #404040 !important;
      border-radius: 4px !important;
    }
    
    .collections-section::-webkit-scrollbar-thumb:hover {
      background: #4a4a4a !important;
    }
  `;

  // Create modal HTML
  const modalHTML = `
    <div class="modal-backdrop" id="modal-backdrop">
      <div class="modal" id="modal">
        <div class="modal-header">
          <h2 class="modal-title">
            Save to Collection
          </h2>
          <p class="modal-subtitle">Choose collections to save this page</p>
          <span class="modal-hotkey" id="modal-hotkey">${dynamicShortcut}</span>
        </div>
        
        <div class="search-section">
          <input type="text" class="search-input" placeholder="Search collections..." id="search-input">
        </div>
        
        <div class="collections-section" id="collections-section">
          <div class="loading-state" id="loading-state">
            <div class="spinner"></div>
            <div>Loading collections...</div>
          </div>
          
          <div id="empty-state" style="display: none;">
            <div class="empty-state">No collections found</div>
          </div>
          
          <div id="collections-list"></div>
        </div>
        
        <div class="modal-footer">
          <button class="btn btn-secondary" id="cancel-btn">Cancel</button>
          <button class="btn btn-primary" id="save-btn" disabled>Save to Collection</button>
        </div>
      </div>
    </div>
  `;

  // Add styles and content to shadow DOM
  shadowRoot.appendChild(style);
  shadowRoot.innerHTML += modalHTML;

  // Update the shortcut after DOM is created
  setTimeout(() => {
    try {
      chrome.commands.getAll((commands) => {
        const saveToCollectionCommand = commands.find(
          (cmd) => cmd.name === "save-to-collection"
        );
        if (saveToCollectionCommand && saveToCollectionCommand.shortcut) {
          const shortcut = saveToCollectionCommand.shortcut;
          // Format for display
          const isMac = /Mac|iPod|iPhone|iPad/.test(navigator.platform);
          const formattedShortcut = isMac
            ? shortcut
                .replace(/Command/g, "⌘")
                .replace(/Ctrl/g, "⌃")
                .replace(/Alt/g, "⌥")
                .replace(/Shift/g, "⇧")
                .replace(/\+/g, "")
            : shortcut;

          // Update the shortcut display
          const hotKeyElement = shadowRoot.getElementById("modal-hotkey");
          if (hotKeyElement) {
            hotKeyElement.textContent = formattedShortcut;
          }
        }
      });
    } catch (error) {
      debugLog("Failed to update dynamic shortcut:", error);
    }
  }, 100);

  debugLog("Shadow DOM content created");

  return shadowRoot;
}

/**
 * Initialize the modal system with all event handlers
 */
function initializeModalSystem(shadowRoot: ShadowRoot, container: HTMLElement) {
  debugLog("Initializing modal system");

  // Get all elements
  const backdrop = shadowRoot.getElementById("modal-backdrop");
  const modal = shadowRoot.getElementById("modal");
  const searchInput = shadowRoot.getElementById(
    "search-input"
  ) as HTMLInputElement;
  const collectionsSection = shadowRoot.getElementById("collections-section");
  const loadingState = shadowRoot.getElementById("loading-state");
  const emptyState = shadowRoot.getElementById("empty-state");
  const collectionsList = shadowRoot.getElementById("collections-list");
  const cancelBtn = shadowRoot.getElementById("cancel-btn");
  const saveBtn = shadowRoot.getElementById("save-btn") as HTMLButtonElement;

  // Modal state
  let selectedCollectionIds: string[] = [];
  let collectionsData: Collection[] = [];
  let currentPage = 1;
  let totalPages = 1;
  let isLoading = false;
  let hasMoreResults = true;
  let searchQuery = "";
  let searchTimeout: ReturnType<typeof setTimeout> | null = null;
  const PAGE_SIZE = 10;

  // Modal functions
  const openModal = async () => {
    debugLog("Opening modal");

    // Show the container
    container.style.setProperty("display", "block", "important");
    container.style.setProperty("pointer-events", "auto", "important");
    isModalOpen = true;

    // Reset state
    selectedCollectionIds = [];
    collectionsData = [];
    currentPage = 1;
    hasMoreResults = true;
    searchQuery = "";

    if (searchInput) searchInput.value = "";
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.textContent = "Save to Collection";
    }

    // Show backdrop
    requestAnimationFrame(() => {
      backdrop?.classList.add("visible");
    });

    // Load collections
    await loadCollections(true);

    debugLog("Modal opened successfully");
  };

  const closeModal = () => {
    debugLog("Closing modal");

    backdrop?.classList.remove("visible");

    setTimeout(() => {
      isModalOpen = false;
      container.style.setProperty("display", "none", "important");
      container.style.setProperty("pointer-events", "none", "important");

      // Reset state
      selectedCollectionIds = [];
      if (searchInput) searchInput.value = "";
      if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.textContent = "Save to Collection";
      }
    }, 200);
  };

  const loadCollections = async (resetPagination = false) => {
    if (isLoading) return;

    debugLog(
      `Loading collections (page ${currentPage}, search: "${searchQuery}")`
    );

    try {
      isLoading = true;

      if (resetPagination) {
        currentPage = 1;
        collectionsData = [];
        if (loadingState) loadingState.style.display = "block";
        if (emptyState) emptyState.style.display = "none";
        if (collectionsList) collectionsList.innerHTML = "";
      }

      // Request collections from background
      const response = await new Promise<any>((resolve, reject) => {
        chrome.runtime.sendMessage(
          {
            action: "getCollections",
            page: currentPage,
            pageSize: PAGE_SIZE,
            searchQuery: searchQuery.trim(),
          },
          (response) => {
            if (chrome.runtime.lastError) {
              debugLog("Runtime error:", chrome.runtime.lastError);
              reject(new Error(chrome.runtime.lastError.message));
              return;
            }
            debugLog("Collections response:", response);
            resolve(response);
          }
        );
      });

      if (!response || !response.success) {
        throw new Error(response?.error || "Failed to fetch collections");
      }

      const newCollections = response.collections || [];

      if (resetPagination) {
        collectionsData = newCollections;
      } else {
        collectionsData = [...collectionsData, ...newCollections];
      }

      totalPages = Math.ceil(
        (response.total || collectionsData.length) / PAGE_SIZE
      );
      hasMoreResults =
        newCollections.length === PAGE_SIZE && currentPage < totalPages;

      debugLog(
        `Loaded ${newCollections.length} collections (total: ${collectionsData.length})`
      );

      if (collectionsData.length === 0) {
        showEmptyState();
      } else {
        renderCollections();
      }
    } catch (error) {
      debugLog("Error loading collections:", error);
      showEmptyState("Unable to load collections. Please try again.");
    } finally {
      isLoading = false;
    }
  };

  const showEmptyState = (message = "No collections found") => {
    if (loadingState) loadingState.style.display = "none";
    if (collectionsList) collectionsList.innerHTML = "";
    if (emptyState) {
      emptyState.style.display = "block";
      emptyState.textContent = message;
    }
  };

  const renderCollections = () => {
    if (!collectionsList || !loadingState || !emptyState) return;

    loadingState.style.display = "none";
    emptyState.style.display = "none";
    collectionsList.innerHTML = "";

    collectionsData.forEach((collection) => {
      const item = document.createElement("div");
      item.className = "collection-item";

      const isSelected = selectedCollectionIds.includes(collection.id);

      if (isSelected) {
        item.classList.add("selected");
      }

      item.innerHTML = `
        <div class="collection-checkbox ${isSelected ? "checked" : ""}">
          ${isSelected ? "✓" : ""}
        </div>
        <div class="collection-content">
          <div class="collection-name">${escapeHtml(collection.name)}</div>
        </div>
      `;

      item.addEventListener("click", () => {
        const isCurrentlySelected = selectedCollectionIds.includes(
          collection.id
        );

        if (isCurrentlySelected) {
          selectedCollectionIds = selectedCollectionIds.filter(
            (id) => id !== collection.id
          );
          item.classList.remove("selected");
          const checkbox = item.querySelector(".collection-checkbox");

          if (checkbox) {
            checkbox.classList.remove("checked");
            checkbox.textContent = "";
          }
        } else {
          selectedCollectionIds = [...selectedCollectionIds, collection.id];
          item.classList.add("selected");
          const checkbox = item.querySelector(".collection-checkbox");

          if (checkbox) {
            checkbox.classList.add("checked");
            checkbox.textContent = "✓";
          }
        }

        updateSaveButton();
      });

      collectionsList.appendChild(item);
    });
  };

  const updateSaveButton = () => {
    if (!saveBtn) return;

    const selectedCount = selectedCollectionIds.length;
    saveBtn.disabled = selectedCount === 0;

    if (selectedCount === 0) {
      saveBtn.textContent = "Save to Collection";
    } else if (selectedCount === 1) {
      saveBtn.textContent = "Save to 1 Collection";
    } else {
      saveBtn.textContent = `Save to ${selectedCount} Collections`;
    }
  };

  const handleSearch = (query: string) => {
    searchQuery = query;

    if (searchTimeout) {
      clearTimeout(searchTimeout);
    }

    searchTimeout = setTimeout(async () => {
      debugLog(`Searching for: "${query}"`);
      await loadCollections(true);
    }, 300);
  };

  const saveToCollection = async () => {
    if (selectedCollectionIds.length === 0 || !saveBtn) return;

    debugLog(`Saving to ${selectedCollectionIds.length} collections`);

    saveBtn.disabled = true;
    saveBtn.innerHTML = `<div class="spinner" style="width: 16px; height: 16px; margin-right: 8px;"></div>Saving...`;

    try {
      let successCount = 0;
      let errorCount = 0;

      // Instagram-specific title and description extraction
      const getInstagramTitle = (): string => {
        // Helper function to get username
        const getUsername = (): string => {
          const usernameSelectors = [
            // Profile link in header
            "article header a[href^='/']",
            // Username in post header
            "article header h2",
            // For new Instagram UI
            "article [role='presentation'] a[href^='/']",
            // Generic username selectors
            "article a[role='link'][href^='/']",
            "article a[href^='/']:not([href*='/p/'])",
          ];

          for (const selector of usernameSelectors) {
            const usernameEl = document.querySelector(selector) as HTMLElement;
            if (usernameEl && usernameEl.textContent) {
              return usernameEl.textContent.trim().replace(/^@/, "");
            }
          }
          return "";
        };

        // Helper function to get post caption
        const getPostCaption = (): string => {
          const captionSelectors = [
            // Traditional caption
            "article h1",
            "article span._aacl",
            "article div._a9zs span",
            "article div._a9zs",
            // Newer UIs
            "article [role='button'] + div span",
            "article div[role='menuitem'] ~ div:not([role]) span",
            "article ul + div span:not(:empty)",
            // More generic but could work
            "article div:not([role]) > span:not(:empty)",
            "article div > span > span:not(:empty)",
          ];

          for (const selector of captionSelectors) {
            const captionEl = document.querySelector(selector) as HTMLElement;
            if (
              captionEl &&
              captionEl.textContent &&
              captionEl.textContent.trim().length > 0
            ) {
              const caption = captionEl.textContent.trim();
              // Filter out usernames and hashtags only content
              if (!caption.match(/^[@#]\w+(\s[@#]\w+)*$/)) {
                return caption;
              }
            }
          }
          return "";
        };

        const username = getUsername();
        const caption = getPostCaption();

        let title = "";
        if (username) {
          title = `@${username}`;
          if (caption) {
            title += ` : ${caption}`;
          }
        } else if (caption) {
          title = caption;
        } else {
          title = "Instagram Post";
        }

        // Limit title length
        if (title.length > 120) {
          title = `${title.slice(0, 120)}…`;
        }

        return title;
      };

      // Check if we're on Instagram
      const isInstagram = window.location.hostname.includes("instagram.com");

      const linkData = {
        url: window.location.href,
        title: isInstagram ? getInstagramTitle() : document.title,
        description:
          document
            .querySelector('meta[name="description"]')
            ?.getAttribute("content") || "",
      };

      debugLog("Saving link data:", linkData);

      for (const collectionId of selectedCollectionIds) {
        try {
          const response = await new Promise<any>((resolve, reject) => {
            chrome.runtime.sendMessage(
              {
                action: "saveLink",
                data: { ...linkData, collection_id: collectionId },
                showToast: false,
              },
              (response) => {
                if (chrome.runtime.lastError) {
                  reject(new Error(chrome.runtime.lastError.message));
                  return;
                }
                resolve(response);
              }
            );
          });

          if (response?.success) {
            successCount++;
            debugLog(`Successfully saved to collection ${collectionId}`);
          } else {
            errorCount++;
            debugLog(
              `Failed to save to collection ${collectionId}:`,
              response?.error
            );
          }
        } catch (error) {
          errorCount++;
          debugLog(`Error saving to collection ${collectionId}:`, error);
        }
      }

      // Show result
      if (successCount > 0 && errorCount === 0) {
        const message =
          selectedCollectionIds.length === 1
            ? "Link saved to collection successfully!"
            : `Link saved to ${successCount} collections successfully!`;

        showToast(message, "success");
        closeModal();
      } else if (successCount > 0 && errorCount > 0) {
        showToast(
          `Saved to ${successCount} collections, ${errorCount} failed`,
          "warning"
        );
      } else {
        showToast("Failed to save to collections", "error");
      }
    } catch (error) {
      debugLog("Error in saveToCollection:", error);
      showToast("Failed to save link", "error");
    } finally {
      if (saveBtn) {
        saveBtn.disabled = selectedCollectionIds.length === 0;
        updateSaveButton();
      }
    }
  };

  // Utility functions
  const escapeHtml = (text: string): string => {
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
  };

  const showToast = (
    message: string,
    type: "success" | "error" | "warning" | "info"
  ) => {
    debugLog(`Showing toast: ${type} - ${message}`);

    // Create a simple toast that appears over everything
    const toast = document.createElement("div");
    toast.style.cssText = `
      position: fixed !important;
      top: 20px !important;
      right: 20px !important;
      background: ${
        type === "error"
          ? "#ef4444"
          : type === "success"
          ? "#10b981"
          : type === "warning"
          ? "#f59e0b"
          : "#3b82f6"
      } !important;
      color: white !important;
      padding: 12px 16px !important;
      border-radius: 6px !important;
      box-shadow: 0 4px 12px rgba(0,0,0,0.15) !important;
      font-family: system-ui, -apple-system, sans-serif !important;
      font-size: 14px !important;
      z-index: 2147483648 !important;
      max-width: 300px !important;
      word-break: break-word !important;
      opacity: 0 !important;
      transform: translateY(-10px) !important;
      transition: all 0.3s ease !important;
    `;
    toast.textContent = message;

    document.body.appendChild(toast);

    // Animate in
    requestAnimationFrame(() => {
      toast.style.opacity = "1";
      toast.style.transform = "translateY(0)";
    });

    // Auto remove
    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateY(-10px)";
      setTimeout(() => {
        if (toast.parentNode) {
          toast.parentNode.removeChild(toast);
        }
      }, 300);
    }, 4000);
  };

  // Event listeners
  searchInput?.addEventListener("input", (e) => {
    const query = (e.target as HTMLInputElement).value;
    handleSearch(query);
  });

  cancelBtn?.addEventListener("click", closeModal);

  backdrop?.addEventListener("click", (e) => {
    if (e.target === backdrop) closeModal();
  });

  saveBtn?.addEventListener("click", saveToCollection);

  // Keyboard handlers
  const handleKeydown = (e: KeyboardEvent) => {
    if (e.key === "Escape" && isModalOpen) {
      closeModal();
    }
  };

  document.addEventListener("keydown", handleKeydown);

  // Store modal controls globally
  (window as any).LinkNestModal = {
    open: openModal,
    close: closeModal,
    isOpen: () => isModalOpen,
    debug: () => {
      debugLog("Modal state:", {
        isModalOpen,
        container: !!container,
        shadowRoot: !!shadowRoot,
        selectedCollectionIds,
        collectionsData: collectionsData.length,
      });
    },
  };

  debugLog("Modal system initialized successfully");
}

/**
 * Initialize the Save to Collection modal
 */
export function initSaveToCollectionModal(): void {
  debugLog("Starting modal initialization");

  // Clean up first
  cleanupExistingModals();

  try {
    // Create the isolated container
    const container = createIsolatedModal();
    saveToCollectionModal = container;

    // Create shadow DOM content
    const shadowRoot = createModalContent(container);
    modalShadowRoot = shadowRoot;

    // Initialize the modal system
    initializeModalSystem(shadowRoot, container);

    debugLog("Modal initialization complete");
  } catch (error) {
    debugLog("Error during modal initialization:", error);
    throw error;
  }
}

/**
 * Open the save to collection modal
 */
export function openSaveToCollectionModal(): void {
  debugLog("Request to open modal");

  // Initialize if needed
  if (!saveToCollectionModal || !modalShadowRoot) {
    debugLog("Modal not initialized, initializing now");
    initSaveToCollectionModal();
  }

  // Open modal
  if ((window as any).LinkNestModal) {
    debugLog("Opening modal via LinkNestModal");
    (window as any).LinkNestModal.open();
  } else {
    debugLog("ERROR: LinkNestModal not found in window");
    // Try to re-initialize
    try {
      initSaveToCollectionModal();
      if ((window as any).LinkNestModal) {
        (window as any).LinkNestModal.open();
      } else {
        debugLog("ERROR: Still no LinkNestModal after re-initialization");
      }
    } catch (error) {
      debugLog("ERROR: Failed to re-initialize modal:", error);
    }
  }
}

// Message listener for background script
if (
  typeof chrome !== "undefined" &&
  chrome.runtime &&
  chrome.runtime.onMessage
) {
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === "SHOW_SAVE_TO_COLLECTION_DIALOG") {
      debugLog("Received SHOW_SAVE_TO_COLLECTION_DIALOG message");

      try {
        openSaveToCollectionModal();
        sendResponse({ status: "success" });
      } catch (error) {
        debugLog("Error opening modal:", error);
        sendResponse({ status: "error", error: String(error) });
      }

      return true;
    }
  });
}

// Export cleanup function for compatibility
export function forceCloseAllDialogs() {
  cleanupExistingModals();
}

// Backwards compatibility
export function initSaveToCollectionDialog() {
  initSaveToCollectionModal();
}

// Debug helper with additional test functions
(window as any).LinkNestDebug = {
  modal: () => (window as any).LinkNestModal,
  state: () => ({
    isModalOpen,
    hasModal: !!saveToCollectionModal,
    hasShadowRoot: !!modalShadowRoot,
  }),
  open: () => {
    debugLog("Debug: Manually opening modal");
    return openSaveToCollectionModal();
  },
  init: () => {
    debugLog("Debug: Manually initializing modal");
    return initSaveToCollectionModal();
  },
  cleanup: () => {
    debugLog("Debug: Manually cleaning up");
    return cleanupExistingModals();
  },
  logs: [] as string[],
  enableVerboseLogging: () => {
    (window as any).LinkNestVerboseLogging = true;
    debugLog("Verbose logging enabled");
  },
};

debugLog("Save to collection module loaded with enhanced debugging");
