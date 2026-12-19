// src/stores/useUserStore.ts
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import authService from "../services/authService";
import { universalStorage } from "@/lib/storage-adapter";

// Create an event system to notify other stores when user state changes
export const USER_EVENTS = {
  LOGOUT: "user-logout",
  LOGIN: "user-login",
  USER_CHANGED: "user-changed",
};

// Function to emit user events that other stores can listen to
export const emitUserEvent = (eventType: string, data?: any) => {
  const event = new CustomEvent(eventType, { detail: data });
  window.dispatchEvent(event);
};

// Function to clear all persisted stores - called on logout
export const clearAllStores = async () => {
  // Clear all storage items that start with "linknest-"
  try {
    // In Chrome extension context, we need to clear chrome.storage
    if (
      typeof chrome !== "undefined" &&
      chrome.storage &&
      chrome.storage.local
    ) {
      // Get all items and filter for linknest keys
      chrome.storage.local.get(null, (items) => {
        const keysToRemove = Object.keys(items).filter((key) =>
          key.startsWith("linknest-")
        );
        if (keysToRemove.length > 0) {
          chrome.storage.local.remove(keysToRemove);
        }
      });
    } else {
      // In regular web context, clear localStorage
      Object.keys(localStorage).forEach((key) => {
        if (key.startsWith("linknest-")) {
          localStorage.removeItem(key);
        }
      });
    }
  } catch (error) {
  }

  // DO NOT NAVIGATE HERE. The calling function should handle navigation.
};

// Define UserState interface
interface UserState {
  // User state
  user: {
    username: string;
    email?: string;
    id?: string;
    plan?: "free" | "pro_monthly" | "pro_yearly";
    [key: string]: any; // For any additional user properties
  } | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  userPlan: "free" | "pro_monthly" | "pro_yearly"; // Updated plan types
  isPro: boolean; // Added property to indicate if user has pro subscription

  // Actions
  setUser: (user: UserState["user"]) => void;
  setAuthenticated: (isAuthenticated: boolean) => void;
  clearUser: () => void;
  fetchCurrentUser: () => Promise<void>;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  setUserPlan: (plan: "free" | "pro_monthly" | "pro_yearly") => void; // Add method to update user plan
}

export const useUserStore = create<UserState>()(
  persist(
    (set, get) => ({
      // Initial state
      user: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,
      userPlan: "free", // Default user plan
      isPro: false, // Default isPro value

      // Actions
      setUser: (user) => {
        const previousUser = get().user;
        const newUserId = user?.id;
        const previousUserId = previousUser?.id;

        // Set the new user state
        set({
          user,
          userPlan: user?.plan || "free", // Update plan when setting user
          isPro: Boolean(user?.plan && user.plan.startsWith("pro")), // Update isPro flag based on plan
        });

        // Emit user changed event if the user ID changed (meaning a different user logged in)
        if (newUserId !== previousUserId) {
          emitUserEvent(USER_EVENTS.USER_CHANGED, { userId: newUserId });
        }
      },

      setAuthenticated: (isAuthenticated) => set({ isAuthenticated }),

      clearUser: () => {
        set({
          user: null,
          isAuthenticated: false,
          userPlan: "free", // Reset plan on clear
          isPro: false, // Reset isPro on clear
        });

        // Emit logout event
        emitUserEvent(USER_EVENTS.LOGOUT);
      },

      fetchCurrentUser: async () => {
        try {
          // Prevent multiple simultaneous calls
          if (get().isLoading) {
            return;
          }

          // Debounce check - don't fetch if we've fetched recently (past 500ms - reduced from 2000ms)
          const lastFetchTimestamp = sessionStorage.getItem("last_user_fetch");
          const now = Date.now();
          if (lastFetchTimestamp && now - parseInt(lastFetchTimestamp) < 500) {
            return;
          }

          // Update timestamp
          sessionStorage.setItem("last_user_fetch", now.toString());

          set({ isLoading: true, error: null });
          const isAuth = await authService.isAuthenticated();

          if (isAuth) {
            // Try to fetch fresh user data from the backend first
            const userData = await authService.fetchCurrentUser();

            if (userData) {
              const previousUser = get().user;
              const newUserId = userData?.id;
              const previousUserId = previousUser?.id;

              set({
                user: userData,
                isAuthenticated: true,
                isLoading: false,
                userPlan: userData.plan || "free", // Use the plan from backend or default to "free"
                isPro: Boolean(
                  userData.plan && userData.plan.startsWith("pro")
                ), // Set isPro based on plan
              });

              // If user ID changed, emit event
              if (newUserId && newUserId !== previousUserId) {
                emitUserEvent(USER_EVENTS.USER_CHANGED, { userId: newUserId });
              }
            } else {
              // Fall back to stored user data if API call fails
              const storedUserData = await authService.getUserData();

              if (storedUserData) {
                set({
                  user: storedUserData,
                  isAuthenticated: true,
                  isLoading: false,
                  userPlan: storedUserData?.plan || "free", // Use the plan from backend or default to "free"
                  isPro: Boolean(
                    storedUserData?.plan &&
                      storedUserData.plan.startsWith("pro")
                  ), // Set isPro based on plan
                });
              } else {
                // No user data from API or storage - handle as auth failure
                set({
                  user: null,
                  isAuthenticated: false,
                  isLoading: false,
                  userPlan: "free",
                  isPro: false,
                });
              }
            }
          } else {
            set({
              user: null,
              isAuthenticated: false,
              isLoading: false,
              userPlan: "free",
              isPro: false,
            });

            // If previously authenticated, emit logout event
            if (get().isAuthenticated) {
              emitUserEvent(USER_EVENTS.LOGOUT);
            }
          }
        } catch (error) {
          set({
            user: null,
            isAuthenticated: false,
            error:
              error instanceof Error ? error.message : "Failed to fetch user",
            isLoading: false,
            userPlan: "free",
            isPro: false,
          });
        }
      },

      login: async (username, password) => {
        try {
          set({ isLoading: true, error: null });
          const response = await authService.login({ username, password });

          // After successful login, fetch the complete user data
          const userData = await authService.fetchCurrentUser();

          if (userData) {
            set({
              user: userData,
              isAuthenticated: true,
              isLoading: false,
              userPlan: userData.plan || "free", // Use the plan from backend or default to "free"
              isPro: Boolean(userData.plan && userData.plan.startsWith("pro")), // Set isPro based on plan
            });

            // Emit login event with user ID
            emitUserEvent(USER_EVENTS.LOGIN, { userId: userData.id });
          } else {
            // Fallback to the basic user info if the API call fails
            set({
              user: response.user || { username },
              isAuthenticated: true,
              isLoading: false,
              userPlan: response.user?.plan || "free", // Use the plan from response or default to "free"
              isPro: Boolean(
                response.user?.plan && response.user.plan.startsWith("pro")
              ), // Set isPro based on plan
            });

            // Emit login event
            emitUserEvent(USER_EVENTS.LOGIN, { userId: response.user?.id });
          }
        } catch (error) {
          set({
            error: error instanceof Error ? error.message : "Failed to login",
            isLoading: false,
          });
          throw error;
        }
      },

      logout: async () => {
        try {
          set({ isLoading: true });
          await authService.logout();

          // First, clear the local user store (doesn't clear localStorage yet)
          set({
            user: null,
            isAuthenticated: false,
            isLoading: false,
            error: null,
            userPlan: "free", // Reset plan on logout
          });

          // Then, emit logout event for other components to react
          emitUserEvent(USER_EVENTS.LOGOUT);

          // Show logout success toast if in Chrome extension
          if (typeof chrome !== "undefined" && chrome.runtime) {
            try {
              // Use toast-unified to show toast in the current tab
              const { toasts, showToastInWebPage } = await import(
                "@/lib/toast-unified"
              );

              // First try to show toast in the web page
              chrome.tabs.query(
                { active: true, currentWindow: true },
                (tabs) => {
                  if (tabs[0]?.id) {
                    showToastInWebPage("Logout successful", "info");
                  }
                }
              );
            } catch (error) {
            }
          }

          // Finally, clear all persisted stores and reload app
          await clearAllStores();

          // After everything is cleared, manually redirect to the auth page.
          // This is now the ONLY place this should happen after a logout.
          if (typeof chrome !== "undefined" && chrome.runtime) {
            const authUrl = chrome.runtime.getURL("viewer.html") + "#/auth";
            window.location.href = authUrl;
          } else {
            window.location.href = "/auth";
          }
        } catch (error) {
          set({
            error: error instanceof Error ? error.message : "Failed to logout",
            isLoading: false,
          });
          throw error;
        }
      },

      setUserPlan: (plan) =>
        set({
          userPlan: plan,
          isPro: Boolean(plan && plan.startsWith("pro")),
        }), // Add setUserPlan action
    }),
    {
      name: "linknest-user-storage", // Storage key
      partialize: (state) => ({
        user: state.user,
        isAuthenticated: state.isAuthenticated,
        userPlan: state.userPlan, // Add userPlan to persisted state
      }),
      storage: createJSONStorage(() => universalStorage),
    }
  )
);
// Helper function to redirect to auth page with proper extension context handling
export const redirectToAuthPage = () => {
  // Don't redirect if we're already on the auth page
  if (window.location.href.includes("/auth")) {
    return;
  }


  // Handle Chrome extension context
  if (typeof chrome !== "undefined" && chrome.runtime) {
    try {
      const authUrl = chrome.runtime.getURL("viewer.html") + "#/auth";

      // Check if we have chrome.tabs API available (content script vs popup vs viewer)
      if (chrome.tabs) {
        // We're in a background script or popup context
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
          if (chrome.runtime.lastError) {
            // Fallback to direct location change
            window.location.href = authUrl;
            return;
          }

          if (tabs[0]?.id) {
            chrome.tabs.update(tabs[0].id, { url: authUrl }, () => {
              if (chrome.runtime.lastError) {
                // Fallback to direct location change
                window.location.href = authUrl;
              } else {
              }
            });
          } else {
            window.location.href = authUrl;
          }
        });
      } else {
        // We're in a viewer or content script context without tabs API
        window.location.href = authUrl;
      }
    } catch (error) {
      // Fallback to direct location change with extension URL
      try {
        const authUrl = chrome.runtime.getURL("viewer.html") + "#/auth";
        window.location.href = authUrl;
      } catch (fallbackError) {
        // Ultimate fallback
        window.location.href = "/auth";
      }
    }
  } else {
    // Regular web app navigation
    window.location.href = "/auth";
  }
};
