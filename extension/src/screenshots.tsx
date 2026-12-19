import React from "react";
import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router-dom";
import { ScreenshotGallery } from "./features/screenshots/ScreenshotGallery";

// Render the screenshot gallery
const root = createRoot(document.getElementById("screenshots-app")!);
root.render(
  <React.StrictMode>
    <HashRouter>
      <ScreenshotGallery />
    </HashRouter>
  </React.StrictMode>
);
