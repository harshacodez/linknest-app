// Build-time configuration, see .env.example
export const BACKEND_URL =
  import.meta.env.VITE_API_URL || "http://localhost:8000";

export const FEEDBACK_URL = import.meta.env.VITE_FEEDBACK_URL || "";

export const PAYPAL_CONFIG = {
  clientId: import.meta.env.VITE_PAYPAL_CLIENT_ID || "",
  currency: "USD",
};
