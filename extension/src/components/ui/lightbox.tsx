import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  XIcon,
  Download,
  ExternalLink,
  Maximize,
  Minimize,
} from "lucide-react";
import { Button } from "./button";
import { Badge } from "./badge";
import { motion, AnimatePresence } from "framer-motion";

interface LightboxProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  imageUrl: string;
  title?: string;
  domain?: string;
  onDownload?: (() => void) | (() => Promise<void>);
  onVisitOriginalPage?: (() => void) | (() => Promise<void>);
  children?: React.ReactNode;
}

export function Lightbox({
  open,
  onOpenChange,
  imageUrl,
  title,
  domain,
  onDownload,
  onVisitOriginalPage,
}: LightboxProps) {
  const [isImageLoading, setIsImageLoading] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [isHovering, setIsHovering] = useState(false);

  // Handle component mounting for SSR compatibility
  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  // Handle ESC key to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) {
        onOpenChange(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onOpenChange]);

  // Toggle fullscreen mode
  const toggleFullscreen = () => {
    try {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        if (document.exitFullscreen) {
          document.exitFullscreen();
          setIsFullscreen(false);
        }
      }
    } catch (error) {
    }
  };

  // Handle opening image in new tab
  const openImageInNewTab = () => {
    if (imageUrl) {
      window.open(imageUrl, "_blank");
    }
  };

  // Reset image loading state when the lightbox opens or image URL changes
  useEffect(() => {
    if (open) {
      setIsImageLoading(true);
      setImageError(false);

      // Check if image is already cached/loaded
      if (imageUrl) {
        const img = new Image();
        img.onload = () => {
          setIsImageLoading(false);
        };
        img.onerror = () => {
          setIsImageLoading(false);
          setImageError(true);
        };

        // If image is already cached, onload might fire synchronously
        img.src = imageUrl;

        // If the image is already complete (cached), handle it immediately
        if (img.complete) {
          if (img.naturalWidth > 0) {
            setIsImageLoading(false);
          } else {
            setIsImageLoading(false);
            setImageError(true);
          }
        }

        // Timeout fallback - if loading takes too long, hide spinner
        const timeoutId = setTimeout(() => {
          setIsImageLoading(false);
        }, 10000); // 10 second timeout

        return () => clearTimeout(timeoutId);
      }
    } else {
      // Reset states when lightbox closes
      setIsImageLoading(false);
      setImageError(false);
    }
  }, [open, imageUrl]); // Reset when either opens OR imageUrl changes

  // Prevent body scrolling when lightbox is open
  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  if (!mounted) return null;

  const lightboxContent = (
    <AnimatePresence>
      {open && (
        <motion.div
          id="lightbox-root"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3, ease: "easeInOut" }}
          className="fixed inset-0 bg-black bg-opacity-95 flex flex-col justify-center items-center"
          style={{ zIndex: 99999 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onOpenChange(false);
          }}
          onMouseEnter={() => setIsHovering(true)}
          onMouseLeave={() => setIsHovering(false)}
        >
          {/* Header with parallax effect */}
          <motion.div
            className="absolute top-0 left-0 right-0 p-4 z-10"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            style={{
              background:
                "linear-gradient(to bottom, rgba(0,0,0,0.8) 0%, transparent 100%)",
            }}
          >
            <div className="flex justify-between items-center">
              <motion.div
                className="flex items-center gap-2"
                initial={{ x: -20, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ delay: 0.2, duration: 0.4 }}
              >
                <h3 className="text-lg font-medium text-white m-0">
                  {title || "Image"}
                </h3>
                {domain && (
                  <Badge
                    variant="outline"
                    className="ml-2 font-normal text-xs bg-white/10 text-white border-white/20"
                  >
                    {domain}
                  </Badge>
                )}
              </motion.div>
              <motion.div
                initial={{ x: 20, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ delay: 0.2, duration: 0.4 }}
              >
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-9 w-9 rounded-full text-white hover:bg-white/20 transition-colors"
                  onClick={() => onOpenChange(false)}
                >
                  <XIcon className="h-5 w-5" />
                  <span className="sr-only">Close</span>
                </Button>
              </motion.div>
            </div>
          </motion.div>

          {/* Main image container with zoom effect */}
          <motion.div
            className="flex items-center justify-center w-full h-full px-5"
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{ duration: 0.5, ease: [0.19, 1, 0.22, 1] }}
          >
            {isImageLoading && (
              <motion.div
                className="absolute inset-0 flex items-center justify-center z-10"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <div className="h-10 w-10 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
              </motion.div>
            )}

            <motion.img
              src={imageUrl}
              alt={title || "Image"}
              className="max-h-[calc(100vh-160px)] max-w-[calc(100vw-40px)] object-contain rounded-md shadow-2xl"
              style={{ display: imageError ? "none" : "block" }}
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{
                scale: 1,
                opacity: isImageLoading ? 0.5 : 1,
                y: isHovering ? -5 : 0,
              }}
              transition={{
                duration: 0.5,
                y: {
                  duration: 0.2,
                  ease: "easeOut",
                },
              }}
              whileHover={{ scale: 1.02 }}
              onLoad={(e) => {
                const imgElement = e.target as HTMLImageElement;
                // Only set loading to false if the image actually loaded with dimensions
                if (
                  imgElement.naturalWidth > 0 &&
                  imgElement.naturalHeight > 0
                ) {
                  setIsImageLoading(false);
                  setImageError(false);
                }
              }}
              onError={(e) => {
                setIsImageLoading(false);
                setImageError(true);
              }}
            />

            {imageError && (
              <motion.div
                className="flex flex-col items-center justify-center text-white/70"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3 }}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-16 w-16 mb-4 opacity-50"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.5}
                    d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                  />
                </svg>
                <p className="text-lg">Image could not be loaded</p>
              </motion.div>
            )}
          </motion.div>

          {/* Footer with controls that fade in/out */}
          <motion.div
            className="absolute bottom-0 left-0 right-0 p-4 z-10"
            initial={{ opacity: 0, y: 20 }}
            animate={{
              opacity: isHovering ? 1 : 0.6,
              y: 0,
            }}
            exit={{ opacity: 0, y: 20 }}
            transition={{
              duration: 0.5,
              ease: "easeOut",
              opacity: { duration: 0.2 },
            }}
            style={{
              background:
                "linear-gradient(to top, rgba(0,0,0,0.8) 0%, transparent 100%)",
            }}
          >
            <motion.div
              className="flex flex-wrap gap-3 justify-center"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3, duration: 0.5 }}
            >
              <motion.div
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.3, delay: 0.1 }}
              >
                <Button
                  variant="outline"
                  onClick={onDownload}
                  className="bg-white/10 text-white border-white/20 hover:bg-white/20 hover:text-white"
                  disabled={imageError}
                >
                  <Download className="h-4 w-4 mr-2" />
                  Download
                </Button>
              </motion.div>

              <motion.div
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.3, delay: 0.2 }}
              >
                <Button
                  variant="outline"
                  onClick={openImageInNewTab}
                  className="bg-white/10 text-white border-white/20 hover:bg-white/20 hover:text-white"
                  disabled={imageError}
                >
                  <ExternalLink className="h-4 w-4 mr-2" />
                  Open Image in New Tab
                </Button>
              </motion.div>

              {onVisitOriginalPage && (
                <motion.div
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: 0.3, delay: 0.3 }}
                >
                  <Button
                    variant="outline"
                    onClick={onVisitOriginalPage}
                    className="bg-white/10 text-white border-white/20 hover:bg-white/20 hover:text-white"
                  >
                    <ExternalLink className="h-4 w-4 mr-2" />
                    Visit Original Page
                  </Button>
                </motion.div>
              )}

              <motion.div
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.3, delay: 0.4 }}
                className="relative"
                whileHover={{ scale: 1.05 }}
              >
                <motion.div
                  className="absolute inset-0 bg-primary/20 rounded-md"
                  animate={{
                    scale: [1, 1.05, 1],
                    opacity: [0, 0.5, 0],
                  }}
                  transition={{
                    repeat: Infinity,
                    duration: 2,
                    ease: "easeInOut",
                  }}
                />
                <Button
                  variant="outline"
                  onClick={toggleFullscreen}
                  className="bg-white/10 text-white border-white/20 hover:bg-white/20 hover:text-white relative z-10"
                  disabled={imageError}
                >
                  {isFullscreen ? (
                    <>
                      <Minimize className="h-4 w-4 mr-2" />
                      Exit Fullscreen
                    </>
                  ) : (
                    <>
                      <Maximize className="h-4 w-4 mr-2" />
                      Fullscreen
                    </>
                  )}
                </Button>
              </motion.div>
            </motion.div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  // Use createPortal to render outside of any constraining containers
  return createPortal(lightboxContent, document.body);
}
