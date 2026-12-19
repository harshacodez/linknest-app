import { useEffect } from "react";
import { Link } from "react-router-dom";
import Hero from "@/components/Hero";
import Navbar from "@/components/Navbar";
import Features from "@/components/Features";

export default function Home() {
  // Set document title for home page
  useEffect(() => {
    document.title = "LinkNest - Save, Organize & Share Your Links";
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-black text-zinc-50">
      <Navbar />
      <Hero />
      <section className="w-full bg-white text-black py-9 px-3 flex flex-col gap-y-3 items-center">
        <h1 className="text-4xl font-semibold text-center my-3">
          Watch the demo
        </h1>
        <iframe
          width="914"
          height="514"
          src="https://www.youtube.com/embed/OwKN3ULMu9I"
          title="LinkNest promo"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        ></iframe>
      </section>
      <Features />

      {/* Main content */}

      {/* Footer */}
      <footer className="py-4 border-t border-zinc-800">
        <div className="max-w-screen-xl mx-auto px-4">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            <p className="text-xs text-zinc-500">
              © {new Date().getFullYear()} LinkNest. All rights reserved.
            </p>{" "}
            <div className="flex gap-4">
              <Link
                to="/terms"
                className="text-xs text-zinc-500 hover:text-zinc-300"
              >
                Terms
              </Link>
              <Link
                to="/privacy"
                className="text-xs text-zinc-500 hover:text-zinc-300"
              >
                Privacy
              </Link>
              <Link
                to="/support"
                className="text-xs text-zinc-500 hover:text-zinc-300"
              >
                Support
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
