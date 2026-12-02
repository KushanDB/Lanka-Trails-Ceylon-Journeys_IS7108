// Shows the page only to signed-in users (optionally only to one role).
// This is for a good user experience only: the BACKEND enforces access.
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Loading } from './Feedback';

export default function ProtectedRoute({ role, children }) {
  const { user, checking } = useAuth();
  const location = useLocation();

  if (checking) return <Loading label="Checking your sign-in..." />;
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  if (role && user.role !== role) {
    return (
      <div className="page max-w-2xl">
        <div className="glass-panel p-10 text-center">
          <h1 className="h2">Not available for your account</h1>
          <p className="mt-2 text-[#475a6b]">
            {role === 'ADMIN' ? 'This page is for administrators only.' : 'This page is for customer accounts only.'}
          </p>
        </div>
      </div>
    );
  }
  return children;
}
