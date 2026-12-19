import { DOMAIN_URL } from "@/constants";
import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import axiosInstance from "../lib/axiosInstance";
import authService from "../services/authService";

// shadcn/ui
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

// icons
import { User, AlertCircle, CheckCircle, ArrowRight } from "lucide-react";

interface PendingProfileData {
  accessToken: string;
  email: string;
  fullName?: string;
  existingUsername?: string;
}

/**
 * SetUsernamePage - Complete Google OAuth Profile
 */
const SetUsernamePage: React.FC = () => {
  const navigate = useNavigate();
  const { login, refreshAuth } = useAuth();


  // UI state
  const [username, setUsername] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [pendingData, setPendingData] = useState<PendingProfileData | null>(
    null
  );

  // Load pending data from storage on mount
  useEffect(() => {
    const loadPendingData = async () => {
      try {
        // Check if we're in a Chrome extension environment
        if (typeof chrome === "undefined" || !chrome.storage) {
          // Mock data for development/testing
          setPendingData({
            accessToken: "",
            email: "test@example.com",
            fullName: "Test User",
            existingUsername: undefined,
          });
          return;
        }

        const result = await new Promise<any>((resolve) => {
          chrome.storage.local.get("pendingGoogleProfileCompletion", resolve);
        });

        if (result.pendingGoogleProfileCompletion?.email) {
          const data = result.pendingGoogleProfileCompletion;
          setPendingData(data);

          // Pre-fill username if available
          if (data.existingUsername) {
            setUsername(data.existingUsername);
            setSuccess(
              `Your current username is "${data.existingUsername}". You can confirm or change it.`
            );
          }
        } else {
          setError(
            "No pending profile completion data found. Please start Google Sign-In again."
          );
          setTimeout(() => (window.location.href = "/"), 3000);
        }
      } catch (error) {
        setError(
          "Error retrieving profile data. Please try Google Sign-In again."
        );
        setTimeout(() => (window.location.href = "/"), 3000);
      }
    };

    loadPendingData();
  }, []);

  // Form validation
  const validateUsername = (username: string): boolean => {
    const trimmed = username.trim();
    if (trimmed.length < 3) {
      setError("Username must be at least 3 characters long.");
      return false;
    }
    if (trimmed.length > 30) {
      setError("Username must be less than 30 characters long.");
      return false;
    }
    if (!/^[a-zA-Z0-9_]+$/.test(trimmed)) {
      setError("Username can only contain letters, numbers, and underscores.");
      return false;
    }
    return true;
  };

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!pendingData?.email) {
      setError("Critical: Missing data to complete profile. Please restart.");
      return;
    }

    const trimmedUsername = username.trim();

    if (!validateUsername(trimmedUsername)) {
      return;
    }

    if (!acceptTerms) {
      setError("You must accept the Terms of Service to continue.");
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {

      const response = await axiosInstance.post("/auth/google/complete", {
        accessToken: pendingData.accessToken,
        username: trimmedUsername,
      });

      if (response.data.success || response.status === 200) {

        // Clear pending data
        if (typeof chrome !== "undefined" && chrome.storage) {
          await new Promise<void>((resolve) => {
            chrome.storage.local.remove(
              "pendingGoogleProfileCompletion",
              () => {
                resolve();
              }
            );
          });
        } else {
          // Fallback for non-Chrome environments
          localStorage.removeItem("pendingGoogleProfileCompletion");
        }

        // Show success and redirect to login - NO AUTO LOGIN
        setSuccess(
          "🎉 Account created successfully! Please log in to continue."
        );

        // Wait a moment for user to see the success message, then redirect to login
        setTimeout(() => {
          navigate("/auth");
        }, 2000);
      } else {
        const errMsg =
          response.data.message ||
          "Unexpected response from server after profile completion.";
        setError(errMsg);
      }
    } catch (error: any) {

      let message = "Network error completing profile.";
      if (error?.response?.data?.detail) {
        message = error.response.data.detail;
      } else if (error?.response?.data?.message) {
        message = error.response.data.message;
      } else if (error?.message) {
        message = error.message;
      }

      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const getGreetingName = (): string => {
    if (pendingData?.fullName) {
      return pendingData.fullName.split(" ")[0]; // Just first name
    }
    return "Friend";
  };

  if (!pendingData) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <Card className="border-2 border-border/50">
            <CardContent className="p-6 text-center">
              <div className="space-y-4">
                <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto"></div>
                <p className="text-muted-foreground">Loading profile data...</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        {/* Header */}
        <div className="text-center space-y-4">
          <div className="flex items-center justify-center gap-3">
            <div className="relative p-3 bg-gradient-to-br from-primary/20 to-primary/10 rounded-xl border border-primary/20">
              <img
                src="/icon128.png"
                alt="LinkNest"
                className="h-7 w-7 object-contain"
              />
            </div>
            <div className="text-left">
              <h1 className="text-2xl font-bold text-foreground">LinkNest</h1>
              <p className="text-xs text-muted-foreground">
                Almost there, {getGreetingName()}!
              </p>
            </div>
          </div>
        </div>

        {/* Main Card */}
        <Card className="border-2 border-border/50 bg-card/95 backdrop-blur-sm shadow-2xl hover:shadow-3xl transition-all duration-500 ring-1 ring-white/10">
          <CardHeader className="space-y-4 pb-5">
            <CardTitle className="text-center text-xl font-bold">
              Complete Your Profile
            </CardTitle>

            <div className="text-center space-y-2">
              <p className="text-sm text-muted-foreground">
                Your Google email{" "}
                <strong className="text-foreground">{pendingData.email}</strong>{" "}
                has been verified.
              </p>
              <p className="text-sm text-muted-foreground">
                Please choose a username for your LinkNest account.
              </p>
            </div>

            {error && (
              <Alert
                variant="destructive"
                className="border-red-500/20 bg-red-500/10"
              >
                <AlertCircle className="h-4 w-4" />
                <AlertDescription className="text-red-500 font-medium">
                  {error}
                </AlertDescription>
              </Alert>
            )}

            {success && (
              <Alert className="border-green-500/20 bg-green-500/10">
                <CheckCircle className="h-4 w-4 text-green-500" />
                <AlertDescription className="text-green-500 font-medium">
                  {success}
                </AlertDescription>
              </Alert>
            )}
          </CardHeader>

          <CardContent className="space-y-5">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <User className="h-4 w-4 text-primary" />
                  Username
                </Label>
                <Input
                  type="text"
                  placeholder="Choose a unique username"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (error) setError("");
                    if (success) setSuccess("");
                  }}
                  className="h-11 border-2 border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 hover:border-primary/70 focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all duration-200 rounded-lg px-3 font-medium text-gray-900 dark:text-gray-100 placeholder:text-gray-500 dark:placeholder:text-gray-400"
                  required
                  minLength={3}
                  maxLength={30}
                  pattern="^[a-zA-Z0-9_]+$"
                />
                <div className="text-xs text-muted-foreground">
                  3-30 characters, letters, numbers, and underscores only.
                </div>
              </div>

              {/* Terms of Service Acceptance */}
              <div className="flex items-start space-x-3 py-2">
                <Input
                  type="checkbox"
                  checked={acceptTerms}
                  onChange={(e) => setAcceptTerms(e.target.checked)}
                  className="h-4 w-4 mt-1 border-2 border-gray-300 dark:border-gray-600 rounded text-primary focus:ring-primary focus:ring-2"
                  required
                />
                <Label className="text-sm text-foreground/80 leading-5 cursor-pointer">
                  I agree to the{" "}
                  <a
                    href={`${DOMAIN_URL}/terms`}
                    target="_blank"
                    className="text-primary hover:text-primary/80 underline font-medium"
                  >
                    Terms of Service
                  </a>{" "}
                  and{" "}
                  <a
                    href={`${DOMAIN_URL}/privacy`}
                    target="_blank"
                    className="text-primary hover:text-primary/80 underline font-medium"
                  >
                    Privacy Policy
                  </a>
                </Label>
              </div>

              <Button
                type="submit"
                disabled={loading || !acceptTerms}
                className="w-full h-11 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold rounded-lg transition-all duration-300 group hover:scale-[1.02] hover:shadow-lg active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
              >
                {loading ? (
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin"></div>
                    <span>Completing Profile...</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <span>Save Username & Continue</span>
                    <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default SetUsernamePage;
