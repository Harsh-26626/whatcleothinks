import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, ApiRequestError } from '../lib/api';
import type { Report } from '../types';
import { WrappedPlayer } from '../wrapped/WrappedPlayer';
import { WrappedShareModal } from '../wrapped/WrappedShareModal';
import { buildWrappedSnapshot } from '../wrapped/wrappedSnapshot';

export const WrappedPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    api
      .getReport(id)
      .then((data) => {
        if (!active) return;
        if (data.status === 'processing' || data.status === 'queued') {
          navigate(`/processing/${id}`, { replace: true });
          return;
        }
        setReport(data);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiRequestError && err.status === 404) {
          setErrorMsg('Report nahi mili. Either it was deleted, or it lives on another account.');
        } else {
          setErrorMsg(err?.message || 'Could not load Wrapped.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, navigate]);

  const snapshot = useMemo(() => {
    if (!report) return null;
    return buildWrappedSnapshot(report, { nameMode: 'report', includeNamesInPreview: false });
  }, [report]);

  if (loading) {
    return (
      <div className="h-[100dvh] w-full bg-[#1C1A33] text-white flex items-center justify-center">
        <p className="text-sm font-semibold text-white/80 animate-pulse">Preparing your Wrapped…</p>
      </div>
    );
  }

  if (errorMsg || !report || !snapshot) {
    return (
      <div className="h-[100dvh] w-full bg-[#1C1A33] text-white flex flex-col items-center justify-center px-6 text-center gap-4">
        <h1 className="font-heading font-bold text-2xl">Unable to open Wrapped</h1>
        <p className="text-sm text-white/75 max-w-[380px]">{errorMsg || 'Report unavailable.'}</p>
        <Link
          to="/dashboard"
          className="px-6 py-2.5 rounded-full bg-white text-[#1C1A33] font-semibold text-sm hover:bg-[#FFE0E8] transition-colors"
        >
          Back to reports
        </Link>
      </div>
    );
  }

  return (
    <>
      <WrappedPlayer
        snapshot={snapshot}
        perspective="owner"
        backTo={`/reports/${report.id}`}
        onOpenShare={() => setShareOpen(true)}
        onFinishToReport={() => navigate(`/reports/${report.id}`)}
      />
      <WrappedShareModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        report={report}
      />
    </>
  );
};

export default WrappedPage;
