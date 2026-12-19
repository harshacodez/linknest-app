import { defineConfig, loadEnv, Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { resolve, dirname } from "path";
import tailwindcss from "@tailwindcss/vite";
import { promises as fs } from "fs";

// Custom plugin to handle feature detectors
function featureDetectorsPlugin(): Plugin {
  return {
    name: "feature-detectors",
    closeBundle: {
      sequential: true,
      async handler() {
        const features = [
          {
            name: "common/contentDetector",
            path: "src/features/common/contentDetector.js",
          },
          {
            name: "common/saveButton",
            path: "src/features/common/saveButton.js",
          },
          {
            name: "instagram/instagramDetector",
            path: "src/features/instagram/instagramDetector.js",
          },
          {
            name: "twitter/twitterDetector",
            path: "src/features/twitter/twitterDetector.js",
          },
          {
            name: "youtube/youtubeDetector",
            path: "src/features/youtube/youtubeDetector.js",
          },
          {
            name: "screenshot/screenshotHandler",
            path: "src/features/screenshot/screenshotHandler.js",
          },
        ];

        for (const feature of features) {
          try {
            const content = await fs.readFile(
              resolve(__dirname, feature.path),
              "utf-8"
            );
            const outPath = resolve(
              __dirname,
              "dist/features",
              `${feature.name}.js`
            );
            await fs.mkdir(dirname(outPath), { recursive: true });
            await fs.writeFile(outPath, `(function(){${content}})();`);
            console.log(`Built feature: ${feature.name}`);
          } catch (error) {
            console.error(`Error building feature ${feature.name}:`, error);
          }
        }
      },
    },
  };
}

// Writes the OAuth client id from .env into the built manifest
function manifestPlugin(clientId: string): Plugin {
  return {
    name: "manifest-oauth-client",
    async writeBundle() {
      const manifest = await fs.readFile(
        resolve(__dirname, "public/manifest.json"),
        "utf-8"
      );
      await fs.writeFile(
        resolve(__dirname, "dist/manifest.json"),
        manifest.replace("__GOOGLE_CLIENT_ID__", clientId)
      );
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    tailwindcss(),
    featureDetectorsPlugin(),
    manifestPlugin(
      loadEnv(mode, __dirname).VITE_GOOGLE_CLIENT_ID ||
        "your-client-id.apps.googleusercontent.com"
    ),
  ],
  root: ".",
  build: {
    outDir: "dist",
    emptyOutDir: true,
    cssCodeSplit: false,
    minify: false, // Disable minification to avoid variable conflicts
    rollupOptions: {
      input: {
        popup: resolve(__dirname, "popup.html"),
        viewer: resolve(__dirname, "viewer.html"),
        screenshots: resolve(__dirname, "screenshots.html"),
        "save-dialog": resolve(__dirname, "save-dialog.html"),
        background: resolve(__dirname, "src/background.ts"),
        content: resolve(__dirname, "src/content.ts"),
        "twitter-inject": resolve(__dirname, "src/twitter-inject.ts"),
        "youtube-inject": resolve(__dirname, "src/youtube-inject.ts"),
        "instagram-inject": resolve(__dirname, "src/instagram-inject.ts"),
        preferencesStandalone: resolve(
          __dirname,
          "src/utils/preferencesStandalone.js"
        ),
        offscreen: resolve(__dirname, "src/offscreen/main.ts"),
      },
      output: {
        entryFileNames: "[name].js",
        format: "es", // Back to ES modules
        preserveModules: false,
        chunkFileNames: "chunks/[name].[hash].js",
        manualChunks: undefined,
        assetFileNames: (assetInfo) => {
          if (assetInfo.name?.endsWith(".css")) {
            return "content.css";
          }
          return "assets/[name].[ext]";
        },
      },
    },
  },
  resolve: {
    alias: {
      "@": resolve(__dirname, "./src"),
    },
  },
}));
