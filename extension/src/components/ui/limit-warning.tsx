import React from "react";
import { motion } from "framer-motion";
import { Crown, Lock, AlertTriangle } from "lucide-react";
import { Button } from "./button";
import { cn } from "@/lib/utils";
import { useNavigate } from "react-router-dom";

interface LimitWarningProps {
  type: "link" | "collection";
  currentCount: number;
  maxCount: number;
  collectionName?: string;
  className?: string;
}

export function LimitWarning({
  type,
  currentCount,
  maxCount,
  collectionName = "this collection",
  className,
}: LimitWarningProps) {
  const navigate = useNavigate();
  const percentage = Math.min(Math.round((currentCount / maxCount) * 100), 100);
  const isExtension = typeof chrome !== "undefined" && chrome.runtime;
  const isAtLimit = currentCount >= maxCount;
  const isNearLimit = percentage >= 80;

  // Don't show the warning if we're not at or near the limit
  if (!isAtLimit && !isNearLimit) {
    return null;
  }

  // Motion variants for animation
  const containerVariants = {
    hidden: { opacity: 0, y: -20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.5,
        staggerChildren: 0.1,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: -10 },
    visible: { opacity: 1, y: 0 },
  };

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className={cn(
        "rounded-xl overflow-hidden border shadow-lg bg-[#121924] dark:bg-[#121924] text-white border-amber-900/20",
        className
      )}
    >
      <div className="p-6">
        <motion.div
          variants={itemVariants}
          className="flex items-center gap-3 mb-4"
        >
          <div className="rounded-full p-2 bg-amber-500/20 text-amber-200">
            {type === "link" ? (
              <Lock className="h-5 w-5" />
            ) : (
              <AlertTriangle className="h-5 w-5" />
            )}
          </div>
          <h3 className="text-xl font-bold text-amber-300">
            {isAtLimit
              ? type === "link"
                ? `Link Limit Reached in "${collectionName}"`
                : "Collection Limit Reached"
              : type === "link"
              ? `Approaching Link Limit in "${collectionName}"`
              : "Approaching Collection Limit"}
          </h3>
        </motion.div>

        <motion.div variants={itemVariants} className="mb-5">
          <div className="flex justify-between mb-2 text-sm">
            <span className="text-amber-300">
              {currentCount} of {maxCount}{" "}
              {type === "link" ? "links" : "collections"} used
            </span>
            <span className="font-medium text-amber-300">{percentage}%</span>
          </div>
          <div className="w-full h-2 bg-amber-900/30 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-500 to-amber-600"
              style={{ width: `${percentage}%` }}
            />
          </div>
        </motion.div>

        <motion.div variants={itemVariants} className="mb-5 text-amber-300/90">
          <p className="mb-2">
            {isAtLimit
              ? `You've reached the maximum of ${maxCount} ${
                  type === "link" ? "links" : "collections"
                } allowed on the free plan`
              : `You're using ${currentCount} of ${maxCount} ${
                  type === "link" ? "links" : "collections"
                } (${percentage}%)`}
            {type === "link" && ` for "${collectionName}"`}.
          </p>
          <p>
            Upgrade to Pro to enjoy unlimited{" "}
            {type === "link" ? "links per collection" : "collections"} and
            unlock premium features like auto-categorization and custom themes.
          </p>
        </motion.div>
      </div>

      <div className="py-3 px-6 bg-amber-950/50 border-t border-amber-900/30 text-sm text-amber-300/80 flex items-center">
        <Crown className="h-3.5 w-3.5 mr-2 text-amber-500" />
        Pro users enjoy unlimited {type === "link"
          ? "links"
          : "collections"}{" "}
        and premium features
      </div>
    </motion.div>
  );
}
