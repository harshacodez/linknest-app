import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { X, Download, ExternalLink, Maximize, Minimize } from "lucide-react";
import { Button } from "./button";
import { Badge } from "./badge";
import { motion, AnimatePresence } from "framer-motion";

interface LightboxProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  imageUrl: string;
  title?: string;
  domain?: string;
  onDownload?: () => void;
  onVisitOriginalPage?: () => void;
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
      console.error("Error toggling fullscreen:", error);
    }
  };

  // Reset image loading state when the image URL changes
  useEffect(() => {
    if (open) {
      setIsImageLoading(true);
      setImageError(false);
    }
  }, [imageUrl, open]);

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

  const content = (
    <AnimatePresence>
      {open && (
        <motion.div
          id="lightbox-root"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 bg-black/95 flex flex-col justify-center items-center z-50"
          onClick={(e) => {
            if (e.target === e.currentTarget) onOpenChange(false);
          }}
        >
          {/* Header */}
          <motion.div
            className="absolute top-0 left-0 right-0 p-4 z-10"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3 }}
            style={{
              background:
                "linear-gradient(to bottom, rgba(0,0,0,0.8) 0%, transparent 100%)",
            }}
          >
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-medium text-white truncate max-w-xs">
                  {title || "Image"}
                </h3>
                {domain && (
                  <Badge
                    variant="outline"
                    className="font-normal text-xs bg-zinc-800/80 text-zinc-300 border-zinc-700"
                  >
                    {domain}
                  </Badge>
                )}
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 w-8 rounded-full text-zinc-300 hover:bg-zinc-800 transition-colors"
                onClick={() => onOpenChange(false)}
              >
                <X className="h-4 w-4" />
                <span className="sr-only">Close</span>
              </Button>
            </div>
          </motion.div>

          {/* Main image */}
          <div className="flex items-center justify-center w-full h-full px-5">
            {isImageLoading && (
              <div className="absolute inset-0 flex items-center justify-center z-10">
                <div className="h-10 w-10 border-2 border-zinc-500 border-t-transparent rounded-full animate-spin"></div>
              </div>
            )}

            <motion.img
              src={imageUrl}
              alt={title || "Image"}
              className="max-h-[calc(100vh-120px)] max-w-[calc(100vw-40px)] object-contain rounded-md"
              style={{ display: imageError ? "none" : "block" }}
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{
                scale: 1,
                opacity: isImageLoading ? 0.5 : 1,
              }}
              transition={{ duration: 0.3 }}
              onLoad={() => setIsImageLoading(false)}
              onError={() => {
                setIsImageLoading(false);
                setImageError(true);
              }}
            />

            {imageError && (
              <div className="flex flex-col items-center justify-center text-zinc-400">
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
                <p className="text-sm">Image could not be loaded</p>
              </div>
            )}
          </div>

          {/* Footer with actions - make always visible instead of hover-dependent */}
          <motion.div
            className="absolute bottom-0 left-0 right-0 p-4 z-10"
            initial={{ opacity: 0, y: 20 }}
            animate={{
              opacity: 1, // Always fully visible
              y: 0,
            }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.3 }}
            style={{
              background:
                "linear-gradient(to top, rgba(0,0,0,0.8) 0%, transparent 100%)",
            }}
          >
            <div className="flex justify-center space-x-2">
              {onDownload && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onDownload}
                  className="bg-zinc-800/80 border-zinc-700 hover:bg-zinc-700 text-zinc-300 h-8 gap-2 text-xs"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </Button>
              )}
              {onVisitOriginalPage && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onVisitOriginalPage}
                  className="bg-zinc-800/80 border-zinc-700 hover:bg-zinc-700 text-zinc-300 h-8 gap-2 text-xs"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  View Source
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={toggleFullscreen}
                className="bg-zinc-800/80 border-zinc-700 hover:bg-zinc-700 text-zinc-300 h-8 gap-2 text-xs"
              >
                {isFullscreen ? (
                  <Minimize className="h-3.5 w-3.5" />
                ) : (
                  <Maximize className="h-3.5 w-3.5" />
                )}
                {isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return createPortal(content, document.body);
}
