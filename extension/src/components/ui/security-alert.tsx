import React from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertTriangle,
  Shield,
  Clock,
  Lock,
  AlertCircle,
  CheckCircle,
  XCircle,
} from "lucide-react";
import { LockoutCountdown } from "./lockout-countdown";

interface SecurityAlertProps {
  type: "warning" | "error" | "info" | "success" | "critical";
  message: string;
  remainingAttempts?: number;
  lockoutMinutes?: number;
  onDismiss?: () => void;
  onLockoutExpired?: () => void;
  className?: string;
}

export const SecurityAlert: React.FC<SecurityAlertProps> = ({
  type,
  message,
  remainingAttempts,
  lockoutMinutes,
  onDismiss,
  onLockoutExpired,
  className = "",
}) => {
  const getAlertConfig = () => {
    switch (type) {
      case "critical":
        return {
          variant: "destructive" as const,
          icon: <Lock className="h-5 w-5" />,
          bgColor: "bg-red-600/10 border-red-500/30",
          textColor: "text-red-600",
          title: "Account Locked",
        };
      case "error":
        return {
          variant: "destructive" as const,
          icon: <XCircle className="h-5 w-5" />,
          bgColor: "bg-red-500/10 border-red-500/20",
          textColor: "text-red-500",
          title: "Login Failed",
        };
      case "warning":
        return {
          variant: "default" as const,
          icon: <AlertTriangle className="h-5 w-5" />,
          bgColor: "bg-yellow-500/10 border-yellow-500/30",
          textColor: "text-yellow-600",
          title: "Security Warning",
        };
      case "info":
        return {
          variant: "default" as const,
          icon: <Shield className="h-5 w-5" />,
          bgColor: "bg-blue-500/10 border-blue-500/20",
          textColor: "text-blue-600",
          title: "Security Info",
        };
      case "success":
        return {
          variant: "default" as const,
          icon: <CheckCircle className="h-5 w-5" />,
          bgColor: "bg-green-500/10 border-green-500/20",
          textColor: "text-green-600",
          title: "Success",
        };
    }
  };

  const config = getAlertConfig();

  const getSecurityMessage = () => {
    if (type === "critical" && lockoutMinutes) {
      return (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4" />
            <span className="font-semibold">Account locked</span>
          </div>
          <p className="text-sm break-words">{message}</p>
          <LockoutCountdown
            lockoutMinutes={lockoutMinutes}
            onExpired={onLockoutExpired}
          />
          <p className="text-xs opacity-75">
            Security protection from unauthorized access
          </p>
        </div>
      );
    }

    if (type === "critical" && message.includes("reset your password")) {
      return (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4" />
            <span className="font-semibold">Password Reset Required</span>
          </div>
          <p className="text-sm break-words">{message}</p>
          <div className="bg-red-50 dark:bg-red-950/30 p-3 rounded-lg border border-red-200 dark:border-red-800">
            <p className="text-sm font-medium">
              🔑 Use "Forgot Password" to reset and regain access
            </p>
          </div>
        </div>
      );
    }

    if (type === "warning" && message.includes("temporarily locked")) {
      return (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-amber-600" />
            <span className="font-semibold">Account Security Lock</span>
          </div>
          <p className="text-sm break-words">{message}</p>
          <div className="bg-amber-50 dark:bg-amber-950/30 p-3 rounded-lg border border-amber-200 dark:border-amber-800">
            <p className="text-sm font-medium text-amber-800 dark:text-amber-200">
              🔑 Use "Forgot Password" below to unlock
            </p>
          </div>
        </div>
      );
    }

    if (type === "warning" && remainingAttempts !== undefined) {
      return (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" />
            <span className="font-semibold">Invalid credentials</span>
          </div>
          <p className="text-sm break-words">{message}</p>
          <div className="bg-yellow-50 dark:bg-yellow-950/30 p-3 rounded-lg border border-yellow-200 dark:border-yellow-800">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">
                ⚠️ {remainingAttempts} attempts left
              </p>
              <div className="flex gap-1">
                {Array.from({ length: 5 }, (_, i) => (
                  <div
                    key={i}
                    className={`w-2 h-2 rounded-full ${
                      i < 5 - remainingAttempts
                        ? "bg-red-400"
                        : "bg-gray-300 dark:bg-gray-600"
                    }`}
                  />
                ))}
              </div>
            </div>
            <p className="text-xs mt-1 opacity-75">
              Account locks after {remainingAttempts} more failed attempts
            </p>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          {config.icon}
          <span className="font-semibold">{config.title}</span>
        </div>
        <p className="text-sm break-words">{message}</p>
      </div>
    );
  };

  return (
    <Alert
      variant={config.variant}
      className={`w-full !grid-cols-1 ${config.bgColor} ${className} transition-all duration-300 animate-in slide-in-from-top-2`}
    >
      <div className={`w-full ${config.textColor}`}>{getSecurityMessage()}</div>
      {onDismiss && (
        <button
          onClick={onDismiss}
          className="absolute top-2 right-2 opacity-50 hover:opacity-100 transition-opacity"
        >
          <XCircle className="h-4 w-4" />
        </button>
      )}
    </Alert>
  );
};
