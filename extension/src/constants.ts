// Build-time configuration, see .env.example
export const BACKEND_URL =
  import.meta.env.VITE_BACKEND_URL || "http://localhost:8000";

export const DOMAIN_URL =
  import.meta.env.VITE_DOMAIN_URL || "http://localhost:5173";

export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";

export const getCheckoutUrl = (planType: string) =>
  `${DOMAIN_URL}/checkout/${planType}`;

export const AUTH_FAILURE_EVENT = "linknest:auth_failure";
