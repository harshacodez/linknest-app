import React from "react";

interface YouTubePlayerProps {
  videoId: string;
  title: string;
  onSave?: (videoId: string, title: string) => void;
}

export function YouTubePlayer({ videoId, title, onSave }: YouTubePlayerProps) {
  return (
    <div className="flex items-center gap-2 py-1">
      <span className="text-red-500 text-xs">▶</span>
      <a
        href={`https://www.youtube.com/watch?v=${videoId}`}
        target="_blank"
        rel="noopener noreferrer"
        className="text-sm hover:underline"
      >
        youtube.com
      </a>
      <span className="text-xs text-muted-foreground">·</span>
      <span className="text-xs text-muted-foreground">1 hour ago</span>
      <a
        href={`https://www.youtube.com/watch?v=${videoId}`}
        target="_blank"
        rel="noopener noreferrer"
        className="text-sm text-blue-500 hover:underline ml-auto"
      >
        {videoId}
      </a>
    </div>
  );
}

/**
 * Extract YouTube video ID from a YouTube URL
 */
export function extractYouTubeVideoId(url: string): string | null {
  if (!url) return null;

  // Match patterns like:
  // https://www.youtube.com/watch?v=VIDEO_ID
  // https://youtu.be/VIDEO_ID
  // https://youtube.com/shorts/VIDEO_ID

  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)([^&\s]+)/,
    /youtube\.com\/embed\/([^&\s]+)/,
    /youtube\.com\/v\/([^&\s]+)/,
  ];

  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match && match[1]) {
      return match[1];
    }
  }

  return null;
}

/**
 * Check if a URL is a YouTube URL
 */
export function isYouTubeUrl(url: string): boolean {
  if (!url) return false;
  return !!extractYouTubeVideoId(url);
}
