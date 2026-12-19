import { useParams, useNavigate } from "react-router-dom";
import { PayPalButtons } from "@paypal/react-paypal-js";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import axios from "axios";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Sparkles, Loader2, User } from "lucide-react";
import { useEffect, useState } from "react";
import { BACKEND_URL } from "@/constants";

export default function Checkout() {
  const { planType = "pro_monthly" } = useParams<{ planType: string }>();
  const navigate = useNavigate();
  const [status, setStatus] = useState<
    "idle" | "processing" | "success" | "error"
  >("idle");

  const [username, setusername] = useState("");

  const planLabel =
    planType === "pro_yearly"
      ? "Pro Yearly"
      : planType === "pro_monthly"
      ? "Pro Monthly"
      : "Free";
  const price = planType === "pro_yearly" ? "49.99" : "4.99";

  /* ───────────────────────────────────────────────────────── create order */

  const createOrder = async () => {
    try {
      const response = await axios.post(
        `${BACKEND_URL}/payments/create-order`,
        { plan_id: planType },
        { withCredentials: true }
      );

      console.log("Order created:", response.data);
      return response.data.id; // ✅ correct key
    } catch (error) {
      console.error("Error creating order:", error);
      setStatus("error");
    }
  };

  /* ───────────────────────────────────────────────────────── capture order */

  const onApprove = async (data: { orderID: string }) => {
    setStatus("processing");

    try {
      const response = await axios.post(
        `${BACKEND_URL}/payments/capture-order/${data.orderID}`,
        {},
        { withCredentials: true }
      );

      console.log("Payment captured:", response.data);
      setStatus("success");
    } catch (error) {
      console.error("Error capturing payment:", error);
      setStatus("error");
    }
  };

  const getUserDetails = async () => {
    try {
      const response = await axios.get(`${BACKEND_URL}/auth/me`, {
        withCredentials: true,
      });

      setusername(response.data?.username);
    } catch (error) {
      // If user is not authenticated, redirect to home page
      console.log("User not authenticated, redirecting to home");
      navigate("/");
    }
  };

  useEffect(() => {
    getUserDetails();
  }, []);

  // Set document title based on plan type
  useEffect(() => {
    document.title = `Checkout ${planLabel} - LinkNest`;
  }, [planLabel]);

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <Card className="w-full max-w-md bg-white border border-gray-100 shadow-md rounded-xl overflow-hidden">
        <CardHeader className="border-b border-gray-100">
          <div className="flex gap-x-1 mb-3 items-center text-white bg-gray-600 rounded-lg w-fit py-1 px-3">
            <User size={16} />
            <h1>{username}</h1>
          </div>
          <CardTitle className="text-gray-800 text-2xl flex items-center gap-2">
            Checkout with PayPal{" "}
            <Sparkles className="h-5 w-5 text-yellow-500" />
          </CardTitle>
          <CardDescription className="text-gray-600">
            Upgrade to{" "}
            <span className="font-semibold text-gray-800">{planLabel}</span> —
            secure & instant
          </CardDescription>
        </CardHeader>

        <CardContent className="flex flex-col gap-4 pt-6">
          <div className="text-center">
            <h2 className="text-3xl font-bold text-gray-800">${price}</h2>
            <p className="text-gray-600 text-sm">
              One-time purchase — secure checkout
            </p>
          </div>

          <div className="mt-4 mb-4">
            <PayPalButtons
              style={{
                layout: "vertical",
                shape: "rect",
                color: "gold",
                label: "paypal",
                height: 55,
              }}
              forceReRender={[planType]}
              createOrder={createOrder}
              onApprove={onApprove}
              onError={() => setStatus("error")}
            />
            <div className="text-center mt-2 text-gray-500 text-xs flex items-center justify-center">
              <svg
                viewBox="0 0 24 24"
                className="h-3 w-3 mr-1 fill-current text-gray-400"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path d="M9.5 16.5v-9l7 4.5-7 4.5z" />
              </svg>
              Processed securely through PayPal
            </div>
          </div>

          {status === "processing" && (
            <Alert className="bg-blue-50 border-blue-200 text-blue-800">
              <Loader2 className="h-4 w-4 animate-spin" />
              <AlertTitle>Processing payment…</AlertTitle>
              <AlertDescription className="text-blue-600">
                Don't close this page while we confirm your payment.
              </AlertDescription>
            </Alert>
          )}
          {status === "success" && (
            <Alert className="bg-green-50 border-green-200 text-green-800">
              <Sparkles className="h-4 w-4" />
              <AlertTitle>Success!</AlertTitle>
              <AlertDescription className="text-green-700">
                Your PRO plan is now active 🎉
              </AlertDescription>
            </Alert>
          )}
          {status === "error" && (
            <Alert className="bg-red-50 border-red-200 text-red-800">
              <Loader2 className="h-4 w-4" />
              <AlertTitle>Error</AlertTitle>
              <AlertDescription className="text-red-700">
                Something went wrong. Please try again.
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
