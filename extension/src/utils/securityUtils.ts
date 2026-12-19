export interface SecurityError {
  type: "warning" | "error" | "critical" | "info" | "success";
  message: string;
  remainingAttempts?: number;
  lockoutMinutes?: number;
  isSecurityRelated: boolean;
}

/**
 * Parse error messages from the backend to extract security information
 */
export function parseSecurityError(error: any): SecurityError {
  let message = "An unexpected error occurred. Please try again.";
  let type: SecurityError["type"] = "error";
  let remainingAttempts: number | undefined;
  let lockoutMinutes: number | undefined;
  let isSecurityRelated = false;

  // Debug logging to help track error structure

  // Check if we have structured security error response from backend
  const errorDetail = error?.response?.data?.detail;

  if (
    errorDetail &&
    typeof errorDetail === "object" &&
    errorDetail.error_type
  ) {
    // Handle structured security error response
    message = errorDetail.message || "Security error occurred";
    remainingAttempts = errorDetail.remaining_attempts;
    lockoutMinutes = errorDetail.lockout_minutes;
    isSecurityRelated = true;

    // Special handling for password reset required
    if (errorDetail.error_type === "password_reset_required") {
      message = "🔒 Account locked - Use 'Forgot Password' to unlock";
      type = "warning"; // Changed from "critical" to "warning" to be less scary
    }
    // Determine type based on backend error_type and status
    else if (
      errorDetail.is_locked ||
      errorDetail.error_type === "account_locked"
    ) {
      type = "critical";
    } else if (
      errorDetail.error_type === "invalid_credentials" &&
      remainingAttempts !== undefined
    ) {
      type = "warning";
    } else {
      type = "error";
    }

    return {
      type,
      message,
      remainingAttempts,
      lockoutMinutes,
      isSecurityRelated,
    };
  }

  // Fallback to text parsing for non-structured responses
  if (errorDetail && typeof errorDetail === "string") {
    message = errorDetail;
  } else if (error?.response?.data?.message) {
    message = error.response.data.message;
  } else if (error?.message) {
    message = error.message;
  } else if (typeof error === "string") {
    message = error;
  }

  // Parse different types of security-related messages

  // 1. Account lockout messages (429 status)
  if (error?.response?.status === 429) {
    isSecurityRelated = true;
    type = "critical";

    // Extract lockout time from message
    const lockoutMatch =
      message.match(/(\d+)\s+minutes?\s+before/i) ||
      message.match(/(\d+)\s+hour[s]?\s+and\s+(\d+)\s+minute[s]?/i);

    if (lockoutMatch) {
      if (lockoutMatch[2]) {
        // Hours and minutes format: "1 hour and 30 minutes"
        lockoutMinutes =
          parseInt(lockoutMatch[1]) * 60 + parseInt(lockoutMatch[2]);
      } else {
        // Minutes only format: "30 minutes"
        lockoutMinutes = parseInt(lockoutMatch[1]);
      }
    }

    // Extract hours-only format
    const hoursMatch = message.match(/(\d+)\s+hour[s]?\s+before/i);
    if (hoursMatch && !lockoutMinutes) {
      lockoutMinutes = parseInt(hoursMatch[1]) * 60;
    }
  }

  // 2. Failed attempts with remaining counter
  const attemptsMatch = message.match(/(\d+)\s+attempts?\s+remaining/i);
  if (attemptsMatch) {
    isSecurityRelated = true;
    type = "warning";
    remainingAttempts = parseInt(attemptsMatch[1]);
  }

  // 3. Account locked due to multiple attempts
  if (
    message.toLowerCase().includes("locked") &&
    message.toLowerCase().includes("multiple")
  ) {
    isSecurityRelated = true;
    type = "critical";
    remainingAttempts = 0;
  }

  // 4. Invalid credentials (generic)
  if (
    message.toLowerCase().includes("invalid") &&
    (message.toLowerCase().includes("password") ||
      message.toLowerCase().includes("username"))
  ) {
    isSecurityRelated = true;

    // If no specific attempt info, treat as general error
    if (!remainingAttempts && !lockoutMinutes) {
      type = "error";
    }
  }

  // 5. Success messages
  if (
    message.toLowerCase().includes("success") ||
    message.toLowerCase().includes("logged in")
  ) {
    type = "success";
  }

  return {
    type,
    message,
    remainingAttempts,
    lockoutMinutes,
    isSecurityRelated,
  };
}

/**
 * Get user-friendly security tips based on error type
 */
export function getSecurityTips(securityError: SecurityError): string[] {
  const tips: string[] = [];

  if (securityError.type === "critical") {
    tips.push("🔒 Account locked for security");
    tips.push("⏰ Wait for lockout to expire");
    tips.push("🔑 Use correct username and password");
    tips.push("📧 Try 'Forgot Password' if unsure");
  } else if (
    securityError.type === "warning" &&
    securityError.message.includes("temporarily locked")
  ) {
    // Special tips for password reset required scenario
    tips.push("🔑 Click 'Forgot Password' to reset");
    tips.push("📧 Check your email for reset code");
    tips.push("✅ You'll be able to log in after reset");
    tips.push("🛡️ This protects your account");
  } else if (
    securityError.type === "warning" &&
    securityError.remainingAttempts
  ) {
    tips.push("🎯 Double-check username and password");
    tips.push("🔤 Check Caps Lock is off");
    tips.push("📧 Try email instead of username");
    if (securityError.remainingAttempts <= 2) {
      tips.push("⚠️ Use 'Forgot Password' to avoid lockout");
    }
  } else if (securityError.type === "error") {
    tips.push("🔍 Verify username or email");
    tips.push("🔑 Check password is correct");
    tips.push("📧 Use 'Forgot Password' to reset");
  }

  return tips;
}

/**
 * Calculate lockout expiry time for countdown display
 */
export function calculateLockoutExpiry(lockoutMinutes: number): Date {
  return new Date(Date.now() + lockoutMinutes * 60 * 1000);
}

/**
 * Format time remaining for user display
 */
export function formatTimeRemaining(minutes: number): string {
  if (minutes <= 0) return "0 minutes";

  if (minutes >= 60) {
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;

    if (remainingMinutes === 0) {
      return `${hours} hour${hours > 1 ? "s" : ""}`;
    } else {
      return `${hours} hour${
        hours > 1 ? "s" : ""
      } and ${remainingMinutes} minute${remainingMinutes > 1 ? "s" : ""}`;
    }
  }

  return `${minutes} minute${minutes > 1 ? "s" : ""}`;
}

/**
 * Get attempt visual indicator (for progress bars, etc.)
 */
export function getAttemptProgress(
  remainingAttempts: number,
  maxAttempts: number = 5
): {
  percentage: number;
  color: string;
  status: "safe" | "warning" | "danger";
} {
  const usedAttempts = maxAttempts - remainingAttempts;
  const percentage = (usedAttempts / maxAttempts) * 100;

  let color = "green";
  let status: "safe" | "warning" | "danger" = "safe";

  if (percentage >= 80) {
    color = "red";
    status = "danger";
  } else if (percentage >= 60) {
    color = "orange";
    status = "warning";
  }

  return { percentage, color, status };
}
