import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppNavbar } from './components/Navbar';
import { KanmaniVoiceAssistant } from './components/KanmaniVoiceAssistant';
import { PredictionDrawer } from './components/PredictionDrawer';
import { SiteShell } from './components/layout/SiteShell';
import { AgroProvider } from './context/AgroContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AboutPage } from './pages/AboutPage';
import { ContactPage } from './pages/ContactPage';
const KanmaniRoverPage = lazy(() => import('./pages/KanmaniRoverPage').then(m => ({ default: m.KanmaniRoverPage })));
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
const PredictPage = lazy(() => import('./pages/PredictPage').then(m => ({ default: m.PredictPage })));
const QuantumDefensePage = lazy(() => import('./pages/QuantumDefensePage').then(m => ({ default: m.QuantumDefensePage })));
import { WorkPage } from './pages/WorkPage';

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
          <SiteShell>
            <Suspense fallback={<div className="p-12" role="status">Loading field workspace…</div>}><Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/work" element={<WorkPage />} />
              <Route path="/solutions" element={<WorkPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/contact" element={<ContactPage />} />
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
            </Routes></Suspense>
          </SiteShell>
          <PredictionDrawer />
          <KanmaniVoiceAssistant />
        </AgroProvider>
      </AuthProvider>
    </BrowserRouter>
  );
};

export default App;
