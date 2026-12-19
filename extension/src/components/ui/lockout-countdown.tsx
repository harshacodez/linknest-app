import React, { useState, useEffect } from "react";
import { Clock, Unlock } from "lucide-react";
import { formatTimeRemaining } from "@/utils/securityUtils";

interface LockoutCountdownProps {
  lockoutMinutes: number;
  onExpired?: () => void;
  className?: string;
}

export const LockoutCountdown: React.FC<LockoutCountdownProps> = ({
  lockoutMinutes,
  onExpired,
  className = "",
}) => {
  const [remainingMinutes, setRemainingMinutes] = useState(lockoutMinutes);
  const [remainingSeconds, setRemainingSeconds] = useState(0);

  useEffect(() => {
    // Calculate initial remaining time
    const totalSeconds = lockoutMinutes * 60;
    setRemainingMinutes(Math.floor(totalSeconds / 60));
    setRemainingSeconds(totalSeconds % 60);

    const interval = setInterval(() => {
      setRemainingSeconds((prevSeconds) => {
        if (prevSeconds > 0) {
          return prevSeconds - 1;
        } else {
          setRemainingMinutes((prevMinutes) => {
            if (prevMinutes > 0) {
              return prevMinutes - 1;
            } else {
              // Timer expired
              clearInterval(interval);
              if (onExpired) {
                onExpired();
              }
              return 0;
            }
          });
          return 59;
        }
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [lockoutMinutes, onExpired]);

  const isExpired = remainingMinutes === 0 && remainingSeconds === 0;
  const totalRemainingSeconds = remainingMinutes * 60 + remainingSeconds;
  const progressPercentage = Math.max(
    0,
    (totalRemainingSeconds / (lockoutMinutes * 60)) * 100
  );

  if (isExpired) {
    return (
      <div
        className={`bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 rounded-lg p-4 ${className}`}
      >
        <div className="flex items-center gap-2 text-green-700 dark:text-green-300">
          <Unlock className="h-5 w-5" />
          <span className="font-semibold">Account Unlocked</span>
        </div>
        <p className="text-sm text-green-600 dark:text-green-400 mt-1">
          You can now try logging in again
        </p>
      </div>
    );
  }

  return (
    <div
      className={`bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-lg p-4 space-y-3 ${className}`}
    >
      <div className="flex items-center gap-2 text-red-700 dark:text-red-300">
        <Clock className="h-5 w-5" />
        <span className="font-semibold">Account Locked</span>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-sm text-red-600 dark:text-red-400">
            Time remaining:
          </span>
          <span className="font-mono text-sm font-bold text-red-700 dark:text-red-300">
            {remainingMinutes.toString().padStart(2, "0")}:
            {remainingSeconds.toString().padStart(2, "0")}
          </span>
        </div>

        {/* Progress bar */}
        <div className="w-full bg-red-200 dark:bg-red-900 rounded-full h-2">
          <div
            className="bg-red-500 h-2 rounded-full transition-all duration-1000 ease-linear"
            style={{ width: `${progressPercentage}%` }}
          />
        </div>

        <p className="text-xs text-red-500 dark:text-red-400">
          {formatTimeRemaining(remainingMinutes)} remaining until you can try
          again
        </p>
      </div>
    </div>
  );
};
