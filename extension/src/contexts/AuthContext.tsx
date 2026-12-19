import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
  useRef,
  useCallback,
} from "react";
import authService from "../services/authService";
import { productionLog } from "../utils/debugUtils";
import { resetAuthCheckWindow } from "@/lib/axiosInstance";

// Constants
const TOKEN_REFRESH_INTERVAL_MS = 15 * 60 * 1000; // Refresh token every 15 minutes

interface AuthContextType {
  isAuthenticated: boolean;
  user: any | null;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshAuth: () => Promise<boolean>;
  loading: boolean;
}

export const AuthContext = createContext<AuthContextType>(
  {} as AuthContextType
);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [user, setUser] = useState<any | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // Use a ref to prevent multiple simultaneous auth checks
  const authCheckInProgress = useRef<boolean>(false);

  // Simplified logout function
  const handleLogout = useCallback(async () => {
    productionLog.info("AuthContext: Starting logout");

    try {
      await authService.logout();
      productionLog.info("AuthContext: Logout successful");
    } catch (error) {
      productionLog.error("AuthContext: Logout error", error);
    } finally {
      // Always clear the auth state
      setIsAuthenticated(false);
      setUser(null);
      setLoading(false);

      // Clear any auth state in the authService
      authService.resetAuthState();

      // Verify logout worked
      setTimeout(async () => {
        try {
          const stillAuthenticated = await authService.isAuthenticated();
          if (stillAuthenticated) {
            productionLog.error("User still authenticated after logout!");
          } else {
            productionLog.debug("Logout verification successful");
          }
        } catch (error) {
          productionLog.debug(
            "Logout verification successful - auth check failed as expected"
          );
        }
      }, 1000);

      // Simple redirect to auth page
      if (typeof chrome !== "undefined" && chrome.runtime) {
        // Chrome extension context
        const authUrl = chrome.runtime.getURL("viewer.html") + "#/auth";
        window.location.href = authUrl;
      } else {
        // Regular web app
        window.location.href = "/auth";
      }
      productionLog.info("AuthContext: Logout completed");
    }
  }, []);

  // Handle token refresh - simplified
  const handleTokenRefresh = useCallback(async () => {
    if (!isAuthenticated) return;

    try {
      const refreshed = await authService.refreshToken();
      if (!refreshed) {
        // If refresh failed, check if we're still authenticated
        const isAuth = await authService.isAuthenticated();
        if (!isAuth) {
          productionLog.warn("No longer authenticated after refresh failure");
          await handleLogout();
        }
      }
    } catch (error) {
      productionLog.error("Background token refresh error", error);
    }
  }, [isAuthenticated, handleLogout]);

  useEffect(() => {
    // Simple initial auth check with reasonable delay
    const initialAuthCheckDelay = 800; // Single reasonable delay

    productionLog.debug("AuthContext: Setting up initial auth check", {
      delay: initialAuthCheckDelay,
    });

    const timer = setTimeout(() => {
      checkAuth();
    }, initialAuthCheckDelay);

    // Set up background token refresh
    const refreshInterval = setInterval(
      handleTokenRefresh,
      TOKEN_REFRESH_INTERVAL_MS
    );

    return () => {
      clearTimeout(timer);
      clearInterval(refreshInterval);
    };
  }, []); // Empty dependency array - only run once on mount

  const checkAuth = async () => {
    // Skip if we've already started checking
    if (authCheckInProgress.current) {
      productionLog.debug("Auth check already in progress, skipping");
      return;
    }

    // Set flag to prevent parallel checks
    authCheckInProgress.current = true;

    try {
      const isAuth = await authService.isAuthenticated();
      setIsAuthenticated(isAuth);

      if (isAuth) {
        const userData = await authService.getUserData();
        setUser(userData);
        productionLog.debug("User authenticated and data loaded");
      } else {
        setUser(null);
      }
    } catch (error) {
      productionLog.error("Auth check error", error);
      setIsAuthenticated(false);
      setUser(null);
    } finally {
      setLoading(false);
      // Reset the flag so future checks can proceed
      authCheckInProgress.current = false;
    }
  };

  const refreshAuth = async (): Promise<boolean> => {
    // Skip if already in progress
    if (authCheckInProgress.current) {
      productionLog.debug(
        "Auth check already in progress, skipping refreshAuth"
      );
      return isAuthenticated;
    }

    // Set flag to prevent parallel checks
    authCheckInProgress.current = true;

    // Don't set global loading to true if we're on the auth page
    const isOnAuthPage = window.location.href.includes("/auth");
    if (!isOnAuthPage) {
      setLoading(true);
    }

    try {
      if (isAuthenticated) {
        const refreshed = await authService.refreshToken();
        if (!refreshed) {
          const isAuth = await authService.isAuthenticated();
          setIsAuthenticated(isAuth);

          if (!isAuth) {
            setUser(null);
          }

          return isAuth;
        }
      }

      const isAuth = await authService.isAuthenticated();
      setIsAuthenticated(isAuth);

      if (isAuth && !user) {
        const userData = await authService.getUserData();
        setUser(userData);
      } else if (!isAuth) {
        setUser(null);
      }

      return isAuth;
    } catch (error) {
      productionLog.error("Refresh auth error", error);
      setIsAuthenticated(false);
      setUser(null);
      return false;
    } finally {
      // Only reset loading if we set it to true
      if (!isOnAuthPage) {
        setLoading(false);
      }
      // Reset the flag so future checks can proceed
      authCheckInProgress.current = false;
    }
  };

  const login = async (username: string, password: string) => {
    // Don't set global loading to true if we're on the auth page
    const isOnAuthPage = window.location.href.includes("/auth");

    productionLog.info("AuthContext: Login starting", {
      isOnAuthPage,
      currentLoading: loading,
      currentIsAuthenticated: isAuthenticated,
    });

    if (!isOnAuthPage) {
      setLoading(true);
      productionLog.debug(
        "AuthContext: Set loading to true (not on auth page)"
      );
    }

    try {
      productionLog.debug("AuthContext: Starting login for user:", username);

      // Reset any auth state tracking
      authService.resetAuthState();

      const response = await authService.login({ username, password });

      productionLog.info("AuthContext: Login API call successful");

      setIsAuthenticated(true);
      productionLog.debug("AuthContext: Set isAuthenticated to true");

      if (response.user) {
        setUser(response.user);
        productionLog.debug("AuthContext: User data set from response");
      } else {
        productionLog.debug("AuthContext: Fetching user data separately...");
        const userData = await authService.fetchCurrentUser();
        setUser(userData || { username });
        productionLog.debug("AuthContext: User data fetched and set");
      }

      // Reset the auth check window to prevent race conditions on future page loads
      resetAuthCheckWindow();

      // Always set loading to false after successful login
      setLoading(false);
      productionLog.info("AuthContext: Login completed successfully");
    } catch (error: any) {
      productionLog.error("AuthContext: Login error", {
        message: error?.message,
        status: error?.response?.status,
        data: error?.response?.data,
      });

      setIsAuthenticated(false);
      setUser(null);

      // Preserve the original error structure for better error handling upstream
      if (error?.response?.data?.detail || error?.response?.data?.message) {
        productionLog.debug(
          "AuthContext: Throwing original error with API details"
        );
        throw error; // Preserve the original axios error structure
      } else {
        // Only create a new Error if we don't have a structured error
        const errorMessage = error.message || "Login failed. Please try again.";
        productionLog.debug(
          "AuthContext: Creating new error with message:",
          errorMessage
        );
        throw new Error(errorMessage);
      }
    } finally {
      // Only reset loading if we set it to true (and login failed)
      if (!isOnAuthPage) {
        setLoading(false);
        productionLog.debug(
          "AuthContext: Set loading to false in finally block"
        );
      }
    }
  };

  const logout = async () => {
    return handleLogout();
  };

  const value = {
    isAuthenticated,
    user,
    login,
    logout,
    refreshAuth,
    loading,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
