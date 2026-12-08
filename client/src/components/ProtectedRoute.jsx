import { Navigate, Outlet, useLocation } from "react-router-dom";
import { isAuthenticated } from "../services/auth.js";

function ProtectedRoute() {
  const location = useLocation();

  if (!isAuthenticated()) {
    // Pass the current location so Login can send the user back after signing in
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
}

export default ProtectedRoute;
