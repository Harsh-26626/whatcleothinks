import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { AuthProvider } from './context/AuthContext';
import { Layout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';

import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { SignupPage } from './pages/SignupPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { DashboardPage } from './pages/DashboardPage';
import { NewReportPage } from './pages/NewReportPage';
import { ProcessingPage } from './pages/ProcessingPage';
import { ReportPage } from './pages/ReportPage';
import { SettingsPage } from './pages/SettingsPage';

const WrappedPage = lazy(() => import('./pages/WrappedPage'));
const GuestWrappedPage = lazy(() => import('./pages/GuestWrappedPage'));
const DevWrappedBackgroundsPage = import.meta.env.DEV
  ? lazy(() => import('./pages/DevWrappedBackgroundsPage'))
  : null;

export const App: React.FC = () => {
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <BrowserRouter>
          <Layout>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignupPage />} />
              <Route path="/privacy" element={<PrivacyPage />} />

              {/* Protected Routes */}
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/new"
                element={
                  <ProtectedRoute>
                    <NewReportPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/processing/:id"
                element={
                  <ProtectedRoute>
                    <ProcessingPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/reports/:id"
                element={
                  <ProtectedRoute>
                    <ReportPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/reports/:id/wrapped"
                element={
                  <ProtectedRoute>
                    <Suspense
                      fallback={
                        <div className="h-[100dvh] w-full bg-[#1C1A33] text-white flex items-center justify-center">
                          <p className="text-sm font-semibold text-white/80">Ek second…</p>
                        </div>
                      }
                    >
                      <WrappedPage />
                    </Suspense>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/w/:token"
                element={
                  <Suspense
                    fallback={
                      <div className="h-[100dvh] w-full bg-[#1C1A33] text-white flex items-center justify-center">
                        <p className="text-sm font-semibold text-white/80">Ek second…</p>
                      </div>
                    }
                  >
                    <GuestWrappedPage />
                  </Suspense>
                }
              />
              <Route
                path="/settings"
                element={
                  <ProtectedRoute>
                    <SettingsPage />
                  </ProtectedRoute>
                }
              />

              {DevWrappedBackgroundsPage && (
                <Route
                  path="/dev/wrapped-backgrounds"
                  element={
                    <Suspense
                      fallback={
                        <div className="min-h-screen bg-[#111022] text-white flex items-center justify-center">
                          Loading grid…
                        </div>
                      }
                    >
                      <DevWrappedBackgroundsPage />
                    </Suspense>
                  }
                />
              )}

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Layout>
        </BrowserRouter>
      </AuthProvider>
    </MotionConfig>
  );
};

export default App;

