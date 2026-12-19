import React from "react";
import { ExternalLink as ExternalLinkIcon } from "lucide-react";

interface ExternalLinkProps
  extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  children: React.ReactNode;
  className?: string;
  showIcon?: boolean;
  href?: string;
}

/**
 * Safe external link component that properly handles rendering
 * and prevents the React #185 error caused by improper spreading of props
 */
export function ExternalLink({
  children,
  className = "",
  showIcon = true,
  href = "#", // Provide a default to avoid #185 "href required" error
  ...props
}: ExternalLinkProps) {
  // Ensure href is not undefined
  const safeHref = href || "#";

  // Explicitly extract and remove href from props to prevent it from overriding our safeHref
  const filteredProps = { ...props };
  delete (filteredProps as any).href;

  return (
    <a
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center gap-1.5 ${className}`}
      href={safeHref} // Set href explicitly
      {...filteredProps} // Spread other props, but never href
    >
      <span>{children}</span>
      {showIcon && (
        <span className="inline-flex items-center">
          <ExternalLinkIcon className="h-3.5 w-3.5" />
        </span>
      )}
    </a>
  );
}

// Make sure we export both as default and named export for flexibility
export default ExternalLink;
