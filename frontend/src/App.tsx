import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppNavbar } from './components/Navbar';
import { KisanVoiceDock } from './components/KisanVoiceDock';
import { PredictionDrawer } from './components/PredictionDrawer';
import { AgroProvider } from './context/AgroContext';
import { DashboardPage } from './pages/DashboardPage';
import { LandingPage } from './pages/LandingPage';
import { OperationsPage } from './pages/OperationsPage';
import { PredictPage } from './pages/PredictPage';
import { QuantumDefensePage } from './pages/QuantumDefensePage';

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <AgroProvider>
        <AppNavbar />
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/operations" element={<OperationsPage />} />
          <Route path="/predict" element={<PredictPage />} />
          <Route path="/quantum-defense" element={<QuantumDefensePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <PredictionDrawer />
        <KisanVoiceDock />
      </AgroProvider>
    </BrowserRouter>
  );
};

export default App;
