// src/offscreen/main.ts

// Listen for messages from the background script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "cropScreenshot") {
    cropScreenshot(message.fullScreenshotUrl, message.selectionData)
      .then((croppedDataUrl) => {
        sendResponse({ status: "success", croppedDataUrl });
      })
      .catch((error) => {
        sendResponse({ status: "error", error: error.message });
      });
    return true; // Indicates we will send a response asynchronously
  }
});

async function cropScreenshot(
  fullScreenshotUrl: string,
  selectionData: any
): Promise<string> {
  return new Promise(async (resolve, reject) => {
    try {
      // Create an image element to load the screenshot
      const img = new Image();

      // Create a promise that resolves when the image loads
      const imageLoaded = new Promise<void>((resolveImg, rejectImg) => {
        img.onload = () => resolveImg();
        img.onerror = (err) =>
          rejectImg(new Error(`Failed to load screenshot image: ${err}`));
      });

      img.src = fullScreenshotUrl;
      await imageLoaded;

      // Validate selection data
      if (
        !selectionData ||
        !selectionData.rect ||
        typeof selectionData.rect.x !== "number" ||
        typeof selectionData.rect.y !== "number" ||
        typeof selectionData.rect.width !== "number" ||
        typeof selectionData.rect.height !== "number"
      ) {
        return reject(new Error("Invalid selection data received"));
      }

      // Create a canvas to crop the screenshot
      const canvas = document.createElement("canvas");
      const devicePixelRatio =
        selectionData.devicePixelRatio || window.devicePixelRatio || 1;

      // Scale coordinates by device pixel ratio
      const scaledX = selectionData.rect.x * devicePixelRatio;
      const scaledY = selectionData.rect.y * devicePixelRatio;
      const scaledWidth = selectionData.rect.width * devicePixelRatio;
      const scaledHeight = selectionData.rect.height * devicePixelRatio;

      canvas.width = scaledWidth;
      canvas.height = scaledHeight;

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        return reject(new Error("Failed to get canvas context"));
      }

      // Draw the selected portion onto the canvas using scaled coordinates
      ctx.drawImage(
        img,
        scaledX,
        scaledY,
        scaledWidth,
        scaledHeight,
        0,
        0,
        scaledWidth,
        scaledHeight
      );

      // Get data URL from canvas
      const croppedDataUrl = canvas.toDataURL("image/png");
      resolve(croppedDataUrl);
    } catch (error) {
      reject(error);
    }
  });
}

async function compressImage(dataUrl: string, quality = 85, id: string) {
  return new Promise<string>((resolve, reject) => {
    try {

      const img = new Image();

      img.onload = () => {
        // Create a canvas element
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");

        if (!ctx) {
          reject(new Error("Could not get canvas context"));
          return;
        }

        // More aggressive sizing for high-DPI displays (common on Mac)
        // Detect if we're on Mac platform for more aggressive compression
        const isMac =
          typeof navigator !== "undefined" &&
          /Mac|iPod|iPhone|iPad/.test(
            navigator.platform || navigator.userAgent
          );

        // Use smaller max dimensions for Mac (high-DPI displays) and when quality is low
        const isAggressiveCompression = quality < 80;
        let maxWidth = 1920;
        let maxHeight = 1080;

        if (isMac || isAggressiveCompression) {
          maxWidth = 1600; // Smaller max for Mac/aggressive compression
          maxHeight = 900;
        }

        let width = img.width;
        let height = img.height;

        if (width > maxWidth || height > maxHeight) {
          if (width / height > maxWidth / maxHeight) {
            // Width is the constraining dimension
            height = Math.round(height * (maxWidth / width));
            width = maxWidth;
          } else {
            // Height is the constraining dimension
            width = Math.round(width * (maxHeight / height));
            height = maxHeight;
          }
        }

        canvas.width = width;
        canvas.height = height;

        // Draw the image on the canvas
        ctx.drawImage(img, 0, 0, width, height);

        // Convert to JPEG with specified quality
        const compressedDataUrl = canvas.toDataURL("image/jpeg", quality / 100);

        resolve(compressedDataUrl);
      };

      img.onerror = () => {
        reject(new Error("Failed to load image for compression"));
      };

      // Set the source of the image to the data URL
      img.src = dataUrl;
    } catch (error) {
      reject(error);
    }
  });
}

