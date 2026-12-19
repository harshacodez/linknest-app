import { DOMAIN_URL } from "@/constants";
import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label"; // Ensured Label is imported
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Share2,
  Globe,
  Copy,
  Link2,
  Lock,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { useCollectionsStore } from "@/stores/useCollectionsStore";
import { collectionService } from "@/services/collectionService";

interface ShareCollectionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  collectionId: string;
  collectionName: string;
  onShare: () => Promise<void>; // Handler to make collection public
  onMakePrivate: () => Promise<void>; // Handler to make collection private
}

interface Collection {
  id: string;
  name: string;
  is_public?: boolean;
  [key: string]: any;
}

export function ShareCollectionDialog({
  open,
  onOpenChange,
  collectionId,
  collectionName,
  onShare: onMakePublic,
  onMakePrivate,
}: ShareCollectionDialogProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [currentIsPublic, setCurrentIsPublic] = useState(false);
  const [isStatusLoading, setIsStatusLoading] = useState(false);

  // Fetch public status only when dialog opens
  useEffect(() => {
    if (open && collectionId) {
      setIsStatusLoading(true);

      // Use the dedicated method to check collection public status
      collectionService
        .checkCollectionPublicStatus(collectionId)
        .then((status) => {
          if (status) {
            setCurrentIsPublic(status.is_public);
          } else {
            // If status is null, the collection might not exist or there was an error
            setCurrentIsPublic(false);
          }
        })
        .catch((error: unknown) => {
          toast.error("Could not determine collection sharing status.");
          setCurrentIsPublic(false);
        })
        .finally(() => {
          setIsStatusLoading(false);
        });

      setIsCopied(false); // Reset copied state when dialog opens
    }
  }, [open, collectionId]);

  const shareUrl = `${DOMAIN_URL}/collections/${collectionId}`;

  const handleMakePublicAndCopy = async () => {
    setIsLoading(true);
    try {
      await onMakePublic();
      setCurrentIsPublic(true); // Update UI immediately
      await navigator.clipboard.writeText(shareUrl);
      toast.success(`"${collectionName}" is now public & link copied!`, {
        description: (
          <a
            href={shareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs hover:underline break-all"
          >
            {shareUrl}
          </a>
        ),
        action: {
          label: "Copy again",
          onClick: () => handleCopyLink(false),
        },
      });
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 3000);
    } catch (error) {
      toast.error("Failed to make collection public. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleMakePrivateAndNotify = async () => {
    setIsLoading(true);
    try {
      await onMakePrivate();
      setCurrentIsPublic(false); // Update UI immediately
      toast.success(`"${collectionName}" is now private.`);
    } catch (error) {
      toast.error("Failed to make collection private. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyLink = async (showToast = true) => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      if (showToast) {
        toast.success("Link copied to clipboard!");
      }
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    } catch (error) {
      toast.error("Failed to copy link.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg border-border/60 bg-gradient-to-br from-card to-card/95 backdrop-blur-sm shadow-xl rounded-xl p-0 flex flex-col max-h-[90vh] overflow-hidden">
        <DialogHeader className="p-6 pb-4 border-b border-border/40 flex-shrink-0">
          <DialogTitle className="text-2xl font-semibold flex items-center gap-2.5">
            <Share2 className="h-6 w-6 text-primary flex-shrink-0" />
            <span className="truncate">Share "{collectionName}"</span>
          </DialogTitle>
        </DialogHeader>

        <ScrollArea className="flex-grow overflow-y-auto">
          <div className="p-6 space-y-6">
            {/* Status Loading or Indication */}
            {isStatusLoading ? (
              <div className="flex items-center justify-center p-4">
                <Loader2 className="h-5 w-5 animate-spin text-primary mr-2" />
                <span className="text-muted-foreground">
                  Checking sharing status...
                </span>
              </div>
            ) : (
              <div
                className={cn(
                  "flex items-start gap-3 text-sm p-4 rounded-lg border", // Increased padding
                  currentIsPublic
                    ? "text-green-700 dark:text-green-300 bg-green-500/10 border-green-500/40"
                    : "text-muted-foreground bg-muted/40 border-border/50"
                )}
              >
                {currentIsPublic ? (
                  <Globe className="h-5 w-5 flex-shrink-0 mt-0.5 text-green-500" />
                ) : (
                  <Lock className="h-5 w-5 flex-shrink-0 mt-0.5" />
                )}
                <p className="leading-relaxed break-words flex-1">
                  {currentIsPublic
                    ? "This collection is public. Anyone with the link can view it."
                    : "This collection is private. Make it public to share with a link."}
                </p>
              </div>
            )}

            <AnimatePresence mode="wait">
              {isStatusLoading ? null : currentIsPublic ? ( // Don't show content while loading status
                <motion.div
                  key="public-state"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10, transition: { duration: 0.2 } }}
                  className="space-y-6"
                >
                  <div className="space-y-2">
                    <div className="flex flex-col space-y-2">
                      <Label
                        htmlFor="share-link"
                        className="text-sm font-medium flex items-center gap-2 text-muted-foreground"
                      >
                        <Link2 className="h-4 w-4" />
                        Shareable Link
                      </Label>
                      <a
                        href={shareUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-500 hover:text-blue-600 hover:underline flex items-center gap-1.5 text-sm font-medium mb-2"
                      >
                        Open public link
                        <svg
                          className="h-3.5 w-3.5 ml-1"
                          xmlns="http://www.w3.org/2000/svg"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                          />
                        </svg>
                      </a>
                    </div>
                    <div className="flex items-stretch gap-0 border border-border rounded-lg bg-muted/20 group focus-within:border-primary focus-within:ring-1 focus-within:ring-primary/50 transition-all overflow-hidden">
                      <input
                        type="text"
                        id="share-link"
                        value={shareUrl}
                        readOnly
                        className="flex-1 text-sm font-mono text-primary py-2.5 px-3 bg-transparent select-all outline-none truncate"
                        title={shareUrl}
                        onFocus={(e) => e.target.select()}
                      />
                      <Button
                        variant={isCopied ? "ghost" : "secondary"}
                        size="icon"
                        onClick={() => handleCopyLink()}
                        className={cn(
                          "flex-shrink-0 gap-1.5 transition-all duration-200 h-auto w-auto px-3 rounded-l-none border-l border-border",
                          isCopied &&
                            "text-green-500 hover:text-green-600 bg-green-500/10 hover:bg-green-500/15 border-green-500/30"
                        )}
                        aria-label={isCopied ? "Copied link" : "Copy link"}
                      >
                        {isCopied ? (
                          <CheckCircle2 className="h-4 w-4" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center justify-between pt-6 border-t border-border/40 gap-4">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Lock className="h-4 w-4" />
                      <span>Make this collection private</span>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleMakePrivateAndNotify}
                      disabled={isLoading}
                      className="w-full sm:w-auto border-destructive/50 text-destructive hover:bg-destructive/10 hover:text-destructive hover:border-destructive/70"
                    >
                      {isLoading && currentIsPublic ? (
                        <div className="flex items-center gap-2">
                          <div className="h-4 w-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                          Updating...
                        </div>
                      ) : (
                        <>
                          <XCircle className="h-4 w-4 mr-1.5" />
                          Make Private
                        </>
                      )}
                    </Button>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="private-state"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10, transition: { duration: 0.2 } }}
                  className="space-y-4 flex flex-col items-center justify-center text-center pt-4 pb-2"
                >
                  <Button
                    variant="default"
                    size="lg"
                    onClick={handleMakePublicAndCopy}
                    disabled={isLoading}
                    className="w-full sm:w-auto bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary/70 text-primary-foreground shadow-lg hover:shadow-primary/40 transition-all duration-300 group px-6 py-3 text-base h-auto"
                  >
                    {isLoading && !currentIsPublic ? (
                      <div className="flex items-center gap-2">
                        <div className="h-5 w-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                        Making Public...
                      </div>
                    ) : (
                      <>
                        <Globe className="h-5 w-5 mr-2 group-hover:animate-pulse" />
                        Make Public & Get Link
                      </>
                    )}
                  </Button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </ScrollArea>

        <DialogFooter className="p-6 pt-4 border-t border-border/40 flex-shrink-0">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="w-full sm:w-auto border-border/60 hover:bg-muted/50"
          >
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
