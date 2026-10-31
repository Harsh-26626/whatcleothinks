import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
} from 'motion/react';
import { ChevronDown, LogOut, Plus, Settings } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BRAND_NAME } from '../brand';
import { CleoAvatar } from './CleoAvatar';
import { MOTION_DURATIONS, MOTION_EASE, MOTION_SPRING, useHoverCapable } from '../motion';

function getUserInitials(email?: string | null): string {
  if (!email) return 'U';
  const local = email.split('@')[0] || '';
  const parts = local.split(/[._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return local.slice(0, 2).toUpperCase() || 'U';
}

interface NavItem {
  to: string;
  label: string;
}

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const canHover = useHoverCapable();
  const shouldReduceMotion = useReducedMotion();

  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [headerHidden, setHeaderHidden] = useState(false);
  const [hoveredNavPath, setHoveredNavPath] = useState<string | null>(null);
  const [hoveredMenuIdx, setHoveredMenuIdx] = useState<number | null>(null);
  const [logoHovered, setLogoHovered] = useState(false);
  const [newBtnHovered, setNewBtnHovered] = useState(false);

  const menuContainerRef = useRef<HTMLDivElement>(null);
  const triggerBtnRef = useRef<HTMLButtonElement>(null);
  const menuItemRefs = useRef<(HTMLElement | null)[]>([]);
  const lastScrollY = useRef(0);

  const { scrollY, scrollYProgress } = useScroll();

  useMotionValueEvent(scrollY, 'change', (latest) => {
    const isPastTop = latest > 16;
    if (isPastTop !== scrolled) {
      setScrolled(isPastTop);
    }

    if (shouldReduceMotion || accountMenuOpen || mobileMenuOpen || latest < 80) {
      if (headerHidden) setHeaderHidden(false);
      lastScrollY.current = latest;
      return;
    }

    const delta = latest - lastScrollY.current;
    if (delta > 6 && latest > 110) {
      setHeaderHidden(true);
    } else if (delta < -4) {
      setHeaderHidden(false);
    }
    lastScrollY.current = latest;
  });

  // Close menus on route change
  useEffect(() => {
    setAccountMenuOpen(false);
    setMobileMenuOpen(false);
    setHoveredNavPath(null);
    setHeaderHidden(false);
  }, [location.pathname]);

  // Lock body scroll while mobile sheet is open
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileMenuOpen]);

  // Outside click closes account dropdown
  useEffect(() => {
    if (!accountMenuOpen) return;
    function handleOutside(e: MouseEvent | TouchEvent) {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [accountMenuOpen]);

  // Focus first item when dropdown opens; handle Escape & focus trap
  useEffect(() => {
    if (!accountMenuOpen && !mobileMenuOpen) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (accountMenuOpen) {
          setAccountMenuOpen(false);
          triggerBtnRef.current?.focus();
        }
        if (mobileMenuOpen) {
          setMobileMenuOpen(false);
        }
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [accountMenuOpen, mobileMenuOpen]);

  useEffect(() => {
    if (accountMenuOpen) {
      setHoveredMenuIdx(0);
      const id = window.requestAnimationFrame(() => {
        menuItemRefs.current[0]?.focus();
      });
      return () => window.cancelAnimationFrame(id);
    } else {
      setHoveredMenuIdx(null);
    }
  }, [accountMenuOpen]);

  const handleMenuKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const items = menuItemRefs.current.filter(Boolean) as HTMLElement[];
    if (items.length === 0) return;

    const currentIdx = items.findIndex((el) => el === document.activeElement);

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = (currentIdx + 1) % items.length;
      items[next]?.focus();
      setHoveredMenuIdx(next);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = (currentIdx - 1 + items.length) % items.length;
      items[prev]?.focus();
      setHoveredMenuIdx(prev);
    } else if (e.key === 'Home') {
      e.preventDefault();
      items[0]?.focus();
      setHoveredMenuIdx(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      const last = items.length - 1;
      items[last]?.focus();
      setHoveredMenuIdx(last);
    } else if (e.key === 'Tab') {
      // Focus trap inside open dropdown
      e.preventDefault();
      const dir = e.shiftKey ? -1 : 1;
      const next = (Math.max(0, currentIdx) + dir + items.length) % items.length;
      items[next]?.focus();
      setHoveredMenuIdx(next);
    }
  };

  const navItems: NavItem[] = user
    ? [
        { to: '/dashboard', label: 'Reports' },
        { to: '/privacy', label: 'Privacy' },
      ]
    : [
        { to: '/privacy', label: 'Privacy' },
        { to: '/login', label: 'Log in' },
      ];

  const activeNavPath =
    navItems.find((item) => location.pathname === item.to || (item.to === '/dashboard' && location.pathname.startsWith('/reports')))?.to || null;
  const pillTargetPath = hoveredNavPath ?? activeNavPath;

  const initials = getUserInitials(user?.email);

  return (
    <>
      {/* Thin red scroll-progress bar at the very top */}
      <motion.div
        aria-hidden="true"
        style={{ scaleX: shouldReduceMotion ? 0 : scrollYProgress }}
        className="fixed top-0 left-0 right-0 h-[2px] bg-[#CF3A26] origin-left z-50 pointer-events-none no-print"
      />

      {/* Floating Island Header */}
      <motion.header
        initial={false}
        animate={
          shouldReduceMotion
            ? { y: 0, opacity: 1 }
            : {
                y: headerHidden ? -92 : scrolled ? -2 : 0,
                opacity: headerHidden ? 0 : 1,
                scale: scrolled ? 0.985 : 1,
              }
        }
        transition={{ duration: MOTION_DURATIONS.base, ease: MOTION_EASE }}
        className="fixed top-3 sm:top-4 inset-x-0 z-40 px-3 sm:px-6 pointer-events-none no-print"
      >
        <div
          className={`pointer-events-auto relative max-w-[1100px] mx-auto h-[58px] sm:h-[62px] px-3 sm:px-5 rounded-full border border-[#1C1A33]/[0.08] backdrop-blur-md flex items-center justify-between gap-2 transition-[background-color,box-shadow] duration-300 ${
            scrolled
              ? 'bg-white/95 shadow-[0_14px_34px_-10px_rgba(28,26,51,0.16),0_2px_8px_-2px_rgba(28,26,51,0.06)]'
              : 'bg-white/80 shadow-[0_4px_20px_-4px_rgba(28,26,51,0.08),0_1px_3px_rgba(28,26,51,0.04)]'
          }`}
        >
          {/* Left: Cleo Logo + Wordmark */}
          <Link
            to="/"
            onMouseEnter={() => canHover && setLogoHovered(true)}
            onMouseLeave={() => setLogoHovered(false)}
            className="flex items-center gap-2.5 pl-1 pr-2 py-1 rounded-full shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1A33] focus-visible:ring-offset-2"
          >
            <motion.span
              className="inline-flex shrink-0"
              animate={
                logoHovered && !shouldReduceMotion
                  ? { rotate: [0, -8, 6, -3, 0], scale: [1, 1.08, 1.04, 1] }
                  : { rotate: 0, scale: 1 }
              }
              transition={{ duration: 0.42, ease: MOTION_EASE }}
            >
              <CleoAvatar size={32} />
            </motion.span>
            <span className="font-heading text-xl sm:text-2xl text-[#1C1A33] tracking-tight font-bold">
              {BRAND_NAME}
            </span>
          </Link>

          {/* Center: Grouped Quiet Text Links with Sliding Pill + Primary Action */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-1"
            onMouseLeave={() => setHoveredNavPath(null)}
          >
            {navItems.map((item) => {
              const isActive = activeNavPath === item.to;
              const isHighlighted = pillTargetPath === item.to;

              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onMouseEnter={() => canHover && setHoveredNavPath(item.to)}
                  className={`relative px-4 py-2 rounded-full text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1A33] focus-visible:ring-offset-1 ${
                    isHighlighted || isActive
                      ? 'text-[#1C1A33]'
                      : `text-[#5A5873] ${canHover ? 'hover:text-[#1C1A33]' : ''}`
                  }`}
                >
                  {isHighlighted && (
                    <motion.span
                      layoutId="navbar-active-pill"
                      transition={
                        shouldReduceMotion
                          ? { duration: 0 }
                          : { type: 'spring', stiffness: 420, damping: 32, mass: 0.8 }
                      }
                      className="absolute inset-0 rounded-full bg-[#F1EDFF] -z-0"
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </Link>
              );
            })}

            {user && (
              <motion.div
                whileHover={canHover && !shouldReduceMotion ? { y: -1 } : undefined}
                whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
                transition={{ duration: MOTION_DURATIONS.fast, ease: MOTION_EASE }}
                onMouseEnter={() => {
                  if (canHover) {
                    setHoveredNavPath(null);
                    setNewBtnHovered(true);
                  }
                }}
                onMouseLeave={() => setNewBtnHovered(false)}
                className="ml-2"
              >
                <Link
                  to="/new"
                  className={`btn-chunky-coral min-h-[40px] px-4 py-2 bg-[#CF3A26] ${
                    canHover ? 'hover:bg-[#B32F1D]' : ''
                  } text-white text-sm font-semibold rounded-full inline-flex items-center gap-1.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1A33] focus-visible:ring-offset-2 ${
                    location.pathname === '/new' ? 'ring-2 ring-[#CF3A26]/30 ring-offset-2' : ''
                  }`}
                >
                  <motion.span
                    className="inline-flex"
                    animate={{ rotate: newBtnHovered && !shouldReduceMotion ? 90 : 0 }}
                    transition={{ duration: 0.22, ease: MOTION_EASE }}
                  >
                    <Plus className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
                  </motion.span>
                  <span>New report</span>
                </Link>
              </motion.div>
            )}
          </nav>

          {/* Right: Desktop Account Avatar Menu or Sign up CTA */}
          <div className="hidden md:flex items-center shrink-0">
            {user ? (
              <div className="relative" ref={menuContainerRef}>
                <motion.button
                  ref={triggerBtnRef}
                  type="button"
                  onClick={() => setAccountMenuOpen((prev) => !prev)}
                  whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
                  aria-expanded={accountMenuOpen}
                  aria-haspopup="menu"
                  aria-controls="account-dropdown-menu"
                  aria-label="Account menu"
                  className={`min-h-[44px] pl-1.5 pr-2.5 py-1 rounded-full flex items-center gap-1.5 transition-shadow duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1A33] focus-visible:ring-offset-2 ${
                    canHover ? 'hover:ring-4 hover:ring-[#E9E3FF]/90' : ''
                  } ${accountMenuOpen ? 'ring-4 ring-[#E9E3FF]' : ''}`}
                >
                  <span className="w-8 h-8 rounded-full bg-[#E9E3FF] text-[#1C1A33] font-heading font-bold text-xs flex items-center justify-center border border-[#1C1A33]/[0.08]">
                    {initials}
                  </span>
                  <motion.span
                    className="inline-flex text-[#5A5873]"
                    animate={{ rotate: accountMenuOpen ? 180 : 0 }}
                    transition={{ duration: 0.2, ease: MOTION_EASE }}
                  >
                    <ChevronDown className="w-4 h-4" aria-hidden="true" />
                  </motion.span>
                </motion.button>

                <AnimatePresence>
                  {accountMenuOpen && (
                    <motion.div
                      id="account-dropdown-menu"
                      role="menu"
                      aria-label="Account options"
                      onKeyDown={handleMenuKeyDown}
                      initial={
                        shouldReduceMotion
                          ? { opacity: 0 }
                          : { opacity: 0, scale: 0.95, y: -6 }
                      }
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={
                        shouldReduceMotion
                          ? { opacity: 0 }
                          : {
                              opacity: 0,
                              scale: 0.96,
                              y: -4,
                              transition: { duration: 0.13, ease: MOTION_EASE },
                            }
                      }
                      transition={shouldReduceMotion ? { duration: 0.12 } : MOTION_SPRING}
                      style={{ transformOrigin: 'top right' }}
                      className="absolute right-0 mt-3 w-64 bg-white border border-[#E7E5F0] rounded-[22px] shadow-[0_20px_44px_-14px_rgba(28,26,51,0.18)] p-2 z-50"
                    >
                      {/* Top User Identity Section */}
                      <div className="px-3 py-2.5 mb-1.5 border-b border-[#E7E5F0] flex items-center gap-2.5">
                        <span className="w-9 h-9 rounded-full bg-[#E9E3FF] text-[#1C1A33] font-heading font-bold text-xs flex items-center justify-center shrink-0">
                          {initials}
                        </span>
                        <div className="min-w-0">
                          <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#5A5873]">
                            Signed in as
                          </span>
                          <span
                            title={user.email}
                            className="block text-xs font-semibold text-[#1C1A33] truncate mt-0.5"
                          >
                            {user.email}
                          </span>
                        </div>
                      </div>

                      {/* Staggered Menu Items with Sliding Highlight */}
                      <div
                        className="flex flex-col gap-0.5"
                        onMouseLeave={() => setHoveredMenuIdx(null)}
                      >
                        <motion.div
                          initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{
                            duration: MOTION_DURATIONS.fast,
                            delay: shouldReduceMotion ? 0 : 0.035,
                            ease: MOTION_EASE,
                          }}
                        >
                          <Link
                            ref={(el) => {
                              menuItemRefs.current[0] = el;
                            }}
                            role="menuitem"
                            to="/settings"
                            onClick={() => setAccountMenuOpen(false)}
                            onMouseEnter={() => canHover && setHoveredMenuIdx(0)}
                            onFocus={() => setHoveredMenuIdx(0)}
                            className="relative flex items-center gap-2.5 min-h-[44px] px-3 py-2 rounded-xl text-sm font-medium text-[#1C1A33] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1A33]"
                          >
                            {hoveredMenuIdx === 0 && (
                              <motion.span
                                layoutId="account-menu-item-bg"
                                transition={
                                  shouldReduceMotion
                                    ? { duration: 0 }
                                    : { type: 'spring', stiffness: 450, damping: 32 }
                                }
                                className="absolute inset-0 rounded-xl bg-[#F1EDFF]"
                              />
                            )}
                            <Settings className="relative z-10 w-4 h-4 text-[#5A5873]" aria-hidden="true" />
                            <span className="relative z-10">Settings</span>
                          </Link>
                        </motion.div>

                        <motion.div
                          initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{
                            duration: MOTION_DURATIONS.fast,
                            delay: shouldReduceMotion ? 0 : 0.07,
                            ease: MOTION_EASE,
                          }}
                        >
                          <button
                            ref={(el) => {
                              menuItemRefs.current[1] = el;
                            }}
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setAccountMenuOpen(false);
                              logout();
                              navigate('/');
                            }}
                            onMouseEnter={() => canHover && setHoveredMenuIdx(1)}
                            onFocus={() => setHoveredMenuIdx(1)}
                            className="relative w-full text-left flex items-center gap-2.5 min-h-[44px] px-3 py-2 rounded-xl text-sm font-medium text-[#CF3A26] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#CF3A26]"
                          >
                            {hoveredMenuIdx === 1 && (
                              <motion.span
                                layoutId="account-menu-item-bg"
                                transition={
                                  shouldReduceMotion
                                    ? { duration: 0 }
                                    : { type: 'spring', stiffness: 450, damping: 32 }
                                }
                                className="absolute inset-0 rounded-xl bg-[#FFE0E8]/80"
                              />
                            )}
                            <LogOut className="relative z-10 w-4 h-4" aria-hidden="true" />
                            <span className="relative z-10">Sign out</span>
                          </button>
                        </motion.div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <motion.div
                whileHover={canHover && !shouldReduceMotion ? { y: -1 } : undefined}
                whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
                transition={{ duration: MOTION_DURATIONS.fast, ease: MOTION_EASE }}
              >
                <Link
                  to="/signup"
                  className={`btn-chunky-coral min-h-[42px] px-5 py-2 bg-[#CF3A26] ${
                    canHover ? 'hover:bg-[#B32F1D]' : ''
                  } text-white text-sm font-semibold rounded-full transition-colors duration-150 inline-flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1A33] focus-visible:ring-offset-2`}
                >
                  Sign up
                </Link>
              </motion.div>
            )}
          </div>

          {/* Mobile Controls (< 768px) */}
          <div className="flex md:hidden items-center gap-1.5 shrink-0">
            {user ? (
              <Link
                to="/new"
                className={`btn-chunky-coral min-h-[44px] px-3.5 py-2 bg-[#CF3A26] ${
                  canHover ? 'hover:bg-[#B32F1D]' : ''
                } text-white text-xs font-semibold rounded-full inline-flex items-center gap-1`}
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
                <span>New report</span>
              </Link>
            ) : (
              <Link
                to="/signup"
                className={`btn-chunky-coral min-h-[44px] px-4 py-2 bg-[#CF3A26] ${
                  canHover ? 'hover:bg-[#B32F1D]' : ''
                } text-white text-xs font-semibold rounded-full inline-flex items-center justify-center`}
              >
                Sign up
              </Link>
            )}

            {/* Animated Hamburger -> X Toggle Button (>= 44x44px tap target) */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-sheet"
              className={`min-h-[44px] min-w-[44px] rounded-full flex flex-col items-center justify-center gap-[5px] text-[#1C1A33] ${
                canHover ? 'hover:bg-[#F1EDFF]/70' : ''
              } transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1A33]`}
            >
              <motion.span
                className="w-5 h-[2px] bg-[#1C1A33] rounded-full block origin-center"
                animate={
                  mobileMenuOpen
                    ? { rotate: 45, y: 7 }
                    : { rotate: 0, y: 0 }
                }
                transition={{ duration: 0.22, ease: MOTION_EASE }}
              />
              <motion.span
                className="w-5 h-[2px] bg-[#1C1A33] rounded-full block"
                animate={{
                  opacity: mobileMenuOpen ? 0 : 1,
                  scaleX: mobileMenuOpen ? 0.5 : 1,
                }}
                transition={{ duration: 0.16, ease: MOTION_EASE }}
              />
              <motion.span
                className="w-5 h-[2px] bg-[#1C1A33] rounded-full block origin-center"
                animate={
                  mobileMenuOpen
                    ? { rotate: -45, y: -7 }
                    : { rotate: 0, y: 0 }
                }
                transition={{ duration: 0.22, ease: MOTION_EASE }}
              />
            </button>
          </div>
        </div>
      </motion.header>

      {/* Mobile Full-Width Sheet Under Header */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: MOTION_EASE }}
              onClick={() => setMobileMenuOpen(false)}
              className="md:hidden fixed inset-0 bg-[#1C1A33]/25 backdrop-blur-[2px] z-30 no-print"
            />
            <motion.div
              id="mobile-nav-sheet"
              role="dialog"
              aria-modal="true"
              aria-label="Mobile navigation"
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={
                shouldReduceMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: -8, transition: { duration: 0.16, ease: MOTION_EASE } }
              }
              transition={{ duration: 0.24, ease: MOTION_EASE }}
              className="md:hidden fixed top-[78px] inset-x-3 bg-white border border-[#E7E5F0] rounded-[24px] shadow-2xl z-40 p-4 flex flex-col justify-between max-h-[calc(100vh-94px)] overflow-y-auto no-print"
            >
              {user ? (
                <>
                  <motion.nav
                    initial="hidden"
                    animate="visible"
                    variants={{
                      hidden: {},
                      visible: {
                        transition: { staggerChildren: shouldReduceMotion ? 0 : 0.045 },
                      },
                    }}
                    className="flex flex-col gap-1.5"
                  >
                    {[
                      { to: '/dashboard', label: 'Reports' },
                      { to: '/new', label: 'New report', primary: true },
                      { to: '/privacy', label: 'Privacy' },
                    ].map((link) => {
                      const isActive = location.pathname === link.to;
                      return (
                        <motion.div
                          key={link.to}
                          variants={{
                            hidden: { opacity: 0, y: shouldReduceMotion ? 0 : 8 },
                            visible: {
                              opacity: 1,
                              y: 0,
                              transition: { duration: MOTION_DURATIONS.fast, ease: MOTION_EASE },
                            },
                          }}
                        >
                          <Link
                            to={link.to}
                            className={`min-h-[48px] px-4 rounded-2xl flex items-center justify-between text-base font-semibold transition-colors ${
                            link.primary
                              ? 'btn-chunky-coral bg-[#CF3A26] text-white hover:bg-[#B32F1D]'
                              : isActive
                              ? 'bg-[#F1EDFF] text-[#1C1A33]'
                              : 'text-[#1C1A33] hover:bg-[#F1EDFF]/60'
                            }`}
                          >
                            <span className="flex items-center gap-2">
                              {link.primary && <Plus className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />}
                              {link.label}
                            </span>
                            <span className={`text-xs ${link.primary ? 'text-white/80' : 'text-[#5A5873]'}`}>
                              →
                            </span>
                          </Link>
                        </motion.div>
                      );
                    })}
                  </motion.nav>

                  {/* Account Actions at Bottom */}
                  <div className="mt-5 pt-4 border-t border-[#E7E5F0] flex flex-col gap-2">
                    <div className="px-3 py-2.5 bg-[#F1EDFF]/70 rounded-2xl flex items-center gap-3">
                      <span className="w-9 h-9 rounded-full bg-[#E9E3FF] text-[#1C1A33] font-heading font-bold text-xs flex items-center justify-center shrink-0">
                        {initials}
                      </span>
                      <div className="min-w-0">
                        <span className="block text-[11px] font-medium text-[#5A5873]">Signed in as</span>
                        <span className="block text-sm font-bold text-[#1C1A33] truncate">{user.email}</span>
                      </div>
                    </div>

                    <Link
                      to="/settings"
                      className="min-h-[48px] px-4 rounded-2xl flex items-center gap-2.5 text-base font-semibold text-[#1C1A33] hover:bg-[#F1EDFF]/60 transition-colors"
                    >
                      <Settings className="w-4 h-4 text-[#5A5873]" aria-hidden="true" />
                      <span>Settings</span>
                    </Link>

                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        logout();
                        navigate('/');
                      }}
                      className="w-full min-h-[48px] px-4 rounded-2xl flex items-center gap-2.5 text-base font-semibold text-[#CF3A26] hover:bg-[#FFE0E8]/70 transition-colors"
                    >
                      <LogOut className="w-4 h-4" aria-hidden="true" />
                      <span>Sign out</span>
                    </button>
                  </div>
                </>
              ) : (
                <motion.nav
                  initial="hidden"
                  animate="visible"
                  variants={{
                    hidden: {},
                    visible: {
                      transition: { staggerChildren: shouldReduceMotion ? 0 : 0.045 },
                    },
                  }}
                  className="flex flex-col gap-2"
                >
                  {[
                    { to: '/login', label: 'Log in' },
                    { to: '/privacy', label: 'Privacy' },
                  ].map((link) => {
                    const isActive = location.pathname === link.to;
                    return (
                      <motion.div
                        key={link.to}
                        variants={{
                          hidden: { opacity: 0, y: shouldReduceMotion ? 0 : 8 },
                          visible: {
                            opacity: 1,
                            y: 0,
                            transition: { duration: MOTION_DURATIONS.fast, ease: MOTION_EASE },
                          },
                        }}
                      >
                        <Link
                          to={link.to}
                          className={`min-h-[48px] px-4 rounded-2xl flex items-center justify-between text-base font-semibold transition-colors ${
                            isActive ? 'bg-[#F1EDFF] text-[#1C1A33]' : 'text-[#1C1A33] hover:bg-[#F1EDFF]/60'
                          }`}
                        >
                          <span>{link.label}</span>
                          <span className="text-xs text-[#5A5873]">→</span>
                        </Link>
                      </motion.div>
                    );
                  })}

                  <div className="pt-2 border-t border-[#E7E5F0]">
                    <Link
                      to="/signup"
                      className="btn-chunky-coral w-full min-h-[48px] px-6 bg-[#CF3A26] hover:bg-[#B32F1D] text-white font-semibold text-base rounded-full inline-flex items-center justify-center transition-colors"
                    >
                      Sign up
                    </Link>
                  </div>
                </motion.nav>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
};
