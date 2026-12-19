import React, { useEffect, useState, createContext, useContext } from "react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { XIcon, CheckCircle, AlertCircle, Info, BellRing } from "lucide-react";
import { useTheme } from "@/themes/theme-provider";

// ======== Toast Component Types ========

// Define all toast variant types
export type ToastVariant = "success" | "error" | "info" | "default";

// Unified toast props that work across all contexts
export interface UnifiedToastProps {
  message: string;
  type?: ToastVariant;
  title?: string;
  description?: string;
  duration?: number;
  onClose?: () => void;
  action?: React.ReactNode;
  actionAltText?: string;
  className?: string;
}

// Define the toast message structure
export type ToastItem = {
  id: string;
  message: string;
  type: ToastVariant;
  title?: string;
  duration?: number;
  action?: React.ReactNode;
};

// Define toast context types
type ToastContextProps = {
  toasts: ToastItem[];
  addToast: (toast: Omit<ToastItem, "id">) => void;
  removeToast: (id: string) => void;
  updateToast: (id: string, toast: Partial<ToastItem>) => void;
};

// Create toast context
const ToastContext = createContext<ToastContextProps | undefined>(undefined);

// ======== New shadcn-style Toast Component ========
export function Toast({
  message,
  type = "success",
  title,
  onClose,
  action,
  className,
  duration = 3000,
}: UnifiedToastProps) {
  const { theme, mode } = useTheme();

  useEffect(() => {
    if (onClose && duration) {
      const timer = setTimeout(() => {
        onClose();
      }, duration);

      return () => clearTimeout(timer);
    }
  }, [duration, onClose]);

  // Get the appropriate icon based on type
  const getIcon = () => {
    switch (type) {
      case "success":
        return <CheckCircle className="h-4 w-4 text-emerald-500" />;
      case "error":
        return <AlertCircle className="h-4 w-4 text-red-500" />;
      case "info":
        return <Info className="h-4 w-4 text-blue-500" />;
      default:
        return <BellRing className="h-4 w-4 text-gray-500" />;
    }
  };

  // Get appropriate classes based on type
  const getVariantClass = () => {
    switch (type) {
      case "success":
        return "bg-emerald-50/80 border-emerald-200/60 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800/40 dark:text-emerald-200";
      case "error":
        return "bg-red-50/80 border-red-200/60 text-red-800 dark:bg-red-950/40 dark:border-red-800/40 dark:text-red-200";
      case "info":
        return "bg-blue-50/80 border-blue-200/60 text-blue-800 dark:bg-blue-950/40 dark:border-blue-800/40 dark:text-blue-200";
      default:
        return "bg-white/80 border-gray-200/60 text-gray-800 dark:bg-gray-950/40 dark:border-gray-800/40 dark:text-gray-200";
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 10, scale: 0.95 }}
      transition={{ type: "spring", stiffness: 500, damping: 30 }}
      className={cn(
        "relative flex w-full max-w-sm items-center gap-2 overflow-hidden rounded-lg border p-3 shadow-lg",
        "backdrop-blur-md",
        getVariantClass(),
        className
      )}
    >
      <div className="flex shrink-0 items-center justify-center">
        {getIcon()}
      </div>

      <div className="flex flex-1 flex-col gap-0.5">
        {title && (
          <div className="font-medium text-xs leading-none tracking-tight">
            {title}
          </div>
        )}
        <div className="text-sm">{message}</div>
      </div>

      {action && <div className="shrink-0 self-center">{action}</div>}

      {onClose && (
        <button
          onClick={onClose}
          className="absolute right-1.5 top-1.5 rounded-full p-1 text-current/50 opacity-70 transition-opacity hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/5"
        >
          <XIcon className="h-3 w-3" />
        </button>
      )}
    </motion.div>
  );
}

// ======== ToastProvider & ToastContainer ========
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Add a new toast
  const addToast = (toast: Omit<ToastItem, "id">) => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { ...toast, id }]);
  };

  // Remove a toast by ID
  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  };

  // Update a toast by ID
  const updateToast = (id: string, toast: Partial<ToastItem>) => {
    setToasts((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...toast } : t))
    );
  };

  return (
    <ToastContext.Provider
      value={{
        toasts,
        addToast,
        removeToast,
        updateToast,
      }}
    >
      {children}
      <ToastContainer />
    </ToastContext.Provider>
  );
}

// Hook to access toast context
export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within ToastProvider");
  }
  return context;
};

// Toast container that displays all toasts
export function ToastContainer({
  position = "bottom-right",
}: {
  position?: "top-right" | "top-left" | "bottom-right" | "bottom-left";
} = {}) {
  const { toasts, removeToast } = useToast();

  // Get position styles
  const getPositionStyles = () => {
    switch (position) {
      case "top-right":
        return "top-0 right-0 items-end";
      case "top-left":
        return "top-0 left-0 items-start";
      case "bottom-left":
        return "bottom-0 left-0 items-start";
      case "bottom-right":
      default:
        return "bottom-0 right-0 items-end";
    }
  };

  return (
    <div
      className={`fixed p-3 z-[2147483646] flex flex-col gap-1.5 pointer-events-none ${getPositionStyles()}`}
    >
      <AnimatePresence>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            initial={{
              opacity: 0,
              y: position.startsWith("top") ? -20 : 20,
              x: 0,
            }}
            animate={{ opacity: 1, y: 0, x: 0 }}
            exit={{
              opacity: 0,
              y: position.startsWith("top") ? -10 : 10,
              x: 0,
            }}
            transition={{ duration: 0.2 }}
            className="w-full max-w-sm pointer-events-auto"
          >
            <Toast
              message={toast.message}
              type={toast.type}
              title={toast.title}
              action={toast.action}
              duration={toast.duration || 3000}
              onClose={() => removeToast(toast.id)}
            />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

// Global state for toasts
let toastFn: ((toast: ToastItem) => void) | null = null;
// Array to store toast messages globally
let toasts: ToastItem[] = [];

export function setToastFunction(fn: ((toast: ToastItem) => void) | null) {
  toastFn = fn;
}

// Toast function for adding toasts
export interface ToastOptions {
  title?: string;
  description: string;
  variant?: "success" | "destructive" | "info" | "default";
}

export const toast = ({
  title,
  description,
  variant = "default",
}: ToastOptions) => {
  if (!toastFn) {
    // Add fallback toast when no container is available
    createDOMToast({
      message: description,
      title: title,
      type:
        variant === "destructive"
          ? "error"
          : variant === "info"
          ? "info"
          : "success",
      duration: 3000,
    });
    return;
  }

  // Map variant to toast type
  let type: "success" | "error" | "info" = "success";
  if (variant === "destructive") type = "error";
  else if (variant === "info") type = "info";

  // Add debugging

  toastFn({
    id: crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(),
    message: description,
    title: title,
    type,
  });
};

// For non-React contexts like content scripts
// This will be exported and made available to window
export const createDOMToast = (props: UnifiedToastProps) => {
  const { message, type = "success", title, duration = 3000 } = props;

  // Create container if it doesn't exist
  let container = document.getElementById("linknest-toast-container");
  if (!container) {
    container = document.createElement("div");
    container.id = "linknest-toast-container";
    // Apply Tailwind-like styles for positioning and layout
    container.className =
      "fixed bottom-4 right-4 z-[2147483646] flex flex-col gap-2 pointer-events-none";
    document.body.appendChild(container);
  }

  // Create toast element
  const toast = document.createElement("div");
  // Base classes matching the React component structure
  toast.className =
    "relative flex w-full max-w-md items-center gap-3 overflow-hidden rounded-lg border p-4 shadow-lg backdrop-blur-md pointer-events-auto";

  // Apply variant-specific classes
  let variantClass = "";
  let iconSvg = "";
  switch (type) {
    case "success":
      variantClass = "bg-success/10 border-success/20 text-success-foreground";
      iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`;
      break;
    case "error":
      variantClass =
        "bg-destructive/10 border-destructive/20 text-destructive-foreground";
      iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-destructive" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`;
      break;
    case "info":
      variantClass = "bg-primary/10 border-primary/20 text-primary-foreground";
      iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`;
      break;
    default:
      variantClass = "bg-background/80 border-border text-foreground";
      iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>`;
  }
  toast.classList.add(...variantClass.split(" "));

  // --- Build Toast Structure ---

  // 1. Icon
  const iconContainer = document.createElement("div");
  iconContainer.className = "flex shrink-0 items-center justify-center";
  iconContainer.innerHTML = iconSvg;
  toast.appendChild(iconContainer);

  // 2. Content (Title + Message)
  const contentContainer = document.createElement("div");
  contentContainer.className = "flex flex-1 flex-col gap-1";

  if (title) {
    const titleElement = document.createElement("div");
    titleElement.className = "font-semibold leading-none tracking-tight";
    titleElement.textContent = title;
    contentContainer.appendChild(titleElement);
  }

  const messageElement = document.createElement("div");
  messageElement.className = "text-sm opacity-90";
  messageElement.textContent = message;
  contentContainer.appendChild(messageElement);

  toast.appendChild(contentContainer);

  // 3. Close Button
  const closeButton = document.createElement("button");
  closeButton.className =
    "absolute right-2 top-2 rounded-full p-1 text-foreground/50 opacity-70 transition-opacity hover:bg-accent/10 hover:text-foreground hover:opacity-100";
  closeButton.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;

  const closeHandler = () => {
    toast.style.opacity = "0";
    toast.style.transform = "translateY(10px)";
    setTimeout(() => {
      if (container?.contains(toast)) {
        container.removeChild(toast);
      }
      // Remove container if empty
      if (container?.childNodes.length === 0 && container.parentNode) {
        container.parentNode.removeChild(container);
      }
    }, 300); // Match animation duration
  };

  closeButton.onclick = closeHandler;
  toast.appendChild(closeButton);

  // --- Animation & Dismissal ---

  // Initial animation state (using inline styles for simplicity)
  toast.style.opacity = "0";
  toast.style.transform = "translateY(10px)";
  toast.style.transition = "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)"; // Tailwind-like ease-out

  // Append to container
  container.appendChild(toast);

  // Animate in
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      // Double requestAnimationFrame for reliability
      toast.style.opacity = "1";
      toast.style.transform = "translateY(0)";
    });
  });

  // Auto-dismiss after duration
  const timeoutId = setTimeout(closeHandler, duration);

  return {
    close: () => {
      clearTimeout(timeoutId);
      closeHandler();
    },
  };
};
