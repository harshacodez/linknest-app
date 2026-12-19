import { defineConfig } from "vite";
import { resolve } from "path";

// Export configuration for feature detectors
export default defineConfig({
  publicDir: false,
  build: {
    outDir: "dist/features",
    emptyOutDir: false,
    rollupOptions: {
      input: [
        resolve(__dirname, "src/features/common/saveButton.js"),
        resolve(__dirname, "src/features/instagram/instagramDetector.js"),
        resolve(__dirname, "src/features/twitter/twitterDetector.js"),
        resolve(__dirname, "src/features/youtube/youtubeDetector.js"),
        resolve(__dirname, "src/features/screenshot/screenshotHandler.js"),
        resolve(__dirname, "src/features/screenshots/loader.js"),
      ],
      output: {
        entryFileNames: "[name].js",
        format: "es",
      },
    },
  },
});
