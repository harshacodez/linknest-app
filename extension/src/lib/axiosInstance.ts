// src/lib/axiosInstance.ts
import axios, { AxiosError } from "axios";
import { useUserStore } from "@/stores/useUserStore";
import { BACKEND_URL, AUTH_FAILURE_EVENT } from "@/constants";
import { productionLog } from "@/utils/debugUtils";


// Flag to prevent multiple refresh requests
let isRefreshing = false;
// Store pending requests that should be retried after token refresh
let failedQueue: { resolve: Function; reject: Function }[] = [];

// Track if we're in the initial auth check window to prevent race conditions
let initialAuthCheckComplete = false;
let initialAuthCheckTimeout: NodeJS.Timeout | null = null;

// Initialize the initial auth check window
const initializeAuthCheckWindow = () => {
  if (initialAuthCheckTimeout) {
    clearTimeout(initialAuthCheckTimeout);
  }

  // Set a longer timeout for post-redirect scenarios
  const isPostRedirect =
    typeof window !== "undefined" &&
    (document.referrer.includes("google") ||
      window.location.href.includes("?") ||
      window.location.hash.includes("?"));

  const timeout = isPostRedirect ? 3000 : 1000; // 3 seconds for redirects, 1 second for normal loads

  initialAuthCheckTimeout = setTimeout(() => {
    initialAuthCheckComplete = true;
    productionLog.debug("Initial auth check window completed");
  }, timeout);

  productionLog.debug("Initial auth check window started", {
    timeout,
    isPostRedirect,
  });
};

// Initialize the auth check window when the module loads
if (typeof window !== "undefined") {
  initializeAuthCheckWindow();
}

// Export function to reset the auth check window (useful after logout/login)
export const resetAuthCheckWindow = () => {
  initialAuthCheckComplete = false;
  initializeAuthCheckWindow();
};

// Helper to determine if we're in a popup context and if window exists
const isInPopup = () => {
  return (
    typeof window !== "undefined" &&
    window.location &&
    window.location.pathname.includes("popup.html")
  );
};

// Check if we're in a browser environment with window object
const isBrowserEnv = typeof window !== "undefined";

// Custom event for authentication failures in popup

// Process the queue of failed requests
const processQueue = (error: any = null) => {
  failedQueue.forEach((promise) => {
    if (error) {
      promise.reject(error);
    } else {
      promise.resolve();
    }
  });

  failedQueue = [];
};

// Helper function to handle redirect to auth page
const handleAuthFailure = () => {
  // For popup: dispatch custom event that PopupContent can listen for
  if (typeof window !== "undefined" && isInPopup()) {
    productionLog.debug("In popup - dispatching auth failure event");
    window.dispatchEvent(new CustomEvent(AUTH_FAILURE_EVENT));
  } else {
    // Instead of hard-redirecting (which broke the UX), just emit an event.
    // The UI (ProtectedRoute) can decide what to do.
    productionLog.debug("Auth failure detected – emitting AUTH_FAILURE_EVENT");
    window.dispatchEvent(new CustomEvent(AUTH_FAILURE_EVENT));
  }
};

// Fallback redirect function when dynamic imports fail
const redirectFallback = () => {
  if (typeof window !== "undefined") {
    window.location.href = "/auth";
  }
};

// Create axios instance
const axiosInstance = axios.create({
  baseURL: BACKEND_URL,
  timeout: 30000, // 30 second timeout
  withCredentials: true, // Include cookies in requests
  headers: {
    "Content-Type": "application/json",
  },
});

// Request interceptor for logging and request ID
axiosInstance.interceptors.request.use(
  (config) => {
    // Add unique request ID for tracking
    const requestId = Math.random().toString(36).substring(2, 15);
    config.headers["X-Request-ID"] = requestId;

    productionLog.debug(`API Request [${requestId}]`, {
      method: config.method?.toUpperCase(),
      url: config.url,
      baseURL: config.baseURL,
      timeout: config.timeout,
      timestamp: new Date().toISOString(),
    });

    return config;
  },
  (error) => {
    productionLog.error("Request interceptor error", error);
    return Promise.reject(error);
  }
);

// Response interceptor with simplified token refresh
axiosInstance.interceptors.response.use(
  (response) => {
    const requestId = response.config.headers["X-Request-ID"] || "unknown";
    const duration = response.headers["x-response-time"] || "unknown";

    productionLog.debug(`API Response [${requestId}]`, {
      status: response.status,
      url: response.config.url,
      method: response.config.method?.toUpperCase(),
      duration: duration,
      timestamp: new Date().toISOString(),
    });

    return response;
  },
  async (error) => {
    const originalRequest = error.config;
    const requestId = originalRequest?.headers?.["X-Request-ID"] || "unknown";

    productionLog.error(`API Error [${requestId}]`, {
      status: error.response?.status,
      statusText: error.response?.statusText,
      url: originalRequest?.url,
      method: originalRequest?.method?.toUpperCase(),
      message: error.message,
      timestamp: new Date().toISOString(),
    });

    // Prevent infinite loops - don't retry if the failed request was refresh, logout, or login
    const isRefreshEndpoint = originalRequest?.url?.includes("auth/refresh");
    const isLogoutEndpoint = originalRequest?.url?.includes("auth/logout");
    const isLoginEndpoint = originalRequest?.url?.includes("auth/login");

    // Handle token expiration with single refresh attempt
    if (
      error.response?.status === 401 &&
      !originalRequest?._retry &&
      !isRefreshEndpoint &&
      !isLogoutEndpoint &&
      !isLoginEndpoint
    ) {
      if (isRefreshing) {
        // If a refresh is already in progress, add this request to the queue
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then(() => {
            return axiosInstance(originalRequest);
          })
          .catch((err) => {
            return Promise.reject(err);
          });
      }

      // Mark this request as retried to prevent loops
      originalRequest._retry = true;
      isRefreshing = true;

      try {
        // Try to refresh the token (single attempt)
        productionLog.debug("Attempting token refresh for 401 error");
        await axiosInstance.post("/auth/refresh");

        // If successful, retry the original request
        processQueue();
        isRefreshing = false;
        productionLog.debug(
          "Token refresh successful, retrying original request"
        );
        return axiosInstance(originalRequest);
      } catch (refreshError) {
        // If refresh fails, process the queue with an error
        processQueue(refreshError);
        isRefreshing = false;

        productionLog.warn("Token refresh failed, handling auth failure");

        // Try to logout to clear invalid credentials
        try {
          await axiosInstance.post("/auth/logout");
        } catch (logoutError) {
          productionLog.error(
            "Logout error after refresh failure",
            logoutError
          );
        }

        // Use the unified auth failure handler
        handleAuthFailure();

        return Promise.reject(refreshError);
      }
    }

    // Handle specific status codes globally
    if (error.response?.status === 401) {
      productionLog.warn("Unauthorized access detected", {
        url: error.config?.url,
        method: error.config?.method,
        timestamp: new Date().toISOString(),
        initialAuthCheckComplete,
      });

      // During the initial auth check window, don't trigger auth failure for /auth/me calls
      // This prevents race conditions after redirects from Google signup
      const isAuthMeEndpoint = originalRequest?.url?.includes("auth/me");
      const shouldSkipAuthFailure =
        !initialAuthCheckComplete && isAuthMeEndpoint;

      if (shouldSkipAuthFailure) {
        productionLog.debug(
          "Skipping auth failure handling during initial auth check window",
          {
            url: originalRequest?.url,
            initialAuthCheckComplete,
            isAuthMeEndpoint,
          }
        );
      } else {
        // Use the unified auth failure handler for all other 401s
        handleAuthFailure();
      }
    }

    // Handle network errors
    if (!error.response) {
      productionLog.error("Network error detected", {
        message: error.message,
        code: error.code,
        url: error.config?.url,
      });
    }

    // Handle timeout errors
    if (error.code === "ECONNABORTED") {
      productionLog.error("Request timeout", {
        url: error.config?.url,
        timeout: error.config?.timeout,
      });
    }

    // Handle server errors (5xx)
    if (error.response?.status >= 500) {
      productionLog.error("Server error detected", {
        status: error.response.status,
        url: error.config?.url,
        data: error.response?.data,
      });
    }

    // Return rejected promise to allow chaining .catch() handlers
    return Promise.reject(error);
  }
);

// Request interceptor to ensure trailing slashes, but skip for DELETE requests and auth endpoints
// DELETE requests often need the exact URL format without trailing slashes
// Auth endpoints also don't need trailing slashes and can cause redirect loops
// Collection and link endpoints also don't need trailing slashes
axiosInstance.interceptors.request.use(
  async (config) => {
    // Don't modify DELETE request URLs - they need to be precise
    if (config.method?.toLowerCase() === "delete") {
      return config;
    }

    // Don't add trailing slashes to auth endpoints to prevent redirect loops
    if (config.url && config.url.includes("/auth/")) {
      return config;
    }

    // Don't add trailing slashes to collection endpoints to prevent 307 redirects
    if (config.url && config.url.includes("/collections/")) {
      return config;
    }

    // Don't add trailing slashes to link endpoints to prevent 307 redirects
    if (config.url && config.url.includes("/links/")) {
      return config;
    }

    // For other methods, ensure URL paths end with trailing slash to prevent 307 redirects
    if (config.url && !config.url.endsWith("/") && !config.url.includes("?")) {
      config.url = `${config.url}/`;
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

export { AUTH_FAILURE_EVENT };
export default axiosInstance;
