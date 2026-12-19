import {
  ArrowLeft,
  Shield,
  Scale,
  Users,
  AlertTriangle,
  FileText,
  Globe,
} from "lucide-react";
import { Link } from "react-router-dom";

export default function Terms() {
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
              <Scale className="h-5 w-5 text-blue-400" />
              <h1 className="text-xl font-semibold">Terms of Service</h1>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8 max-w-4xl">
        {/* Hero Section */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-500/10 rounded-full mb-4">
            <Scale className="h-8 w-8 text-blue-400" />
          </div>
          <h1 className="text-4xl font-bold mb-4 bg-gradient-to-r from-zinc-100 to-zinc-400 bg-clip-text text-transparent">
            Terms of Service
          </h1>
          <p className="text-lg text-zinc-400 max-w-2xl mx-auto">
            These terms govern your use of LinkNest and our browser extension
            services.
          </p>
          <div className="mt-6 p-4 bg-blue-500/10 border border-blue-500/20 rounded-lg max-w-3xl mx-auto">
            <h3 className="text-blue-400 font-semibold mb-2">
              🔒 Privacy & Data Protection
            </h3>
            <p className="text-sm text-zinc-400">
              LinkNest is committed to protecting your privacy. We only collect
              data necessary for the extension's functionality and never track
              your browsing activity. All data collection is transparent and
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
        <div className="grid md:grid-cols-2 gap-6 mb-12">
          <div className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-6 hover:bg-zinc-900/70 transition-colors">
            <FileText className="h-8 w-8 text-blue-400 mb-3" />
            <h3 className="font-semibold mb-2 text-zinc-100">
              Service Agreement
            </h3>
            <p className="text-sm text-zinc-400">
              Terms for using LinkNest extension and web services.
            </p>
          </div>
          <div className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-6 hover:bg-zinc-900/70 transition-colors">
            <Users className="h-8 w-8 text-purple-400 mb-3" />
            <h3 className="font-semibold mb-2 text-zinc-100">
              User Responsibilities
            </h3>
            <p className="text-sm text-zinc-400">
              Your obligations and acceptable use of our services.
            </p>
          </div>
        </div>

        {/* Detailed Sections */}
        <div className="space-y-12">
          {/* Acceptance of Terms */}
          <section>
            <div className="flex items-center gap-3 mb-6">
              <Shield className="h-6 w-6 text-blue-400" />
              <h2 className="text-2xl font-bold text-zinc-100">
                Acceptance of Terms
              </h2>
            </div>

            <div className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-6">
              <p className="text-zinc-400 mb-4">
                By accessing or using LinkNest, including our browser extension
                and web services, you agree to be bound by these Terms of
                Service and our Privacy Policy. If you do not agree to these
                terms, please do not use our services.
              </p>
              <ul className="space-y-2 text-zinc-400">
                <li>• These terms apply to all users of LinkNest services</li>
                <li>• You must be at least 13 years old to use our services</li>
                <li>
                  • You are responsible for maintaining the security of your
                  account
                </li>
                <li>
                  • We may update these terms from time to time with notice
                </li>
              </ul>
            </div>
          </section>

          {/* Service Description */}
          <section>
            <div className="flex items-center gap-3 mb-6">
              <Globe className="h-6 w-6 text-blue-400" />
              <h2 className="text-2xl font-bold text-zinc-100">
                Service Description
              </h2>
            </div>

            <div className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-6">
              <h3 className="text-lg font-semibold mb-3 text-blue-400">
                What LinkNest Provides
              </h3>
              <div className="grid md:grid-cols-2 gap-6">
                <div>
                  <h4 className="font-semibold mb-2 text-zinc-200">
                    Browser Extension
                  </h4>
                  <ul className="space-y-1 text-sm text-zinc-400">
                    <li>• Save links from any website</li>
                    <li>• Capture screenshots of web pages</li>
                    <li>• Organize content in collections</li>
                    <li>• Auto-categorization based on domains</li>
                    <li>• Custom themes and UI preferences</li>
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold mb-2 text-zinc-200">
                    Web Platform
                  </h4>
                  <ul className="space-y-1 text-sm text-zinc-400">
                    <li>• Account management and authentication</li>
                    <li>• Cloud storage for your saved content</li>
                    <li>• Collection sharing and collaboration</li>
                    <li>• Data export and backup options</li>
                    <li>• User preferences and settings</li>
                  </ul>
                </div>
              </div>
            </div>
          </section>

          {/* User Accounts and Responsibilities */}
          <section>
            <div className="flex items-center gap-3 mb-6">
              <Users className="h-6 w-6 text-blue-400" />
              <h2 className="text-2xl font-bold text-zinc-100">
                User Accounts and Responsibilities
              </h2>
            </div>

            <div className="space-y-6">
              <div className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-6">
                <h3 className="text-lg font-semibold mb-3 text-blue-400">
                  Account Requirements
                </h3>
                <ul className="space-y-2 text-zinc-400">
                  <li>
                    • <strong className="text-zinc-300">Registration:</strong>{" "}
                    You must provide accurate email and username information
                  </li>
                  <li>
                    • <strong className="text-zinc-300">Security:</strong> You
                    are responsible for maintaining your password security
                  </li>
                  <li>
                    •{" "}
                    <strong className="text-zinc-300">Age Requirement:</strong>{" "}
                    You must be at least 13 years old to create an account
                  </li>
                  <li>
                    • <strong className="text-zinc-300">One Account:</strong>{" "}
                    Each user may maintain only one account
                  </li>
                  <li>
                    •{" "}
                    <strong className="text-zinc-300">Account Sharing:</strong>{" "}
                    You may not share your account credentials with others
                  </li>
                </ul>
              </div>

              <div className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-6">
                <h3 className="text-lg font-semibold mb-3 text-green-400">
                  Acceptable Use
                </h3>
                <div className="grid md:grid-cols-2 gap-6">
                  <div>
                    <h4 className="font-semibold mb-2 text-zinc-200">
                      You May
                    </h4>
                    <ul className="space-y-1 text-sm text-zinc-400">
                      <li>• Save and organize your own content</li>
                      <li>• Share collections with others</li>
                      <li>• Use the extension on multiple devices</li>
                      <li>• Export your data at any time</li>
                      <li>• Provide feedback and suggestions</li>
                    </ul>
                  </div>
                  <div>
                    <h4 className="font-semibold mb-2 text-zinc-200">
                      You May Not
                    </h4>
                    <ul className="space-y-1 text-sm text-zinc-400">
                      <li>• Use the service for illegal activities</li>
                      <li>• Attempt to hack or compromise our systems</li>
                      <li>• Share inappropriate or harmful content</li>
                      <li>• Resell or redistribute our services</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Browser Extension Terms */}
          <section>
            <div className="flex items-center gap-3 mb-6">
              <Shield className="h-6 w-6 text-blue-400" />
              <h2 className="text-2xl font-bold text-zinc-100">
                Browser Extension Terms
              </h2>
            </div>

            <div className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-6">
              <h3 className="text-lg font-semibold mb-3 text-blue-400">
                Extension Permissions and Usage
              </h3>
              <div className="space-y-4">
                <div>
                  <h4 className="font-semibold mb-2 text-zinc-200">
                    Required Permissions
                  </h4>
                  <p className="text-sm text-zinc-400 mb-2">
                    Our extension requires certain browser permissions to
                    function properly:
                  </p>
                  <ul className="space-y-1 text-sm text-zinc-400">
                    <li>
                      • <strong className="text-zinc-300">Storage:</strong> To
                      save your preferences and settings locally
                    </li>
                    <li>
                      • <strong className="text-zinc-300">ActiveTab:</strong> To
                      access current page information when you save content
                    </li>
                    <li>
                      • <strong className="text-zinc-300">Tabs:</strong> To
                      capture screenshots and get page titles
                    </li>
                    <li>
                      • <strong className="text-zinc-300">Scripting:</strong> To
                      inject save buttons and show notifications
                    </li>
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold mb-2 text-zinc-200">
                    Data Collection
                  </h4>
                  <p className="text-sm text-zinc-400">
                    The extension only collects data when you explicitly use its
                    features (saving links, taking screenshots). We do not track
                    your browsing history or collect data from websites you
                    visit unless you actively save content.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Content and Intellectual Property */}
          <section>
            <div className="flex items-center gap-3 mb-6">
              <FileText className="h-6 w-6 text-blue-400" />
              <h2 className="text-2xl font-bold text-zinc-100">
                Content and Intellectual Property
              </h2>
            </div>

            <div className="space-y-6">
              <div className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-6">
                <h3 className="text-lg font-semibold mb-3 text-blue-400">
                  Your Content
                </h3>
                <ul className="space-y-2 text-zinc-400">
                  <li>
                    • <strong className="text-zinc-300">Ownership:</strong> You
                    retain ownership of all content you save to LinkNest
                  </li>
                  <li>
                    • <strong className="text-zinc-300">Responsibility:</strong>{" "}
                    You are responsible for ensuring you have rights to save and
                    store content
                  </li>
                  <li>
                    • <strong className="text-zinc-300">Screenshots:</strong>{" "}
                    Screenshots are stored on secure CDN servers (BunnyCDN)
                  </li>
                  <li>
                    • <strong className="text-zinc-300">Sharing:</strong> When
                    you share collections, you grant others access to view that
                    content
                  </li>
                  <li>
                    • <strong className="text-zinc-300">Deletion:</strong> You
                    can delete your content at any time
                  </li>
                </ul>
              </div>

              <div className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-6">
                <h3 className="text-lg font-semibold mb-3 text-green-400">
                  LinkNest Intellectual Property
                </h3>
                <ul className="space-y-2 text-zinc-400">
                  <li>
                    • <strong className="text-zinc-300">Service:</strong>{" "}
                    LinkNest software, design, and features are our intellectual
                    property
                  </li>
                  <li>
                    • <strong className="text-zinc-300">Trademarks:</strong>{" "}
                    LinkNest name and logos are our trademarks
                  </li>
                  <li>
                    • <strong className="text-zinc-300">License:</strong> We
                    grant you a limited license to use our services as intended
                  </li>
                  <li>
                    • <strong className="text-zinc-300">Restrictions:</strong>{" "}
                    You may not copy, modify, or reverse engineer our software
                  </li>
                </ul>
              </div>
            </div>
          </section>

          {/* Service Availability and Limitations */}
          <section>
            <div className="flex items-center gap-3 mb-6">
              <AlertTriangle className="h-6 w-6 text-blue-400" />
              <h2 className="text-2xl font-bold text-zinc-100">
                Service Availability and Limitations
              </h2>
            </div>

            <div className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-6">
              <div className="space-y-4">
                <div>
                  <h3 className="font-semibold mb-2 text-blue-400">
                    Service Availability
                  </h3>
                  <ul className="space-y-1 text-sm text-zinc-400">
                    <li>
                      • We strive for 99.9% uptime but cannot guarantee
                      uninterrupted service
                    </li>
                    <li>
                      • Scheduled maintenance will be announced in advance when
                      possible
                    </li>
                    <li>
                      • We may temporarily suspend service for security or
                      maintenance reasons
                    </li>
                  </ul>
                </div>
                <div>
                  <h3 className="font-semibold mb-2 text-green-400">
                    Usage Limits
                  </h3>
                  <ul className="space-y-1 text-sm text-zinc-400">
                    <li>• Usage limits are enforced to ensure fair access</li>
                    <li>
                      • We may implement fair use policies to prevent abuse
                    </li>
                    <li>
                      • Excessive usage may result in temporary restrictions
                    </li>
                  </ul>
                </div>
                <div>
                  <h3 className="font-semibold mb-2 text-purple-400">
                    Data Backup
                  </h3>
                  <ul className="space-y-1 text-sm text-zinc-400">
                    <li>• We maintain regular backups of user data</li>
                    <li>
                      • Users are encouraged to export their data regularly
                    </li>
                    <li>
                      • We are not liable for data loss due to user actions
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </section>

          {/* Termination */}
          <section>
            <div className="flex items-center gap-3 mb-6">
              <AlertTriangle className="h-6 w-6 text-blue-400" />
              <h2 className="text-2xl font-bold text-zinc-100">Termination</h2>
            </div>

            <div className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-6">
              <div className="grid md:grid-cols-2 gap-6">
                <div>
                  <h3 className="text-lg font-semibold mb-3 text-blue-400">
                    By You
                  </h3>
                  <ul className="space-y-2 text-zinc-400 text-sm">
                    <li>• You may delete your account at any time</li>
                    <li>• Account deletion removes all your data</li>
                    <li>
                      • Data deletion occurs within 30 days after account
                      closure
                    </li>
                  </ul>
                </div>
                <div>
                  <h3 className="text-lg font-semibold mb-3 text-green-400">
                    By Us
                  </h3>
                  <ul className="space-y-2 text-zinc-400 text-sm">
                    <li>• We may suspend accounts for terms violations</li>
                    <li>
                      • Serious violations may result in immediate termination
                    </li>
                    <li>• We will provide notice when possible</li>
                    <li>
                      • Account data will be handled according to our privacy
                      policy
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </section>

          {/* Disclaimers and Liability */}
          <section>
            <div className="flex items-center gap-3 mb-6">
              <Shield className="h-6 w-6 text-blue-400" />
              <h2 className="text-2xl font-bold text-zinc-100">
                Disclaimers and Liability
              </h2>
            </div>

            <div className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-6">
              <div className="space-y-4">
                <div className="p-4 bg-yellow-500/10 border border-yellow-500/20 rounded-lg">
                  <h3 className="font-semibold mb-2 text-yellow-400">
                    Service Disclaimer
                  </h3>
                  <p className="text-sm text-zinc-400">
                    LinkNest is provided "as is" without warranties of any kind.
                    We do not guarantee that the service will be error-free,
                    secure, or continuously available.
                  </p>
                </div>
                <div>
                  <h3 className="font-semibold mb-2 text-blue-400">
                    Limitation of Liability
                  </h3>
                  <ul className="space-y-1 text-sm text-zinc-400">
                    <li>
                      • Our liability is limited to the amount you paid for the
                      service
                    </li>
                    <li>
                      • We are not liable for indirect, incidental, or
                      consequential damages
                    </li>
                    <li>• You use the service at your own risk</li>
                    <li>
                      • We are not responsible for third-party content or
                      services
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </section>

          {/* Changes to Terms */}
          <section>
            <div className="flex items-center gap-3 mb-6">
              <FileText className="h-6 w-6 text-blue-400" />
              <h2 className="text-2xl font-bold text-zinc-100">
                Changes to Terms
              </h2>
            </div>

            <div className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-6">
              <ul className="space-y-2 text-zinc-400">
                <li>
                  • <strong className="text-zinc-300">Updates:</strong> We may
                  update these terms from time to time
                </li>
                <li>
                  • <strong className="text-zinc-300">Notice:</strong>{" "}
                  Significant changes will be communicated via email
                </li>
                <li>
                  • <strong className="text-zinc-300">Effective Date:</strong>{" "}
                  Changes take effect immediately upon posting
                </li>
                <li>
                  • <strong className="text-zinc-300">Continued Use:</strong>{" "}
                  Using the service after changes constitutes acceptance
                </li>
                <li>
                  • <strong className="text-zinc-300">Disagreement:</strong> If
                  you disagree with changes, you may terminate your account
                </li>
              </ul>
            </div>
          </section>

          {/* Contact Information */}
          <section>
            <div className="flex items-center gap-3 mb-6">
              <Users className="h-6 w-6 text-blue-400" />
              <h2 className="text-2xl font-bold text-zinc-100">
                Contact Information
              </h2>
            </div>

            <div className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-6">
              <p className="text-zinc-400 mb-4">
                If you have questions about these terms or need support, please
                contact us:
              </p>
              <div className="space-y-2 text-sm">
                <p>
                  <strong className="text-zinc-300">Email:</strong>{" "}
                  <a
                    href="mailto:support@example.com"
                    className="text-blue-400 hover:underline"
                  >
                    support@example.com
                  </a>
                </p>
                <p>
                  <strong className="text-zinc-300">Legal:</strong>{" "}
                  <a
                    href="mailto:support@example.com"
                    className="text-blue-400 hover:underline"
                  >
                    support@example.com
                  </a>
                </p>
                <p>
                  <strong className="text-zinc-300">Support:</strong>{" "}
                  <Link to="/support" className="text-blue-400 hover:underline">
                    Contact Form
                  </Link>
                </p>
                <p>
                  <strong className="text-zinc-300">Response Time:</strong> We
                  aim to respond within 48 hours
                </p>
              </div>
            </div>
          </section>
        </div>

        {/* Footer */}
        <footer className="mt-16 pt-8 border-t border-zinc-800 text-center">
          <p className="text-zinc-500 text-sm">
            These terms are effective as of{" "}
            {new Date().toLocaleDateString("en-US", {
              year: "numeric",
              month: "long",
              day: "numeric",
            })}{" "}
            and apply to all users of LinkNest.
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
