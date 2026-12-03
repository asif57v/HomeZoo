import React, { Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation, Navigate, Outlet } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import toast from 'react-hot-toast';
import { Clock, Loader2 } from 'lucide-react';

// Eager Imports (Critical UI)
import BottomNavbar from './components/ui/BottomNavbar';
import TopNavbar from './components/ui/TopNavbar';
import PartnerBottomNavbar from './app/partner/components/PartnerBottomNavbar';
import ScrollToTop from './components/ui/ScrollToTop';
import SoftGlowTouchEffect from './components/ui/SoftGlowTouchEffect';

// Hooks & Services
import { useLenis } from './app/shared/hooks/useLenis';
import { legalService, userService } from './services/apiService';
import useFeatureFlagsStore, { useFeatureFlags } from './store/featureFlagsStore';
import adminService from './services/adminService';
import { requestNotificationPermission, onMessageListener, detectPlatform } from './utils/firebase';
import logo from './assets/rokologin-removebg-preview.png';

// Lazy Imports - User Pages
import { LOGIN_REDIRECT_KEY } from './utils/authGate';
const Home = React.lazy(() => import('./pages/user/Home'));
const UserPropertyDetailsPage = React.lazy(() => import('./pages/user/PropertyDetailsPage'));
const UserLogin = React.lazy(() => import('./pages/auth/UserLogin'));
const UserSignup = React.lazy(() => import('./pages/auth/UserSignup'));
const SearchPage = React.lazy(() => import('./pages/user/SearchPage'));
const BookingsPage = React.lazy(() => import('./pages/user/BookingsPage'));
const ListingPage = React.lazy(() => import('./pages/user/ListingPage'));
const PartnerPublicProfile = React.lazy(() => import('./pages/user/PartnerPublicProfile'));
const BookingConfirmationPage = React.lazy(() => import('./pages/user/BookingConfirmationPage'));
const WalletPage = React.lazy(() => import('./pages/user/WalletPage'));
const PaymentHistoryPage = React.lazy(() => import('./pages/user/PaymentHistoryPage'));
const PaymentPage = React.lazy(() => import('./pages/user/PaymentPage'));
const SupportPage = React.lazy(() => import('./pages/user/SupportPage'));
const ReferAndEarnPage = React.lazy(() => import('./pages/user/ReferAndEarnPage'));
const SavedPlacesPage = React.lazy(() => import('./pages/user/SavedPlacesPage'));
const NotificationsPage = React.lazy(() => import('./pages/user/NotificationsPage'));
const SettingsPage = React.lazy(() => import('./pages/user/SettingsPage'));
const PartnerLandingPage = React.lazy(() => import('./pages/user/PartnerLandingPage'));
const LegalPage = React.lazy(() => import('./pages/user/LegalPage'));
const TermsPage = React.lazy(() => import('./pages/user/TermsPage'));
const PrivacyPage = React.lazy(() => import('./pages/user/PrivacyPage'));
const AboutPage = React.lazy(() => import('./pages/user/AboutPage'));
const ContactPage = React.lazy(() => import('./pages/user/ContactPage'));
const AmenitiesPage = React.lazy(() => import('./pages/user/AmenitiesPage'));
const ReviewsPage = React.lazy(() => import('./pages/user/ReviewsPage'));
const OffersPage = React.lazy(() => import('./pages/user/OffersPage'));
const ProfileEdit = React.lazy(() => import('./pages/user/ProfileEdit'));
const BookingCheckoutPage = React.lazy(() => import('./pages/user/BookingCheckoutPage'));
const ReelsPage = React.lazy(() => import('./pages/user/ReelsPage'));
const NewsPage = React.lazy(() => import('./pages/user/NewsPage'));

// Lazy Imports - Admin Pages
const AdminLogin = React.lazy(() => import('./app/admin/pages/AdminLogin'));
const AdminSignup = React.lazy(() => import('./app/admin/pages/AdminSignup'));
const AdminDashboard = React.lazy(() => import('./app/admin/pages/AdminDashboard'));
const AdminHotelDetail = React.lazy(() => import('./app/admin/pages/AdminHotelDetail'));
const AdminUsers = React.lazy(() => import('./app/admin/pages/AdminUsers'));
const AdminUserDetail = React.lazy(() => import('./app/admin/pages/AdminUserDetail'));
const AdminBookings = React.lazy(() => import('./app/admin/pages/AdminBookings'));
const AdminBookingDetail = React.lazy(() => import('./app/admin/pages/AdminBookingDetail'));
const AdminPartners = React.lazy(() => import('./app/admin/pages/AdminPartners'));
const AdminTopRatedPartners = React.lazy(() => import('./app/admin/pages/AdminTopRatedPartners'));
const AdminLeadWhatsApp = React.lazy(() => import('./app/admin/pages/AdminLeadWhatsApp'));
const AdminPartnerDetail = React.lazy(() => import('./app/admin/pages/AdminPartnerDetail'));
const AdminReviews = React.lazy(() => import('./app/admin/pages/AdminReviews'));
const AdminFinance = React.lazy(() => import('./pages/admin/FinanceAndPayoutsPage'));
const AdminPayments = React.lazy(() => import('./app/admin/pages/AdminPayments'));
const AdminSettings = React.lazy(() => import('./app/admin/pages/AdminSettings'));
const AdminOffers = React.lazy(() => import('./app/admin/pages/AdminOffers'));
const AdminBanners = React.lazy(() => import('./app/admin/pages/AdminBanners'));
const AdminHomeSections = React.lazy(() => import('./app/admin/pages/AdminHomeSections'));
const AdminNews = React.lazy(() => import('./app/admin/pages/AdminNews'));
const AdminProtectedRoute = React.lazy(() => import('./app/admin/AdminProtectedRoute'));
const AdminProperties = React.lazy(() => import('./app/admin/pages/AdminProperties'));
const AdminLegalPages = React.lazy(() => import('./app/admin/pages/AdminLegalPages'));
const AdminContactMessages = React.lazy(() => import('./app/admin/pages/AdminContactMessages'));
const AdminNotifications = React.lazy(() => import('./app/admin/pages/AdminNotifications'));
const AdminFaqs = React.lazy(() => import('./app/admin/pages/AdminFaqs'));
const AdminCategories = React.lazy(() => import('./app/admin/pages/AdminCategories'));
const AdminSubscriptions = React.lazy(() => import('./app/admin/pages/AdminSubscriptions'));
const AdminReelAnalysis = React.lazy(() => import('./app/admin/pages/AdminReelAnalysis'));
const AdminReelSettings = React.lazy(() => import('./app/admin/pages/AdminReelSettings'));

// Lazy Imports - Partner Pages
const HotelLogin = React.lazy(() => import('./pages/auth/HotelLoginPage'));
const HotelSignup = React.lazy(() => import('./pages/auth/HotelSignupPage'));
const PartnerHome = React.lazy(() => import('./app/partner/pages/PartnerHome'));
const AddVillaWizard = React.lazy(() => import('./app/partner/pages/AddVillaWizard'));
const AddHotelWizard = React.lazy(() => import('./app/partner/pages/AddHotelWizard'));
const AddHostelWizard = React.lazy(() => import('./app/partner/pages/AddHostelWizard'));
const AddPGWizard = React.lazy(() => import('./app/partner/pages/AddPGWizard'));
const AddResortWizard = React.lazy(() => import('./app/partner/pages/AddResortWizard'));
const AddHomestayWizard = React.lazy(() => import('./app/partner/pages/AddHomestayWizard'));
const AddDynamicWizard = React.lazy(() => import('./app/partner/pages/AddDynamicWizard'));
const PartnerDashboard = React.lazy(() => import('./app/partner/pages/PartnerDashboard'));
const PartnerBookings = React.lazy(() => import('./app/partner/pages/PartnerBookings'));
const PartnerWallet = React.lazy(() => import('./app/partner/pages/PartnerWallet'));
const PartnerReviews = React.lazy(() => import('./app/partner/pages/PartnerReviews'));
const PartnerPage = React.lazy(() => import('./app/partner/pages/PartnerPage'));
const PartnerJoinPropertyType = React.lazy(() => import('./app/partner/pages/PartnerJoinPropertyType'));
const PartnerProperties = React.lazy(() => import('./app/partner/pages/PartnerProperties'));
const PartnerPropertyDetails = React.lazy(() => import('./app/partner/pages/PartnerPropertyDetails'));
const PartnerBookingDetail = React.lazy(() => import('./app/partner/pages/PartnerBookingDetail'));

const PartnerInventory = React.lazy(() => import('./app/partner/pages/PartnerInventory'));
const PartnerInventoryProperties = React.lazy(() => import('./app/partner/pages/PartnerInventoryProperties'));
const PartnerNotifications = React.lazy(() => import('./app/partner/pages/PartnerNotificationsPage'));
const PartnerKYC = React.lazy(() => import('./app/partner/pages/PartnerKYC'));
const PartnerSupport = React.lazy(() => import('./app/partner/pages/PartnerSupport'));
const PartnerProfile = React.lazy(() => import('./app/partner/pages/PartnerProfile'));
const PartnerTransactions = React.lazy(() => import('./app/partner/pages/PartnerTransactions'));
const PartnerTerms = React.lazy(() => import('./app/partner/pages/PartnerTerms'));
const PartnerSettings = React.lazy(() => import('./app/partner/pages/PartnerSettings'));
const PartnerAbout = React.lazy(() => import('./app/partner/pages/PartnerAbout'));
const PartnerPrivacy = React.lazy(() => import('./app/partner/pages/PartnerPrivacy'));
const PartnerContact = React.lazy(() => import('./app/partner/pages/PartnerContact'));
const PartnerBankDetails = React.lazy(() => import('./app/partner/pages/PartnerBankDetails'));
const PartnerSubscriptions = React.lazy(() => import('./app/partner/pages/PartnerSubscriptions'));

// Lazy Imports - Layouts
const HotelLayout = React.lazy(() => import('./layouts/HotelLayout'));
const AdminLayout = React.lazy(() => import('./app/admin/layouts/AdminLayout'));

// Loading Fallback Component
const PageLoader = () => (
  <div className="flex items-center justify-center min-h-[60vh]">
    <div className="flex flex-col items-center gap-4">
      <Loader2 className="w-10 h-10 animate-spin text-teal-500" />
      <p className="text-gray-500 text-sm font-medium animate-pulse">Loading...</p>
    </div>
  </div>
);

// Redirects away from subscription pages while the admin has the subscription system switched off
const SubscriptionGate = ({ children }) => {
  const { subscriptionEnabled, loaded } = useFeatureFlags();
  if (loaded && !subscriptionEnabled) return <Navigate to="/hotel/dashboard" replace />;
  return children;
};

// Wrapper to conditionally render Navbars & Handle Lenis
const Layout = ({ children }) => {
  const location = useLocation();

  // Fetch initial feature switches on app load; real-time updates are pushed via WebSocket
  React.useEffect(() => {
    const { fetchFlags } = useFeatureFlagsStore.getState();
    fetchFlags();
  }, []);
  const [platformStatus, setPlatformStatus] = React.useState({
    loading: true,
    maintenanceMode: false,
    maintenanceTitle: '',
    maintenanceMessage: ''
  });

  // Enable Lenis smooth scrolling for user-facing pages only (not admin, partner, or reels snap-feed)
  const isPartnerRoute = location.pathname.startsWith('/hotel') && !/^\/hotel\/[0-9a-fA-F]{24}/.test(location.pathname);
  const isAdminRoute = location.pathname.startsWith('/admin');
  const isReelsRoute = location.pathname === '/reels';
  // Lenis disabled globally: it lagged page scroll and broke horizontal carousel swiping.
  const disableLenis = true || isPartnerRoute || isAdminRoute || isReelsRoute;
  useLenis(disableLenis);

  React.useEffect(() => {
    let isMounted = true;
    const fetchStatus = async () => {
      try {
        const data = await legalService.getPlatformStatus();
        if (isMounted) {
          setPlatformStatus({
            loading: false,
            maintenanceMode: !!data.maintenanceMode,
            maintenanceTitle: data.maintenanceTitle || 'We will be back soon.',
            maintenanceMessage: data.maintenanceMessage || 'The platform is under scheduled maintenance. Please check back in some time.'
          });
        }
      } catch (error) {
        if (isMounted) {
          setPlatformStatus(prev => ({ ...prev, loading: false }));
        }
      }
    };
    fetchStatus();
    return () => {
      isMounted = false;
    };
  }, []);

  // 1. GLOBAL HIDE: Auth pages, Admin, and Property Wizard
  const globalHideRoutes = ['/login', '/signup', '/register', '/admin', '/hotel/join'];
  const shouldGlobalHide = globalHideRoutes.some(route => location.pathname.includes(route));

  if (shouldGlobalHide) {
    return <>{children}</>;
  }

  const isUserHotelDetail = /^\/hotel\/[0-9a-fA-F]{24}(\/(amenities|reviews|offers))?$/.test(location.pathname);
  const isPartnerApp = location.pathname.startsWith('/hotel') && !isUserHotelDetail;

  // 3. NAVBAR VISIBILITY
  const showUserNavs = !isPartnerApp;

  // Specific user pages where BottomNav is hidden (reels = full-screen experience)
  const hideUserBottomNavOn = ['/booking-confirmation', '/payment', '/support', '/refer', '/hotel/', '/legal', '/terms', '/privacy', '/reels'];
  const showUserBottomNav = showUserNavs && !hideUserBottomNavOn.some(r => location.pathname.includes(r));
  const isReelsPage = location.pathname === '/reels';

  // Partner Bottom Nav should show in Partner App (authenticated pages)
  const showPartnerBottomNav = isPartnerApp && location.pathname !== '/hotel';

  const isAuthRoute = ['/login', '/signup', '/hotel/login', '/hotel/register'].some(route =>
    location.pathname.startsWith(route)
  );

  const showMaintenanceOverlay =
    platformStatus.maintenanceMode &&
    !isCmsRoute &&
    !isAuthRoute;

  return (
    <>
      {showUserNavs && !isReelsPage && <TopNavbar />}

      <div className={`min-h-screen ${showUserNavs && !isReelsPage ? 'md:pt-16' : ''} ${showUserBottomNav || showPartnerBottomNav ? 'pb-20 md:pb-0' : ''}`}>
        {showMaintenanceOverlay ? (
          <div className="min-h-[calc(100vh-4rem)] flex flex-col items-center justify-center px-6 py-10 text-center bg-gradient-to-b from-[#111827] via-[#0f172a] to-black">
            <div className="flex flex-col items-center justify-center max-w-md w-full">
              <div className="mb-6 flex flex-col items-center justify-center gap-3">
                <div className="w-16 h-16 md:w-20 md:h-20 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center">
                  <Clock className="w-8 h-8 md:w-9 md:h-9 text-amber-400" />
                </div>
                <div className="flex flex-col items-center leading-none">
                  <span className="text-3xl font-black tracking-tighter text-white flex items-center gap-1 uppercase">
                    HOOM<span className="text-amber-400">ZO</span>
                  </span>
                  <div className="h-1 w-8 bg-amber-400 rounded-full mt-1"></div>
                </div>
              </div>
              <h1 className="text-2xl md:text-3xl font-black text-white mb-3 leading-snug">
                {platformStatus.maintenanceTitle}
              </h1>
              <p className="text-sm md:text-base text-gray-300 mb-8 leading-relaxed">
                {platformStatus.maintenanceMessage}
              </p>
            </div>
          </div>
        ) : (
          children
        )}
      </div>

      {showUserBottomNav && <BottomNavbar />}
      {showPartnerBottomNav && <PartnerBottomNavbar />}
    </>
  );
};

// Simple Protected Route for Users
const UserProtectedRoute = ({ children }) => {
  const token = localStorage.getItem('token');
  const location = useLocation();

  if (!token) {
    const from = `${location.pathname}${location.search}`;
    try { sessionStorage.setItem(LOGIN_REDIRECT_KEY, from); } catch { /* storage blocked */ }
    return <Navigate to="/login" state={{ from }} replace />;
  }

  return children ? children : <Outlet />;
};

// Partner Protected Route (Unified single-account experience)
const PartnerProtectedRoute = ({ children }) => {
  const token = localStorage.getItem('token');
  const location = useLocation();

  // If user is not logged in, prompt standard user login
  if (!token) {
    const from = `${location.pathname}${location.search}`;
    try { sessionStorage.setItem(LOGIN_REDIRECT_KEY, from); } catch { /* storage blocked */ }
    return <Navigate to="/login" state={{ from }} replace />;
  }

  // Any authenticated user can seamlessly access the wizard, properties, and partner dashboard
  return children ? children : <Outlet />;
};

// Public Route (redirects to home if already logged in)
const PublicRoute = ({ children }) => {
  const token = localStorage.getItem('token');
  if (token) {
    return <Navigate to="/" replace />;
  }
  return children;
};

function App() {
  // Fix for Back Button in WebView/App Wrappers (Flutter/Android)
  // Ensures history stack has depth so "canGoBack" is true, preventing immediate app exit.
  React.useEffect(() => {
    if (window.history && window.history.length === 1) {
      window.history.pushState(null, document.title, window.location.href);
    }
  }, []);

  React.useEffect(() => {
    const initFcm = async () => {
      // 1. Check if running in a WebView with a native bridge (e.g. Flutter)
      if (window.NativeApp && window.NativeApp.getFcmToken) {
        try {
          const appToken = await window.NativeApp.getFcmToken();
          if (appToken) {
            console.log('Received App Token from Native Bridge:', appToken);
            const adminToken = localStorage.getItem('adminToken');
            if (adminToken) {
              await adminService.updateFcmToken(appToken, 'app');
            } else if (localStorage.getItem('token')) {
              await userService.updateFcmToken(appToken, 'app');
            }
            return;
          }
        } catch (err) {
          console.error('Error getting token from native bridge:', err);
        }
      }

      // 2. Also listen for window message events from the native app
      window.addEventListener('message', async (event) => {
        if (event.data && event.data.type === 'FCM_TOKEN_UPDATE') {
          const appToken = event.data.token;
          console.log('Received App Token via postMessage:', appToken);
          const adminToken = localStorage.getItem('adminToken');
          if (adminToken) {
            await adminService.updateFcmToken(appToken, 'app');
          } else if (localStorage.getItem('token')) {
            await userService.updateFcmToken(appToken, 'app');
          }
        }
      });

      // 3. Web/App FCM: Request if user is logged in
      const isLoggedIn = localStorage.getItem('token') || localStorage.getItem('adminToken');
      if (!isLoggedIn) return;

      try {
        const token = await requestNotificationPermission();
        if (token) {
          const currentPlatform = detectPlatform();
          const adminToken = localStorage.getItem('adminToken');
          if (adminToken) {
            console.log(`[FCM] Token received, updating for Admin on ${currentPlatform}`);
            await adminService.updateFcmToken(token, currentPlatform);
            return;
          }
          const tokenAuth = localStorage.getItem('token');
          const userStr = localStorage.getItem('user');
          if (tokenAuth && userStr) {
            const user = JSON.parse(userStr);
            console.log(`[FCM] Token received, updating backend for ${user.role || 'user'} on ${currentPlatform}`);
            await userService.updateFcmToken(token, currentPlatform);
          }
        }
      } catch (error) {
        console.error("Error initializing FCM:", error);
      }
    };

    initFcm();

    // Listen for foreground messages
    onMessageListener((payload) => {
      console.log('Foreground Message received:', payload);
      const targetUrl = payload.data?.url;

      // 1. Show native OS notification (Windows/Mac/Android push banner)
      try {
        if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
          if ('serviceWorker' in navigator && navigator.serviceWorker.ready) {
            navigator.serviceWorker.ready.then((reg) => {
              reg.showNotification(payload.notification?.title || 'HomeZoo', {
                body: payload.notification?.body || '',
                icon: '/icon-192x192.png',
                badge: '/badge-72x72.png',
                data: payload.data || {},
                tag: payload.data?.tag || `notif_${Date.now()}`,
              });
            }).catch(() => {});
          } else {
            new Notification(payload.notification?.title || 'HomeZoo', {
              body: payload.notification?.body || '',
              icon: '/icon-192x192.png',
              data: payload.data || {},
              tag: payload.data?.tag || `notif_${Date.now()}`,
            });
          }
        }
      } catch (err) {
        console.warn('Native notification display skipped:', err);
      }

      // 2. Show in-app interactive toast
      const toastTitle = (payload.notification?.title || 'HomeZoo')
        .replace(/[🀀-🫿☀-➿️‍]/gu, '')
        .trim() || 'HomeZoo';
      toast((t) => (
        <div
          className={`flex items-center gap-2.5 w-full ${targetUrl ? 'cursor-pointer' : ''}`}
          onClick={() => {
            if (targetUrl) {
              window.location.href = targetUrl;
            }
            toast.dismiss(t.id);
          }}
        >
          <div className="shrink-0 w-8 h-8 rounded-full bg-teal-50 text-teal-600 flex items-center justify-center">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
              <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
            </svg>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <p className="text-[13px] font-semibold text-gray-900 leading-tight truncate">{toastTitle}</p>
              <span className="shrink-0 text-[10px] text-gray-400">now</span>
            </div>
            <p className="text-xs text-gray-500 mt-0.5 leading-snug line-clamp-2">{payload.notification?.body}</p>
          </div>
          <button
            type="button"
            aria-label="Dismiss"
            className="shrink-0 w-6 h-6 rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-600 flex items-center justify-center text-base leading-none"
            onClick={(e) => { e.stopPropagation(); toast.dismiss(t.id); }}
          >
            ×
          </button>
        </div>
      ), {
        duration: 4000,
        position: 'top-center',
        style: {
          background: '#ffffff',
          color: '#111827',
          borderRadius: '14px',
          boxShadow: '0 10px 30px -8px rgba(15, 23, 42, 0.25), 0 2px 6px rgba(15, 23, 42, 0.08)',
          border: '1px solid #e5e7eb',
          borderLeft: '4px solid #0d9488',
          padding: '8px 10px',
          width: 'calc(100vw - 32px)',
          maxWidth: '340px'
        },
      });
    });
  }, []);

  return (
    <Router>
      <ScrollToTop />
      <Toaster position="top-center" reverseOrder={false} />
      <SoftGlowTouchEffect />
      <Layout>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            {/* User Auth Routes (Public Only) */}
            <Route path="/login" element={<PublicRoute><UserLogin /></PublicRoute>} />
            <Route path="/signup" element={<PublicRoute><UserSignup /></PublicRoute>} />
            <Route path="/support" element={<Navigate to="/login/support" replace />} />
            <Route path="/legal" element={<LegalPage />} />
            <Route path="/terms" element={<Navigate to="/login/terms" replace />} />
            <Route path="/privacy" element={<Navigate to="/login/privacy" replace />} />
            <Route path="/privacy-policy" element={<Navigate to="/login/privacy" replace />} />
            {/* Pre-login legal pages (same URL pattern as other apps: /login/terms, /login/privacy, /login/support) */}
            <Route path="/login/terms" element={<TermsPage />} />
            <Route path="/login/privacy" element={<PrivacyPage />} />
            <Route path="/login/support" element={<SupportPage />} />
            <Route path="/user/login" element={<Navigate to="/login" replace />} />
            <Route path="/terms-conditions" element={<Navigate to="/login/terms" replace />} />
            <Route path="/news" element={<NewsPage />} />
            <Route path="/login/*" element={<Navigate to="/login" replace />} />

            {/* Hotel/Partner Module Routes */}
            <Route path="/hotel/login" element={<Navigate to="/hotel/join" replace />} />
            <Route path="/hotel/register" element={<Navigate to="/hotel/join" replace />} />
            <Route path="/hotel" element={<HotelLayout />}>
              <Route index element={<Navigate to="/hotel/join" replace />} />
              <Route path="partner" element={<Navigate to="/hotel/join" replace />} />
              {/* Wizard Route */}
              <Route element={<PartnerProtectedRoute />}>
                <Route path="join" element={<PartnerJoinPropertyType />} />
                <Route path="join-hotel" element={<AddHotelWizard />} />
                <Route path="join-resort" element={<AddResortWizard />} />
                <Route path="join-hostel" element={<AddHostelWizard />} />
                <Route path="join-villa" element={<AddVillaWizard />} />
                <Route path="join-pg" element={<AddPGWizard />} />
                <Route path="join-homestay" element={<AddHomestayWizard />} />
                <Route path="join-dynamic/:categoryId" element={<AddDynamicWizard />} />
                <Route path="partner-dashboard" element={<PartnerDashboard />} />
                <Route path="dashboard" element={<PartnerDashboard />} />

                {/* Partner Sub-pages */}
                <Route path="properties" element={<PartnerProperties />} />
                <Route path="properties/:id" element={<PartnerPropertyDetails />} />
                <Route path="inventory-properties" element={<PartnerInventoryProperties />} />
                <Route path="inventory/:id" element={<PartnerInventory />} />
                <Route path="bookings" element={<PartnerBookings />} />
                <Route path="bookings" element={<PartnerBookings />} />
                <Route path="bookings/:id" element={<PartnerBookingDetail />} />
                <Route path="wallet" element={<PartnerWallet />} />
                <Route path="payment-slips" element={<PaymentHistoryPage />} />
                <Route path="reviews" element={<PartnerReviews />} />
                <Route path="transactions" element={<PartnerTransactions />} />
                <Route path="notifications" element={<PartnerNotifications />} />
                <Route path="kyc" element={<PartnerKYC />} />
                <Route path="support" element={<PartnerSupport />} />
                <Route path="terms" element={<PartnerTerms />} />
                <Route path="about" element={<PartnerAbout />} />
                <Route path="privacy" element={<PartnerPrivacy />} />
                <Route path="contact" element={<PartnerContact />} />
                <Route path="settings" element={<PartnerSettings />} />
                <Route path="bank-details" element={<PartnerBankDetails />} />
                <Route path="profile" element={<PartnerProfile />} />
                <Route path="subscriptions" element={<SubscriptionGate><PartnerSubscriptions /></SubscriptionGate>} />
              </Route>
            </Route>

            {/* Admin Auth Routes */}
            <Route path="/admin/login" element={<AdminLogin />} />
            <Route path="/admin/signup" element={<AdminSignup />} />

            {/* Admin App Routes */}
            <Route element={<AdminProtectedRoute />}>
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<AdminDashboard />} />
                <Route path="dashboard" element={<AdminDashboard />} />
                <Route path="users" element={<AdminUsers />} />
                <Route path="users/:id" element={<AdminUserDetail />} />
                <Route path="bookings" element={<AdminBookings />} />
                <Route path="bookings/:id" element={<AdminBookingDetail />} />
                <Route path="partners" element={<AdminPartners />} />
                <Route path="top-rated-partners" element={<AdminTopRatedPartners />} />
                <Route path="whatsapp-lead-message" element={<AdminLeadWhatsApp />} />
                <Route path="partners/:id" element={<AdminPartnerDetail />} />
                <Route path="reviews" element={<AdminReviews />} />
                <Route path="finance" element={<AdminFinance />} />
                <Route path="payments" element={<AdminPayments />} />
                <Route path="terms-conditions" element={<AdminLegalPages slugs={['terms']} />} />
                <Route path="privacy-policy" element={<AdminLegalPages slugs={['privacy']} />} />
                <Route path="support-page" element={<AdminLegalPages slugs={['support']} />} />
                <Route path="about-contact" element={<AdminLegalPages slugs={['about', 'contact']} />} />
                <Route path="legal" element={<Navigate to="/admin/terms-conditions" replace />} />
                <Route path="contact-messages" element={<AdminContactMessages />} />
                <Route path="settings" element={<AdminSettings />} />
                <Route path="properties" element={<AdminProperties />} />
                <Route path="properties/:id" element={<AdminHotelDetail />} />
                <Route path="offers" element={<AdminOffers />} />
                <Route path="banners" element={<AdminBanners />} />
                <Route path="home-sections" element={<AdminHomeSections />} />
                <Route path="news" element={<AdminNews />} />
                <Route path="notifications" element={<AdminNotifications />} />
                <Route path="faqs" element={<AdminFaqs />} />
                <Route path="categories" element={<AdminCategories />} />
                <Route path="subscriptions" element={<AdminSubscriptions />} />
                <Route path="reel-analysis" element={<AdminReelAnalysis />} />
                <Route path="reel-settings" element={<AdminReelSettings />} />
              </Route>
            </Route>

            {/* Public (guest) pages: browsable without login. Actions inside them
                (enquiry, booking, save, like, comment, review, post property) call
                requireLogin() from utils/authGate and redirect to /login. */}
            <Route path="/" element={<Home />} />
            <Route path="/reels" element={<ReelsPage />} />
            <Route path="/hotel/:id" element={<UserPropertyDetailsPage />} />
            <Route path="/property/:id" element={<UserPropertyDetailsPage />} />
            <Route path="/hotel/:id/amenities" element={<AmenitiesPage />} />
            <Route path="/hotel/:id/reviews" element={<ReviewsPage />} />
            <Route path="/hotel/:id/offers" element={<OffersPage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/partners/:id" element={<PartnerPublicProfile />} />
            <Route path="/listings" element={<Navigate to="/search" replace />} />
            <Route path="/partner-landing" element={<PartnerLandingPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />

            {/* Protected User Pages */}
            <Route element={<UserProtectedRoute />}>
              <Route path="/profile/edit" element={<ProfileEdit />} />
              <Route path="/bookings" element={<BookingsPage />} />
              <Route path="/wallet" element={<WalletPage />} />
              <Route path="/payment-history" element={<PaymentHistoryPage />} />
              <Route path="/payment" element={<PaymentPage />} />
              <Route path="/checkout" element={<BookingCheckoutPage />} />
              <Route path="/booking-confirmation" element={<BookingConfirmationPage />} />
              <Route path="/booking/:id" element={<BookingConfirmationPage />} />
              <Route path="/refer" element={<ReferAndEarnPage />} />
              <Route path="/saved-places" element={<SavedPlacesPage />} />
              <Route path="/wishlist" element={<SavedPlacesPage />} />
              <Route path="/saved" element={<SavedPlacesPage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/serviced" element={<div className="pt-20 text-center text-surface font-bold">Serviced Page</div>} />
            </Route>
          </Routes>
        </Suspense>
      </Layout>
    </Router>
  );
}

export default App;
