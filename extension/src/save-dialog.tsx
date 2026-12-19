import React from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@/themes/theme-provider";
import { SaveToCollectionDialog } from "@/components/collections/save-to-collection-dialog";
import { Toaster } from "sonner";
import "./index.css";

// Initialize the root
const container = document.getElementById("root");
if (!container) throw new Error("Root element not found");
const root = createRoot(container);

// This file is used as the entry point for the save-dialog.html popup
// We don't need to handle URL parameters here as the SaveToCollectionDialog component
// reads them from the URL directly using useLocation() from react-router-dom

// Log that we're initializing the dialog

// Create a minimal router to use react-router hooks
import { BrowserRouter } from "react-router-dom";

// Render the app
root.render(
  <React.StrictMode>
    <ThemeProvider defaultTheme="dark" storageKey="vite-ui-theme">
      <BrowserRouter>
        <SaveToCollectionDialog />
        <Toaster position="top-right" closeButton richColors />
      </BrowserRouter>
    </ThemeProvider>
  </React.StrictMode>
);
