import React from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppNavbar } from './components/Navbar';
import { KanmaniVoiceAssistant } from './components/KanmaniVoiceAssistant';
import { PredictionDrawer } from './components/PredictionDrawer';
import { AgroProvider } from './context/AgroContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DashboardPage } from './pages/DashboardPage';
import { KanmaniRoverPage } from './pages/KanmaniRoverPage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { OperationsPage } from './pages/OperationsPage';
import { PredictPage } from './pages/PredictPage';
import { QuantumDefensePage } from './pages/QuantumDefensePage';

const RequireAuth: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#060C09] font-mono text-xs text-lime-300">
        Verifying Kanmani session…
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }
  return children;
};

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AgroProvider>
          <AppNavbar />
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route
              path="/kanmani-rover"
              element={
                <RequireAuth>
                  <KanmaniRoverPage />
                </RequireAuth>
              }
            />
            <Route
              path="/dashboard"
              element={
                <RequireAuth>
                  <DashboardPage />
                </RequireAuth>
              }
            />
            <Route
              path="/operations"
              element={
                <RequireAuth>
                  <OperationsPage />
                </RequireAuth>
              }
            />
            <Route
              path="/predict"
              element={
                <RequireAuth>
                  <PredictPage />
                </RequireAuth>
              }
            />
            <Route
              path="/quantum-defense"
              element={
                <RequireAuth>
                  <QuantumDefensePage />
                </RequireAuth>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <PredictionDrawer />
          <KanmaniVoiceAssistant />
        </AgroProvider>
      </AuthProvider>
    </BrowserRouter>
  );
};

export default App;
