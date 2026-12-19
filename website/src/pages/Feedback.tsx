import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Label } from "@/components/ui/label";
import axios from "axios";
import { BACKEND_URL, FEEDBACK_URL } from "@/constants";

interface User {
  username: string;
  email: string;
}

const feedbackOptions = [
  {
    value: "feature",
    label: "Feature Request",
    icon: "💡",
    description: "Suggest new features or improvements",
  },
  {
    value: "bug",
    label: "Bug Report",
    icon: "🐛",
    description: "Report issues or problems",
  },
];

export default function FeedbackPage() {
  const [user, setUser] = useState<User | null>(null);
  const [feedbackType, setFeedbackType] = useState<"feature" | "bug" | null>(
    null
  );
  const [description, setDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSelectOpen, setIsSelectOpen] = useState(false);

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const response = await axios.get(`${BACKEND_URL}/auth/me`, {
          withCredentials: true,
        });
        setUser(response.data);
      } catch (err) {
        console.log("User not authenticated");
        setError("Please log in to submit feedback.");
      }
    };
    fetchUser();
  }, []);

  // Set document title
  useEffect(() => {
    document.title = "Feedback & Support - LinkNest";
  }, []);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      if (!FEEDBACK_URL) throw new Error("VITE_FEEDBACK_URL is not set");

      const response = await fetch(FEEDBACK_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          username: user?.username,
          email: user?.email,
          type: feedbackType === "feature" ? "Feature request" : "Bug report",
          description,
        }),
      });

      if (!response.ok) throw new Error("Failed to submit feedback");

      setSubmitted(true);
      setDescription("");
      setFeedbackType(null);
    } catch (err) {
      setError("Failed to submit feedback. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedOption = feedbackOptions.find(
    (option) => option.value === feedbackType
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-950 dark:to-slate-900 flex items-center justify-center p-6">
      <div className="w-full max-w-lg">
        <Card className="shadow-xl border-0 bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm">
          <CardHeader className="text-center pb-6">
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-4"
            >
              <div className="mx-auto w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl flex items-center justify-center">
                <span className="text-xl">🎯</span>
              </div>
              <div>
                <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                  Feedback & Support
                </h1>
                <p className="text-slate-600 dark:text-slate-400 mt-2">
                  Help us improve LinkNest
                </p>
              </div>
            </motion.div>
          </CardHeader>

          <CardContent className="space-y-6">
            <AnimatePresence mode="wait">
              {error && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                >
                  <Alert variant="destructive">
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence mode="wait">
              {submitted ? (
                <motion.div
                  key="success"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="text-center py-8 space-y-4"
                >
                  <div className="mx-auto w-16 h-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center">
                    <span className="text-2xl">✨</span>
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                      Thank you!
                    </h3>
                    <p className="text-slate-600 dark:text-slate-400">
                      We'll review your feedback carefully.
                    </p>
                  </div>
                  <Button
                    onClick={() => setSubmitted(false)}
                    variant="outline"
                    className="mt-4"
                  >
                    Submit another
                  </Button>
                </motion.div>
              ) : (
                <motion.form
                  key="form"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onSubmit={handleSubmit}
                  className="space-y-6"
                >
                  {/* Custom Select for Feedback Type */}
                  <div className="space-y-3">
                    <Label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      Feedback Type
                    </Label>
                    <div className="relative">
                      <motion.button
                        type="button"
                        onClick={() => setIsSelectOpen(!isSelectOpen)}
                        className="w-full p-4 border-2 border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-left flex items-center justify-between hover:border-blue-300 dark:hover:border-blue-600 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        whileTap={{ scale: 0.98 }}
                      >
                        <div className="flex items-center space-x-3">
                          {selectedOption ? (
                            <>
                              <span className="text-xl">
                                {selectedOption.icon}
                              </span>
                              <div>
                                <div className="font-medium text-slate-900 dark:text-slate-100">
                                  {selectedOption.label}
                                </div>
                                <div className="text-sm text-slate-500 dark:text-slate-400">
                                  {selectedOption.description}
                                </div>
                              </div>
                            </>
                          ) : (
                            <span className="text-slate-500 dark:text-slate-400">
                              Select feedback type...
                            </span>
                          )}
                        </div>
                        <motion.div
                          animate={{ rotate: isSelectOpen ? 180 : 0 }}
                          transition={{ duration: 0.2 }}
                          className="text-slate-400"
                        >
                          <svg
                            width="20"
                            height="20"
                            viewBox="0 0 20 20"
                            fill="currentColor"
                          >
                            <path
                              fillRule="evenodd"
                              d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                              clipRule="evenodd"
                            />
                          </svg>
                        </motion.div>
                      </motion.button>

                      <AnimatePresence>
                        {isSelectOpen && (
                          <motion.div
                            initial={{ opacity: 0, y: -10, scale: 0.95 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: -10, scale: 0.95 }}
                            transition={{ duration: 0.2 }}
                            className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-50 overflow-hidden"
                          >
                            {feedbackOptions.map((option, index) => (
                              <motion.button
                                key={option.value}
                                type="button"
                                onClick={() => {
                                  setFeedbackType(
                                    option.value as "feature" | "bug"
                                  );
                                  setIsSelectOpen(false);
                                }}
                                className="w-full p-4 text-left hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors duration-150 flex items-center space-x-3 border-b border-slate-100 dark:border-slate-700 last:border-b-0"
                                initial={{ opacity: 0, x: -20 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ delay: index * 0.05 }}
                                whileHover={{ x: 4 }}
                              >
                                <span className="text-xl">{option.icon}</span>
                                <div>
                                  <div className="font-medium text-slate-900 dark:text-slate-100">
                                    {option.label}
                                  </div>
                                  <div className="text-sm text-slate-500 dark:text-slate-400">
                                    {option.description}
                                  </div>
                                </div>
                              </motion.button>
                            ))}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>

                  {/* Description */}
                  <div className="space-y-2">
                    <Label
                      htmlFor="description"
                      className="text-sm font-medium text-slate-700 dark:text-slate-300"
                    >
                      Description
                    </Label>
                    <textarea
                      id="description"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="w-full h-24 px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                      placeholder="Describe your feedback..."
                      required
                    />
                  </div>

                  {/* User Info */}
                  {user && (
                    <div className="flex items-center space-x-2 text-sm text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/50 p-3 rounded-lg">
                      <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                      <span>Submitting as</span>
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        {user.username}
                      </span>
                    </div>
                  )}

                  {/* Submit Button */}
                  <Button
                    type="submit"
                    disabled={!feedbackType || !description || isSubmitting}
                    className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-medium py-2.5"
                  >
                    {isSubmitting ? "Submitting..." : "Submit Feedback"}
                  </Button>
                </motion.form>
              )}
            </AnimatePresence>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
