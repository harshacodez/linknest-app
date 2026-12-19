import React from "react";

interface LogoProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function Logo({ size = "md", className = "" }: LogoProps) {
  const sizes = {
    sm: "h-6 w-6",
    md: "h-8 w-8",
    lg: "h-12 w-12",
  };

  return (
    <div className={`${sizes[size]} ${className}`}>
      <img src="/icon128.png" alt="LinkNest Logo" className="w-full h-full" />
    </div>
  );
}
