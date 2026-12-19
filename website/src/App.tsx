import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Checkout from "./pages/Checkout";
import CollectionView from "./pages/CollectionView";
import Home from "./pages/Home";
import FeedbackPage from "./pages/Feedback";
import Privacy from "./pages/Privacy";
import Terms from "./pages/Terms";
import { PayPalScriptProvider } from "@paypal/react-paypal-js";
import { useEffect } from "react";
import { PAYPAL_CONFIG } from "./constants";

export default function App() {
  // Force dark mode
  useEffect(() => {
    document.documentElement.classList.add("dark");
    document.body.classList.add("dark");
  }, []);

  return (
    <>
      <Router>
        <PayPalScriptProvider
          options={{
            clientId: PAYPAL_CONFIG.clientId,
            currency: PAYPAL_CONFIG.currency,
          }}
        >
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/checkout/:planType" element={<Checkout />} />
            <Route
              path="/collections/:collectionId"
              element={<CollectionView />}
            />
            <Route path="/support" element={<FeedbackPage />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/terms" element={<Terms />} />
          </Routes>
        </PayPalScriptProvider>
      </Router>
    </>
  );
}
