import { Link } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  Boxes,
  Building2,
  CheckCircle2,
  ShieldCheck,
  ShoppingCart,
  Users,
} from "lucide-react";
import "./public-pages.css";

function PublicHeader() {
  return (
    <header className="public-header">
      <Link to="/" className="public-brand">
        <span className="public-brand-mark">R</span>
        <span>RetailFlow</span>
      </Link>

      <nav className="public-nav">
        <Link to="/pricing">Pricing</Link>
        <Link to="/privacy">Privacy</Link>
        <Link to="/terms">Terms</Link>
        <Link to="/login" className="public-login-link">
          Sign in
        </Link>
        <Link to="/register" className="public-nav-cta">
          Get started
        </Link>
      </nav>
    </header>
  );
}

function PublicFooter() {
  return (
    <footer className="public-footer">
      <div>
        <Link to="/" className="public-footer-brand">
          RetailFlow
        </Link>
        <p>Retail operations, made simpler.</p>
      </div>

      <div className="public-footer-links">
        <Link to="/login">Sign in</Link>
        <Link to="/register">Create account</Link>
        <Link to="/privacy">Privacy Policy</Link>
        <Link to="/terms">Terms of Service</Link>
        <a href="mailto:pratikmaity53@gmail.com">Contact</a>
      </div>

      <p className="public-copyright">
        © {new Date().getFullYear()} RetailFlow. All rights reserved.
      </p>
    </footer>
  );
}

export function PublicLayout({ children }) {
  return (
    <div className="public-site">
      <PublicHeader />
      <main>{children}</main>
      <PublicFooter />
    </div>
  );
}

export function HomePage() {
  const features = [
    {
      icon: <ShoppingCart />,
      title: "Sales management",
      description:
        "Manage sales transactions and keep your retail operations organised.",
    },
    {
      icon: <Boxes />,
      title: "Inventory management",
      description:
        "Organise products, variants and stock information in one workspace.",
    },
    {
      icon: <Users />,
      title: "Customer management",
      description:
        "Maintain customer information and support your day-to-day business relationships.",
    },
    {
      icon: <BarChart3 />,
      title: "Business visibility",
      description:
        "Access sales reports and operational information for better business decisions.",
    },
    {
      icon: <Building2 />,
      title: "Organisation workspace",
      description:
        "Keep business operations organised within your organisation workspace.",
    },
    {
      icon: <ShieldCheck />,
      title: "Account access",
      description:
        "Use account authentication and organisation-based access to your workspace.",
    },
  ];

  return (
    <PublicLayout>
      <section className="public-hero">
        <div className="public-hero-glow" />
        <div className="public-hero-content">
          <span className="public-eyebrow">RETAIL MANAGEMENT PLATFORM</span>

          <h1>
            Run your retail business
            <span> with greater clarity.</span>
          </h1>

          <p>
            RetailFlow brings essential retail operations into one organised
            workspace, helping businesses manage products, inventory, sales,
            customers and more.
          </p>

          <div className="public-hero-actions">
            <Link to="/register" className="public-primary-button">
              Get started <ArrowRight size={18} />
            </Link>
            <Link to="/login" className="public-secondary-button">
              Sign in
            </Link>
          </div>

          <div className="public-trust-note">
            <CheckCircle2 size={16} />
            Built for organised retail operations
          </div>
        </div>

        <div className="public-hero-visual" aria-hidden="true">
          <div className="public-dashboard-card">
            <div className="public-dashboard-top">
              <span className="public-dashboard-dot" />
              <span className="public-dashboard-dot" />
              <span className="public-dashboard-dot" />
              <span className="public-dashboard-label">
                RETAILFLOW WORKSPACE
              </span>
            </div>

            <div className="public-dashboard-title">Business overview</div>
            <div className="public-dashboard-subtitle">
              Your operations, organised.
            </div>

            <div className="public-dashboard-grid">
              <div className="public-mini-card">
                <ShoppingCart />
                <span>Sales</span>
                <strong>Management</strong>
              </div>
              <div className="public-mini-card">
                <Boxes />
                <span>Inventory</span>
                <strong>Control</strong>
              </div>
              <div className="public-mini-card">
                <Users />
                <span>Customers</span>
                <strong>Records</strong>
              </div>
              <div className="public-mini-card">
                <BarChart3 />
                <span>Reports</span>
                <strong>Insights</strong>
              </div>
            </div>

            <div className="public-dashboard-bottom">
              <ShieldCheck size={17} />
              One organised business workspace
            </div>
          </div>
        </div>
      </section>

      <section className="public-features">
        <div className="public-section-heading">
          <span className="public-eyebrow">ONE WORKSPACE</span>
          <h2>Everything essential, in one place.</h2>
          <p>
            Tools designed to support the everyday work of retail businesses.
          </p>
        </div>

        <div className="public-feature-grid">
          {features.map((feature) => (
            <article className="public-feature-card" key={feature.title}>
              <div className="public-feature-icon">{feature.icon}</div>
              <h3>{feature.title}</h3>
              <p>{feature.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="public-cta">
        <span className="public-eyebrow">GET STARTED WITH RETAILFLOW</span>
        <h2>Bring your retail operations together.</h2>
        <p>Create an account and organise your business workspace.</p>
        <Link to="/register" className="public-primary-button">
          Create your account <ArrowRight size={18} />
        </Link>
      </section>
    </PublicLayout>
  );
}

function LegalPage({ title, subtitle, updated, children }) {
  return (
    <PublicLayout>
      <section className="public-legal-hero">
        <span className="public-eyebrow">RETAILFLOW · LEGAL</span>
        <h1>{title}</h1>
        <p>{subtitle}</p>
        <span className="public-updated">Last updated: {updated}</span>
      </section>

      <article className="public-legal-content">{children}</article>
    </PublicLayout>
  );
}

export function PrivacyPolicyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      subtitle="How RetailFlow handles information when you use our platform."
      updated="December 8, 2026"
    >
      <h2>1. Introduction</h2>
      <p>
        This Privacy Policy explains how RetailFlow ("we", "our" or "us")
        collects, uses, stores and protects information when you access or use
        the RetailFlow platform.
      </p>
      <p>
        By using RetailFlow, you acknowledge that your information will be
        handled as described in this policy.
      </p>

      <h2>2. Information We Collect</h2>
      <p>Depending on how you use RetailFlow, we may process the following:</p>
      <ul>
        <li>
          <strong>Account information:</strong> name, email address,
          authentication credentials and account status.
        </li>
        <li>
          <strong>Organisation information:</strong> business name, organisation
          profile, membership and role information.
        </li>
        <li>
          <strong>Business information:</strong> products, product variants,
          inventory, sales, customers, suppliers, purchases and related
          operational records entered by authorised users.
        </li>
        <li>
          <strong>Authentication information:</strong> information needed to
          maintain account security and login sessions, including information
          received through Google Sign-In when you choose it.
        </li>
        <li>
          <strong>Subscription information:</strong> plan, subscription status
          and related billing records. Payment details may be handled by the
          applicable payment service provider.
        </li>
        <li>
          <strong>Technical information:</strong> information such as browser,
          device, connection and diagnostic data when generated by your use of
          the platform.
        </li>
      </ul>

      <h2>3. How We Use Information</h2>
      <p>We use information for purposes such as:</p>
      <ul>
        <li>Creating and managing user accounts.</li>
        <li>Authenticating users and maintaining secure sessions.</li>
        <li>Providing organisation and retail management features.</li>
        <li>Processing subscriptions and related account operations.</li>
        <li>Sending essential service, security and account communications.</li>
        <li>Maintaining, troubleshooting and improving the platform.</li>
        <li>Detecting abuse, unauthorised access and security incidents.</li>
        <li>Meeting applicable legal obligations.</li>
      </ul>

      <h2>4. Google Sign-In</h2>
      <p>
        If you choose to sign in with Google, Google may provide account
        information such as your name, email address and profile information
        according to the permissions you approve. Google's use of your
        information is governed by Google's own privacy policy.
      </p>

      <h2>5. Sharing and Service Providers</h2>
      <p>
        We do not sell your personal information. Information may be shared with
        service providers that help us operate the platform, such as hosting,
        database, email delivery, authentication or payment infrastructure
        providers, where required to provide the service.
      </p>
      <p>
        Information may also be disclosed where required by law, to protect
        users or the platform, or in connection with a legitimate business
        transfer, subject to applicable law.
      </p>

      <h2>6. Data Security</h2>
      <p>
        We use technical and organisational measures intended to protect
        information against unauthorised access, loss, misuse or alteration.
        However, no internet-based service or storage system can be guaranteed
        to be completely secure.
      </p>

      <h2>7. Data Retention</h2>
      <p>
        We retain information for as long as reasonably necessary to provide the
        service, maintain business records, resolve disputes, enforce agreements
        and meet legal obligations. Retention periods may vary depending on the
        type of information and applicable requirements.
      </p>

      <h2>8. Your Choices and Requests</h2>
      <p>
        You may contact us to request access to, correction of or deletion of
        personal information, subject to applicable law and legitimate
        record-retention requirements. Some information may need to be retained
        for security, legal or operational reasons.
      </p>

      <h2>9. Children's Privacy</h2>
      <p>
        RetailFlow is a business-oriented service and is not intended for
        children. We do not knowingly collect personal information from children
        in violation of applicable law.
      </p>

      <h2>10. Changes to This Policy</h2>
      <p>
        We may update this Privacy Policy when our services or legal obligations
        change. The revised version will be published on this page with an
        updated revision date.
      </p>

      <h2>11. Contact Us</h2>
      <p>
        For privacy-related questions or requests, contact us at:{" "}
        <a href="mailto:pratikmaity53@gmail.com">pratikmaity53@gmail.com</a>.
      </p>
    </LegalPage>
  );
}

export function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      subtitle="The terms that apply when you access or use RetailFlow."
      updated="December 8, 2026"
    >
      <h2>1. Agreement to These Terms</h2>
      <p>
        These Terms of Service ("Terms") govern your access to and use of
        RetailFlow. By creating an account or using the platform, you agree to
        these Terms. If you do not agree, do not use the service.
      </p>

      <h2>2. The Service</h2>
      <p>
        RetailFlow is a software platform intended to help businesses organise
        retail operations, which may include products, inventory, sales,
        customers, suppliers, purchases, reporting and subscription management.
        Features may change, improve or become unavailable from time to time.
      </p>

      <h2>3. Accounts and Security</h2>
      <ul>
        <li>You must provide accurate account information.</li>
        <li>You are responsible for protecting your login credentials.</li>
        <li>
          You must promptly notify us if you suspect unauthorised access to your
          account.
        </li>
        <li>
          You are responsible for activity carried out through your account,
          subject to applicable law.
        </li>
      </ul>

      <h2>4. Organisations and Authorised Users</h2>
      <p>
        Organisation owners and administrators are responsible for managing
        access, assigning appropriate roles and ensuring that team members are
        authorised to access the organisation's information.
      </p>
      <p>
        Users must not access, use or attempt to access another organisation's
        information without permission.
      </p>

      <h2>5. Acceptable Use</h2>
      <p>You agree not to:</p>
      <ul>
        <li>Use RetailFlow for unlawful, fraudulent or harmful activities.</li>
        <li>Attempt to bypass authentication or access restrictions.</li>
        <li>
          Interfere with the security, availability or operation of the service.
        </li>
        <li>Upload malicious code or attempt to compromise the platform.</li>
        <li>Misuse another person's or organisation's information.</li>
        <li>
          Reverse engineer or copy protected parts of the service except where
          permitted by law.
        </li>
      </ul>

      <h2>6. Your Business Data</h2>
      <p>
        You are responsible for the accuracy, legality and appropriateness of
        information that you or your authorised users enter into RetailFlow. You
        must have the rights and permissions necessary to provide that
        information.
      </p>
      <p>
        You remain responsible for maintaining appropriate records and
        independently verifying business, tax, accounting, inventory and
        financial decisions made using information from the platform.
      </p>

      <h2>7. Subscriptions and Payments</h2>
      <p>
        Certain features may require a paid subscription. Applicable plan
        details, prices, billing periods, renewal terms and payment conditions
        will be presented during the subscription process.
      </p>
      <p>
        Payments may be processed by third-party payment service providers.
        Their terms and privacy policies may also apply to payment transactions.
      </p>

      <h2>8. Intellectual Property</h2>
      <p>
        RetailFlow and its software, design, branding and related materials are
        owned by or licensed to their respective rights holders. These Terms do
        not transfer ownership of those rights to you.
      </p>

      <h2>9. Service Availability and Changes</h2>
      <p>
        We aim to keep RetailFlow available and reliable, but uninterrupted
        access cannot be guaranteed. Maintenance, upgrades, technical issues or
        events outside our reasonable control may affect availability. We may
        modify or discontinue features as permitted by law.
      </p>

      <h2>10. Suspension and Termination</h2>
      <p>
        We may restrict or suspend access where reasonably necessary to protect
        the platform, users or organisations, address suspected misuse, comply
        with legal obligations or enforce these Terms. You may stop using the
        service and request account-related assistance by contacting us.
      </p>

      <h2>11. Disclaimers</h2>
      <p>
        To the extent permitted by applicable law, RetailFlow is provided on an
        "as available" basis. The platform is a business management tool and
        does not replace professional accounting, tax, legal or financial
        advice. You are responsible for reviewing important business records and
        decisions.
      </p>

      <h2>12. Limitation of Liability</h2>
      <p>
        To the extent permitted by applicable law, RetailFlow and its operators
        will not be liable for indirect, incidental, special or consequential
        losses arising from use of the service. Nothing in these Terms excludes
        liability that cannot legally be excluded.
      </p>

      <h2>13. Changes to These Terms</h2>
      <p>
        We may revise these Terms from time to time. Updated Terms will be
        published on this page with a revised date. Continued use of RetailFlow
        after changes take effect means you accept the revised Terms, to the
        extent permitted by law.
      </p>

      <h2>14. Governing Law</h2>
      <p>
        These Terms are subject to applicable laws. Any governing law and
        dispute-resolution provisions will be interpreted in accordance with
        mandatory legal requirements applicable to the service and its users.
      </p>

      <h2>15. Contact</h2>
      <p>
        For questions about these Terms, contact:{" "}
        <a href="mailto:pratikmaity53@gmail.com">pratikmaity53@gmail.com</a>.
      </p>
    </LegalPage>
  );
}
