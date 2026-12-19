import React, { useEffect, useRef } from "react";
import { Lock, Sparkles, Crown } from "lucide-react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";

interface CollectionLimitMessageProps {
  maxCollections?: number;
  currentCount?: number;
  className?: string;
  onUpgradeClick?: () => void;
}

export function CollectionLimitMessage({
  maxCollections = 5,
  currentCount = 5, // Default to max to show limit reached state
  className = "",
  onUpgradeClick,
}: CollectionLimitMessageProps) {
  const navigate = useNavigate();
  const percentage = Math.min(
    Math.round((currentCount / maxCollections) * 100),
    100
  );

  // Removed handleUpgradeClick function and button ref

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={`bg-amber-950 border border-amber-900/40 rounded-xl overflow-hidden ${className}`}
    >
      <div className="p-4 relative">
        {/* Fancy background decoration */}
        <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-amber-500/10 to-transparent rounded-full transform translate-x-16 -translate-y-16 pointer-events-none"></div>

        <div className="flex items-start gap-3">
          <div className="bg-amber-600/20 p-2 rounded-lg">
            <Lock className="h-5 w-5 text-amber-300" />
          </div>

          <div className="flex-1">
            <h3 className="font-bold text-lg text-amber-300">
              Collection Limit Reached
            </h3>

            <p className="text-amber-200/90 text-sm mt-1">
              You've reached the maximum of {maxCollections} collections on your
              free plan. Pro users enjoy unlimited collections and premium
              features.
            </p>

            {/* Progress bar showing usage */}
            <div className="mt-3 mb-1">
              <div className="h-2 bg-amber-950 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 to-amber-600"
                  style={{ width: `${percentage}%` }}
                ></div>
              </div>
              <div className="flex justify-between mt-1 text-xs text-amber-400/80">
                <span>Free Plan</span>
                <span>
                  {currentCount} of {maxCollections} collections used
                </span>
              </div>
            </div>

            {/* Removed upgrade button */}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
