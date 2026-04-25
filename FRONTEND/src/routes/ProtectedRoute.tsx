import { Navigate, useLocation } from "react-router-dom";
import { useAuth, type Permission } from "../contexts/AuthContext";
import { LoadingSpinner } from "../components/ui/LoadingSpinner";

export function ProtectedRoute({
  children,
  permission,
}: {
  children: React.ReactNode;
  permission?: Permission;
}) {
  const { isAuthenticated, isReady, can } = useAuth();
  const location = useLocation();

  if (!isReady) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <LoadingSpinner label="Restoring session..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (permission && !can(permission)) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}
