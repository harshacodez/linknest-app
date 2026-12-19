// watch.js - File change watcher for LinkNest frontend
// This script watches for file changes in the project and triggers a rebuild automatically

import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

// Get the current file's directory name in ES module context
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configuration
const watchDirs = ["src", "public"]; // Directories to watch
const watchExts = [".js", ".jsx", ".ts", ".tsx", ".css", ".html", ".json"]; // File extensions to watch
const ignorePatterns = ["node_modules", "dist", ".git"]; // Patterns to ignore
const debounceTime = 1000; // Debounce time in milliseconds to avoid multiple builds
const buildCommand = process.platform === "win32" ? "npm.cmd" : "npm"; // Use npm.cmd on Windows

console.log("╔═══════════════════════════════════════════╗");
console.log("║         LinkNest File Watcher             ║");
console.log("╚═══════════════════════════════════════════╝");
console.log(`Watching for changes in: ${watchDirs.join(", ")}`);
console.log(`Watching file types: ${watchExts.join(", ")}`);
console.log("Press Ctrl+C to stop watching");
console.log("─────────────────────────────────────────────");

// Keep track of the last build time to debounce
let lastBuildTime = Date.now();
let isBuilding = false;
let pendingBuild = false;

/**
 * Walk through directories recursively and watch for file changes
 * @param {string} dir Directory to watch
 */
function watchDirectory(dir) {
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });

    // Set up watcher for this directory
    fs.watch(dir, { recursive: false }, (eventType, filename) => {
      if (!filename) return;

      // Check if we should ignore this file/dir
      if (ignorePatterns.some((pattern) => filename.includes(pattern))) {
        return;
      }

      const filePath = path.join(dir, filename);

      // Check if the file has an extension we care about
      const ext = path.extname(filename);
      if (watchExts.includes(ext)) {
        const now = Date.now();
        if (now - lastBuildTime > debounceTime) {
          console.log(`Change detected in ${filePath}`);
          triggerBuild();
        } else {
          // If a build is already in progress, set a flag to build again after
          if (isBuilding) {
            pendingBuild = true;
          } else {
            // Schedule a build after the debounce period
            setTimeout(() => {
              console.log(`Change detected in ${filePath} (debounced)`);
              triggerBuild();
            }, debounceTime - (now - lastBuildTime));
          }
        }
      }
    });

    // Recursively watch subdirectories
    for (const entry of entries) {
      if (
        entry.isDirectory() &&
        !ignorePatterns.some((pattern) => entry.name.includes(pattern))
      ) {
        watchDirectory(path.join(dir, entry.name));
      }
    }
  } catch (err) {
    console.error(`Error watching directory ${dir}:`, err);
  }
}

/**
 * Trigger the build process
 */
function triggerBuild() {
  if (isBuilding) {
    pendingBuild = true;
    return;
  }

  isBuilding = true;
  lastBuildTime = Date.now();

  console.log("\n─────────────────────────────────────────────");
  console.log(`🔄 Building at ${new Date().toLocaleTimeString()}...`);

  const buildProcess = spawn(buildCommand, ["run", "build"], {
    stdio: "inherit",
    shell: true,
  });

  buildProcess.on("close", (code) => {
    isBuilding = false;

    if (code === 0) {
      console.log(
        `✅ Build completed successfully at ${new Date().toLocaleTimeString()}`
      );
    } else {
      console.log(
        `❌ Build failed with code ${code} at ${new Date().toLocaleTimeString()}`
      );
    }
    console.log("─────────────────────────────────────────────");

    // If changes occurred during the build, trigger another build
    if (pendingBuild) {
      pendingBuild = false;
      console.log("Changes occurred during build, starting another build...");
      triggerBuild();
    }
  });
}

// Start watching directories
for (const dir of watchDirs) {
  const fullPath = path.join(__dirname, dir);
  console.log(`Setting up watchers for ${fullPath}`);
  watchDirectory(fullPath);
}

// Perform an initial build
console.log("Performing initial build...");
triggerBuild();
