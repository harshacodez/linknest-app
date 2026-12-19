import {
  ArrowLeft,
  Shield,
  Eye,
  Lock,
  Database,
  Users,
  Mail,
  Globe,
} from "lucide-react";
import { Link } from "react-router-dom";

export default function Privacy() {
  return (
    <div className="min-h-screen bg-black text-zinc-50">
      {/* Header */}
      <header className="border-b border-zinc-800 bg-zinc-900/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center gap-4">
            <Link
              to="/"
              className="flex items-center gap-2 text-zinc-400 hover:text-zinc-100 transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Home
            </Link>
            <div className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-blue-400" />
              <h1 className="text-xl font-semibold">Privacy Policy</h1>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8 max-w-4xl">
        {/* Hero Section */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-500/10 rounded-full mb-4">
            <Shield className="h-8 w-8 text-blue-400" />
          </div>
          <h1 className="text-4xl font-bold mb-4 bg-gradient-to-r from-zinc-100 to-zinc-400 bg-clip-text text-transparent">
            Privacy Policy
          </h1>
          <p className="text-lg text-zinc-400 max-w-2xl mx-auto">
            Your privacy is important to us. This policy explains how LinkNest
            collects, uses, and protects your information.
          </p>
          <div className="mt-6 p-4 bg-blue-500/10 border border-blue-500/20 rounded-lg max-w-3xl mx-auto">
            <h3 className="text-blue-400 font-semibold mb-2">
              📋 Data Collection Summary
            </h3>
            <p className="text-sm text-zinc-400">
              LinkNest only collects data when you explicitly use the extension
              to save links or capture screenshots. We do NOT track your
              browsing history, monitor websites you visit, or collect personal
              data without your consent. All data collection is transparent and
              under your control.
            </p>
          </div>
          <div className="mt-4 text-sm text-zinc-500">
            Last updated:{" "}
            {new Date().toLocaleDateString("en-US", {
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </div>
        </div>

        {/* Quick Overview */}
        <div className="grid md:grid-cols-3 gap-6 mb-12">
          <div className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-6 hover:bg-zinc-900/70 transition-colors">
            <Eye className="h-8 w-8 text-blue-400 mb-3" />
            <h3 className="font-semibold mb-2 text-zinc-100">
              What We Collect
            </h3>
            <p className="text-sm text-zinc-400">
              Account info, saved links, screenshots, collections, and theme
              preferences.
            </p>
          </div>
          <div className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-6 hover:bg-zinc-900/70 transition-colors">
            <Lock className="h-8 w-8 text-green-400 mb-3" />
            <h3 className="font-semibold mb-2 text-zinc-100">How We Protect</h3>
            <p className="text-sm text-zinc-400">
              Encrypted storage, secure authentication, and minimal data
              retention.
            </p>
          </div>
          <div className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-6 hover:bg-zinc-900/70 transition-colors">
            <Users className="h-8 w-8 text-purple-400 mb-3" />
            <h3 className="font-semibold mb-2 text-zinc-100">Your Control</h3>
            <p className="text-sm text-zinc-400">
              Full control over your data with easy export and deletion options.
            </p>
          </div>
        </div>

        {/* Detailed Sections */}
        <div className="space-y-12">
          {/* Information We Collect */}
          <section>
            <div className="flex items-center gap-3 mb-6">
              <Database className="h-6 w-6 text-blue-400" />
              <h2 className="text-2xl font-bold text-zinc-100">
                Information We Collect
              </h2>
            </div>

            <div className="space-y-6">
              <div className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-6">
                <h3 className="text-lg font-semibold mb-3 text-blue-400">
                  Account Information
                </h3>
                <ul className="space-y-2 text-zinc-400">
                  <li>
                    • <strong className="text-zinc-300">Email address:</strong>{" "}
                    For account creation, authentication, and password reset
                  </li>
                  <li>
                    • <strong className="text-zinc-300">Username:</strong> For
                    account identification and login
                  </li>
                  <li>
                    • <strong className="text-zinc-300">Password:</strong>{" "}
                    Securely hashed using bcrypt and stored for authentication
                  </li>
                  <li>
                    •{" "}
                    <strong className="text-zinc-300">
                      Account preferences:
                    </strong>{" "}
                    Settings and preferences for your account
                  </li>
                </ul>
              </div>

              <div className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-6">
                <h3 className="text-lg font-semibold mb-3 text-green-400">
                  Saved Content
                </h3>
                <ul className="space-y-2 text-zinc-400">
                  <li>
                    • <strong className="text-zinc-300">Website links:</strong>{" "}
                    URLs, page titles, and descriptions you choose to save
                  </li>
                  <li>
                    • <strong className="text-zinc-300">Screenshots:</strong>{" "}
                    Images captured from web pages using our extension
                  </li>
                  <li>
                    • <strong className="text-zinc-300">Collections:</strong>{" "}
                    Organization folders you create with names, descriptions,
                    and colors
                  </li>
                  <li>
                    •{" "}
                    <strong className="text-zinc-300">
                      Auto-categorization rules:
                    </strong>{" "}
                    Domain filters for automatic link organization
                  </li>
                  <li>
                    • <strong className="text-zinc-300">Timestamps:</strong>{" "}
                    When content was saved or last modified
                  </li>
                </ul>
              </div>

              <div className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-6">
                <h3 className="text-lg font-semibold mb-3 text-purple-400">
                  Extension Preferences
                </h3>
                <ul className="space-y-2 text-zinc-400">
                  <li>
                    • <strong className="text-zinc-300">Theme settings:</strong>{" "}
                    Selected color themes and dark/light mode preferences
                  </li>
                  <li>
                    • <strong className="text-zinc-300">UI preferences:</strong>{" "}
                    Extension popup settings and display options
                  </li>
                  <li>
                    • <strong className="text-zinc-300">Badge counter:</strong>{" "}
                    Number of saved items for extension badge display
                  </li>
                  <li>
                    •{" "}
                    <strong className="text-zinc-300">
                      Keyboard shortcuts:
                    </strong>{" "}
                    Custom shortcut configurations
                  </li>
                </ul>
              </div>

              <div className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-6">
                <h3 className="text-lg font-semibold mb-3 text-orange-400">
                  Technical Information
                </h3>
                <ul className="space-y-2 text-zinc-400">
                  <li>
                    •{" "}
                    <strong className="text-zinc-300">
                      Browser information:
                    </strong>{" "}
                    Type and version for compatibility
                  </li>
                  <li>
                    •{" "}
                    <strong className="text-zinc-300">
                      Extension interactions:
                    </strong>{" "}
                    Button clicks and feature usage for functionality
                  </li>
                  <li>
                    • <strong className="text-zinc-300">Error logs:</strong>{" "}
                    Technical errors to help us fix bugs and improve performance
                  </li>
                  <li>
                    •{" "}
                    <strong className="text-zinc-300">
                      Active tab information:
                    </strong>{" "}
                    Only when you explicitly save content from that tab
                  </li>
                </ul>
              </div>
            </div>
          </section>

          {/* How We Use Information */}
          <section>
            <div className="flex items-center gap-3 mb-6">
              <Globe className="h-6 w-6 text-blue-400" />
              <h2 className="text-2xl font-bold text-zinc-100">
                How We Use Your Information
              </h2>
            </div>

            <div className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-6">
              <div className="grid md:grid-cols-2 gap-6">
                <div>
                  <h3 className="text-lg font-semibold mb-3 text-blue-400">
                    Core Functionality
                  </h3>
                  <ul className="space-y-2 text-zinc-400 text-sm">
                    <li>• Authenticate users and maintain secure sessions</li>
                    <li>• Save and organize links in collections</li>
                    <li>• Capture and store screenshots from web pages</li>
                    <li>• Auto-categorize content based on domain rules</li>
                    <li>• Sync data across browser sessions</li>
                    <li>• Apply custom themes and UI preferences</li>
                  </ul>
                </div>
                <div>
                  <h3 className="text-lg font-semibold mb-3 text-green-400">
                    Service Improvement
                  </h3>
                  <ul className="space-y-2 text-zinc-400 text-sm">
                    <li>• Fix bugs and improve extension performance</li>
                    <li>• Develop new features based on usage patterns</li>
                    <li>• Ensure security and prevent unauthorized access</li>
                    <li>• Provide customer support and troubleshooting</li>
                    <li>• Optimize screenshot capture and compression</li>
                    <li>• Improve auto-categorization accuracy</li>
                  </ul>
                </div>
              </div>
            </div>
          </section>

          {/* Data Storage */}
          <section>
            <div className="flex items-center gap-3 mb-6">
              <Database className="h-6 w-6 text-blue-400" />
              <h2 className="text-2xl font-bold text-zinc-100">Data Storage</h2>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              <div className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-6">
                <h3 className="text-lg font-semibold mb-3 text-blue-400">
                  On Your Device
                </h3>
                <ul className="space-y-2 text-zinc-400 text-sm">
                  <li>• Your theme preferences and settings</li>
                  <li>• Extension display options</li>
                  <li>• Login session information</li>
                </ul>
                <p className="text-xs text-zinc-500 mt-3">
                  Stored locally in your browser for quick access
                </p>
              </div>
              <div className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-6">
                <h3 className="text-lg font-semibold mb-3 text-green-400">
                  On Our Servers
                </h3>
                <ul className="space-y-2 text-zinc-400 text-sm">
                  <li>• Your account and login information</li>
                  <li>• Your saved links and collections</li>
                  <li>• Screenshots you capture</li>
                  <li>• Your organization preferences</li>
                </ul>
                <p className="text-xs text-zinc-500 mt-3">
                  Stored securely with encryption and backups
                </p>
              </div>
            </div>
          </section>

          {/* Data Sharing */}
          <section>
            <div className="flex items-center gap-3 mb-6">
              <Users className="h-6 w-6 text-blue-400" />
              <h2 className="text-2xl font-bold text-zinc-100">
                Data Sharing and Disclosure
              </h2>
            </div>

            <div className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-6">
              <div className="mb-4 p-4 bg-green-500/10 border border-green-500/20 rounded-lg">
                <p className="text-green-400 font-semibold mb-2">
                  🛡️ We do NOT sell your personal data
                </p>
                <p className="text-zinc-400 text-sm">
                  LinkNest will never sell, rent, or trade your personal
                  information to third parties for marketing purposes. We
                  collect the minimum amount of data necessary to provide our
                  service and only with your explicit consent.
                </p>
              </div>

              <h3 className="text-lg font-semibold mb-3 text-zinc-100">
                Limited sharing occurs only in these situations:
              </h3>
              <ul className="space-y-3 text-zinc-400">
                <li>
                  • <strong className="text-zinc-300">Image Storage:</strong>{" "}
                  Screenshots are stored with secure cloud providers for
                  reliable access
                </li>
                <li>
                  •{" "}
                  <strong className="text-zinc-300">Legal requirements:</strong>{" "}
                  When required by law or to protect our rights and users'
                  safety
                </li>
                <li>
                  •{" "}
                  <strong className="text-zinc-300">Service providers:</strong>{" "}
                  Trusted partners who help us operate our service (hosting,
                  storage)
                </li>
              </ul>
            </div>
          </section>

          {/* Extension Permissions */}
          <section>
            <div className="flex items-center gap-3 mb-6">
              <Lock className="h-6 w-6 text-blue-400" />
              <h2 className="text-2xl font-bold text-zinc-100">
                Browser Extension Permissions
              </h2>
            </div>

            <div className="space-y-4">
              <div className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-6">
                <h3 className="text-lg font-semibold mb-3 text-blue-400">
                  Why We Need These Permissions
                </h3>
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <h4 className="font-semibold mb-2 text-zinc-200">
                      Storage Permission
                    </h4>
                    <p className="text-sm text-zinc-400">
                      Store theme preferences, badge counter, and UI settings
                      locally in your browser.
                    </p>
                  </div>
                  <div>
                    <h4 className="font-semibold mb-2 text-zinc-200">
                      ActiveTab Permission
                    </h4>
                    <p className="text-sm text-zinc-400">
                      Access current tab information only when you click save or
                      take screenshot.
                    </p>
                  </div>
                  <div>
                    <h4 className="font-semibold mb-2 text-zinc-200">
                      Tabs Permission
                    </h4>
                    <p className="text-sm text-zinc-400">
                      Capture screenshots of visible tab area and get page
                      titles for saved links.
                    </p>
                  </div>
                  <div>
                    <h4 className="font-semibold mb-2 text-zinc-200">
                      Scripting Permission
                    </h4>
                    <p className="text-sm text-zinc-400">
                      Inject save buttons on websites and show success/error
                      notifications.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Data Security */}
          <section>
            <div className="flex items-center gap-3 mb-6">
              <Lock className="h-6 w-6 text-blue-400" />
              <h2 className="text-2xl font-bold text-zinc-100">
                Data Security
              </h2>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              <div className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-6">
                <h3 className="text-lg font-semibold mb-3 text-blue-400">
                  Technical Safeguards
                </h3>
                <ul className="space-y-2 text-zinc-400 text-sm">
                  <li>• HTTPS encryption for all data transmission</li>
                  <li>• Bcrypt password hashing with salt</li>
                  <li>• JWT tokens for secure API authentication</li>
                  <li>• PostgreSQL database with access controls</li>
                  <li>• BunnyCDN for secure screenshot storage</li>
                </ul>
              </div>
              <div className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-6">
                <h3 className="text-lg font-semibold mb-3 text-green-400">
                  Access Controls
                </h3>
                <ul className="space-y-2 text-zinc-400 text-sm">
                  <li>• User-specific data isolation</li>
                  <li>• Session-based authentication</li>
                  <li>• Limited employee access to user data</li>
                  <li>• Regular security audits and updates</li>
                  <li>• Secure development practices</li>
                </ul>
              </div>
            </div>
          </section>

          {/* Data Retention */}
          <section>
            <div className="flex items-center gap-3 mb-6">
              <Database className="h-6 w-6 text-blue-400" />
              <h2 className="text-2xl font-bold text-zinc-100">
                Data Retention
              </h2>
            </div>

            <div className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-6">
              <div className="space-y-4">
                <div>
                  <h3 className="font-semibold mb-2 text-blue-400">
                    How Long We Keep Your Data
                  </h3>
                  <ul className="space-y-1 text-zinc-400 text-sm">
                    <li>• Account data: Until you delete your account</li>
                    <li>
                      • Saved links and collections: Until you delete them
                    </li>
                    <li>
                      • Screenshots: Until you delete them or your account
                    </li>
                    <li>
                      • Extension preferences: Stored locally until cleared
                    </li>
                    <li>• Error logs: 30 days for debugging purposes</li>
                  </ul>
                </div>
                <div>
                  <h3 className="font-semibold mb-2 text-green-400">
                    Account Deletion
                  </h3>
                  <p className="text-zinc-400 text-sm">
                    When you delete your account, all your data is permanently
                    removed from our servers within 30 days. Screenshots stored
                    on BunnyCDN are also deleted during this process.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Your Rights */}
          <section>
            <div className="flex items-center gap-3 mb-6">
              <Users className="h-6 w-6 text-blue-400" />
              <h2 className="text-2xl font-bold text-zinc-100">
                Your Rights and Control
              </h2>
            </div>

            <div className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-6">
              <p className="text-zinc-400 mb-4">
                You have full control over your data and can exercise these
                rights at any time:
              </p>
              <div className="grid md:grid-cols-2 gap-6">
                <div>
                  <h3 className="font-semibold mb-2 text-blue-400">
                    Access and Export
                  </h3>
                  <ul className="space-y-1 text-zinc-400 text-sm">
                    <li>• View all your saved data</li>
                    <li>• Export collections and links</li>
                    <li>• Download your screenshots</li>
                    <li>• Request account information</li>
                  </ul>
                </div>
                <div>
                  <h3 className="font-semibold mb-2 text-green-400">
                    Modify and Delete
                  </h3>
                  <ul className="space-y-1 text-zinc-400 text-sm">
                    <li>• Edit or delete saved links</li>
                    <li>• Modify collection organization</li>
                    <li>• Update account information</li>
                    <li>• Delete your entire account</li>
                  </ul>
                </div>
              </div>
            </div>
          </section>

          {/* Contact Information */}
          <section>
            <div className="flex items-center gap-3 mb-6">
              <Mail className="h-6 w-6 text-blue-400" />
              <h2 className="text-2xl font-bold text-zinc-100">Contact Us</h2>
            </div>

            <div className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-6">
              <p className="text-zinc-400 text-sm mb-3">
                If you have questions about this privacy policy or want to
                exercise your rights, contact us:
              </p>
              <ul className="space-y-1 text-zinc-400 text-sm">
                <li>
                  <strong className="text-zinc-300">Email:</strong>{" "}
                  <a
                    href="mailto:support@example.com"
                    className="text-blue-400 hover:underline"
                  >
                    support@example.com
                  </a>
                </li>
                <li>
                  <strong className="text-zinc-300">Support:</strong>{" "}
                  <Link to="/support" className="text-blue-400 hover:underline">
                    Contact Form
                  </Link>
                </li>
                <li>
                  <strong className="text-zinc-300">Response Time:</strong> We
                  aim to respond within 48 hours
                </li>
              </ul>
            </div>
          </section>
        </div>

        {/* Footer */}
        <footer className="mt-16 pt-8 border-t border-zinc-800 text-center">
          <p className="text-zinc-500 text-sm">
            This privacy policy is effective as of{" "}
            {new Date().toLocaleDateString("en-US", {
              year: "numeric",
              month: "long",
              day: "numeric",
            })}{" "}
            and applies to all users of LinkNest.
          </p>
          <div className="mt-4 space-x-4">
            <Link to="/" className="text-blue-400 hover:underline text-sm">
              Return to LinkNest Home
            </Link>
            <Link
              to="/privacy"
              className="text-blue-400 hover:underline text-sm"
            >
              Privacy Policy
            </Link>
            <Link to="/terms" className="text-blue-400 hover:underline text-sm">
              Terms of Service
            </Link>
          </div>
        </footer>
      </main>
    </div>
  );
}
