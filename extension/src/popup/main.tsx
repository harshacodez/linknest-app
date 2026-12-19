import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "../index.css";
import { ThemeProvider } from "@/themes/theme-provider";
import { HashRouter } from "react-router-dom";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ThemeProvider defaultTheme="default" defaultMode="system">
      <HashRouter>
        <App />
      </HashRouter>
    </ThemeProvider>
  </React.StrictMode>
);
