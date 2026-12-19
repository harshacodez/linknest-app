import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertCircle,
  ArrowLeft,
  KeyRound,
  Mail,
  CheckCircle,
  Eye,
  EyeOff,
  Shield,
  Clock,
} from "lucide-react";
import authService from "@/services/authService";

type Stage = "username" | "otp" | "reset" | "success";

const ForgotPassword = () => {
  const navigate = useNavigate();
  const [stage, setStage] = useState<Stage>("username");
  const [username, setUsername] = useState("");
  const [maskedEmail, setMaskedEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Resend state (no timer - let backend handle rate limiting)
  const [isResending, setIsResending] = useState(false);

  // No countdown timer needed - backend handles rate limiting

  const handleUsernameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    // Basic username validation
    if (!username.trim()) {
      setError("Please enter your username");
      return;
    }

    if (username.length < 3) {
      setError("Username must be at least 3 characters long");
      return;
    }

    setIsLoading(true);
    try {
      const response = await authService.sendPasswordResetOTP(username);

      // Use the actual message from backend, or fallback to default
      const successMessage =
        response?.message ||
        `✅ Reset code sent! Check your email and spam folder.`;
      setSuccess(successMessage);

      // Store the masked email from the response
      if (response?.masked_email) {
        setMaskedEmail(response.masked_email);
      }

      // Handle different response types based on whether OTP was reused or newly generated
      if (response?.existing_otp) {
        // Existing valid OTP was reused
        setSuccess(
          `✅ Code already sent to ${response.masked_email}! Code expires in ${response.remaining_minutes} minutes. Check your email and spam folder.`
        );
      } else if (response?.new_otp) {
        // New OTP was generated and sent
        setSuccess(
          `✅ New verification code sent to ${response.masked_email}! Check your email and spam folder.`
        );
      } else {
        // Fallback success message
        setSuccess(
          "✅ Verification code sent! Check your email and spam folder."
        );
      }

      // Wait a moment for user to see the success message
      setTimeout(() => {
        setStage("otp");
        setSuccess(""); // Clear success message when moving to next stage
      }, 2000);
    } catch (err: any) {

      let errorMessage = "Failed to send reset code. Please try again.";

      if (err.response?.data?.detail) {
        errorMessage = err.response.data.detail;

        // Handle lockout when requesting new OTP
        if (
          err.response?.status === 429 &&
          err.response.data.detail.includes("invalid OTP attempts")
        ) {
          const lockoutMatch = err.response.data.detail.match(/(\d+) minutes/);
          const minutes = lockoutMatch ? lockoutMatch[1] : "60";

          errorMessage = `🔒 Cannot request new verification code. Account is locked for ${minutes} minutes due to too many invalid OTP attempts.`;
        }
      } else if (err.response?.data?.message) {
        errorMessage = err.response.data.message;
      } else if (err.response?.status === 404) {
        errorMessage =
          "Username not found. Please check your username or create an account.";
      } else if (err.response?.status === 429) {
        errorMessage =
          "Too many requests. Please wait a few minutes before trying again.";
      } else if (err.message) {
        errorMessage = err.message;
      }

      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOTPSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!otp.trim()) {
      setError("Please enter the verification code");
      return;
    }

    if (otp.length !== 6) {
      setError("Verification code must be exactly 6 characters");
      return;
    }

    // Validate alphanumeric format (letters and numbers only)
    const alphanumericRegex = /^[A-Z0-9]+$/i;
    if (!alphanumericRegex.test(otp)) {
      setError("Verification code must contain only letters and numbers");
      return;
    }

    setIsLoading(true);
    try {
      const result = await authService.verifyPasswordResetOTP(username, otp);

      if (result) {
        setSuccess("✅ Code verified! Now create your new password.");

        // Wait a moment for user to see the success message
        setTimeout(() => {
          setStage("reset");
          setSuccess(""); // Clear success message when moving to next stage
        }, 1500);
      } else {
        setError("Invalid verification code. Please check and try again.");
      }
    } catch (err: any) {

      let errorMessage = "Invalid verification code. Please try again.";

      if (err.response?.data?.detail) {
        errorMessage = err.response.data.detail;

        // Handle specific error messages for invalid attempts (no more lockouts)
        if (
          err.response?.status === 400 &&
          err.response.data.detail.includes("attempts remaining")
        ) {
          // Show remaining attempts warning
          const attemptsMatch = err.response.data.detail.match(
            /(\d+) attempts remaining/
          );
          const remaining = attemptsMatch ? attemptsMatch[1] : "0";

          errorMessage = `❌ Invalid verification code. ${remaining} attempts remaining.`;
        }
      } else if (err.response?.data?.message) {
        errorMessage = err.response.data.message;
      } else if (err.response?.status === 400) {
        errorMessage =
          "Invalid or expired verification code. Please request a new one.";
      } else if (err.response?.status === 429) {
        // Handle different types of rate limiting
        errorMessage =
          err.response?.data?.detail ||
          "Too many attempts. Please wait before trying again.";
      }

      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    // Password validation
    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters long");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    // Strong password validation
    const hasUpperCase = /[A-Z]/.test(newPassword);
    const hasLowerCase = /[a-z]/.test(newPassword);
    const hasNumbers = /\d/.test(newPassword);

    if (!hasUpperCase || !hasLowerCase || !hasNumbers) {
      setError(
        "Password must contain at least one uppercase letter, one lowercase letter, and one number"
      );
      return;
    }

    setIsLoading(true);
    try {
      await authService.resetPassword(username, otp, newPassword);

      setSuccess(
        "🎉 Password reset successful! You can now log in with your new password."
      );
      setStage("success");
    } catch (err: any) {

      let errorMessage = "Failed to reset password. Please try again.";

      if (err.response?.data?.detail) {
        errorMessage = err.response.data.detail;

        // Handle specific 3-strikes lockout messages
        if (
          err.response?.status === 429 &&
          err.response.data.detail.includes("locked")
        ) {
          const lockoutMatch = err.response.data.detail.match(/(\d+) minutes/);
          const minutes = lockoutMatch ? lockoutMatch[1] : "60";

          errorMessage = `🔒 Account temporarily locked due to too many invalid attempts. Please wait ${minutes} minutes before requesting a new verification code.`;
        } else if (
          err.response?.status === 400 &&
          err.response.data.detail.includes("attempts remaining")
        ) {
          const attemptsMatch = err.response.data.detail.match(
            /(\d+) attempts remaining/
          );
          const remaining = attemptsMatch ? attemptsMatch[1] : "0";

          errorMessage = `❌ Invalid verification code. ${remaining} attempts remaining before account lockout.`;
        }
      } else if (err.response?.data?.message) {
        errorMessage = err.response.data.message;
      } else if (err.response?.status === 400) {
        errorMessage =
          "Invalid or expired verification code. Please start over.";
      } else if (err.response?.status === 422) {
        errorMessage = "Password does not meet security requirements.";
      } else if (err.response?.status === 429) {
        // Handle other rate limiting
        errorMessage =
          err.response?.data?.detail ||
          "Too many attempts. Please wait before trying again.";
      }

      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendCode = async () => {
    setError("");
    setSuccess("");
    setIsResending(true);

    try {
      const response = await authService.sendPasswordResetOTP(username);
      const successMessage =
        response?.message || "✅ New reset code sent! Check your email.";
      setSuccess(successMessage);

      // Update the masked email if provided
      if (response?.masked_email) {
        setMaskedEmail(response.masked_email);
      }

      // Clear success message after a few seconds
      setTimeout(() => setSuccess(""), 3000);
    } catch (err: any) {

      let errorMessage = "Failed to resend code. Please try again.";

      if (err.response?.data?.detail) {
        errorMessage = err.response.data.detail;

        // Handle lockout when resending OTP
        if (
          err.response?.status === 429 &&
          err.response.data.detail.includes("invalid OTP attempts")
        ) {
          const lockoutMatch = err.response.data.detail.match(/(\d+) minutes/);
          const minutes = lockoutMatch ? lockoutMatch[1] : "60";

          errorMessage = `🔒 Cannot resend verification code. Account is locked for ${minutes} minutes due to too many invalid OTP attempts.`;
        }
      } else if (err.response?.data?.message) {
        errorMessage = err.response.data.message;
      } else if (err.response?.status === 429) {
        // Handle rate limiting from backend
        errorMessage =
          err.response.data.detail ||
          "Too many requests. Please wait before trying again.";
      }

      setError(errorMessage);
    } finally {
      setIsResending(false);
    }
  };

  const getStageTitle = () => {
    switch (stage) {
      case "username":
        return "Reset Password";
      case "otp":
        return "Enter Verification Code";
      case "reset":
        return "Create New Password";
      case "success":
        return "Password Reset Complete";
      default:
        return "Reset Password";
    }
  };

  const getStageDescription = () => {
    switch (stage) {
      case "username":
        return "Enter your username to receive a password reset code";
      case "otp":
        return maskedEmail
          ? `We sent a verification code to ${maskedEmail}`
          : "We sent a verification code to your email";
      case "reset":
        return "Choose a strong password for your account";
      case "success":
        return "Your password has been successfully reset";
      default:
        return "";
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
                Secure password reset
              </p>
            </div>
          </div>
        </div>

        {/* Main Card */}
        <Card className="border-2 border-border/50 bg-card/95 backdrop-blur-sm shadow-2xl hover:shadow-3xl transition-all duration-500 ring-1 ring-white/10">
          <CardHeader className="space-y-4 pb-5">
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate("/auth")}
                className="text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="h-4 w-4 mr-1" />
                Back to Login
              </Button>
            </div>

            <CardTitle className="text-center text-xl font-bold">
              {getStageTitle()}
            </CardTitle>

            <div className="text-center">
              <p className="text-sm text-muted-foreground">
                {getStageDescription()}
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
            {/* Email Stage */}
            {stage === "username" && (
              <form onSubmit={handleUsernameSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-sm font-semibold text-foreground flex items-center gap-2">
                    <Mail className="h-4 w-4 text-primary" />
                    Username
                  </Label>
                  <Input
                    type="text"
                    placeholder="Enter your username"
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      if (error) setError("");
                      if (success) setSuccess("");
                    }}
                    className="h-11 border-2 border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 hover:border-primary/70 focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all duration-200 rounded-lg px-3 font-medium text-gray-900 dark:text-gray-100 placeholder:text-gray-500 dark:placeholder:text-gray-400"
                    disabled={isLoading}
                    required
                  />
                </div>
                <Button
                  type="submit"
                  disabled={isLoading}
                  className="w-full h-11 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold rounded-lg transition-all duration-300 group hover:scale-[1.02] hover:shadow-lg active:scale-[0.98]"
                >
                  {isLoading ? (
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin"></div>
                      <span>Sending Code...</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <span>Send Reset Code</span>
                      <Mail className="h-4 w-4" />
                    </div>
                  )}
                </Button>
              </form>
            )}

            {/* OTP Stage */}
            {stage === "otp" && (
              <form onSubmit={handleOTPSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-sm font-semibold text-foreground flex items-center gap-2">
                    <KeyRound className="h-4 w-4 text-primary" />
                    Verification Code
                  </Label>
                  <Input
                    type="text"
                    placeholder="Enter 6-character code (e.g., A3B7K9)"
                    value={otp}
                    onChange={(e) => {
                      // Auto-uppercase and limit to 6 characters
                      const value = e.target.value.toUpperCase().slice(0, 6);
                      // Only allow alphanumeric characters
                      const cleanValue = value.replace(/[^A-Z0-9]/g, "");
                      setOtp(cleanValue);
                      if (error) setError("");
                      if (success) setSuccess("");
                    }}
                    className="h-11 border-2 border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 hover:border-primary/70 focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all duration-200 rounded-lg px-3 font-medium text-gray-900 dark:text-gray-100 placeholder:text-gray-500 dark:placeholder:text-gray-400 text-center font-mono text-lg tracking-widest"
                    disabled={isLoading}
                    maxLength={6}
                    autoComplete="one-time-code"
                    style={{ letterSpacing: "0.2em" }}
                    required
                  />
                  <div className="text-xs text-muted-foreground">
                    Check your email for a 6-character alphanumeric code
                    (letters and numbers). Enter it exactly as shown.
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={isLoading}
                  className="w-full h-11 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold rounded-lg transition-all duration-300 group hover:scale-[1.02] hover:shadow-lg active:scale-[0.98]"
                >
                  {isLoading ? (
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin"></div>
                      <span>Verifying...</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <span>Verify Code</span>
                      <CheckCircle className="h-4 w-4" />
                    </div>
                  )}
                </Button>

                <div className="text-center">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={handleResendCode}
                    disabled={isLoading || isResending}
                    className="text-sm font-medium transition-all duration-200 text-primary hover:text-primary/80 hover:bg-primary/10"
                  >
                    {isResending ? (
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin"></div>
                        <span>Sending...</span>
                      </div>
                    ) : (
                      "Didn't receive the code? Resend"
                    )}
                  </Button>
                </div>
              </form>
            )}

            {/* Password Reset Stage */}
            {stage === "reset" && (
              <form onSubmit={handlePasswordReset} className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-sm font-semibold text-foreground flex items-center gap-2">
                    <KeyRound className="h-4 w-4 text-primary" />
                    New Password
                  </Label>
                  <div className="relative">
                    <Input
                      type={showPassword ? "text" : "password"}
                      placeholder="Create new password"
                      value={newPassword}
                      onChange={(e) => {
                        setNewPassword(e.target.value);
                        if (error) setError("");
                        if (success) setSuccess("");
                      }}
                      className="h-11 border-2 border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 hover:border-primary/70 focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all duration-200 rounded-lg px-3 pr-11 font-medium text-gray-900 dark:text-gray-100 placeholder:text-gray-500 dark:placeholder:text-gray-400"
                      disabled={isLoading}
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
                  <div className="text-xs text-muted-foreground">
                    At least 8 characters with uppercase, lowercase, and
                    numbers.
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="text-sm font-semibold text-foreground flex items-center gap-2">
                    <Shield className="h-4 w-4 text-primary" />
                    Confirm New Password
                  </Label>
                  <div className="relative">
                    <Input
                      type={showConfirmPassword ? "text" : "password"}
                      placeholder="Confirm new password"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        if (error) setError("");
                        if (success) setSuccess("");
                      }}
                      className="h-11 border-2 border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 hover:border-primary/70 focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all duration-200 rounded-lg px-3 pr-11 font-medium text-gray-900 dark:text-gray-100 placeholder:text-gray-500 dark:placeholder:text-gray-400"
                      disabled={isLoading}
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

                <Button
                  type="submit"
                  disabled={isLoading}
                  className="w-full h-11 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold rounded-lg transition-all duration-300 group hover:scale-[1.02] hover:shadow-lg active:scale-[0.98]"
                >
                  {isLoading ? (
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin"></div>
                      <span>Resetting Password...</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <span>Reset Password</span>
                      <CheckCircle className="h-4 w-4" />
                    </div>
                  )}
                </Button>
              </form>
            )}

            {/* Success Stage */}
            {stage === "success" && (
              <div className="text-center space-y-4">
                <div className="w-16 h-16 bg-green-500/20 rounded-full flex items-center justify-center mx-auto">
                  <CheckCircle className="h-8 w-8 text-green-500" />
                </div>

                <div className="space-y-2">
                  <h3 className="text-lg font-semibold text-foreground">
                    Password Reset Complete!
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    Your password has been successfully reset. You can now log
                    in with your new password.
                  </p>
                </div>

                <Button
                  onClick={() => navigate("/auth")}
                  className="w-full h-11 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold rounded-lg transition-all duration-300 group hover:scale-[1.02] hover:shadow-lg active:scale-[0.98]"
                >
                  <div className="flex items-center gap-2">
                    <span>Continue to Login</span>
                    <ArrowLeft className="h-4 w-4 rotate-180" />
                  </div>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default ForgotPassword;
