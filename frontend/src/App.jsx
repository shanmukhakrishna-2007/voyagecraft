import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import useAuthStore from './shared/store/authStore';
import './shared/store/bookingDraftStore';

// Landing & Auth
import LandingPage from './features/landing/LandingPage';
import LoginPage from './features/auth/LoginPage';
import SignupPage from './features/auth/SignupPage';

// Customer Dashboard & AI Planner
import DashboardPage from './features/dashboard/DashboardPage';
import ProfilePage from './features/profile/ProfilePage';
import AIPlannerPage from './features/ai-planner/AIPlannerPage';

// Mode 1: Airways (6 pages)
import AirwaysSearchPage from './features/airways/AirwaysSearchPage';
import AirwaysResultsPage from './features/airways/AirwaysResultsPage';
import AirwaysDetailsPage from './features/airways/AirwaysDetailsPage';
import AirwaysBookingPage from './features/airways/AirwaysBookingPage';
import AirwaysReviewPage from './features/airways/AirwaysReviewPage';
import AirwaysTicketPage from './features/airways/AirwaysTicketPage';

// Mode 2: Railways (6 pages)
import RailwaysSearchPage from './features/railways/RailwaysSearchPage';
import RailwaysResultsPage from './features/railways/RailwaysResultsPage';
import RailwaysBookingPage from './features/railways/RailwaysBookingPage';
import RailwaysPnrPage from './features/railways/RailwaysPnrPage';
import RailwaysRunningPage from './features/railways/RailwaysRunningPage';
import RailwaysTicketPage from './features/railways/RailwaysTicketPage';

// Mode 3: Roadways (5 pages)
import RoadwaysSearchPage from './features/roadways/RoadwaysSearchPage';
import RoadwaysResultsPage from './features/roadways/RoadwaysResultsPage';
import RoadwaysBookingPage from './features/roadways/RoadwaysBookingPage';
import RoadwaysReviewPage from './features/roadways/RoadwaysReviewPage';
import RoadwaysTicketPage from './features/roadways/RoadwaysTicketPage';

// Mode 4: Waterways (5 pages)
import WaterwaysSearchPage from './features/waterways/WaterwaysSearchPage';
import WaterwaysResultsPage from './features/waterways/WaterwaysResultsPage';
import WaterwaysBookingPage from './features/waterways/WaterwaysBookingPage';
import WaterwaysReviewPage from './features/waterways/WaterwaysReviewPage';
import WaterwaysTicketPage from './features/waterways/WaterwaysTicketPage';

// Mode 5: Stays (5 pages)
import StaysSearchPage from './features/stays/StaysSearchPage';
import StaysResultsPage from './features/stays/StaysResultsPage';
import StaysDetailsPage from './features/stays/StaysDetailsPage';
import StaysBookingPage from './features/stays/StaysBookingPage';
import StaysTicketPage from './features/stays/StaysTicketPage';

// Mode 6: Packages (3 pages)
import PackagesSearchPage from './features/packages/PackagesSearchPage';
import PackagesDetailsPage from './features/packages/PackagesDetailsPage';
import PackagesBookingPage from './features/packages/PackagesBookingPage';

// Utility & Support Pages
import PaymentsPage from './features/payment/PaymentsPage';
import QRBoardingPassPage from './features/ticket/QRBoardingPassPage';
import TicketVerifyPage from './features/ticket/TicketVerifyPage';
import LiveMapTrackerPage from './features/tracking/LiveMapTrackerPage';
import FareAlertsPage from './features/alerts/FareAlertsPage';
import WishlistPage from './features/wishlist/WishlistPage';
import GroupBookingSplitPage from './features/group-booking/GroupBookingSplitPage';
import NotificationsPage from './features/notifications/NotificationsPage';
import AboutPage from './features/support/AboutPage';
import HelpPage from './features/support/HelpPage';

// Admin Portal (Command Center)
import AdminLayout from './features/admin/AdminLayout';
import AdminDashboard from './features/admin/AdminDashboard';
import AssistedBookingPage from './features/admin/AssistedBookingPage';
import InventoryPage from './features/admin/InventoryPage';
import AdminPackagesPage from './features/admin/AdminPackagesPage';
import AdminBookingsPage from './features/admin/AdminBookingsPage';
import SagaMonitorPage from './features/admin/SagaMonitorPage';
import AdminPaymentsPage from './features/admin/AdminPaymentsPage';
import AdminPromosPage from './features/admin/AdminPromosPage';
import TicketsPage from './features/admin/TicketsPage';
import AdminReviewsPage from './features/admin/AdminReviewsPage';
import AdminReportsPage from './features/admin/AdminReportsPage';

// SuperAdmin Portal (Control Tower)
import SuperAdminLayout from './features/superadmin/SuperAdminLayout';
import OverviewPage from './features/superadmin/OverviewPage';
import AdminsPage from './features/superadmin/AdminsPage';
import ServiceHealthPage from './features/superadmin/ServiceHealthPage';
import AuditLogPage from './features/superadmin/AuditLogPage';
import ConfigPage from './features/superadmin/ConfigPage';
import SecurityPage from './features/superadmin/SecurityPage';
import ApprovalsPage from './features/superadmin/ApprovalsPage';
import BroadcastPage from './features/superadmin/BroadcastPage';
import FeatureFlagsPage from './features/superadmin/FeatureFlagsPage';

const queryClient = new QueryClient();

function RoleGuard({ allowedRoles }) {
  const session = useAuthStore((s) => s.session);
  const user = session?.user;
  const accessToken = session?.accessToken;

  if (!accessToken || !user) {
    return <Navigate to="/login" replace />;
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const home = {
      SUPER_ADMIN: '/superadmin',
      ADMIN: '/admin',
      CUSTOMER: '/dashboard',
    }[user.role];
    return <Navigate to={home || '/login'} replace />;
  }
  return <Outlet />;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          {/* Public & Auth */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/help" element={<HelpPage />} />

          {/* Airways */}
          <Route path="/airways" element={<AirwaysSearchPage />} />
          <Route path="/airways/results" element={<AirwaysResultsPage />} />
          <Route path="/airways/details/:flightId" element={<AirwaysDetailsPage />} />
          <Route path="/airways/booking" element={<AirwaysBookingPage />} />
          <Route path="/airways/review" element={<AirwaysReviewPage />} />
          <Route path="/airways/ticket/:pnr" element={<AirwaysTicketPage />} />

          {/* Railways */}
          <Route path="/railways" element={<RailwaysSearchPage />} />
          <Route path="/railways/results" element={<RailwaysResultsPage />} />
          <Route path="/railways/booking" element={<RailwaysBookingPage />} />
          <Route path="/railways/pnr" element={<RailwaysPnrPage />} />
          <Route path="/railways/running" element={<RailwaysRunningPage />} />
          <Route path="/railways/ticket/:pnr" element={<RailwaysTicketPage />} />

          {/* Roadways */}
          <Route path="/roadways" element={<RoadwaysSearchPage />} />
          <Route path="/roadways/results" element={<RoadwaysResultsPage />} />
          <Route path="/roadways/booking" element={<RoadwaysBookingPage />} />
          <Route path="/roadways/review" element={<RoadwaysReviewPage />} />
          <Route path="/roadways/ticket/:pnr" element={<RoadwaysTicketPage />} />

          {/* Waterways */}
          <Route path="/waterways" element={<WaterwaysSearchPage />} />
          <Route path="/waterways/results" element={<WaterwaysResultsPage />} />
          <Route path="/waterways/booking" element={<WaterwaysBookingPage />} />
          <Route path="/waterways/review" element={<WaterwaysReviewPage />} />
          <Route path="/waterways/ticket/:pnr" element={<WaterwaysTicketPage />} />

          {/* Stays */}
          <Route path="/stays" element={<StaysSearchPage />} />
          <Route path="/stays/results" element={<StaysResultsPage />} />
          <Route path="/stays/details/:hotelId" element={<StaysDetailsPage />} />
          <Route path="/stays/booking" element={<StaysBookingPage />} />
          <Route path="/stays/ticket/:pnr" element={<StaysTicketPage />} />

          {/* Packages & AI */}
          <Route path="/packages" element={<PackagesSearchPage />} />
          <Route path="/packages/details/:id" element={<PackagesDetailsPage />} />
          <Route path="/packages/booking" element={<PackagesBookingPage />} />
          <Route path="/ai-planner" element={<AIPlannerPage />} />

          {/* Customer Protected / Utility Routes */}
          <Route element={<RoleGuard allowedRoles={['CUSTOMER', 'ADMIN', 'SUPER_ADMIN']} />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/payments" element={<PaymentsPage />} />
            <Route path="/ticket/:pnr" element={<QRBoardingPassPage />} />
            <Route path="/qr-pass" element={<QRBoardingPassPage />} />
            <Route path="/track/:pnr" element={<LiveMapTrackerPage />} />
            <Route path="/live-tracker" element={<LiveMapTrackerPage />} />
            <Route path="/alerts" element={<FareAlertsPage />} />
            <Route path="/wishlist" element={<WishlistPage />} />
            <Route path="/group-booking" element={<GroupBookingSplitPage />} />
            <Route path="/group-split" element={<GroupBookingSplitPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
          </Route>

          {/* Admin Portal & Staff Gate Verification */}
          <Route element={<RoleGuard allowedRoles={['ADMIN', 'SUPER_ADMIN']} />}>
            <Route path="/verify" element={<TicketVerifyPage />} />
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<AdminDashboard />} />
              <Route path="verify" element={<TicketVerifyPage />} />
              <Route path="inventory" element={<InventoryPage />} />
              <Route path="assisted-booking" element={<AssistedBookingPage />} />
              <Route path="packages" element={<AdminPackagesPage />} />
              <Route path="bookings" element={<AdminBookingsPage />} />
              <Route path="saga" element={<SagaMonitorPage />} />
              <Route path="sagas" element={<SagaMonitorPage />} />
              <Route path="payments" element={<AdminPaymentsPage />} />
              <Route path="promos" element={<AdminPromosPage />} />
              <Route path="tickets" element={<TicketsPage />} />
              <Route path="reviews" element={<AdminReviewsPage />} />
              <Route path="reports" element={<AdminReportsPage />} />
              <Route path="*" element={<Navigate to="/admin" replace />} />
            </Route>
          </Route>

          {/* SuperAdmin Portal */}
          <Route element={<RoleGuard allowedRoles={['SUPER_ADMIN']} />}>
            <Route path="/superadmin" element={<SuperAdminLayout />}>
              <Route index element={<OverviewPage />} />
              <Route path="admins" element={<AdminsPage />} />
              <Route path="health" element={<ServiceHealthPage />} />
              <Route path="audit" element={<AuditLogPage />} />
              <Route path="audit-logs" element={<AuditLogPage />} />
              <Route path="config" element={<ConfigPage />} />
              <Route path="users" element={<SecurityPage />} />
              <Route path="security" element={<SecurityPage />} />
              <Route path="approvals" element={<ApprovalsPage />} />
              <Route path="broadcast" element={<BroadcastPage />} />
              <Route path="flags" element={<FeatureFlagsPage />} />
              <Route path="*" element={<Navigate to="/superadmin" replace />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}