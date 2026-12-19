/**
 * YouTube Feature Detector for LinkNest
 * This script detects YouTube videos and adds save buttons to them
 */

// Constants
const YOUTUBE_HOSTNAME = 'youtube.com';
const DETECTION_INTERVAL = 500; // ms
const RENDER_DELAY = 1000; // ms

// YouTube detection state
let youtubeDetectionTimer = null;
let youtubeShortsObserver = null;
let youtubeObserver = null;
let floatingYouTubeButton = null;

// Tracking sets
let processedYouTubeShorts = new Set(); // Tracks processed shorts
let processedYouTubeVideos = new Set(); // Tracks watch page videos
let processedYouTubePreviews = new Set(); // Tracks feed/preview videos
let currentYouTubeVideoId = null;

/**
 * Initializes YouTube features detection
 */
window.initYouTubeFeatures = function() {
  // Only run on YouTube
  if (!window.location.hostname.includes(YOUTUBE_HOSTNAME)) {
    return;
  }
  
  console.log('[YouTube] Initializing YouTube features');
  
  // Add YouTube class to body for CSS targeting
  document.body.classList.add('youtube');
  
  // Initialize all YouTube features in sequence
  setupYouTubeObserver();
  checkYouTubeVideoPage(); // Check immediately for video pages
  scanForYouTubeFeedVideos(); // Scan for videos in feed
  initializeYouTubeShortsDetection(); // Initialize Shorts detection
  addFloatingYouTubeButton(); // Add floating button as a fallback
  
  // Add a listener for YouTube's custom navigation event (YouTube is a SPA)
  window.addEventListener('yt-navigate-finish', () => {
    console.log('[YouTube] Navigation detected, rescanning...');
    checkYouTubeVideoPage();
    scanForYouTubeFeedVideos();
    updateFloatingYouTubeButtonVisibility();
  });
  
  // For history API changes that 'yt-navigate-finish' might not catch
  window.addEventListener('popstate', () => {
    console.log('[YouTube] URL changed (popstate), rescanning...');
    setTimeout(() => {
      checkYouTubeVideoPage();
      scanForYouTubeFeedVideos();
      updateFloatingYouTubeButtonVisibility();
    }, 500);
  });
  
  // Scan periodically to ensure buttons are added
  setInterval(() => {
    checkYouTubeVideoPage();
    scanForYouTubeFeedVideos();
  }, 3000);
};

/**
 * Sets up the mutation observer for YouTube videos
 */
function setupYouTubeObserver() {
  // Clean up existing observer if any
  if (youtubeObserver) {
    youtubeObserver.disconnect();
  }
  
  // Create a new observer for YouTube videos with optimized configuration
  youtubeObserver = new MutationObserver(() => {
    // Debounce to avoid excessive processing
    if (youtubeDetectionTimer) {
      clearTimeout(youtubeDetectionTimer);
    }
    
    youtubeDetectionTimer = window.setTimeout(() => {
      checkYouTubeVideoPage();
      scanForYouTubeFeedVideos();
    }, DETECTION_INTERVAL);
  });
  
  // Start observing document for changes
  youtubeObserver.observe(document.documentElement, {
    childList: true,
    subtree: true,
  });
}

/**
 * Checks if we're on a YouTube video watch page and adds a save button if needed
 */
function checkYouTubeVideoPage() {
  // Check if this is a video watch page
  if (window.location.pathname === '/watch') {
    const videoId = new URLSearchParams(window.location.search).get('v');
    
    // If we have a video ID and haven't processed it yet
    if (videoId && currentYouTubeVideoId !== videoId) {
      currentYouTubeVideoId = videoId;
      
      // Add save button to video page
      addSaveButtonToYouTubeVideo(videoId);
    }
  }
}

/**
 * Adds a save button to a YouTube video watch page
 */
function addSaveButtonToYouTubeVideo(videoId) {
  // If we already processed this video, skip
  if (processedYouTubeVideos.has(videoId)) return;
  processedYouTubeVideos.add(videoId);
  
  // Wait for the UI to be ready
  setTimeout(() => {
    try {
      // Find the actions bar above the comments
      const actionsBar = document.querySelector('#actions #top-level-buttons-computed');
      
      if (!actionsBar) {
        console.warn('[YouTube] Actions bar not found');
        return;
      }
      
      // Check if we already added a button
      if (actionsBar.querySelector('.linknest-save-container')) {
        return; // Button already exists
      }
      
      // Create our button container
      const buttonContainer = document.createElement('div');
      buttonContainer.className = 'linknest-save-container';
      buttonContainer.style.display = 'inline-flex';
      buttonContainer.style.alignItems = 'center';
      buttonContainer.style.margin = '0 8px';
      
      // Create save button
      const saveButton = window.createCollectorSaveButton();
      
      // Style for YouTube's UI
      saveButton.style.fontSize = '14px';
      saveButton.style.padding = '8px 16px';
      
      // Get video details
      const titleElement = document.querySelector('#title h1, #container h1');
      const videoTitle = titleElement ? titleElement.textContent.trim() : 'YouTube Video';
      const videoUrl = `https://www.youtube.com/watch?v=${videoId}`;
      
      // Add click handler
      saveButton.addEventListener('click', (e) => {
        e.stopPropagation();
        saveYouTubeVideo(
          videoUrl,
          videoTitle,
          chrome.runtime.getURL('icon16.png')
        );
      });
      
      // Add button to the container, then to the actions bar
      buttonContainer.appendChild(saveButton);
      
      // Insert after the first row of buttons
      const firstRow = actionsBar.querySelector(':scope > *');
      if (firstRow && firstRow.nextSibling) {
        actionsBar.insertBefore(buttonContainer, firstRow.nextSibling);
      } else {
        actionsBar.appendChild(buttonContainer);
      }
      
      console.log('[YouTube] Added save button to video:', videoUrl);
      
    } catch (error) {
      console.error('[YouTube] Error adding button to video page:', error);
    }
  }, RENDER_DELAY);
}

/**
 * Scans for YouTube videos in feed and recommendations
 */
function scanForYouTubeFeedVideos() {
  console.log('[YouTube] Scanning for video feed items...');
  
  // Use multiple selectors to find video renderers in various parts of YouTube
  const rendererSelectors = [
    'ytd-rich-item-renderer:not([data-collector-processed])', // Home page videos
    'ytd-compact-video-renderer:not([data-collector-processed])', // Sidebar recommended
    'ytd-grid-video-renderer:not([data-collector-processed])', // Channel page videos
    'ytd-video-renderer:not([data-collector-processed])', // Search results
    'ytd-reel-item-renderer:not([data-collector-processed])', // Shorts in feed
    'ytd-playlist-panel-video-renderer:not([data-collector-processed])', // Playlist items
    'ytd-playlist-video-renderer:not([data-collector-processed])' // Playlist page
  ];
  
  // Join all selectors for a single query
  const combinedSelector = rendererSelectors.join(', ');
  const videoRenderers = document.querySelectorAll(combinedSelector);
  
  console.log(`[YouTube] Found ${videoRenderers.length} video items to process`);
  
  // Process each renderer
  videoRenderers.forEach((renderer) => {
    try {
      // Skip items we've already processed
      if (renderer.hasAttribute('data-collector-processed')) {
        return;
      }
      
      // Mark as processed
      renderer.setAttribute('data-collector-processed', 'true');
      
      // Find video link with multiple potential selectors
      const linkSelectors = [
        '#thumbnail', // Standard thumbnail
        'a.yt-simple-endpoint', // Simple endpoint link
        'a[href*="/watch"]', // Any link to a watch page
        'a' // Last resort: any link in the renderer
      ];
      
      let videoLink = null;
      for (const selector of linkSelectors) {
        videoLink = renderer.querySelector(selector);
        if (videoLink && videoLink.getAttribute('href')) break;
      }
      
      if (!videoLink) {
        console.log('[YouTube] No video link found in renderer:', renderer);
        return; 
      }
      
      // Get href (could be '/watch?v=abcdef' or '/shorts/abcdef')
      const href = videoLink.getAttribute('href');
      if (!href) return;
      
      // Skip if it's not a video or short
      if (!href.includes('/watch?v=') && !href.includes('/shorts/')) {
        return;
      }
      
      // Get full URL
      const videoUrl = href.startsWith('http') ? href : 'https://www.youtube.com' + href;
      
      // Process as a short if it's a short, otherwise as a regular video
      if (href.includes('/shorts/')) {
        processShortsGridItem(renderer);
      } else {
        // Add save button
        processedYouTubePreviews.add(videoUrl);
        
        // Add button to the renderer
        addSaveButtonToYouTubeFeedItem(renderer, videoUrl);
      }
    } catch (error) {
      console.error('[YouTube] Error processing video renderer:', error);
    }
  });
}

/**
 * Adds a save button to a YouTube feed/thumbnail item
 */
function addSaveButtonToYouTubeFeedItem(renderer, videoUrl) {
  try {
    // Create button container
    const buttonContainer = document.createElement('div');
    buttonContainer.className = 'linknest-save-container';
    buttonContainer.style.position = 'absolute';
    buttonContainer.style.top = '5px';
    buttonContainer.style.right = '5px';
    buttonContainer.style.zIndex = '100';
    buttonContainer.style.opacity = '0';
    buttonContainer.style.transition = 'opacity 0.2s ease';
    
    // Create save button
    const saveButton = window.createCollectorSaveButton();
    
    // Style for thumbnails
    saveButton.style.padding = '4px 8px';
    saveButton.style.fontSize = '12px';
    saveButton.style.opacity = '0.85';
    
    // Get video title
    const titleElement = renderer.querySelector('#video-title, .title, [id*="title"]');
    const videoTitle = titleElement?.textContent?.trim() || 'YouTube Video';
    
    // Add click handler
    saveButton.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      saveYouTubeVideo(
        videoUrl,
        videoTitle,
        chrome.runtime.getURL('icon16.png')
      );
    });
    
    // Find thumbnail container to attach to
    const thumbnailContainer = renderer.querySelector('#thumbnail');
    if (thumbnailContainer && thumbnailContainer instanceof HTMLElement) {
      // Ensure relative positioning
      if (getComputedStyle(thumbnailContainer).position === 'static') {
        thumbnailContainer.style.position = 'relative';
      }
      
      // Add button to container
      buttonContainer.appendChild(saveButton);
      thumbnailContainer.appendChild(buttonContainer);
      
      // Add hover behavior
      thumbnailContainer.addEventListener('mouseenter', () => {
        buttonContainer.style.opacity = '1';
      });
      
      thumbnailContainer.addEventListener('mouseleave', () => {
        buttonContainer.style.opacity = '0';
      });
    }
    
  } catch (error) {
    console.error('[YouTube] Error adding button to feed item:', error);
  }
}

/**
 * Initializes YouTube Shorts detection
 */
function initializeYouTubeShortsDetection() {
  // Clean up existing observer
  if (youtubeShortsObserver) {
    youtubeShortsObserver.disconnect();
  }
  
  // Create a new observer for shorts
  youtubeShortsObserver = new MutationObserver(detectAndProcessShorts);
  
  // Watch for changes to the body
  youtubeShortsObserver.observe(document.body, {
    childList: true,
    subtree: true
  });
  
  // Initial detection
  detectAndProcessShorts();
}

/**
 * Detects and processes YouTube Shorts
 */
function detectAndProcessShorts() {
  // Check if we're on a shorts page
  const isShortsPage = window.location.pathname.includes('/shorts/');
  
  if (isShortsPage) {
    // Extract the short ID from the URL
    const shortId = window.location.pathname.split('/shorts/')[1];
    
    if (!shortId) return;
    
    // Avoid re-processing already processed shorts
    if (processedYouTubeShorts.has(shortId)) return;
    
    // Mark as processed
    processedYouTubeShorts.add(shortId);
    
    // Wait for the UI to be ready
    setTimeout(() => {
      try {
        // Find the player element
        const playerElement = document.querySelector('ytd-reel-video-renderer, ytd-shorts');
        
        if (!playerElement) {
          console.warn('[YouTube] Shorts player not found');
          return;
        }
        
        // Check if we already added a button
        if (playerElement.querySelector('.linknest-save-button')) {
          return; // Button already exists
        }
        
        // Create save button with styles
        const saveButton = window.createCollectorSaveButton();
        
        // Style for shorts UI
        saveButton.style.position = 'absolute';
        saveButton.style.right = '10px';
        saveButton.style.top = '70px'; // Position below other controls
        saveButton.style.zIndex = '2000';
        saveButton.style.opacity = '0.85';
        
        // Get Short title
        const titleElement = document.querySelector('.title.ytd-shorts, yt-formatted-string.title');
        const shortTitle = titleElement?.textContent?.trim() || 'YouTube Short';
        
        // Full URL for the Short
        const shortUrl = `https://www.youtube.com/shorts/${shortId}`;
        
        // Add click handler
        saveButton.addEventListener('click', (e) => {
          e.stopPropagation();
          saveYouTubeVideo(
            shortUrl,
            shortTitle,
            chrome.runtime.getURL('icon16.png')
          );
        });
        
        // Make sure player has position relative
        if (getComputedStyle(playerElement).position === 'static') {
          playerElement.style.position = 'relative';
        }
        
        // Add button to player
        playerElement.appendChild(saveButton);
        
      } catch (error) {
        console.error('[YouTube] Error adding save button to Short:', error);
      }
    }, 1000); // Give time for YouTube UI to render
  }
  
  // Also process shorts in feeds/grids
  const shortsGridItems = document.querySelectorAll('ytd-grid-video-renderer:not([data-collector-processed])[href*="/shorts/"], ytd-video-renderer:not([data-collector-processed]) a[href*="/shorts/"]');
  shortsGridItems.forEach(item => {
    processShortsGridItem(item);
  });
}

/**
 * Processes YouTube Shorts grid items (thumbnails in feeds)
 */
function processShortsGridItem(gridItem) {
  try {
    // Mark as processed
    gridItem.setAttribute('data-collector-processed', 'true');
    
    // Find link to the Short
    const linkElement = gridItem.querySelector('a#thumbnail');
    if (!linkElement) return;
    
    const href = linkElement.getAttribute('href');
    if (!href || !href.includes('/shorts/')) return;
    
    // Get full URL
    const shortUrl = 'https://www.youtube.com' + href;
    
    // Create button container
    const buttonContainer = document.createElement('div');
    buttonContainer.className = 'linknest-save-container';
    buttonContainer.style.position = 'absolute';
    buttonContainer.style.top = '5px';
    buttonContainer.style.right = '5px';
    buttonContainer.style.zIndex = '100';
    buttonContainer.style.opacity = '0';
    buttonContainer.style.transition = 'opacity 0.2s ease';
    
    // Create save button
    const saveButton = window.createCollectorSaveButton();
    
    // Style for grid items
    saveButton.style.padding = '4px 8px';
    saveButton.style.fontSize = '12px';
    saveButton.style.opacity = '0.85';
    
    // Get Short title
    const titleElement = gridItem.querySelector('#video-title, #title');
    const shortTitle = titleElement?.textContent?.trim() || 'YouTube Short';
    
    // Add click handler
    saveButton.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      saveYouTubeVideo(
        shortUrl,
        shortTitle,
        chrome.runtime.getURL('icon16.png')
      );
    });
    
    // Find thumbnail container
    const thumbnailContainer = gridItem.querySelector('#thumbnail');
    if (thumbnailContainer && thumbnailContainer instanceof HTMLElement) {
      // Ensure relative positioning
      if (getComputedStyle(thumbnailContainer).position === 'static') {
        thumbnailContainer.style.position = 'relative';
      }
      
      // Add button to container
      buttonContainer.appendChild(saveButton);
      thumbnailContainer.appendChild(buttonContainer);
      
      // Add hover behavior
      thumbnailContainer.addEventListener('mouseenter', () => {
        buttonContainer.style.opacity = '1';
      });
      
      thumbnailContainer.addEventListener('mouseleave', () => {
        buttonContainer.style.opacity = '0';
      });
    }
    
  } catch (error) {
    console.error('[YouTube] Error processing Shorts grid item:', error);
  }
}

/**
 * Adds a floating button for YouTube that appears on video pages
 */
function addFloatingYouTubeButton() {
  // Remove existing button if any
  if (floatingYouTubeButton) {
    floatingYouTubeButton.remove();
  }

  // Create the floating button
  floatingYouTubeButton = document.createElement('div');
  floatingYouTubeButton.className = 'linknest-youtube-float-btn';
  Object.assign(floatingYouTubeButton.style, {
    position: 'fixed',
    bottom: '80px',
    right: '20px',
    backgroundColor: 'rgba(74, 118, 221, 0.9)',
    color: 'white',
    borderRadius: '50%',
    width: '48px',
    height: '48px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 2px 10px rgba(0, 0, 0, 0.3)',
    cursor: 'pointer',
    zIndex: '9999999',
    opacity: '0.9',
    transition: 'all 0.2s ease',
    border: '1px solid rgba(255, 255, 255, 0.2)',
  });

  // Add bookmark icon
  const bookmarkIcon = document.createElementNS(
    "http://www.w3.org/2000/svg",
    "svg"
  );
  bookmarkIcon.setAttribute("width", "24");
  bookmarkIcon.setAttribute("height", "24");
  bookmarkIcon.setAttribute("viewBox", "0 0 24 24");
  bookmarkIcon.setAttribute("fill", "none");
  bookmarkIcon.setAttribute("stroke", "currentColor");
  bookmarkIcon.setAttribute("stroke-width", "2");
  bookmarkIcon.setAttribute("stroke-linecap", "round");
  bookmarkIcon.setAttribute("stroke-linejoin", "round");

  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", "M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z");
  bookmarkIcon.appendChild(path);
  floatingYouTubeButton.appendChild(bookmarkIcon);

  // Add hover effects
  floatingYouTubeButton.addEventListener("mouseenter", () => {
    floatingYouTubeButton.style.transform = "scale(1.1)";
    floatingYouTubeButton.style.opacity = "1";
  }, { passive: true });

  floatingYouTubeButton.addEventListener("mouseleave", () => {
    floatingYouTubeButton.style.transform = "scale(1)";
    floatingYouTubeButton.style.opacity = "0.9";
  }, { passive: true });

  // Add click handler
  floatingYouTubeButton.addEventListener("click", (e) => {
    e.stopPropagation();
    e.preventDefault();
    saveCurrentYouTubeVideo();
  });

  // Add to document
  document.body.appendChild(floatingYouTubeButton);

  // Initially update the position
  updateFloatingYouTubeButtonVisibility();

  console.log('[YouTube] Added floating save button');
}

/**
 * Updates the visibility of the floating YouTube button based on context
 */
function updateFloatingYouTubeButtonVisibility() {
  if (!floatingYouTubeButton) return;

  // Show the button on watch pages and shorts pages
  const isVideoPage = window.location.pathname === '/watch';
  const isShortsPage = window.location.pathname.includes('/shorts/');
  
  if (isVideoPage || isShortsPage) {
    floatingYouTubeButton.style.display = 'flex';
  } else {
    // Hide on other pages
    floatingYouTubeButton.style.display = 'none';
  }
}

/**
 * Gets the info for the current YouTube video being watched
 */
function getCurrentYouTubeVideoInfo() {
  // Get video ID from URL
  let videoId = '';
  
  // Handle both regular videos and shorts
  if (window.location.pathname === '/watch') {
    videoId = new URLSearchParams(window.location.search).get('v') || '';
  } else if (window.location.pathname.includes('/shorts/')) {
    videoId = window.location.pathname.split('/shorts/')[1].split('/')[0];
  }
  
  if (!videoId) return null;
  
  // Get video title
  let videoTitle = 'YouTube Video';
  const titleElements = [
    document.querySelector('h1.title yt-formatted-string'),
    document.querySelector('h1 .ytd-video-primary-info-renderer'),
    document.querySelector('.title.ytd-shorts'),
    document.querySelector('h1.ytd-watch-metadata')
  ];
  
  for (const element of titleElements) {
    if (element?.textContent) {
      videoTitle = element.textContent.trim();
      break;
    }
  }
  
  // Build the full URL
  let url = '';
  if (window.location.pathname === '/watch') {
    url = `https://www.youtube.com/watch?v=${videoId}`;
  } else {
    url = `https://www.youtube.com/shorts/${videoId}`;
  }
  
  return {
    url,
    title: videoTitle,
    videoId
  };
}

/**
 * Saves the currently viewed YouTube video
 */
function saveCurrentYouTubeVideo() {
  const videoInfo = getCurrentYouTubeVideoInfo();
  
  if (!videoInfo) {
    console.log('[YouTube] Could not determine current video info');
    return;
  }
  
  saveYouTubeVideo(
    videoInfo.url,
    videoInfo.title,
    chrome.runtime.getURL('icon16.png')
  );
}

/**
 * Saves a YouTube video to LinkNest
 */
function saveYouTubeVideo(url, title, favicon) {
  console.log('[YouTube] Saving video:', url, title);
  
  // Send message to background script to save the video
  chrome.runtime.sendMessage({
    action: 'saveLink',
    tab: {
      url,
      title,
      favIconUrl: favicon,
      contentType: 'video',
      source: 'youtube'
    }
  }, (response) => {
    console.log('[YouTube] Save response:', response);
  });
}
