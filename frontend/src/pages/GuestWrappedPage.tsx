import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import { WrappedPlayer } from '../wrapped/WrappedPlayer';
import type { WrappedSnapshot } from '../wrapped/wrappedSnapshot';

export const GuestWrappedPage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const [snapshot, setSnapshot] = useState<WrappedSnapshot | null>(null);
  const [loading, setLoading] = useState(true);

  // Enforce noindex,nofollow and no-referrer on guest /w/:token view
  useEffect(() => {
    const robots = document.createElement('meta');
    robots.name = 'robots';
    robots.content = 'noindex,nofollow';
    document.head.appendChild(robots);

    const referrer = document.createElement('meta');
    referrer.name = 'referrer';
    referrer.content = 'no-referrer';
    document.head.appendChild(referrer);

    return () => {
      robots.remove();
      referrer.remove();
    };
  }, []);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    api
      .getPublicWrapped(token)
      .then((data) => {
        if (active) setSnapshot(data);
      })
      .catch(() => {
        if (active) setSnapshot(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  if (loading) {
    return (
      <div className="h-[100dvh] w-full bg-[#1C1A33] text-white flex items-center justify-center">
        <p className="text-sm font-semibold text-white/80">Ek second…</p>
      </div>
    );
  }

  if (!snapshot) {
    return (
      <div className="h-[100dvh] w-full bg-[#1C1A33] text-white flex flex-col items-center justify-center px-6 text-center gap-4">
        <h1 className="font-heading font-bold text-2xl sm:text-3xl">This Wrapped link isn&apos;t available</h1>
        <p className="text-sm text-white/75 max-w-[400px]">
          It may have been turned off by the owner, expired, or never existed.
        </p>
        <Link
          to="/"
          className="px-6 py-2.5 rounded-full bg-white text-[#1C1A33] font-semibold text-sm hover:bg-[#FFE0E8] transition-colors"
        >
          Go to Cleo
        </Link>
      </div>
    );
  }

  return (
    <WrappedPlayer
      snapshot={snapshot}
      perspective="guest"
      backTo="/"
    />
  );
};

export default GuestWrappedPage;
