import { lazy, Suspense, useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router';
import { PublicLayout } from '@/components/layout/PublicLayout.jsx';
import { Skeleton } from '@/components/ui/card.jsx';
import { GuestOnly, RequireAuth, RequireRole } from '@/features/auth/guards.jsx';
import Landing from '@/pages/public/Landing.jsx';

const named = (load, name) => lazy(() => load().then((m) => ({ default: m[name] })));
const AuthLayout = named(() => import('@/features/auth/AuthLayout.jsx'), 'AuthLayout');
const AppLayout = named(() => import('@/components/layout/AppLayout.jsx'), 'AppLayout');
const Login = lazy(() => import('@/pages/auth/Login.jsx'));
const Register = lazy(() => import('@/pages/auth/Register.jsx'));
const Verify = lazy(() => import('@/pages/auth/Verify.jsx'));
const Forgot = lazy(() => import('@/pages/auth/Forgot.jsx'));
const Dashboard = lazy(() => import('@/pages/shared/Dashboard.jsx'));
const Settings = lazy(() => import('@/pages/shared/Settings.jsx'));
const LiveProvider = named(() => import('@/features/live/LiveProvider.jsx'), 'LiveProvider');
const NewDonation = lazy(() => import('@/pages/donor/NewDonation.jsx'));
const Donations = lazy(() => import('@/pages/shared/Donations.jsx'));
const DonationDetail = lazy(() => import('@/pages/shared/DonationDetail.jsx'));
const Offers = lazy(() => import('@/pages/shared/Offers.jsx'));
const Notifications = lazy(() => import('@/pages/shared/Notifications.jsx'));
const ActiveTask = lazy(() => import('@/pages/volunteer/ActiveTask.jsx'));
const History = lazy(() => import('@/pages/volunteer/History.jsx'));
const Verification = lazy(() => import('@/pages/shared/Verification.jsx'));
const Complaints = lazy(() => import('@/pages/shared/Complaints.jsx'));
const Verifications = lazy(() => import('@/pages/admin/Verifications.jsx'));
const Users = lazy(() => import('@/pages/admin/Users.jsx'));
const AdminComplaints = lazy(() => import('@/pages/admin/AdminComplaints.jsx'));
const Platform = lazy(() => import('@/pages/admin/Platform.jsx'));
const Audit = lazy(() => import('@/pages/admin/Audit.jsx'));
const Preview = lazy(() => import('@/pages/admin/Preview.jsx'));
const Reports = lazy(() => import('@/pages/admin/Reports.jsx'));
const Impact = lazy(() => import('@/pages/shared/Impact.jsx'));
const Trust = lazy(() => import('@/pages/shared/Trust.jsx'));
const Fridges = lazy(() => import('@/pages/shared/Fridges.jsx'));
const Heatmap = lazy(() => import('@/pages/shared/Heatmap.jsx'));
const Events = lazy(() => import('@/pages/donor/Events.jsx'));
const LiveMap = lazy(() => import('@/pages/public/LiveMap.jsx'));
const Leaderboard = lazy(() => import('@/pages/public/Leaderboard.jsx'));
const ImpactReport = lazy(() => import('@/pages/public/ImpactReport.jsx'));
const CertificateCheck = lazy(() => import('@/pages/public/CertificateCheck.jsx'));
const HowItWorks = lazy(() => import('@/pages/public/HowItWorks.jsx'));
const FoodSafety = lazy(() => import('@/pages/public/FoodSafety.jsx'));
const Legal = lazy(() => import('@/pages/public/Legal.jsx'));
const NotFound = lazy(() => import('@/pages/public/NotFound.jsx'));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

const PageSkeleton = () => (
  <div className="container-page grid gap-4 py-16"><Skeleton className="h-10 w-64" /><Skeleton className="h-40" /><Skeleton className="h-40" /></div>
);

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Suspense fallback={<PageSkeleton />}>
        <Routes>
          <Route element={<GuestOnly />}>
            <Route element={<AuthLayout />}>
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/verify" element={<Verify />} />
              <Route path="/forgot-password" element={<Forgot />} />
            </Route>
          </Route>
          <Route path="/app" element={<RequireAuth />}>
            <Route element={<LiveProvider />}>
              <Route element={<AppLayout />}>
                <Route index element={<Dashboard />} />
                <Route path="settings" element={<Settings />} />
                <Route path="notifications" element={<Notifications />} />
                <Route path="fridges" element={<Fridges />} />
                <Route path="donations" element={<Donations />} />
                <Route path="donations/:id" element={<DonationDetail />} />
                <Route element={<RequireRole roles={['donor']} />}>
                  <Route path="donate" element={<NewDonation />} />
                  <Route path="events" element={<Events />} />
                </Route>
                <Route element={<RequireRole roles={['ngo', 'volunteer']} />}>
                  <Route path="offers" element={<Offers />} />
                  <Route path="verification" element={<Verification />} />
                </Route>
                <Route element={<RequireRole roles={['volunteer']} />}>
                  <Route path="task" element={<ActiveTask />} />
                  <Route path="history" element={<History />} />
                </Route>
                <Route element={<RequireRole roles={['donor', 'ngo', 'volunteer']} />}>
                  <Route path="complaints" element={<Complaints />} />
                  <Route path="impact" element={<Impact />} />
                  <Route path="trust" element={<Trust />} />
                </Route>
                <Route element={<RequireRole roles={['ngo', 'admin']} />}>
                  <Route path="heatmap" element={<Heatmap />} />
                </Route>
                <Route path="admin" element={<RequireRole roles={['admin']} />}>
                  <Route path="verifications" element={<Verifications />} />
                  <Route path="users" element={<Users />} />
                  <Route path="complaints" element={<AdminComplaints />} />
                  <Route path="platform" element={<Platform />} />
                  <Route path="audit" element={<Audit />} />
                  <Route path="reports" element={<Reports />} />
                  <Route path="preview" element={<Preview />} />
                </Route>
                <Route path="*" element={<NotFound />} />
              </Route>
            </Route>
          </Route>
          <Route element={<PublicLayout />}>
            <Route index element={<Landing />} />
            <Route path="/how-it-works" element={<HowItWorks />} />
            <Route path="/food-safety" element={<FoodSafety />} />
            <Route path="/privacy" element={<Legal page="privacy" />} />
            <Route path="/terms" element={<Legal page="terms" />} />
            <Route path="/map" element={<LiveMap />} />
            <Route path="/leaderboard" element={<Leaderboard />} />
            <Route path="/impact-report" element={<ImpactReport />} />
            <Route path="/certificate/:id?" element={<CertificateCheck />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </Suspense>
    </>
  );
}
