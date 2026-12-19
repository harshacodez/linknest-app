/**
 * 🔐 Cross-Browser Google OAuth Service
 *
 * Provides Google OAuth authentication that works across different browsers
 * by using the appropriate authentication method based on browser support.
 */

import { BrowserDetector } from "../utils/browserDetection";
import { GoogleUserProfile } from "./googleAuth";
import { getOAuthConfig } from "../config/oauth";

export interface GoogleOAuthConfig {
  clientId: string;
  redirectUri: string;
  scopes: string[];
}

export class CrossBrowserGoogleAuthService {
  private config: GoogleOAuthConfig;

  constructor() {
    // Get OAuth configuration from centralized config
    const oauthConfig = getOAuthConfig();
    this.config = {
      clientId: oauthConfig.clientId,
      redirectUri: oauthConfig.redirectUri || "",
      scopes: oauthConfig.scopes,
    };

  }

  /**
   * Authenticate user with Google using the appropriate method for the current browser
   */
  async login(): Promise<GoogleUserProfile> {

    const browserInfo = BrowserDetector.detect();

    try {
      let token: string;

      if (browserInfo.supportsGetAuthToken) {
        // Use chrome.identity.getAuthToken for Chrome and Brave
        token = await this.getAuthTokenMethod();
      } else {
        // Use chrome.identity.launchWebAuthFlow for Edge and other browsers
        token = await this.launchWebAuthFlowMethod();
      }

      // Fetch user profile using the token
      const userProfile = await this.fetchGoogleUserProfile(token);

      return userProfile;
    } catch (error) {
      throw error;
    }
  }

  /**
   * Use chrome.identity.getAuthToken (works in Chrome and Brave)
   */
  private async getAuthTokenMethod(): Promise<string> {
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
   * Use chrome.identity.launchWebAuthFlow (works in Edge and other browsers)
   */
  private async launchWebAuthFlowMethod(): Promise<string> {
    // Construct Google OAuth URL
    const authUrl = this.buildGoogleOAuthUrl();

    return new Promise((resolve, reject) => {
      chrome.identity.launchWebAuthFlow(
        {
          url: authUrl,
          interactive: true,
        },
        (responseUrl) => {
          if (chrome.runtime.lastError) {
            const errMsg = `Google OAuth Error: ${chrome.runtime.lastError.message}`;
            reject(new Error(errMsg));
            return;
          }

          if (!responseUrl) {
            const errMsg = "Google OAuth Error: No response URL received.";
            reject(new Error(errMsg));
            return;
          }

          try {
            // Extract access token from response URL
            const token = this.extractTokenFromUrl(responseUrl);
            resolve(token);
          } catch (error) {
            reject(error);
          }
        }
      );
    });
  }

  /**
   * Build Google OAuth URL for launchWebAuthFlow
   */
  private buildGoogleOAuthUrl(): string {
    const params = new URLSearchParams({
      client_id: this.config.clientId,
      redirect_uri: this.config.redirectUri,
      response_type: "token",
      scope: this.config.scopes.join(" "),
      access_type: "online",
      include_granted_scopes: "true",
    });

    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  }

  /**
   * Extract access token from OAuth response URL
   */
  private extractTokenFromUrl(responseUrl: string): string {

    // Parse the URL fragment
    const url = new URL(responseUrl);
    const fragment = url.hash.substring(1); // Remove the '#'
    const params = new URLSearchParams(fragment);

    const accessToken = params.get("access_token");
    const error = params.get("error");

    if (error) {
      throw new Error(`Google OAuth Error: ${error}`);
    }

    if (!accessToken) {
      throw new Error(
        "Google OAuth Error: No access token found in response URL."
      );
    }

    return accessToken;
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
          await this.clearCachedToken(accessToken);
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
   * Clear cached Google auth token (only works for getAuthToken method)
   */
  private async clearCachedToken(token: string): Promise<void> {
    return new Promise<void>((resolve) => {
      try {
        chrome.identity.removeCachedAuthToken({ token }, () => {
          resolve();
        });
      } catch (error) {
        resolve();
      }
    });
  }

  /**
   * Clear cached Google auth token (public method)
   */
  async clearToken(): Promise<void> {
    try {
      if (BrowserDetector.supportsGetAuthToken()) {
        // For browsers that support getAuthToken, get the current token and clear it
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

        if (token) {
          await this.clearCachedToken(token);
        }
      } else {
        // For browsers using launchWebAuthFlow, there's no cached token to clear
      }
    } catch (error) {
    }
  }
}

export const crossBrowserGoogleAuthService =
  new CrossBrowserGoogleAuthService();
