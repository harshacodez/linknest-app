/**
 * 🔐 OAuth Configuration for LinkNest Extension
 *
 * Centralized configuration for Google OAuth that integrates with JWT token system
 */

import { GOOGLE_CLIENT_ID } from "@/constants";

export interface OAuthConfig {
  clientId: string;
  scopes: string[];
  redirectUri?: string;
}

export const GOOGLE_OAUTH_CONFIG: OAuthConfig = {
  clientId: GOOGLE_CLIENT_ID,
  scopes: [
    "https://www.googleapis.com/auth/userinfo.email",
    "https://www.googleapis.com/auth/userinfo.profile",
  ],
};

/**
 * Get OAuth configuration with dynamic redirect URI based on extension ID
 */
export const getOAuthConfig = (): OAuthConfig => {
  const config = { ...GOOGLE_OAUTH_CONFIG };

  // Set redirect URI dynamically based on extension ID
  if (typeof chrome !== "undefined" && chrome?.runtime?.id) {
    config.redirectUri = `https://${chrome.runtime.id}.chromiumapp.org/`;
  }

  return config;
};
