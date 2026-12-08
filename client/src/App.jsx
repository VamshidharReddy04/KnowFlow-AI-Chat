// Client-side routing with React Router
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import Register from "./pages/register.jsx";
import Login from "./pages/login.jsx";
import ChatPage from "./components/chatMessage.jsx"; // adjust to where your ChatPage lives
import ProtectedRoute from "./components/ProtectedRoute.jsx";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public pages */}
        <Route path="/register" element={<Register />} />
        <Route path="/login" element={<Login />} />

        {/* Protected pages */}
        <Route element={<ProtectedRoute />}>
          <Route path="/" element={<ChatPage />} />
        </Route>

        {/* Unknown URLs */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
