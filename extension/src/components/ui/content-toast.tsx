import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle, AlertCircle, X, Info, Bookmark } from "lucide-react";

interface ToastProps {
  message: string;
  type?: "success" | "error" | "info";
  duration?: number; // in milliseconds
  position?: "top-right" | "top-left" | "bottom-right" | "bottom-left";
  title?: string;
}

function ContentToast({
  message,
  type = "success",
  duration = 3000,
  position = "top-right",
  title,
}: ToastProps) {
  const [isVisible, setIsVisible] = useState(true);
  const [progress, setProgress] = useState(100);

  // Set up the auto-dismiss timer and progress animation
  useEffect(() => {
    const dismissTimer = setTimeout(() => {
      setIsVisible(false);
    }, duration);

    // Update progress bar every 10ms
    const interval = 10;
    const steps = duration / interval;
    const progressStep = 100 / steps;

    const progressTimer = setInterval(() => {
      setProgress((prev) => {
        const newProgress = prev - progressStep;
        return newProgress < 0 ? 0 : newProgress;
      });
    }, interval);

    return () => {
      clearTimeout(dismissTimer);
      clearInterval(progressTimer);
    };
  }, [duration]);

  // Get the appropriate background and colors based on type
  const getTypeStyles = () => {
    switch (type) {
      case "success":
        return {
          background: "bg-gradient-to-r from-emerald-500/95 to-green-500/95",
          iconBackground: "bg-white/20",
          iconColor: "text-white",
          progressBarColor: "bg-white/30",
          icon: <CheckCircle className="w-5 h-5" />,
        };
      case "error":
        return {
          background: "bg-gradient-to-r from-red-500/95 to-rose-500/95",
          iconBackground: "bg-white/20",
          iconColor: "text-white",
          progressBarColor: "bg-white/30",
          icon: <AlertCircle className="w-5 h-5" />,
        };
      case "info":
        return {
          background: "bg-gradient-to-r from-blue-500/95 to-indigo-500/95",
          iconBackground: "bg-white/20",
          iconColor: "text-white",
          progressBarColor: "bg-white/30",
          icon: <Info className="w-5 h-5" />,
        };
      default:
        return {
          background: "bg-gradient-to-r from-emerald-500/95 to-green-500/95",
          iconBackground: "bg-white/20",
          iconColor: "text-white",
          progressBarColor: "bg-white/30",
          icon: <CheckCircle className="w-5 h-5" />,
        };
    }
  };

  // Determine position styles based on the position prop
  const getPositionStyles = () => {
    switch (position) {
      case "top-left":
        return { top: "1rem", left: "1rem" };
      case "bottom-right":
        return { bottom: "1rem", right: "1rem" };
      case "bottom-left":
        return { bottom: "1rem", left: "1rem" };
      case "top-right":
      default:
        return { top: "1rem", right: "1rem" };
    }
  };

  const typeStyles = getTypeStyles();
  const positionStyles = getPositionStyles();

  // Handle manual dismiss
  const handleDismiss = () => {
    setIsVisible(false);
  };

  // Get title based on type if not provided
  const getTitle = () => {
    if (title) return title;

    switch (type) {
      case "success":
        return "LinkNest";
      case "error":
        return "Error";
      case "info":
        return "Information";
      default:
        return "LinkNest";
    }
  };

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0, y: -10, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -10, scale: 0.95 }}
          transition={{
            type: "spring",
            stiffness: 350,
            damping: 25,
          }}
          className={`fixed rounded-xl shadow-2xl max-w-md w-auto ${typeStyles.background} backdrop-blur-lg`}
          style={{
            border: "1px solid rgba(255, 255, 255, 0.15)",
            color: "white",
            zIndex: 2147483646,
            boxShadow:
              "0 10px 30px -5px rgba(0, 0, 0, 0.15), 0 8px 10px -6px rgba(0, 0, 0, 0.1)",
            pointerEvents: "auto",
            ...positionStyles,
          }}
        >
          <div className="flex items-start p-4 pb-3 gap-3">
            {/* Extension Logo */}
            <div className="flex-shrink-0 mt-0.5">
              <motion.div
                className={`w-8 h-8 rounded-lg overflow-hidden ${typeStyles.iconBackground} flex items-center justify-center`}
                animate={{
                  rotate: type === "error" ? [0, -5, 5, -5, 5, 0] : 0,
                }}
                transition={{
                  repeat: type === "error" ? 2 : 0,
                  duration: 0.5,
                  delay: 0.3,
                }}
              >
                <Bookmark className="w-5 h-5" />
              </motion.div>
            </div>

            {/* Message with Title */}
            <div className="flex flex-col flex-grow min-w-0">
              <div className="flex items-center">
                {typeStyles.icon}
                <span className="text-sm font-bold ml-1.5">{getTitle()}</span>
              </div>
              <span className="text-sm text-white/90 mt-0.5 break-words">
                {message}
              </span>
            </div>

            {/* Close button */}
            <button
              onClick={handleDismiss}
              className="ml-1 p-1.5 rounded-full hover:bg-white/20 transition-colors flex-shrink-0 -mt-1 -mr-1"
              aria-label="Close notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Progress bar */}
          <div className="h-1 w-full bg-black/10 rounded-b-xl overflow-hidden">
            <motion.div
              className={typeStyles.progressBarColor}
              initial={{ width: "100%" }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.1, ease: "linear" }}
              style={{
                height: "100%",
                borderRadius: "inherit",
              }}
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function showContentToast(props: ToastProps) {
  // Ensure only one toast container exists
  let container = document.getElementById("linknest-toast-container");
  if (!container) {
    container = document.createElement("div");
    container.id = "linknest-toast-container";
    // Style container to not interfere with layout
    container.style.position = "fixed";
    container.style.top = "0";
    container.style.right = "0";
    container.style.left = "0"; // Make sure it spans the full width
    container.style.bottom = "0"; // Make sure it spans the full height
    container.style.zIndex = "2147483646"; // One less than maximum
    container.style.pointerEvents = "none"; // Allow clicks through container
    container.style.display = "flex"; // Use flex for better positioning
    document.body.appendChild(container);
  }

  const root = createRoot(container);

  // Function to unmount and remove the container
  const cleanup = () => {
    root.unmount();
    if (container && container.parentNode) {
      container.remove();
    }
  };

  // Replace Collector with LinkNest in title if not provided
  const updatedProps = {
    ...props,
    title:
      props.title ||
      (props.type === "success"
        ? "LinkNest"
        : props.type === "error"
        ? "Error"
        : "Information"),
  };

  root.render(
    <AnimatePresence mode="wait" onExitComplete={cleanup}>
      <ContentToast key={Date.now()} {...updatedProps} />
    </AnimatePresence>
  );

  // Auto-dismiss after specified duration (default is 3000ms)
  setTimeout(() => {
    cleanup();
  }, props.duration || 3000);
}
