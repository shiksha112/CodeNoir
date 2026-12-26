import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useIsPresent } from "framer-motion";
import { useAuthStore } from "../store/useAuthStore";
export default function ProtectedRoute() {
  const location = useLocation();
  const present = useIsPresent();
  const user = useAuthStore((s) => s.user);
  if (!present) return null;
  return user ? (
    <Outlet />
  ) : (
    <Navigate replace to="/login" state={{ from: location.pathname }} />
  );
}
