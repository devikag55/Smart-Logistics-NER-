import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import Layout from './components/Layout.jsx';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Vehicles from './pages/Vehicles.jsx';
import LiveMap from './pages/LiveMap.jsx';
import RoutePlanner from './pages/RoutePlanner.jsx';
import Emergency from './pages/Emergency.jsx';
import Incidents from './pages/Incidents.jsx';
import Weather from './pages/Weather.jsx';
import FieldReports from './pages/FieldReports.jsx';
import Districts from './pages/Districts.jsx';
import Predictions from './pages/Predictions.jsx';
import Supplies from './pages/Supplies.jsx';
import Analytics from './pages/Analytics.jsx';
import Notifications from './pages/Notifications.jsx';

export default function App() {
  const { user, loading } = useAuth();
  if (loading) return <div className="splash">Loading…</div>;
  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/vehicles" element={<Vehicles />} />
        <Route path="/map" element={<LiveMap />} />
        <Route path="/routes" element={<RoutePlanner />} />
        <Route path="/emergency" element={<Emergency />} />
        <Route path="/incidents" element={<Incidents />} />
        <Route path="/weather" element={<Weather />} />
        <Route path="/reports" element={<FieldReports />} />
        <Route path="/districts" element={<Districts />} />
        <Route path="/predictions" element={<Predictions />} />
        <Route path="/supplies" element={<Supplies />} />
        <Route path="/analytics" element={<Analytics />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/login" element={<Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}