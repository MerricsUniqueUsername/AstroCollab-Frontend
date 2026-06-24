import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Dashboard from './pages/Dashboard/Dashboard';
import Files from './pages/Files/Files';
import GoogleLogin from './pages/login/GoogleLogin';

export default function App() {
  return (
    <Router>
      <div className="min-h-screen bg-black text-neutral-200 antialiased selection:bg-neutral-800">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/files" element={<Files />} />
          <Route path="/login" element={<GoogleLogin />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </Router>
  );
}