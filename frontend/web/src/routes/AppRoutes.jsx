import { Navigate, Route, Routes } from "react-router-dom";

import { useAuth } from "../features/auth/useAuth";
import {
  HomePage,
  PrivacyPolicyPage,
  TermsPage,
} from "../features/public/pages/PublicPages";
import PricingPage from "../features/public/pages/PricingPage";

import LoginPage from "../features/auth/pages/LoginPage";
import RegisterPage from "../features/auth/pages/RegisterPage";
import VerifyEmailPage from "../features/auth/pages/VerifyEmailPage";
import LifecycleRecoveryPage from "../features/lifecycle/pages/LifecycleRecoveryPage";

import ProfilePage from "../features/profile/pages/ProfilePage";
import NotificationsPage from "../features/profile/pages/NotificationsPage";

import DashboardPage from "../features/dashboard/pages/DashboardPage";
import CreateOrganizationPage from "../features/organization/pages/CreateOrganizationPage";

import ProductListPage from "../features/products/pages/ProductListPage";
import CreateProductPage from "../features/products/pages/CreateProductPage";
import EditProductPage from "../features/products/pages/EditProductPage";
import ProductVariantsPage from "../features/products/pages/ProductVariantsPage";

import InventoryOverviewPage from "../features/inventory/pages/InventoryOverviewPage";
import StockAdjustmentPage from "../features/inventory/pages/StockAdjustmentPage";
import SalesListPage from "../features/sales/pages/SalesListPage";
import CreateSalePage from "../features/sales/pages/CreateSalePage";
import SaleDetailsPage from "../features/sales/pages/SaleDetailsPage";
import CustomerListPage from "../features/customers/pages/CustomerListPage";
import CreateCustomerPage from "../features/customers/pages/CreateCustomerPage";
import EditCustomerPage from "../features/customers/pages/EditCustomerPage";
import CustomerDetailsPage from "../features/customers/pages/CustomerDetailsPage";
import SupplierListPage from "../features/suppliers/pages/SupplierListPage";
import SupplierCreatePage from "../features/suppliers/pages/SupplierCreatePage";
import SupplierEditPage from "../features/suppliers/pages/SupplierEditPage";
import SupplierDetailsPage from "../features/suppliers/pages/SupplierDetailsPage";
import SubscriptionPage from "../features/subscription/pages/SubscriptionPage";
import CreatePurchasePage from "../features/purchases/pages/CreatePurchasePage";
import PurchaseListPage from "../features/purchases/pages/PurchaseListPage";
import PurchaseDetailsPage from "../features/purchases/pages/PurchaseDetailsPage";
import TeamMembersPage from "../features/team-members/pages/TeamMembersPage";
import AcceptInvitationPage from "../features/organization/pages/AcceptInvitationPage";
import SettingsPage from "../features/organization/pages/SettingsPage";

import AppLayout from "../layouts/AppLayout";
import AppLoader from "../shared/components/AppLoader";
import PageNotFound from "../shared/pages/PageNotFound";
import "./auth-server-error.css";

function ProtectedRoute({ children }) {
  const {
    isAuthenticated,
    isLoading,
    authError,
    retrySessionRestore,
    isRetrying,
  } = useAuth();

  if (isLoading) {
    return <AppLoader />;
  }

  if (authError) {
    return (
      <div className="auth-server-error">
        <div className="auth-server-error-card">
          <div className="auth-error-icon-wrapper">
            <div className="auth-error-icon">☁</div>
            <span className="auth-error-icon-alert">!</span>
          </div>

          <span className="auth-error-eyebrow">CONNECTION INTERRUPTED</span>

          <h2>Oops! Server Unavailable</h2>

          <p>
            We’re having trouble connecting to RetailFlow. Your session is safe.
            Please check your connection and try again.
          </p>

          <button
            type="button"
            onClick={retrySessionRestore}
            disabled={isRetrying}
          >
            {isRetrying ? (
              <>
                <span className="auth-retry-spinner"></span>
                <span>Reconnecting...</span>
              </>
            ) : (
              <>
                <span>Retry Connection</span>
                <span className="auth-retry-arrow">→</span>
              </>
            )}
          </button>

          <div className="auth-connection-status">
            <span className="auth-status-dot"></span>
            Waiting for server connection
          </div>
        </div>

        <div className="auth-error-footer">
          <span>RetailFlow SaaS</span>
          <span>Reliable retail management</span>
        </div>
      </div>
    );
  }

  return isAuthenticated ? children : <Navigate to="/login" replace />;
}

function GuestRoute({ children }) {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return <AppLoader />;
  }

  return isAuthenticated ? <Navigate to="/dashboard" replace /> : children;
}

function AppRoutes() {
  return (
    <Routes>
      {/* Public Routes */}

      <Route path="/" element={<HomePage />} />
      <Route path="/privacy" element={<PrivacyPolicyPage />} />
      <Route path="/terms" element={<TermsPage />} />
      <Route path="/pricing" element={<PricingPage />} />

      <Route
        path="/login"
        element={
          <GuestRoute>
            <LoginPage />
          </GuestRoute>
        }
      />

      <Route
        path="/register"
        element={
          <GuestRoute>
            <RegisterPage />
          </GuestRoute>
        }
      />

      <Route path="/verify-email" element={<VerifyEmailPage />} />
      <Route
        path="/account-recovery"
        element={<LifecycleRecoveryPage resourceType="account" />}
      />

      <Route
        path="/organization-recovery"
        element={<LifecycleRecoveryPage resourceType="organization" />}
      />
      {/* Public invitation entry; page handles authentication */}
      <Route path="/accept-invitation" element={<AcceptInvitationPage />} />

      {/* Protected Organization Onboarding Route */}
      <Route
        path="/organizations/new"
        element={
          <ProtectedRoute>
            <CreateOrganizationPage />
          </ProtectedRoute>
        }
      />

      {/* Protected Routes with Shared Sidebar */}
      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<DashboardPage />} />

        <Route path="/products" element={<ProductListPage />} />

        <Route path="/products/new" element={<CreateProductPage />} />

        <Route path="/products/:productId/edit" element={<EditProductPage />} />

        <Route
          path="/products/:productId/variants"
          element={<ProductVariantsPage />}
        />

        <Route path="/inventory" element={<InventoryOverviewPage />} />
        <Route
          path="/inventory/adjustments"
          element={<StockAdjustmentPage />}
        />

        <Route path="/sales" element={<SalesListPage />} />
        <Route path="/sales/new" element={<CreateSalePage />} />
        <Route path="/sales/:saleId" element={<SaleDetailsPage />} />
        <Route path="/customers" element={<CustomerListPage />} />
        <Route path="/customers/new" element={<CreateCustomerPage />} />
        <Route
          path="/customers/:customerId/edit"
          element={<EditCustomerPage />}
        />
        <Route
          path="/customers/:customerId"
          element={<CustomerDetailsPage />}
        />

        <Route path="/suppliers" element={<SupplierListPage />} />
        <Route path="/suppliers/new" element={<SupplierCreatePage />} />
        <Route
          path="/suppliers/:supplierId/edit"
          element={<SupplierEditPage />}
        />
        <Route
          path="/suppliers/:supplierId"
          element={<SupplierDetailsPage />}
        />
        <Route path="/subscription" element={<SubscriptionPage />} />
        <Route path="/purchases" element={<PurchaseListPage />} />
        <Route
          path="/purchases/:purchaseId"
          element={<PurchaseDetailsPage />}
        />
        <Route path="/purchases/new" element={<CreatePurchasePage />} />
        <Route path="/team-members" element={<TeamMembersPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
      </Route>

      {/* Default Routes */}

      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
}

export default AppRoutes;
