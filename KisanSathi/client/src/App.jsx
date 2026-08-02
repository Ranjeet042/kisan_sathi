import { Routes, Route } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import PublicLayout from './components/PublicLayout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import AdminRoute from './components/AdminRoute.jsx';

import Home from './pages/Home.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import ForgotPassword from './pages/ForgotPassword.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Chat from './pages/Chat.jsx';
import Weather from './pages/Weather.jsx';
import CropRecommendation from './pages/CropRecommendation.jsx';
import DiseaseDetection from './pages/DiseaseDetection.jsx';
import LoanEligibility from './pages/LoanEligibility.jsx';
import Maps from './pages/Maps.jsx';
import Ocr from './pages/Ocr.jsx';
import Marketplace from './pages/Marketplace.jsx';
import MarketplaceCreate from './pages/MarketplaceCreate.jsx';
import MarketplaceDetail from './pages/MarketplaceDetail.jsx';
import Schemes from './pages/Schemes.jsx';
import Notifications from './pages/Notifications.jsx';
import Profile from './pages/Profile.jsx';
import Admin from './pages/Admin.jsx';
import SupportTickets from './pages/SupportTickets.jsx';
import NotFound from './pages/NotFound.jsx';
import AuthCallback from './pages/AuthCallback.jsx';

export default function App() {
  return (
    <Routes>
      {/* Public Routes - No Authentication Required */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/register" element={<Register />} />
        <Route path="/auth/callback" element={<AuthCallback />} />
      </Route>

      {/* Authenticated Routes - Require Login */}
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/chat" element={<Chat />} />
          <Route path="/weather" element={<Weather />} />
          <Route path="/crop-recommendation" element={<CropRecommendation />} />
          <Route path="/disease-detection" element={<DiseaseDetection />} />
          <Route path="/loan-eligibility" element={<LoanEligibility />} />
          <Route path="/maps" element={<Maps />} />
          <Route path="/ocr" element={<Ocr />} />
          <Route path="/marketplace" element={<Marketplace />} />
          <Route path="/marketplace/:id" element={<MarketplaceDetail />} />
          <Route path="/marketplace/new" element={<MarketplaceCreate />} />
          <Route path="/schemes" element={<Schemes />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/support" element={<SupportTickets />} />

          {/* Admin only */}
          <Route element={<AdminRoute />}>
            <Route path="/admin" element={<Admin />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
