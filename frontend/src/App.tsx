import { useState } from 'react';
import { Header } from './components/layout/Header';
import { Sidebar } from './components/layout/Sidebar';
import { DashboardPage } from './pages/DashboardPage';
import { RiskMapPage } from './pages/RiskMapPage';
import { FindHospitalsPage } from './pages/FindHospitalsPage';
import { EmergencyPage } from './pages/EmergencyPage';
import { HospitalsPage } from './pages/HospitalsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { AlertsPage } from './pages/AlertsPage';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import type { RegionData, Hospital } from './types';

function AppContent() {
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [selectedRegion, setSelectedRegion] = useState<RegionData | null>(null);
  const [isEmergencyModeActive, setIsEmergencyModeActive] = useState<boolean>(false);
  
  // Cross-page Dispatch State
  const [preselectedHospital, setPreselectedHospital] = useState<Hospital | null>(null);
  const [incidentLocation, setIncidentLocation] = useState<{ lat: number; lon: number; address: string } | null>(null);
  const [emergencyType, setEmergencyType] = useState<string>('CARDIAC');

  const { playClick, playAlarm } = useTheme();

  const handleNavigate = (tab: string, state?: any) => {
    setActiveTab(tab);
    playClick();

    if (state) {
      if (state.hospital) setPreselectedHospital(state.hospital);
      if (state.userLocation) setIncidentLocation(state.userLocation);
      if (state.emergencyType) setEmergencyType(state.emergencyType);
    }

    if (tab === 'emergency') {
      setIsEmergencyModeActive(true);
      playAlarm();
    }
  };

  const handleActivateEmergencyMode = () => {
    const nextState = !isEmergencyModeActive;
    setIsEmergencyModeActive(nextState);
    setActiveTab('emergency');
  };

  const handleSelectRegion = (region: RegionData | null) => {
    setSelectedRegion(region);
    setActiveTab('risk-map');
    playClick();
  };

  return (
    <div className="min-h-screen cinematic-grid flex flex-col antialiased transition-colors duration-300">
      {/* Enterprise Header */}
      <Header
        activeTab={activeTab}
        onNavigate={handleNavigate}
        onActivateEmergencyMode={handleActivateEmergencyMode}
        isEmergencyModeActive={isEmergencyModeActive}
      />

      {/* Main Viewport with Strict 7-Module Sidebar Navigation */}
      <div className="flex-1 flex max-w-7xl w-full mx-auto">
        <Sidebar activeTab={activeTab} onNavigate={handleNavigate} />

        <main className="flex-1 p-6 overflow-y-auto">
          {activeTab === 'dashboard' && (
            <DashboardPage
              onNavigate={handleNavigate}
              onSelectRegion={handleSelectRegion}
            />
          )}

          {activeTab === 'risk-map' && (
            <RiskMapPage
              selectedRegion={selectedRegion}
              onSelectRegion={setSelectedRegion}
              onNavigate={handleNavigate}
            />
          )}

          {activeTab === 'find-hospitals' && (
            <FindHospitalsPage
              onNavigate={handleNavigate}
              onSelectForDispatch={(hosp, loc) => {
                setPreselectedHospital(hosp);
                setIncidentLocation(loc);
                setActiveTab('emergency');
                setIsEmergencyModeActive(true);
                playAlarm();
              }}
            />
          )}

          {activeTab === 'emergency' && (
            <EmergencyPage
              onNavigate={handleNavigate}
              initialHospital={preselectedHospital}
              initialLocation={incidentLocation}
              initialEmergencyType={emergencyType}
            />
          )}

          {activeTab === 'hospitals' && <HospitalsPage />}

          {activeTab === 'analytics' && <AnalyticsPage />}

          {activeTab === 'alerts' && <AlertsPage onNavigate={handleNavigate} />}
        </main>
      </div>
    </div>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
}

export default App;
