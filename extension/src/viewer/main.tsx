import ReactDOM from "react-dom/client";
import App from "./App";
import "../index.css";
import { ThemeProvider } from "@/themes/theme-provider";
import { ToastProvider } from "@/components/ui/toast";
import { HashRouter } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <ThemeProvider defaultTheme="default" defaultMode="system">
    <AuthProvider>
      <HashRouter>
        <ToastProvider>
          <App />
        </ToastProvider>
      </HashRouter>
    </AuthProvider>
  </ThemeProvider>
);
