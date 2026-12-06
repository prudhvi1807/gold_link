import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle, ExternalLink, FileText, MapPin, Phone, Store, XCircle } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { Retailer } from '../types';
import { RetailerStatusBadge } from '../components/StatusBadge';
import { MediaImage } from '../components/MediaImage';
import { getMediaBlobUrl, isIndexedDbRef } from '../lib/imageDb';

export const RetailerRequestsPage: React.FC = () => {
  const [retailers, setRetailers] = useState<Retailer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<Retailer | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [processingId, setProcessingId] = useState<string | null>(null);

  const fetchPending = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ retailers: Retailer[] }>('/retailers?status=PENDING');
      setRetailers(res.retailers);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load pending requests');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPending();
  }, []);

  const handleApprove = async (retailer: Retailer) => {
    setProcessingId(retailer.id);
    try {
      await apiRequest(`/retailers/${retailer.id}/approve`, {
        method: 'PATCH',
        body: JSON.stringify({ notes: 'Verified KYC & shop documentation' }),
      });
      await fetchPending();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Approval failed');
    } finally {
      setProcessingId(null);
    }
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setProcessingId(rejectTarget.id);
    try {
      await apiRequest(`/retailers/${rejectTarget.id}/reject`, {
        method: 'PATCH',
        body: JSON.stringify({ reason: rejectionReason.trim() }),
      });
      setRejectTarget(null);
      setRejectionReason('');
      await fetchPending();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Rejection failed');
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs uppercase tracking-[0.2em] text-[#C9A449]">Manual Verification</p>
        <h1 className="font-display text-3xl font-semibold text-[#FAF7F0] mt-1">
          Retailer Approval Requests
        </h1>
        <p className="text-sm text-[#9E9689] mt-1">
          Inspect shop photographs, GSTIN, and business registration documents before granting private catalogue access.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-xs text-rose-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-44 rounded-xl bg-[#141418] border border-[#26231B] animate-pulse" />
          ))}
        </div>
      ) : retailers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#2E2A20] bg-[#121216] p-12 text-center">
          <Store className="mx-auto h-10 w-10 text-[#6F685B]" />
          <p className="mt-3 font-display text-xl text-[#FAF7F0]">All Caught Up</p>
          <p className="mt-1 text-xs text-[#9E9689]">
            There are currently no pending retailer registration requests.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {retailers.map((r) => (
            <div
              key={r.id}
              className="rounded-2xl border border-[#29251C] bg-[#131317] p-6 transition hover:border-[#D4AF37]/40"
            >
              <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
                <div className="flex flex-col gap-5 sm:flex-row">
                  {r.shopPhotoUrl ? (
                    <MediaImage
                      src={r.shopPhotoUrl}
                      alt={r.shopName}
                      className="h-28 w-28 rounded-xl object-cover border border-[#302B20] shrink-0"
                    />
                  ) : (
                    <div className="flex h-28 w-28 shrink-0 items-center justify-center rounded-xl border border-[#302B20] bg-[#1B1A1E] text-[#8D8577]">
                      <Store className="h-8 w-8" />
                    </div>
                  )}

                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="font-display text-2xl font-semibold text-[#FAF7F0]">
                        {r.shopName}
                      </h2>
                      <RetailerStatusBadge status={r.status} />
                    </div>
                    <p className="text-sm text-[#D4AF37] font-medium">Owner: {r.ownerName}</p>
                    <div className="flex flex-wrap gap-4 text-xs text-[#B8B1A4]">
                      <span className="flex items-center gap-1.5">
                        <Phone className="h-3.5 w-3.5 text-[#C9A449]" />
                        {r.mobileNumber}
                      </span>
                      <span>{r.email}</span>
                      {r.gstin && <span className="font-mono text-[#E8D28E]">GSTIN: {r.gstin}</span>}
                    </div>
                    <p className="flex items-start gap-1.5 text-xs text-[#9E9689]">
                      <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#C9A449]" />
                      {r.shopAddress}
                    </p>
                    <p className="text-xs text-[#B8B1A4]">
                      <span className="text-[#8D8577]">Business Reg:</span> {r.businessRegistrationDetails}
                    </p>

                    {r.verificationDocuments?.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-2">
                        {r.verificationDocuments.map((doc, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={async () => {
                              if (isIndexedDbRef(doc.url)) {
                                const blobUrl = await getMediaBlobUrl(doc.url);
                                if (blobUrl) window.open(blobUrl, '_blank');
                              } else if (doc.url.startsWith('#')) {
                                alert(`Demo KYC Document: ${doc.name}`);
                              } else {
                                window.open(doc.url, '_blank');
                              }
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#322D21] bg-[#1A191E] px-3 py-1.5 text-xs text-[#E8D28E] hover:border-[#D4AF37] cursor-pointer"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            {doc.name}
                            <ExternalLink className="h-3 w-3" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 lg:flex-col lg:items-end shrink-0">
                  <div className="flex gap-2.5">
                    <button
                      disabled={processingId === r.id}
                      onClick={() => handleApprove(r)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-[#0B0B0D] hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
                    >
                      <CheckCircle className="h-4 w-4" />
                      Approve Shop
                    </button>
                    <button
                      disabled={processingId === r.id}
                      onClick={() => setRejectTarget(r)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 disabled:opacity-50 cursor-pointer"
                    >
                      <XCircle className="h-4 w-4" />
                      Reject
                    </button>
                  </div>
                  <Link
                    to={`/retailers/${r.id}`}
                    className="text-xs text-[#C9A449] hover:underline"
                  >
                    Inspect Full Profile →
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form
            onSubmit={handleRejectSubmit}
            className="w-full max-w-md rounded-2xl border border-[#2D291F] bg-[#141418] p-6 space-y-4"
          >
            <h3 className="font-display text-xl font-semibold text-[#FAF7F0]">
              Reject Retailer Application
            </h3>
            <p className="text-xs text-[#9E9689]">
              Provide a clear reason for rejecting <strong>{rejectTarget.shopName}</strong>. This will be sent to the applicant.
            </p>
            <textarea
              required
              minLength={3}
              rows={3}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="e.g., GST certificate mismatch or unclear shop photograph..."
              className="w-full rounded-xl border border-[#2C281E] bg-[#1A1A20] p-3 text-sm text-[#FAF7F0] focus:border-[#D4AF37] focus:outline-none"
            />
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setRejectTarget(null);
                  setRejectionReason('');
                }}
                className="rounded-lg border border-[#2E2A20] px-4 py-2 text-xs text-[#B8B1A4] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={processingId === rejectTarget.id}
                className="rounded-lg bg-rose-500 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-400 cursor-pointer"
              >
                Confirm Rejection
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

