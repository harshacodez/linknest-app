import React from "react";
import { Link } from "react-router-dom";
import { useUserStore } from "@/stores/useUserStore";
import { useSocialPreferencesStore } from "@/stores/useSocialPreferencesStore";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import {
  ArrowLeft,
  User,
  Mail,
  Calendar,
  BookmarkIcon,
  FolderIcon,
  Zap,
  CheckCircle,
  Sparkles,
  LogOut,
  Settings,
  Twitter,
  Instagram,
  Youtube,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";

const PlanBadge = ({ plan }: { plan: string }) => {
  if (plan.startsWith("pro")) {
    return (
      <Badge className="ml-2 bg-green-500/15 text-green-600 border border-green-300/20">
        PRO
      </Badge>
    );
  }
  return (
    <Badge className="ml-2 bg-blue-500/15 text-blue-600 border border-blue-300/20">
      FREE
    </Badge>
  );
};

const CurrentPlanBadge = () => (
  <Badge className="ml-2 bg-green-500/10 text-green-600">
    <CheckCircle className="w-3 h-3 mr-1" />
    Current
  </Badge>
);

const ProfilePage = () => {
  const userStore = useUserStore();
  const { user, userPlan } = userStore;
  const isPro = userPlan.startsWith("pro");
  const navigate = useNavigate();
  const { logout } = useAuth();

  // Social preferences
  const {
    showTwitterButtons,
    showInstagramButtons,
    showYouTubeButtons,
    setSocialPreference,
  } = useSocialPreferencesStore();

  const handleLogout = async () => {
    try {
      await logout();
      navigate("/auth");
      toast.success("You have been logged out successfully");
    } catch (error) {
      toast.error("Failed to log out. Please try again.");
    }
  };

  // Helper function to format plan display name
  const getPlanDisplayName = (plan: string) => {
    if (plan === "free") return "Free";
    if (plan.startsWith("pro")) return "Pro";
    return plan;
  };

  return (
    <div className="container max-w-4xl mx-auto px-4 py-8">
      {/* Header with Back Button */}
      <div className="flex items-center mb-6">
        <Button variant="ghost" className="mr-2" asChild>
          <Link to="/">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Dashboard
          </Link>
        </Button>
      </div>

      <h1 className="text-3xl font-bold mb-8">Profile</h1>

      <div className="grid gap-8">
        {/* User Information */}
        <Card>
          <CardHeader>
            <CardTitle>User Information</CardTitle>
            <CardDescription>Your account details</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col md:flex-row gap-8">
              <div className="flex-shrink-0 flex items-center justify-center">
                <div className="bg-primary/10 w-32 h-32 rounded-full flex items-center justify-center">
                  <User className="h-16 w-16 text-primary/80" />
                </div>
              </div>
              <div className="space-y-4 flex-1">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="username">Username</Label>
                    <div className="flex items-center mt-1.5">
                      <User className="h-4 w-4 text-muted-foreground mr-2" />
                      <Input
                        id="username"
                        value={user?.username || "User"}
                        readOnly
                        disabled
                      />
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="email">Email</Label>
                    <div className="flex items-center mt-1.5">
                      <Mail className="h-4 w-4 text-muted-foreground mr-2" />
                      <Input
                        id="email"
                        value={user?.email || "user@example.com"}
                        readOnly
                        disabled
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Social Media Preferences */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Settings className="h-5 w-5 mr-2 text-primary" />
              Social Media Preferences
            </CardTitle>
            <CardDescription>
              Control which social media platforms show LinkNest save buttons
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="bg-blue-500/10 p-2 rounded-full">
                  <Twitter className="h-5 w-5 text-blue-500" />
                </div>
                <div>
                  <Label
                    htmlFor="twitter-buttons"
                    className="text-base font-medium"
                  >
                    Twitter/X
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    Show save buttons on Twitter/X posts
                  </p>
                </div>
              </div>
              <Switch
                id="twitter-buttons"
                checked={showTwitterButtons}
                onCheckedChange={(checked) =>
                  setSocialPreference("showTwitterButtons", checked)
                }
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="bg-pink-500/10 p-2 rounded-full">
                  <Instagram className="h-5 w-5 text-pink-500" />
                </div>
                <div>
                  <Label
                    htmlFor="instagram-buttons"
                    className="text-base font-medium"
                  >
                    Instagram
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    Show save buttons on Instagram posts
                  </p>
                </div>
              </div>
              <Switch
                id="instagram-buttons"
                checked={showInstagramButtons}
                onCheckedChange={(checked) =>
                  setSocialPreference("showInstagramButtons", checked)
                }
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="bg-red-500/10 p-2 rounded-full">
                  <Youtube className="h-5 w-5 text-red-500" />
                </div>
                <div>
                  <Label
                    htmlFor="youtube-buttons"
                    className="text-base font-medium"
                  >
                    YouTube
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    Show save buttons on YouTube videos
                  </p>
                </div>
              </div>
              <Switch
                id="youtube-buttons"
                checked={showYouTubeButtons}
                onCheckedChange={(checked) =>
                  setSocialPreference("showYouTubeButtons", checked)
                }
              />
            </div>
          </CardContent>
          <CardFooter className="text-sm text-muted-foreground">
            <p>
              Changes will take effect when you refresh the social media pages.
            </p>
          </CardFooter>
        </Card>

        {/* Subscription Plan */}
        <Card>
          <CardHeader>
            <CardTitle>Subscription Plan</CardTitle>
            <CardDescription>Your subscription status</CardDescription>
          </CardHeader>
          <CardContent>
            {/* Current Plan Display */}
            <div className="flex items-center mb-4">
              <div className="bg-primary/10 p-2 rounded-full mr-4">
                <Zap className="h-6 w-6 text-primary" />
              </div>
              <div>
                <div className="text-sm text-muted-foreground">
                  Current Plan
                </div>
                <div className="flex items-center mt-1">
                  <span className="text-xl font-bold">
                    {getPlanDisplayName(userPlan)}
                  </span>
                  <PlanBadge plan={userPlan} />
                </div>
              </div>
            </div>

            {/* Plan Description */}
            <div>
              {isPro ? (
                <div className="border rounded-lg p-4 bg-primary/5">
                  <div className="flex items-center mb-2">
                    <div className="flex-1">
                      <h3 className="font-medium flex items-center gap-2">
                        Pro Plan{" "}
                        <Sparkles className="h-4 w-4 text-yellow-400" />
                      </h3>
                      <p className="text-sm text-muted-foreground">
                        You're enjoying all premium features
                      </p>
                    </div>
                    <CurrentPlanBadge />
                  </div>
                  <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
                    <li className="flex items-center">
                      <CheckCircle className="h-4 w-4 mr-2 text-green-500" />{" "}
                      Unlimited links
                    </li>
                    <li className="flex items-center">
                      <CheckCircle className="h-4 w-4 mr-2 text-green-500" />{" "}
                      Unlimited collections
                    </li>
                    <li className="flex items-center">
                      <CheckCircle className="h-4 w-4 mr-2 text-green-500" />{" "}
                      Custom themes
                    </li>
                    <li className="flex items-center">
                      <CheckCircle className="h-4 w-4 mr-2 text-green-500" />{" "}
                      Priority support
                    </li>
                    <li className="flex items-center">
                      <CheckCircle className="h-4 w-4 mr-2 text-green-500" />{" "}
                      Early access to features
                    </li>
                  </ul>
                </div>
              ) : (
                <div className="border rounded-lg p-4">
                  <div className="flex items-center mb-2">
                    <div className="flex-1">
                      <h3 className="font-medium">Free Plan</h3>
                      <p className="text-sm text-muted-foreground">
                        Basic features for getting started
                      </p>
                    </div>
                    <CurrentPlanBadge />
                  </div>
                  <Button
                    size="sm"
                    onClick={() => {
                      navigate("/pricing");
                    }}
                    className="mt-4"
                  >
                    <Zap className="mr-1 h-3 w-3" />
                    Upgrade to Pro
                  </Button>
                </div>
              )}
            </div>
          </CardContent>
          <CardFooter className="text-sm text-muted-foreground">
            <p>
              Visit our{" "}
              <Link to="/pricing" className="text-primary underline">
                pricing page
              </Link>{" "}
              for more details about plan features and benefits.
            </p>
          </CardFooter>
        </Card>

        {/* Logout Card */}
        <Card>
          <CardHeader>
            <CardTitle>Account Actions</CardTitle>
            <CardDescription>Manage your account access</CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              variant="destructive"
              onClick={handleLogout}
              className="flex items-center gap-2"
            >
              <LogOut className="h-4 w-4" />
              Logout
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default ProfilePage;
