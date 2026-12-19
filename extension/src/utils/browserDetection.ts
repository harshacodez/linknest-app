/**
 * 🌐 Browser Detection Utility
 *
 * Detects which browser the extension is running on to determine
 * the appropriate authentication method for Google OAuth.
 */

export interface BrowserInfo {
  isChrome: boolean;
  isEdge: boolean;
  isBrave: boolean;
  isFirefox: boolean;
  browserName: string;
  supportsGetAuthToken: boolean;
}

export class BrowserDetector {
  private static browserInfo: BrowserInfo | null = null;

  /**
   * Detect the current browser and return browser information
   */
  static detect(): BrowserInfo {
    if (this.browserInfo) {
      return this.browserInfo;
    }

    const userAgent = navigator.userAgent;
    let browserName = "unknown";
    let isChrome = false;
    let isEdge = false;
    let isBrave = false;
    let isFirefox = false;

    // Check for Edge (must be checked before Chrome since Edge includes Chrome in userAgent)
    if (userAgent.includes("Edg/")) {
      isEdge = true;
      browserName = "Edge";
    }
    // Check for Brave (Brave includes Chrome in userAgent, but has a unique identifier)
    else if (userAgent.includes("Chrome/") && (navigator as any).brave) {
      isBrave = true;
      browserName = "Brave";
    }
    // Check for Chrome
    else if (userAgent.includes("Chrome/") && !userAgent.includes("Edg/")) {
      isChrome = true;
      browserName = "Chrome";
    }
    // Check for Firefox
    else if (userAgent.includes("Firefox/")) {
      isFirefox = true;
      browserName = "Firefox";
    }

    // Additional Brave detection method (fallback)
    if (!isBrave && !isEdge && isChrome) {
      // Try to detect Brave by checking for its unique properties
      try {
        if ((navigator as any).brave && (navigator as any).brave.isBrave) {
          (navigator as any).brave.isBrave().then((result: boolean) => {
            if (result) {
              isBrave = true;
              isChrome = false;
              browserName = "Brave";
            }
          });
        }
      } catch (e) {
        // Ignore errors in Brave detection
      }
    }

    // Determine if browser supports chrome.identity.getAuthToken with Google accounts
    const supportsGetAuthToken = isChrome || isBrave;

    this.browserInfo = {
      isChrome,
      isEdge,
      isBrave,
      isFirefox,
      browserName,
      supportsGetAuthToken,
    };


    return this.browserInfo;
  }

  /**
   * Check if the current browser supports chrome.identity.getAuthToken with Google accounts
   */
  static supportsGetAuthToken(): boolean {
    const browser = this.detect();
    return browser.supportsGetAuthToken;
  }

  /**
   * Get a human-readable browser name
   */
  static getBrowserName(): string {
    const browser = this.detect();
    return browser.browserName;
  }

  /**
   * Check if running on Microsoft Edge
   */
  static isEdge(): boolean {
    const browser = this.detect();
    return browser.isEdge;
  }

  /**
   * Check if running on Brave
   */
  static isBrave(): boolean {
    const browser = this.detect();
    return browser.isBrave;
  }

  /**
   * Check if running on Chrome
   */
  static isChrome(): boolean {
    const browser = this.detect();
    return browser.isChrome;
  }

  /**
   * Reset cached browser information (for testing)
   */
  static reset(): void {
    this.browserInfo = null;
  }
}
