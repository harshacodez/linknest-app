import { Link } from "react-router-dom";
import { useEffect, useState } from "react";

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <nav
      className={`fixed top-4 left-1/2 transform -translate-x-1/2 z-50 w-[95%] max-w-7xl 
        backdrop-blur-lg bg-background/30 rounded-full
        flex justify-center items-center
        shadow-lg border border-primary/10
        transition-all duration-300
        ${
          scrolled ? "py-2 px-4 md:py-3 md:px-6" : "py-3 px-5 md:py-4 md:px-7"
        }`}
    >
      <Link to="/" className="relative z-10 flex items-center cursor-pointer">
        <img
          src="/icon128.png"
          alt="LinkNest Logo"
          className="h-10 aspect-square"
        />
        <h1
          className="text-xl md:text-2xl font-bold tracking-wider text-white"
          style={{
            textShadow:
              "0 0 4px rgba(0,0,0,1), 2px 2px 2px rgba(0,0,0,0.8), -1px -1px 2px rgba(0,0,0,0.8)",
          }}
        >
          LinkNest
        </h1>
      </Link>
    </nav>
  );
}
