// src/services/authService.ts
import axiosInstance from "../lib/axiosInstance";
import storageService from "./storageService";
import axios from "axios";
import { useUserStore } from "../stores/useUserStore";
import { redirectToAuthPage } from "@/stores/useUserStore";
import { productionLog } from "../utils/debugUtils";
import { BrowserDetector } from "../utils/browserDetection";
import { crossBrowserGoogleAuthService } from "./crossBrowserGoogleAuth";

// Constants
const USER_KEY = "userData";

// Keep track of auth state - simple flags
let isAuthCheckInProgress = false;
let isRefreshInProgress = false;
let isLoggedOut = false;

// Types
interface LoginCredentials {
  username: string;
  password: string;
}

interface LoginResponse {
  token_type: string;
  user?: any;
}

// Simple user data storage with error handling
const saveUserData = async (user: any): Promise<void> => {
  try {
    await storageService.setItem(USER_KEY, JSON.stringify(user));
    productionLog.debug("User data saved");
  } catch (error) {
    productionLog.error("Failed to save user data", error);
    // Don't throw - continue operation
  }
};

const getUserData = async (): Promise<any | null> => {
  try {
    const userData = await storageService.getItem(USER_KEY);
    return userData ? JSON.parse(userData) : null;
  } catch (error) {
    productionLog.error("Failed to retrieve user data", error);
    return null;
  }
};

const removeUserData = async (): Promise<void> => {
  try {
    await storageService.removeItem(USER_KEY);
    productionLog.debug("User data removed");
  } catch (error) {
    productionLog.error("Failed to remove user data", error);
    // Don't throw - continue with logout
  }
};

export const authService = {
  login: async (credentials: LoginCredentials): Promise<LoginResponse> => {
    try {
      productionLog.info("Starting login");

      // Reset auth state to prevent interference with previous sessions
      isLoggedOut = false;
      isAuthCheckInProgress = false;
      isRefreshInProgress = false;

      // Convert credentials to form data format as expected by OAuth2
      const formData = new URLSearchParams();
      formData.append("username", credentials.username);
      formData.append("password", credentials.password);

      const response = await axiosInstance.post(
        "/auth/login",
        formData.toString(),
        {
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
          },
        }
      );

      productionLog.info("Login successful");

      // Save user data
      if (response.data.user) {
        await saveUserData(response.data.user);
      }

      return response.data;
    } catch (error: any) {
      productionLog.error("Login failed", {
        status: error.response?.status,
        message: error.message,
      });

      // Preserve the original axios error structure
      throw error;
    }
  },

  register: async (userData: any): Promise<any> => {
    try {
      const response = await axiosInstance.post("/auth/register", userData);
      productionLog.info("Registration successful");
      return response.data;
    } catch (error) {
      productionLog.error("Registration failed", error);
      throw error;
    }
  },

  logout: async (): Promise<void> => {
    productionLog.info("Starting logout");

    // If already logged out, don't repeat
    if (isLoggedOut) {
      productionLog.info("Already logged out");
      return;
    }

    isLoggedOut = true;

    try {
      // Call backend logout - single attempt, don't retry
      await axiosInstance.post("/auth/logout");
      productionLog.info("Backend logout successful");
    } catch (error) {
      productionLog.error("Backend logout failed", error);
      // Continue with local cleanup regardless
    } finally {
      // Always clean up locally
      await removeUserData();

      // Clear Google auth token if available
      try {
        // Use cross-browser compatible token clearing
        await crossBrowserGoogleAuthService.clearToken();
        productionLog.info("Google auth token cleared");
      } catch (error) {
        productionLog.debug(
          "No Google token to clear or error clearing:",
          error
        );
      }

      // Reset auth state flags
      isAuthCheckInProgress = false;
      isRefreshInProgress = false;

      productionLog.info("Logout completed");
    }
  },

  isAuthenticated: async (): Promise<boolean> => {
    // If logged out, don't try to authenticate
    if (isLoggedOut) {
      productionLog.debug("User is logged out");
      return false;
    }

    // Prevent multiple parallel auth checks
    if (isAuthCheckInProgress) {
      productionLog.debug("Auth check in progress, using cached data");
      const userData = await getUserData();
      return !!userData;
    }

    isAuthCheckInProgress = true;

    try {
      // Step 1: Check if user is present (single attempt)
      productionLog.debug("Checking user authentication");
      const response = await axiosInstance.get("/auth/me");

      if (response.data) {
        // User is present - save data and return true
        await saveUserData(response.data);
        const userStore = useUserStore.getState();
        userStore.setUserPlan(response.data.plan || "free");

        isAuthCheckInProgress = false;
        productionLog.debug("User authenticated successfully");
        return true;
      }

      // No user data - not authenticated
      isAuthCheckInProgress = false;
      return false;
    } catch (error) {
      // Step 2: If 401, try refresh token (single attempt)
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        productionLog.debug("Got 401, trying token refresh");

        try {
          const refreshSuccessful = await authService.refreshToken();

          if (refreshSuccessful) {
            // Refresh worked - try auth check again (single attempt)
            productionLog.debug("Refresh successful, checking auth again");
            const retryResponse = await axiosInstance.get("/auth/me");

            if (retryResponse.data) {
              await saveUserData(retryResponse.data);
              const userStore = useUserStore.getState();
              userStore.setUserPlan(retryResponse.data.plan || "free");

              isAuthCheckInProgress = false;
              productionLog.debug("User authenticated after refresh");
              return true;
            }
          }

          // Step 3: Still not present? User is logged out
          productionLog.warn("User not authenticated after refresh attempt");
          await authService.logout();
          isAuthCheckInProgress = false;
          return false;
        } catch (refreshError) {
          // Refresh failed - user is logged out
          productionLog.warn("Token refresh failed, logging out");
          await authService.logout();
          isAuthCheckInProgress = false;
          return false;
        }
      }

      // Other errors - treat as not authenticated
      productionLog.error("Auth check failed", error);
      isAuthCheckInProgress = false;
      return false;
    }
  },

  refreshToken: async (): Promise<boolean> => {
    // If logged out, don't try to refresh
    if (isLoggedOut) {
      productionLog.debug("User logged out, skipping refresh");
      return false;
    }

    // Prevent multiple parallel refresh attempts
    if (isRefreshInProgress) {
      productionLog.debug("Refresh already in progress");
      return false;
    }

    isRefreshInProgress = true;

    try {
      productionLog.debug("Attempting token refresh");
      const response = await axiosInstance.post("/auth/refresh");

      // Save user data if provided
      if (response.data.user) {
        await saveUserData(response.data.user);
      }

      isRefreshInProgress = false;
      productionLog.debug("Token refresh successful");
      return true;
    } catch (error) {
      productionLog.error("Token refresh failed", error);

      // Clear user data on failed refresh
      await removeUserData();
      isRefreshInProgress = false;

      // Mark as logged out to prevent further attempts
      isLoggedOut = true;

      return false;
    }
  },

  fetchCurrentUser: async (): Promise<any> => {
    // If logged out, don't try to fetch
    if (isLoggedOut) {
      productionLog.debug("User logged out, skipping user fetch");
      return null;
    }

    try {
      const response = await axiosInstance.get("/auth/me");
      const userData = response.data;

      await saveUserData(userData);

      // Update user store
      const userStore = useUserStore.getState();
      userStore.setUserPlan(userData.plan || "free");

      productionLog.debug("User data fetched successfully");
      return userData;
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        // Try refresh once
        const refreshSuccessful = await authService.refreshToken();

        if (refreshSuccessful) {
          try {
            const retryResponse = await axiosInstance.get("/auth/me");
            const userData = retryResponse.data;

            await saveUserData(userData);
            const userStore = useUserStore.getState();
            userStore.setUserPlan(userData.plan || "free");

            productionLog.debug("User data fetched after refresh");
            return userData;
          } catch (retryError) {
            productionLog.error(
              "Failed to fetch user after refresh",
              retryError
            );
            await authService.logout();
            return null;
          }
        } else {
          productionLog.warn("Refresh failed, logging out");
          await authService.logout();
          return null;
        }
      }

      productionLog.error("Failed to fetch user data", error);
      return null;
    }
  },

  getUserData: async (): Promise<any | null> => {
    return getUserData();
  },

  // Reset auth state for testing/debugging
  resetAuthState: (): void => {
    isLoggedOut = false;
    isAuthCheckInProgress = false;
    isRefreshInProgress = false;
    productionLog.debug("Auth state reset");
  },

  // Password reset functions with proper response handling
  sendPasswordResetOTP: async (username: string): Promise<any> => {
    try {
      const response = await axiosInstance.post("/auth/forgot-password", {
        username,
      });
      productionLog.info("Password reset OTP sent successfully");
      return response.data;
    } catch (error) {
      productionLog.error("Failed to send reset OTP", error);
      throw error;
    }
  },

  verifyPasswordResetOTP: async (
    username: string,
    otp: string
  ): Promise<boolean> => {
    try {
      const response = await axiosInstance.post("/auth/verify-reset-otp", {
        username,
        otp,
      });
      productionLog.info("OTP verified successfully");
      return response.data.valid;
    } catch (error) {
      productionLog.error("OTP verification failed", error);
      throw error;
    }
  },

  resetPassword: async (
    username: string,
    otp: string,
    newPassword: string
  ): Promise<void> => {
    try {
      await axiosInstance.post("/auth/reset-password", {
        username,
        otp,
        new_password: newPassword,
      });
      productionLog.info("Password reset successful");
    } catch (error) {
      productionLog.error("Password reset failed", error);
      throw error;
    }
  },
};

export default authService;
