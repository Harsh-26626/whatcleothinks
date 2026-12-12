import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { BRAND_NAME } from '../brand';
import { CleoAvatar } from './CleoAvatar';
import { Navbar } from './Navbar';
import { MOTION_DURATIONS, Reveal } from '../motion';

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const location = useLocation();
  const isLanding = location.pathname === '/';
  const isWrappedFullscreen =
    location.pathname.endsWith('/wrapped') || location.pathname.startsWith('/w/');

  if (isWrappedFullscreen) {
    return <div className="min-h-screen bg-[#1C1A33] text-white">{children}</div>;
  }

  return (
    <div className="min-h-screen bg-white text-[#1C1A33] flex flex-col font-sans overflow-x-hidden">
      <Navbar />

      {/* Main Content Area: landing hero bleeds behind the floating island; other routes clear it */}
      <main
        className={`flex-1 w-full flex flex-col overflow-x-hidden ${
          isLanding ? '' : 'pt-[var(--header-height)]'
        }`}
      >
        {children}
      </main>

      {/* Footer on Ink #1C1A33 */}
      <footer className="w-full bg-[#1C1A33] text-white py-10 sm:py-12 mt-auto no-print">
        <Reveal distance={0} duration={MOTION_DURATIONS.slow}>
          <div className="max-w-[1100px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-6 text-center sm:text-left">
            <div className="flex items-center gap-2.5">
              <CleoAvatar size={32} />
              <span className="font-heading text-2xl font-bold tracking-tight text-white">
                {BRAND_NAME}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-6 sm:gap-8 text-sm font-medium">
              <Link
                to="/privacy"
                className="hover-underline-slide text-white/80 hover:text-white transition-colors duration-150"
              >
                Privacy
              </Link>
              {!user ? (
                <Link
                  to="/login"
                  className="hover-underline-slide text-white/80 hover:text-white transition-colors duration-150"
                >
                  Log in
                </Link>
              ) : (
                <Link
                  to="/settings"
                  className="hover-underline-slide text-white/80 hover:text-white transition-colors duration-150"
                >
                  Settings
                </Link>
              )}
            </div>

            <div className="text-xs text-white/50 text-center sm:text-right">
              An honest, zero-bias mirror for your chats.
            </div>
          </div>
        </Reveal>
      </footer>
    </div>
  );
};
