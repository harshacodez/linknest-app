/**
 * Global window declarations for LinkNest extension functions
 */
declare global {
  interface Window {
    /**
     * Initialize the save button functionality with a Shadow DOM container
     */
    initSaveButtonWithShadowDOM?: (container: HTMLElement) => void;

    /**
     * Creates a styled save button for use in content scripts
     */
    createCollectorSaveButton?: () => HTMLDivElement;

    /**
     * Initialize screenshot features in the content script
     */
    initScreenshotFeatures?: () => void;

    /**
     * LinkNestToast object for displaying toast notifications
     */
    LinkNestToast?: {
      show: (options: {
        title?: string;
        message: string;
        type?: "success" | "error" | "info";
      }) => void;
    };
  }
}

export {}; // This file needs to be a module
