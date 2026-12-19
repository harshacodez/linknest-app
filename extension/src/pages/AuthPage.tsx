import { DOMAIN_URL } from "@/constants";
import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import authService from "../services/authService";
import { googleAuthService } from "../services/googleAuth";
import axiosInstance from "../lib/axiosInstance";

// shadcn/ui
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

// Security components
import { SecurityAlert } from "@/components/ui/security-alert";
import { parseSecurityError, getSecurityTips } from "@/utils/securityUtils";

// icons
import {
  LogIn,
  UserPlus,
  AlertCircle,
  CheckCircle,
  Eye,
  EyeOff,
  Mail,
  User,
  Lock,
  Shield,
  ArrowRight,
} from "lucide-react";

/**
 * Types & constants
 */

type Mode = "login" | "register";

interface FormState {
  username: string;
  password: string;
  email: string;
  confirmPassword: string;
  acceptTerms: boolean;
}

const BLANK: FormState = {
  username: "",
  password: "",
  email: "",
  confirmPassword: "",
  acceptTerms: false,
};

/**
 * AuthPage - Beautiful Modern Design
 */
const AuthPage: React.FC = () => {
  const navigate = useNavigate();
  const { login, refreshAuth } = useAuth();

  // UI state
  const [mode, setMode] = useState<Mode>("login");
  const [form, setForm] = useState<FormState>(BLANK);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Security state
  const [securityError, setSecurityError] = useState<any>(null);

  // Handle lockout expiry
  const handleLockoutExpired = () => {
    setSecurityError(null);
    setSuccess("✅ Account unlocked! You can now try logging in again.");
  };

  /** Update controlled inputs */
  const updateField = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value =
      e.target.type === "checkbox" ? e.target.checked : e.target.value;
    setForm({ ...form, [e.target.name]: value });
    if (error) setError("");
    if (success) setSuccess("");
    if (securityError) setSecurityError(null);
  };

  /** Basic client‑side validation */
  const validate = () => {
    if (!form.username.trim() || !form.password.trim()) {
      setError("Username and password are required");
      return false;
    }

    if (mode === "register") {
      if (!form.email.trim()) {
        setError("Email is required");
        return false;
      }
      if (form.password !== form.confirmPassword) {
        setError("Passwords do not match");
        return false;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
        setError("Enter a valid email address");
        return false;
      }
      if (!form.acceptTerms) {
        setError("You must accept the Terms of Service to register");
        return false;
      }
    }
    return true;
  };

  /**
   * One handler for both tabs — keeps logic in one place.
   */
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      if (mode === "login") {

        await login(form.username, form.password);


        setSuccess("Logged in successfully ✨");
        // The AuthContext and ProtectedRoute will handle navigation automatically
      } else {

        await authService.register({
          username: form.username,
          password: form.password,
          email: form.email,
        });


        setSuccess("Registration complete — you can log in now");
        setMode("login");
        setForm({ ...BLANK, username: form.username });
      }
    } catch (err: any) {

      // Parse security-related errors
      const parsedError = parseSecurityError(err);

      if (parsedError.isSecurityRelated) {
        setSecurityError(parsedError);
        setError(""); // Clear generic error when showing security alert
      } else {
        // Handle non-security errors normally
        let message = "Something went wrong — please try again.";

        if (err?.response?.data?.detail) {
          message = err.response.data.detail;
        } else if (err?.response?.data?.message) {
          message = err.response.data.message;
        } else if (err?.message) {
          message = err.message;
        } else if (typeof err === "string") {
          message = err;
        }

        setError(message);
        setSecurityError(null);
      }
    } finally {
      setLoading(false);
    }
  };

  /** When switching tabs we reset everything */
  const switchMode = (val: Mode) => {
    setMode(val);
    setForm(BLANK);
    setError("");
    setSuccess("");
    setShowPassword(false);
    setShowConfirmPassword(false);
    setSecurityError(null);
  };

  /**
   * Handle Google OAuth login using Chrome extension
   */
  const handleGoogleLogin = async () => {
    try {
      setGoogleLoading(true);
      setError("");

      // Check if we're in a Chrome extension environment
      if (typeof chrome === "undefined" || !chrome.identity) {
        setError(
          "Google Sign-In is only available in the Chrome extension environment."
        );
        return;
      }


      // Step 1: Get Google user profile
      const googleProfile = await googleAuthService.login();

      // Step 2: Send to backend for processing
      const response = await axiosInstance.post("/auth/google/initiate", {
        accessToken: googleProfile.accessToken,
        fullName: googleProfile.fullName,
      });


      if (response.data.action === "login_success") {
        // User already exists and is logged in
        setSuccess("Google Sign-In successful! Redirecting...");

        // Backend has set session cookies - just refresh the page
        // This will cause the app to reinitialize and pick up the authentication

        // Simple refresh after showing success message
        setTimeout(() => {
          window.location.reload();
        }, 1500);

      } else if (response.data.action === "complete_profile") {
        // User needs to set username
        setSuccess("🎉 Google Sign-In successful! Setting up your account...");

        // Store data for username setting step
        await new Promise<void>((resolve, reject) => {
          chrome.storage.local.set(
            {
              pendingGoogleProfileCompletion: {
                accessToken: googleProfile.accessToken,
                email: googleProfile.email,
                fullName: googleProfile.fullName,
                existingUsername: response.data.existingUsername || null,
              },
            },
            () => {
              if (chrome.runtime.lastError) {
                reject(new Error("Error preparing profile completion step."));
                return;
              }
              resolve();
            }
          );
        });

        // Give user time to see the success message before navigating
        setTimeout(() => {
          setSuccess("Almost there! Please choose a username...");
          setTimeout(() => {
            navigate("/set-username");
          }, 1000);
        }, 1500);
      } else {
        const errMsg =
          response.data.message ||
          "Unexpected response from server after Google initiation.";
        setError(errMsg);
      }
    } catch (error: any) {

      let message = "Google authentication failed. Please try again.";
      if (error?.response?.data?.message) {
        message = error.response.data.message;
      } else if (error?.message) {
        message = error.message;
      }

      setError(message);
    } finally {
      setGoogleLoading(false);
    }
  };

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
                Organize your digital world
              </p>
            </div>
          </div>
        </div>

        {/* Main Card */}
        <Card className="border-2 border-border/50 bg-card/95 backdrop-blur-sm shadow-2xl hover:shadow-3xl transition-all duration-500 ring-1 ring-white/10">
          <CardHeader className="space-y-5 pb-5">
            {/* Security Alert - Enhanced for brute force protection */}
            {securityError && (
              <SecurityAlert
                type={securityError.type}
                message={securityError.message}
                remainingAttempts={securityError.remainingAttempts}
                lockoutMinutes={securityError.lockoutMinutes}
                onDismiss={() => setSecurityError(null)}
                onLockoutExpired={handleLockoutExpired}
                className="w-full"
              />
            )}

            {/* Fallback alerts for non-security errors */}
            {error && !securityError && (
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

            {/* Google Sign-In Button */}
            <Button
              onClick={handleGoogleLogin}
              disabled={googleLoading || loading}
              className="w-full h-11 border-2 border-gray-300 bg-white hover:bg-gray-50 text-gray-700 font-medium rounded-xl transition-all duration-300 group shadow-lg hover:shadow-xl hover:border-blue-400 hover:scale-[1.02] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <div className="flex items-center gap-3">
                <svg
                  viewBox="0 0 24 24"
                  className="w-5 h-5 transition-transform group-hover:scale-110"
                >
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                {googleLoading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-gray-600 border-t-transparent rounded-full animate-spin"></div>
                    <span className="text-gray-600">Connecting...</span>
                  </>
                ) : (
                  <span className="font-semibold text-gray-700">
                    Continue with Google
                  </span>
                )}
              </div>
            </Button>

            {/* Divider */}
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-border/60" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-card px-3 text-muted-foreground font-medium">
                  Or continue with email
                </span>
              </div>
            </div>

            {/* Mode Tabs */}
            <div className="flex p-1 bg-muted/30 rounded-xl border border-border/30">
              <button
                type="button"
                onClick={() => switchMode("login")}
                className={`flex-1 py-2 px-3 text-sm font-semibold rounded-lg transition-all duration-200 flex items-center justify-center gap-2 ${
                  mode === "login"
                    ? "bg-primary text-primary-foreground shadow-sm scale-[1.02]"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                }`}
              >
                <LogIn className="h-4 w-4" />
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode("register")}
                className={`flex-1 py-2 px-3 text-sm font-semibold rounded-lg transition-all duration-200 flex items-center justify-center gap-2 ${
                  mode === "register"
                    ? "bg-primary text-primary-foreground shadow-sm scale-[1.02]"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                }`}
              >
                <UserPlus className="h-4 w-4" />
                Sign Up
              </button>
            </div>
          </CardHeader>

          <CardContent className="space-y-5">
            {/* Login Form */}
            {mode === "login" && (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-sm font-semibold text-foreground flex items-center gap-2">
                    <Mail className="h-4 w-4 text-primary" />
                    Username or Email
                  </Label>
                  <Input
                    name="username"
                    type="text"
                    placeholder="Enter your username or email"
                    value={form.username}
                    onChange={updateField}
                    disabled={securityError?.type === "critical"}
                    className="h-11 border-2 border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 hover:border-primary/70 focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all duration-200 rounded-lg px-3 font-medium text-gray-900 dark:text-gray-100 placeholder:text-gray-500 dark:placeholder:text-gray-400 disabled:opacity-50 disabled:cursor-not-allowed"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-sm font-semibold text-foreground flex items-center gap-2">
                    <Lock className="h-4 w-4 text-primary" />
                    Password
                  </Label>
                  <div className="relative">
                    <Input
                      name="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Enter your password"
                      value={form.password}
                      onChange={updateField}
                      disabled={securityError?.type === "critical"}
                      className="h-11 border-2 border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 hover:border-primary/70 focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all duration-200 rounded-lg px-3 pr-11 font-medium text-gray-900 dark:text-gray-100 placeholder:text-gray-500 dark:placeholder:text-gray-400 disabled:opacity-50 disabled:cursor-not-allowed"
                      required
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="absolute right-1 top-1 h-9 w-9 text-muted-foreground hover:text-foreground hover:bg-accent/50 rounded-md transition-all duration-200 hover:scale-110"
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                </div>

                {/* Forgot Password Link */}
                <div className="flex justify-end">
                  <Link
                    to="/forgot-password"
                    className="text-sm text-primary hover:text-primary/80 font-medium transition-all duration-200 hover:underline hover:scale-105"
                  >
                    Forgot your password?
                  </Link>
                </div>

                <Button
                  type="submit"
                  disabled={
                    loading ||
                    googleLoading ||
                    securityError?.type === "critical"
                  }
                  className="w-full h-11 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold rounded-lg transition-all duration-300 group hover:scale-[1.02] hover:shadow-lg active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? (
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin"></div>
                      <span>Signing in...</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <span>Sign In</span>
                      <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
                    </div>
                  )}
                </Button>
              </form>
            )}

            {/* Register Form */}
            {mode === "register" && (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-sm font-semibold text-foreground flex items-center gap-2">
                    <User className="h-4 w-4 text-primary" />
                    Username
                  </Label>
                  <Input
                    name="username"
                    type="text"
                    placeholder="Choose a username"
                    value={form.username}
                    onChange={updateField}
                    className="h-11 border-2 border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 hover:border-primary/70 focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all duration-200 rounded-lg px-3 font-medium text-gray-900 dark:text-gray-100 placeholder:text-gray-500 dark:placeholder:text-gray-400"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-sm font-semibold text-foreground flex items-center gap-2">
                    <Mail className="h-4 w-4 text-primary" />
                    Email
                  </Label>
                  <Input
                    name="email"
                    type="email"
                    placeholder="Enter your email address"
                    value={form.email}
                    onChange={updateField}
                    className="h-11 border-2 border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 hover:border-primary/70 focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all duration-200 rounded-lg px-3 font-medium text-gray-900 dark:text-gray-100 placeholder:text-gray-500 dark:placeholder:text-gray-400"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-sm font-semibold text-foreground flex items-center gap-2">
                    <Lock className="h-4 w-4 text-primary" />
                    Password
                  </Label>
                  <div className="relative">
                    <Input
                      name="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Create a password"
                      value={form.password}
                      onChange={updateField}
                      className="h-11 border-2 border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 hover:border-primary/70 focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all duration-200 rounded-lg px-3 pr-11 font-medium text-gray-900 dark:text-gray-100 placeholder:text-gray-500 dark:placeholder:text-gray-400"
                      required
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="absolute right-1 top-1 h-9 w-9 text-muted-foreground hover:text-foreground hover:bg-accent/50 rounded-md transition-all duration-200 hover:scale-110"
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="text-sm font-semibold text-foreground flex items-center gap-2">
                    <Shield className="h-4 w-4 text-primary" />
                    Confirm Password
                  </Label>
                  <div className="relative">
                    <Input
                      name="confirmPassword"
                      type={showConfirmPassword ? "text" : "password"}
                      placeholder="Confirm your password"
                      value={form.confirmPassword}
                      onChange={updateField}
                      className="h-11 border-2 border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 hover:border-primary/70 focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all duration-200 rounded-lg px-3 pr-11 font-medium text-gray-900 dark:text-gray-100 placeholder:text-gray-500 dark:placeholder:text-gray-400"
                      required
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="absolute right-1 top-1 h-9 w-9 text-muted-foreground hover:text-foreground hover:bg-accent/50 rounded-md transition-all duration-200 hover:scale-110"
                      onClick={() =>
                        setShowConfirmPassword(!showConfirmPassword)
                      }
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                </div>

                {/* Terms of Service Acceptance */}
                <div className="flex items-start space-x-3 py-2">
                  <Input
                    name="acceptTerms"
                    type="checkbox"
                    checked={form.acceptTerms}
                    onChange={updateField}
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
                  disabled={loading || googleLoading || !form.acceptTerms}
                  className="w-full h-11 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold rounded-lg transition-all duration-300 group hover:scale-[1.02] hover:shadow-lg active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
                >
                  {loading ? (
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin"></div>
                      <span>Creating account...</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <span>Create Account</span>
                      <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
                    </div>
                  )}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

      </div>
    </div>
  );
};

export default AuthPage;
