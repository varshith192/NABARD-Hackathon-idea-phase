import { Route, Routes } from "react-router-dom";
import Landing from "./pages/Landing";
import Dashboard from "./pages/Dashboard";
import EnterpriseDetail from "./pages/EnterpriseDetail";
import EnterpriseAppHome from "./pages/EnterpriseAppHome";
import EnterpriseApp from "./pages/EnterpriseApp";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/dashboard/enterprise/:id" element={<EnterpriseDetail />} />
      <Route path="/app" element={<EnterpriseAppHome />} />
      <Route path="/app/:id" element={<EnterpriseApp />} />
    </Routes>
  );
}
