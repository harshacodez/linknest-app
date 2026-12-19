/**
 * Screenshot Feature Loader
 * 
 * This script is responsible for loading the screenshot feature
 * into web pages and handling the screenshot capture UI.
 */

(function() {
  // Inject the screenshot button if we're in a normal web page
  if (document.body && 
      !window.location.href.startsWith('chrome://') && 
      !window.location.href.startsWith('chrome-extension://')) {
    
    console.log('[LinkNest Screenshots] Initializing screenshot feature...');
    
    // Create the screenshot button container
    const container = document.createElement('div');
    container.id = 'linknest-screenshot-button';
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
    
    // Create the button
    const button = document.createElement('button');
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
    button.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"></path><circle cx="12" cy="13" r="3"></circle></svg>';
    
    // Add CSS animations and styles
    const style = document.createElement('style');
    style.textContent = `
      .linknest-spinner {
        border: 2px solid rgba(255, 255, 255, 0.3);
        border-top: 2px solid white;
        border-radius: 50%;
        width: 20px;
        height: 20px;
        animation: linknest-spin 1s linear infinite;
      }
      @keyframes linknest-spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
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
      @keyframes linknest-fadeIn {
        from { opacity: 0; transform: translateY(10px); }
        to { opacity: 1; transform: translateY(0); }
      }
      @keyframes linknest-fadeOut {
        from { opacity: 1; transform: translateY(0); }
        to { opacity: 0; transform: translateY(-10px); }
      }

      #linknest-screenshot-button button:hover {
        transform: scale(1.05);
        background-color: #1d4ed8;
      }
    `;
    document.head.appendChild(style);
    
    // Button hover effect (for browsers that don't support :hover in injected styles)
    button.onmouseenter = () => {
      button.style.transform = 'scale(1.05)';
      button.style.backgroundColor = '#1d4ed8';
    };
    button.onmouseleave = () => {
      button.style.transform = 'scale(1)';
      button.style.backgroundColor = '#2563eb';
    };
    
    // Capture event
    button.onclick = () => {
      // Show capturing state
      button.disabled = true;
      button.style.backgroundColor = '#4b5563';
      button.innerHTML = '<div class="linknest-spinner"></div>';
      
      // Current tab info to pass to background
      const currentTab = {
        url: window.location.href,
        title: document.title,
        favIconUrl: getFavicon()
      };
      
      // Send message to background script to take screenshot
      chrome.runtime.sendMessage({ 
        action: 'captureAndSaveScreenshot',
        tab: currentTab,
        options: {
          fullPage: true,
          quality: 90
        }
      }, (response) => {
        setTimeout(() => {
          // Reset button state
          button.disabled = false;
          button.style.backgroundColor = '#2563eb';
          button.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"></path><circle cx="12" cy="13" r="3"></circle></svg>';
          
          // Show toast message
          const toast = document.createElement('div');
          toast.className = 'linknest-toast';
          
          if (response && response.success) {
            toast.style.backgroundColor = '#059669';
            toast.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-right: 8px;"><polyline points="20 6 9 17 4 12"></polyline></svg> Screenshot saved to LinkNest!';
          } else {
            toast.style.backgroundColor = '#dc2626';
            toast.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-right: 8px;"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg> Failed to capture screenshot';
          }
          
          container.insertBefore(toast, container.firstChild);
          setTimeout(() => {
            if (container.contains(toast)) {
              container.removeChild(toast);
            }
          }, 2000);
        }, 1000);
      });
    };
    
    // Add to page
    container.appendChild(button);
    document.body.appendChild(container);
  }
  
  // Helper function to get favicon URL
  function getFavicon() {
    const links = document.querySelectorAll('link[rel*="icon"]');
    if (links.length > 0) {
      // Get the last icon (usually the largest)
      const link = links[links.length - 1];
      if (link.href) {
        return link.href;
      }
    }
    
    // Default favicon path
    return '/favicon.ico';
  }
  
  console.log('[LinkNest Screenshots] Feature loaded successfully');
})();
