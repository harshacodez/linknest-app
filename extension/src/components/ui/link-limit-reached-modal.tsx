import React, { useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Lock, Zap, Check, Sparkles, ChevronRight, Crown } from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

// Custom hook to safely get navigate function if available
function useSafeNavigate() {
  try {
    // Dynamic import to avoid errors when React Router isn't available
    const { useNavigate } = require("react-router-dom");
    return useNavigate();
  } catch (error) {
    // Return a dummy function that logs and falls back to direct navigation
    return (path: string) => {
      window.location.href = path;
      return false;
    };
  }
}

interface LinkLimitReachedModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  collectionName?: string;
}

export function LinkLimitReachedModal({
  open,
  onOpenChange,
  collectionName = "this collection",
}: LinkLimitReachedModalProps) {
  // Use our safe navigate function
  const navigate = useSafeNavigate();

  const handleUpgrade = useCallback(() => {
    // First try to close the modal
    onOpenChange(false);

    // Then navigate to pricing with source parameter

    // Use a small delay to ensure the modal closes first
    setTimeout(() => {
      try {
        // Try to use the navigate function from React Router
        const navigationResult = navigate(
          "/pricing?source=link_limit_exceeded"
        );

        // If navigation failed (returned false), fall back to direct URL change
        if (navigationResult === false) {
          window.location.href = "/pricing?source=link_limit_exceeded";
        }
      } catch (error) {
        // Fallback to direct navigation if any error occurs
        window.location.href = "/pricing?source=link_limit_exceeded";
      }
    }, 100);
  }, [navigate, onOpenChange]);

  // Animation variants for benefit items
  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0 },
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px] p-0 overflow-hidden border-primary/10">
        {/* Special header with gradient background */}
        <div className="bg-gradient-to-r from-primary/90 to-primary px-6 py-6 text-white relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(255,255,255,0.2)_0%,transparent_60%)]" />

          <div className="relative">
            <div className="flex items-center gap-3 mb-2">
              <div className="bg-white/20 p-2 rounded-full">
                <Lock className="h-5 w-5" />
              </div>
              <Badge className="bg-white/30 text-white hover:bg-white/40">
                Free Plan Limit
              </Badge>
            </div>

            <DialogTitle className="text-2xl font-bold mb-2">
              Link Limit Reached
            </DialogTitle>

            <DialogDescription className="text-white/90 max-w-[90%]">
              You've reached the 30-link limit for {collectionName} on your free
              plan. Upgrade to Pro to add unlimited links to your collections.
            </DialogDescription>
          </div>
        </div>

        <div className="px-6 py-5">
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="show"
            className="space-y-4 mb-6"
          >
            <motion.div
              variants={itemVariants}
              className="flex items-start gap-3"
            >
              <div className="bg-primary/10 p-1.5 rounded-full mt-0.5">
                <Zap className="h-4 w-4 text-primary" />
              </div>
              <div>
                <h4 className="font-medium text-sm">Unlimited Links</h4>
                <p className="text-xs text-muted-foreground">
                  Add as many links as you want to any collection
                </p>
              </div>
            </motion.div>

            <motion.div
              variants={itemVariants}
              className="flex items-start gap-3"
            >
              <div className="bg-primary/10 p-1.5 rounded-full mt-0.5">
                <Sparkles className="h-4 w-4 text-primary" />
              </div>
              <div>
                <h4 className="font-medium text-sm">Auto-categorization</h4>
                <p className="text-xs text-muted-foreground">
                  Links are automatically organized by domain
                </p>
              </div>
            </motion.div>

            <motion.div
              variants={itemVariants}
              className="flex items-start gap-3"
            >
              <div className="bg-primary/10 p-1.5 rounded-full mt-0.5">
                <Crown className="h-4 w-4 text-primary" />
              </div>
              <div>
                <h4 className="font-medium text-sm">Unlimited Collections</h4>
                <p className="text-xs text-muted-foreground">
                  Create as many collections as you need
                </p>
              </div>
            </motion.div>
          </motion.div>

          {/* Pricing plans - simplified */}
          <div className="grid grid-cols-2 gap-3 mb-6">
            <div className="border rounded-lg p-3 hover:border-primary/30 hover:bg-primary/5 transition-colors cursor-pointer">
              <div className="flex justify-between items-start mb-2">
                <h3 className="font-medium text-sm">Monthly</h3>
                <Badge variant="outline" className="text-xs">
                  Popular
                </Badge>
              </div>
              <div className="text-xl font-bold mb-1">$4.99</div>
              <div className="text-xs text-muted-foreground">per month</div>
            </div>

            <div className="border border-primary rounded-lg p-3 bg-primary/5 cursor-pointer relative overflow-hidden">
              <div className="absolute -right-4 -top-4 bg-primary text-white text-[10px] py-1 px-8 rotate-45">
                {" "}
                SAVE 17%{" "}
              </div>
              <div className="flex justify-between items-start mb-2">
                <h3 className="font-medium text-sm">Yearly</h3>
                <Badge className="bg-primary/90 text-xs">Best Value</Badge>
              </div>
              <div className="text-xl font-bold mb-1">$49.99</div>
              <div className="text-xs text-muted-foreground">per year</div>
            </div>
          </div>
        </div>

        <DialogFooter className="bg-muted/30 px-6 py-4 gap-3 sm:gap-0 border-t">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="w-full sm:w-auto"
          >
            Maybe Later
          </Button>
          <Button
            onClick={handleUpgrade}
            className={cn(
              "w-full sm:w-auto bg-gradient-to-r from-primary to-primary/90",
              "text-primary-foreground hover:from-primary/90 hover:to-primary/80",
              "transition-all border-0 font-medium"
            )}
          >
            <Zap className="h-4 w-4 mr-2" />
            Upgrade to Pro
            <ChevronRight className="h-4 w-4 ml-1" />
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
