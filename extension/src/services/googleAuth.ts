/**
 * 🔐 Chrome Extension Google OAuth Service
 *
 * This service handles Google OAuth authentication specifically for Chrome extensions
 * using the chrome.identity API with cross-browser compatibility
 */

import { BrowserDetector } from "../utils/browserDetection";
import { crossBrowserGoogleAuthService } from "./crossBrowserGoogleAuth";

export interface GoogleUserProfile {
  /** Verified again by the backend, which never trusts the e-mail we send */
  accessToken: string;
  email: string;
  fullName: string | null;
  profilePictureUrl: string | null;
  googleId: string;
}

export interface GoogleAuthResponse {
  success: boolean;
  data?: GoogleUserProfile;
  error?: string;
}

class GoogleAuthService {
  /**
   * Initialize the Google Auth service
   */
  constructor() {
  }

  /**
   * Trigger Google OAuth login using the appropriate method for the current browser
   */
  async login(): Promise<GoogleUserProfile> {

    const browserInfo = BrowserDetector.detect();

    try {
      if (browserInfo.supportsGetAuthToken) {
        // Use traditional chrome.identity.getAuthToken for Chrome and Brave

        // Get OAuth token using chrome.identity
        const token = await this.getGoogleAccessToken();

        // Fetch user profile using the token
        const userProfile = await this.fetchGoogleUserProfile(token);

        return userProfile;
      } else {
        // Use cross-browser service for Edge and other browsers
        return await crossBrowserGoogleAuthService.login();
      }
    } catch (error) {

      // Provide browser-specific error messages
      if (browserInfo.isEdge && error instanceof Error) {
        if (
          error.message.includes("This API is not supported on Microsoft Edge")
        ) {
          throw new Error(
            "Microsoft Edge detected. Using alternative authentication method..."
          );
        }
      }

      throw error;
    }
  }

  /**
   * Get OAuth token using chrome.identity API (for Chrome and Brave)
   */
  private async getGoogleAccessToken(): Promise<string> {
    return new Promise((resolve, reject) => {
      chrome.identity.getAuthToken({ interactive: true }, (result) => {
        if (chrome.runtime.lastError) {
          const errMsg = `Google OAuth Error: ${chrome.runtime.lastError.message}`;
          reject(new Error(errMsg));
          return;
        }

        // Handle both string and object result types
        const token = typeof result === "string" ? result : result?.token;

        if (!token) {
          const errMsg = "Google OAuth Error: No token was returned.";
          reject(new Error(errMsg));
          return;
        }

        resolve(token);
      });
    });
  }

  /**
   * Fetch user profile from Google using access token
   */
  private async fetchGoogleUserProfile(
    accessToken: string
  ): Promise<GoogleUserProfile> {

    try {
      const response = await fetch(
        "https://www.googleapis.com/oauth2/v3/userinfo",
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        }
      );

      if (!response.ok) {
        let errorDetail = "Could not parse error response from Google.";
        try {
          const errorData = await response.json();
          errorDetail = errorData.error?.message || `Status ${response.status}`;
        } catch (e) {
          // ignore parsing error if body is not json
        }

        // If token is invalid, try to remove it from Chrome's cache
        if (response.status === 401) {
          await new Promise<void>((resolveRemove) => {
            chrome.identity.removeCachedAuthToken(
              { token: accessToken },
              () => {
                resolveRemove();
              }
            );
          });
        }

        const errMsg = `Google API Error: Failed to fetch profile. ${errorDetail}`;
        throw new Error(errMsg);
      }

      const userInfo = await response.json();

      if (!userInfo.email) {
        const errMsg =
          "Google API Error: Email not found in Google profile response.";
        throw new Error(errMsg);
      }


      return {
        accessToken,
        email: userInfo.email,
        fullName: userInfo.name || null,
        profilePictureUrl: userInfo.picture || null,
        googleId: userInfo.sub, // Google's unique ID for the user
      };
    } catch (error) {
      const finalErrMsg =
        error instanceof Error && error.message.startsWith("Google API Error:")
          ? error.message
          : `Network or parsing error fetching Google profile: ${
              error instanceof Error ? error.message : "Unknown error"
            }`;

      throw new Error(finalErrMsg);
    }
  }

  /**
   * Clear cached Google auth token using appropriate method for current browser
   */
  async clearToken(): Promise<void> {
    const browserInfo = BrowserDetector.detect();

    if (browserInfo.supportsGetAuthToken) {
      // Use traditional method for Chrome and Brave
      try {
        const result = await new Promise<any>((resolve, reject) => {
          chrome.identity.getAuthToken({ interactive: false }, (result) => {
            if (chrome.runtime.lastError) {
              reject(new Error("No token to clear"));
              return;
            }
            resolve(result);
          });
        });

        // Handle both string and object result types
        const token = typeof result === "string" ? result : result?.token;

        if (!token) {
          throw new Error("No token to clear");
        }

        await new Promise<void>((resolve) => {
          chrome.identity.removeCachedAuthToken({ token }, () => {
            resolve();
          });
        });

      } catch (error) {
      }
    } else {
      // Use cross-browser service for Edge and other browsers
      await crossBrowserGoogleAuthService.clearToken();
    }
  }
}

export const googleAuthService = new GoogleAuthService();
