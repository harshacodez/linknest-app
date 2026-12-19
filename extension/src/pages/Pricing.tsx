import React, { useEffect, useState } from "react";
import {
  Check,
  Zap,
  Sparkles,
  Star,
  Crown,
  Lock,
  AlertTriangle,
  FolderPlus,
  Folder,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/contexts/AuthContext";
import { useUserStore } from "@/stores/useUserStore";
import { useNavigate, useLocation } from "react-router-dom";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { CollectionLimitMessage } from "@/components/ui/collection-limit-message";
import { LimitWarning } from "@/components/ui/limit-warning";
import { DOMAIN_URL, getCheckoutUrl } from "@/constants";

// Define limit message types with detailed content for each scenario
interface LimitMessage {
  title: string;
  description: string;
  icon: React.ReactNode;
  feature: string;
  benefit: string;
}

const LIMIT_MESSAGES: Record<string, LimitMessage> = {
  collection_limit: {
    title: "Collection Limit Reached",
    description:
      "You've reached the maximum of 5 collections on your free plan. Upgrade to Pro for unlimited collections and better organization.",
    icon: <Sparkles className="h-8 w-8 text-yellow-400" />,
    feature: "Unlimited collections",
    benefit:
      "Create as many collections as you need to perfectly organize your online world.",
  },
  link_limit_exceeded: {
    title: "Link Limit Reached",
    description:
      "You've reached the maximum of 30 links per collection on your free plan. Upgrade to Pro for unlimited links per collection.",
    icon: <Lock className="h-8 w-8 text-primary" />,
    feature: "Unlimited links per collection",
    benefit: "Save all your important links without worrying about limits.",
  },
  auto_collection: {
    title: "Pro Feature: Auto Collections",
    description:
      "Auto-categorization is a Pro feature that automatically organizes your bookmarks based on their domains.",
    icon: <Crown className="h-8 w-8 text-yellow-500" />,
    feature: "Smart auto-categorization",
    benefit: "Save time with automatic organization of your links by domain.",
  },
};

const Pricing = () => {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { userPlan = "free" } = useUserStore((state) => state);
  const [limitMessage, setLimitMessage] = useState<LimitMessage | null>(null);
  const [sourceParam, setSourceParam] = useState<string | null>(null);

  // Handle source parameter in URL search params for redirects from limit exceeded pages
  useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    const source = searchParams.get("source");
    const collectionName = searchParams.get("collectionName");

    setSourceParam(source);

    if (source && LIMIT_MESSAGES[source]) {
      // Create a copy of the limit message
      const messageWithCollection = { ...LIMIT_MESSAGES[source] };

      // If collection name is provided, include it in the description for any limit type
      if (collectionName) {
        const decodedCollection = decodeURIComponent(collectionName);
        messageWithCollection.description =
          messageWithCollection.description.replace(
            /collection|"this collection"/g,
            `"${decodedCollection}"`
          );
        // Also update title for link limit messages
        if (source === "link_limit_exceeded") {
          messageWithCollection.title = `Link Limit Reached in "${decodedCollection}"`;
        }
      }

      setLimitMessage(messageWithCollection);

      // Highlight the message with animation
      setTimeout(() => {
        const messageElement = document.querySelector(".limit-message");
        if (messageElement) {
          messageElement.classList.add("highlight-animation");
        }

        // Also scroll to pricing section with animation after a short delay
        const pricingElement = document.getElementById("pricing-cards");
        if (pricingElement) {
          pricingElement.scrollIntoView({ behavior: "smooth" });
        }
      }, 500);
    }
  }, [location]);

  const handleUpgrade = (planKey: string) => {
    if (!isAuthenticated) return toast.error("Please sign in to upgrade");

    // Navigate to the domain app checkout page
    window.location.href = getCheckoutUrl(planKey);
  };

  const tiers = [
    {
      name: "Free",
      subtitle: "Great for getting started",
      price: "Free",
      features: [
        "✅ Unlimited links",
        "✅ Up to 5 collections",
        "✅ Up to 3 nested collections",
        "✅ Up to 30 links per collection",
        "✅ Basic features",
        "✅ View shared collections",
        "❌ Custom themes",
        "❌ Auto collections",
        "❌ Priority support",
      ],
      cta: "Current Plan",
      disabled: userPlan === "free",
    },
    {
      name: "Pro Monthly",
      subtitle: "Unlock premium features",
      price: "$4.99",
      features: [
        "✅ Unlimited links",
        "✅ Unlimited collections",
        "✅ Unlimited nested collections",
        "✅ Unlimited links per collection",
        "✅ Custom themes",
        "✅ Auto-categorization",
        "✅ Priority support",
        "✅ Save to LinkNest for X/Instagram",
      ],
      badge: "Most Popular",
      cta: "Upgrade",
      onClick: () => handleUpgrade("pro_monthly"),
      disabled: userPlan.startsWith("pro"),
    },
    {
      name: "Pro Yearly",
      subtitle: "Save 17%, billed annually",
      price: "$49.99",
      features: [
        "✅ Unlimited links",
        "✅ Unlimited collections",
        "✅ Unlimited nested collections",
        "✅ Unlimited links per collection",
        "✅ Custom themes",
        "✅ Auto-categorization",
        "✅ Priority support",
        "✅ Early access to features",
      ],
      badge: "Best Value",
      emphasized: true,
      cta: "Upgrade",
      onClick: () => handleUpgrade("pro_yearly"),
      disabled: userPlan.startsWith("pro"),
    },
  ];

  // Function to render the appropriate limit warning based on the source parameter
  const renderLimitMessage = () => {
    if (!sourceParam) return null;

    // Get collection name from URL if available
    const searchParams = new URLSearchParams(location.search);
    const collection = searchParams.get("collectionName");
    const collectionName = collection
      ? decodeURIComponent(collection)
      : "collection";

    switch (sourceParam) {
      case "collection_limit":
        return <CollectionLimitMessage className="mb-10 limit-message" />;
      case "link_limit_exceeded":
        return (
          <LimitWarning
            type="link"
            currentCount={30}
            maxCount={30}
            className="mb-10 limit-message"
            collectionName={collectionName}
          />
        );
      case "auto_collection":
        return (
          <div className="mb-10 p-5 rounded-xl bg-[#121924] text-white shadow-lg border border-amber-900/20 limit-message">
            <div className="flex items-center mb-2">
              <div className="bg-amber-500/20 p-2 rounded-lg mr-3">
                <Crown className="h-5 w-5 text-amber-200" />
              </div>
              <h3 className="font-bold text-xl text-amber-300">
                Auto-Categorization is a Pro Feature
              </h3>
            </div>
            <p className="mb-4 text-amber-300/90">
              Unlock automatic organization of your links by domain with Pro.
              This powerful feature saves you time and keeps everything
              perfectly organized.
            </p>
          </div>
        );
      case "nested_collection_limit":
        return (
          <div className="mb-10 p-5 rounded-xl bg-[#121924] text-white shadow-lg border border-blue-900/20 limit-message">
            <div className="flex items-center mb-2">
              <div className="bg-blue-500/20 p-2 rounded-lg mr-3">
                <FolderPlus className="h-5 w-5 text-blue-200" />
              </div>
              <h3 className="font-bold text-xl text-blue-300">
                Nested Collection Limit Reached
              </h3>
            </div>
            <p className="mb-4 text-blue-300/90">
              You've reached the maximum of 3 nested collections for your free
              plan. Upgrade to Pro to create unlimited nested collections and
              organize your links with deeper hierarchies.
            </p>
            <div className="flex gap-3">
              <Button
                onClick={() => handleUpgrade("pro_monthly")}
                className="bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white border-0 shadow-lg hover:shadow-xl transition-all duration-200"
              >
                <Crown className="h-4 w-4 mr-2" />
                Upgrade to Pro Monthly
              </Button>
              <Button
                onClick={() => handleUpgrade("pro_yearly")}
                variant="outline"
                className="border-blue-400/30 text-blue-300 hover:bg-blue-500/10 hover:border-blue-400/50 transition-all duration-200"
              >
                <Sparkles className="h-4 w-4 mr-2" />
                Pro Yearly (Save 17%)
              </Button>
            </div>
          </div>
        );
      case "nested_under_nested_not_allowed":
        return (
          <div className="mb-10 p-5 rounded-xl bg-[#121924] text-white shadow-lg border border-purple-900/20 limit-message">
            <div className="flex items-center mb-2">
              <div className="bg-purple-500/20 p-2 rounded-lg mr-3">
                <Folder className="h-5 w-5 text-purple-200" />
              </div>
              <h3 className="font-bold text-xl text-purple-300">
                Multi-Level Nesting Requires Pro
              </h3>
            </div>
            <p className="mb-4 text-purple-300/90">
              Free users can only create nested collections under main
              collections. Upgrade to Pro to create unlimited levels of nested
              collections for advanced organization.
            </p>
            <div className="flex gap-3">
              <Button
                onClick={() => handleUpgrade("pro_monthly")}
                className="bg-gradient-to-r from-purple-500 to-purple-600 hover:from-purple-600 hover:to-purple-700 text-white border-0 shadow-lg hover:shadow-xl transition-all duration-200"
              >
                <Crown className="h-4 w-4 mr-2" />
                Upgrade to Pro Monthly
              </Button>
              <Button
                onClick={() => handleUpgrade("pro_yearly")}
                variant="outline"
                className="border-purple-400/30 text-purple-300 hover:bg-purple-500/10 hover:border-purple-400/50 transition-all duration-200"
              >
                <Sparkles className="h-4 w-4 mr-2" />
                Pro Yearly (Save 17%)
              </Button>
            </div>
          </div>
        );
      default:
        // If we have a limit message but no specific component for it,
        // fallback to the standard message format
        return (
          limitMessage && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="mb-16 rounded-xl overflow-hidden border border-primary/20 shadow-xl bg-gradient-to-r from-background to-primary/5 limit-message"
            >
              <div className="grid md:grid-cols-2 gap-6">
                <div className="p-8">
                  <div className="bg-primary/10 w-16 h-16 flex items-center justify-center rounded-full mb-4">
                    {limitMessage.icon}
                  </div>
                  <h2 className="text-2xl font-bold mb-2">
                    {limitMessage.title}
                  </h2>
                  <p className="text-muted-foreground mb-4">
                    {limitMessage.description}
                  </p>
                </div>
                <div className="bg-gradient-to-br from-primary/20 to-primary/5 p-8 hidden md:flex items-center justify-center">
                  <div className="bg-background/90 rounded-lg p-6 shadow-lg border border-primary/20 w-full max-w-xs">
                    <h3 className="text-lg font-bold mb-4 flex items-center">
                      <Check className="h-5 w-5 text-green-500 mr-2" />
                      {limitMessage.feature}
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      {limitMessage.benefit}
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          )
        );
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center w-full bg-background">
      <div className="w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-10 mx-auto">
        <div className="flex flex-col items-center text-center mb-16 relative">
          <h1 className="text-4xl font-bold tracking-tight mb-4">
            Choose Your Plan
          </h1>
          <p className="text-xl text-muted-foreground max-w-2xl">
            Upgrade to unlock unlimited collections, links per collection, and
            premium features
          </p>
        </div>

        {/* Render limit message if redirected from a limit page */}
        <div className="w-full max-w-5xl mx-auto">{renderLimitMessage()}</div>

        {/* Pricing cards */}
        <div
          id="pricing-cards"
          className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8 mt-16 max-w-5xl mx-auto"
        >
          {tiers.map((tier) => (
            <div
              key={tier.name}
              className={cn(
                "relative",
                tier.emphasized && "mt-[-1rem] mb-[-1rem]"
              )}
            >
              {tier.badge && (
                <div className="absolute -top-3 right-0 left-0 mx-auto flex justify-center z-10">
                  <Badge className="bg-blue-600 hover:bg-blue-700 text-white">
                    {tier.badge}
                  </Badge>
                </div>
              )}
              <Card
                className={cn(
                  "flex flex-col p-6 bg-card shadow-sm transition-all duration-200 h-full",
                  tier.emphasized &&
                    "ring-2 ring-primary/30 shadow-xl shadow-primary/10"
                )}
              >
                <div className="mb-5">
                  <h3 className="text-2xl font-bold">{tier.name}</h3>
                  <p className="text-muted-foreground">{tier.subtitle}</p>
                </div>

                <div className="mb-4">
                  <span className="text-3xl font-bold">{tier.price}</span>
                  {tier.name !== "Free" && (
                    <span className="text-muted-foreground">
                      {tier.name.includes("Yearly") ? "/year" : "/month"}
                    </span>
                  )}
                </div>

                <div className="flex-grow">
                  <ul className="space-y-3 my-6">
                    {tier.features.map((feature, i) => (
                      <li key={i} className="flex text-sm">
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Button
                  size="lg"
                  onClick={tier.onClick}
                  className={cn(
                    tier.name === "Free"
                      ? "bg-muted hover:bg-muted/80"
                      : tier.emphasized
                      ? "bg-primary hover:bg-primary/90"
                      : "bg-blue-600 hover:bg-blue-700 text-white"
                  )}
                  disabled={tier.disabled}
                >
                  {tier.emphasized && <Sparkles className="h-4 w-4 mr-2" />}
                  {tier.cta}
                </Button>
              </Card>
            </div>
          ))}
        </div>

        <div className="mt-16 text-center">
          <p className="text-muted-foreground">
            Have questions? Contact us at{" "}
            <a
              href={`${DOMAIN_URL}/support`}
              className="text-primary hover:underline"
            >
              Support Center
            </a>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Pricing;
