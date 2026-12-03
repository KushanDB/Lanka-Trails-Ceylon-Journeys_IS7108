// All pages and who may open them.
import { Link, Route, Routes } from 'react-router-dom';
import MainLayout from './layouts/MainLayout';
import AdminLayout from './layouts/AdminLayout';
import ProtectedRoute from './components/ProtectedRoute';
import HomePage from './pages/HomePage';
import DestinationsPage from './pages/DestinationsPage';
import DestinationDetailPage from './pages/DestinationDetailPage';
import PackagesPage from './pages/PackagesPage';
import PackageDetailPage from './pages/PackageDetailPage';
import BookingReviewPage from './pages/BookingReviewPage';
import MyBookingsPage from './pages/MyBookingsPage';
import BookingDetailPage from './pages/BookingDetailPage';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import AdminBookingsPage from './pages/admin/AdminBookingsPage';
import AdminCatalogListPage from './pages/admin/AdminCatalogListPage';
import AdminDestinationFormPage from './pages/admin/AdminDestinationFormPage';
import AdminPackageFormPage from './pages/admin/AdminPackageFormPage';

function NotFoundPage() {
  return (
    <div className="page max-w-xl text-center">
      <div className="glass-panel p-10">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#ede4db] text-[#00366f]" aria-hidden="true">
          <svg className="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
            <circle cx="12" cy="12" r="9" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M14.5 9.5l-2 5-5 2 2-5 5-2z" />
          </svg>
        </div>
        <h1 className="h1 mt-2">Page not found</h1>
        <p className="mt-2 text-[#475a6b]">The page you are looking for does not exist.</p>
        <Link to="/" className="btn-primary mt-6">Go to the home page</Link>
      </div>
    </div>
  );
}

const customer = (page) => <ProtectedRoute role="CUSTOMER">{page}</ProtectedRoute>;

export default function App() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        {/* public */}
        <Route index element={<HomePage />} />
        <Route path="destinations" element={<DestinationsPage />} />
        <Route path="destinations/:id" element={<DestinationDetailPage />} />
        <Route path="packages" element={<PackagesPage />} />
        <Route path="packages/:id" element={<PackageDetailPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />

        {/* customer */}
        <Route path="book" element={customer(<BookingReviewPage />)} />
        <Route path="my-bookings" element={customer(<MyBookingsPage />)} />
        <Route path="my-bookings/:id" element={customer(<BookingDetailPage />)} />

        {/* admin */}
        <Route path="admin" element={<ProtectedRoute role="ADMIN"><AdminLayout /></ProtectedRoute>}>
          <Route index element={<AdminDashboardPage />} />
          <Route path="bookings" element={<AdminBookingsPage />} />
          <Route path="bookings/:id" element={<BookingDetailPage />} />
          <Route path="destinations" element={<AdminCatalogListPage kind="destinations" />} />
          <Route path="destinations/new" element={<AdminDestinationFormPage />} />
          <Route path="destinations/:id/edit" element={<AdminDestinationFormPage />} />
          <Route path="packages" element={<AdminCatalogListPage kind="packages" />} />
          <Route path="packages/new" element={<AdminPackageFormPage />} />
          <Route path="packages/:id/edit" element={<AdminPackageFormPage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
