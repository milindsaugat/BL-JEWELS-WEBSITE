import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  Bell,
  CheckCircle2,
  XCircle,
  Clock,
  Calendar,
  ShieldAlert,
  Trash2,
  Printer,
  Send,
  RefreshCw,
  Upload,
  Lock,
  Eye,
  PlusCircle,
  Settings,
  History,
  X,
  IndianRupee,
  ExternalLink,
  FileText,
  ZoomIn,
} from 'lucide-react';
import { toast } from 'sonner';
import { gullakService, uploadService } from '../services/api';
import { GullakIcon } from '../components/GullakIcon';

const isPdfUrl = (url = '') => /\.pdf(\?|$)/i.test(String(url || ''));

const KycDocThumb = ({ label, url, onPreview }) => {
  if (!url) return null;
  return (
    <button
      type="button"
      onClick={() => onPreview({ label, url })}
      className="group relative flex flex-col bg-white border border-stone-200 hover:border-[#930303] rounded-xl overflow-hidden text-left cursor-pointer transition-all"
    >
      <div className="h-20 w-full bg-stone-100 flex items-center justify-center overflow-hidden relative">
        {isPdfUrl(url) ? (
          <div className="flex flex-col items-center gap-0.5 text-stone-700 blur-[4px] group-hover:blur-none transition-all duration-200">
            <FileText size={20} className="text-[#930303]" />
            <span className="text-[9px] font-bold">PDF</span>
          </div>
        ) : (
          <img
            src={url}
            alt={label}
            className="w-full h-full object-cover blur-[6px] scale-105 group-hover:blur-none group-hover:scale-100 transition-all duration-200"
          />
        )}
        {/* Default protected overlay (fades away on hover so clear photo shows) */}
        <span className="pointer-events-none absolute inset-0 bg-stone-900/20 group-hover:opacity-0 transition-opacity duration-200 flex items-center justify-center">
          <span className="px-2 py-0.5 rounded-full bg-white/90 text-stone-800 text-[9px] font-bold inline-flex items-center gap-1 shadow-xs">
            <Lock size={9} className="text-[#930303]" /> KYC Protected
          </span>
        </span>
        {/* Subtle full-preview badge on hover */}
        <span className="pointer-events-none absolute bottom-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200 px-1.5 py-0.5 rounded bg-black/65 text-white text-[9px] font-semibold inline-flex items-center gap-0.5">
          <ZoomIn size={10} /> Full
        </span>
      </div>
      <div className="px-2 py-1 text-[10px] font-bold text-[#930303] truncate border-t border-stone-100">
        {label}
      </div>
    </button>
  );
};

const formatINR = (val) => `₹${Number(val || 0).toLocaleString('en-IN')}`;
const formatDate = (d) =>
  d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

const STATUS_PILLS = {
  pending_kyc_verification: 'bg-amber-50 text-amber-800 border-amber-200',
  awaiting_first_payment: 'bg-blue-50 text-blue-700 border-blue-200',
  kyc_rejected: 'bg-red-50 text-red-700 border-red-200',
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  matured: 'bg-amber-50 text-amber-800 border-amber-200',
  early_redeemed: 'bg-purple-50 text-purple-800 border-purple-200',
  redeemed: 'bg-stone-100 text-stone-700 border-stone-200',
  cancelled_by_user: 'bg-rose-50 text-rose-700 border-rose-200',
  cancelled_by_admin: 'bg-red-50 text-red-800 border-red-200',
};

const KYC_PILLS = {
  verified: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  submitted: 'bg-blue-50 text-blue-700 border-blue-200',
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  rejected: 'bg-red-50 text-red-700 border-red-200',
};

export const AdminGullak = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') || 'plans';

  const [activeTab, setActiveTab] = useState(initialTab);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({});
  const [notifications, setNotifications] = useState([]);
  const [plans, setPlans] = useState([]);
  const [traces, setTraces] = useState([]);
  const [config, setConfig] = useState(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [kycFilter, setKycFilter] = useState('all');

  // Detail Modal
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [previewDoc, setPreviewDoc] = useState(null);
  const [planLoading, setPlanLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [kycRejectReason, setKycRejectReason] = useState('');
  const [dueDayEdit, setDueDayEdit] = useState(5);
  const [graceEdit, setGraceEdit] = useState(0);
  const [offlineForm, setOfflineForm] = useState({
    paymentMethod: 'bank_transfer',
    transactionId: '',
    markAsOnTime: false,
    note: '',
  });
  const [cancelModal, setCancelModal] = useState({ open: false, reason: '', refundMode: 'Bank Transfer (NEFT)', refundReference: '' });

  // Trace Detail Modal & Branded Delete Popups (Zero browser prompt/confirm)
  const [selectedTrace, setSelectedTrace] = useState(null);
  const [deleteTraceModal, setDeleteTraceModal] = useState({ open: false, plan: null, reason: '' });
  const [permDeleteModal, setPermDeleteModal] = useState({ open: false, trace: null });

  // CMS Config Edit State
  const [cmsDraft, setCmsDraft] = useState(null);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [savingCms, setSavingCms] = useState(false);

  const switchTab = (t) => {
    setActiveTab(t);
    setSearchParams({ tab: t }, { replace: true });
  };

  const loadAll = async () => {
    setLoading(true);
    try {
      const [overviewRes, plansRes, tracesRes] = await Promise.all([
        gullakService.getOverview(),
        gullakService.getPlans({ status: statusFilter, kycStatus: kycFilter, search }),
        gullakService.getTraces(),
      ]);
      setStats(overviewRes?.stats || {});
      setNotifications(overviewRes?.notifications || []);
      if (overviewRes?.config) {
        setConfig(overviewRes.config);
        setCmsDraft((prev) => prev || overviewRes.config);
      }
      setPlans(plansRes?.plans || []);
      setTraces(tracesRes?.traces || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load Shagun Gullak data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [statusFilter, kycFilter]);

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam && ['plans', 'reminders', 'cms', 'traces'].includes(tabParam)) {
      setActiveTab(tabParam);
    } else if (!tabParam) {
      setActiveTab('plans');
    }
    const planIdParam = searchParams.get('plan');
    if (planIdParam) {
      openPlanDetail(planIdParam);
    }
  }, [searchParams]);

  const openPlanDetail = async (id) => {
    setPlanLoading(true);
    try {
      const res = await gullakService.getPlanById(id);
      if (res?.plan) {
        setSelectedPlan(res.plan);
        setDueDayEdit(res.plan.dueDayOfMonth || 5);
        setGraceEdit(res.plan.gracePeriodDays || 0);
        window.dispatchEvent(new CustomEvent('bl-badges-refresh'));
      }
    } catch (err) {
      toast.error('Could not load Gullak details.');
    } finally {
      setPlanLoading(false);
    }
  };

  const handleKycDecision = async (decision) => {
    if (!selectedPlan) return;
    setBusy(true);
    try {
      const res = await gullakService.verifyKyc(selectedPlan._id, {
        decision,
        rejectionReason: decision === 'rejected' ? kycRejectReason : '',
      });
      toast.success(res.message || `KYC marked ${decision}`);
      setSelectedPlan(res.plan);
      loadAll();
      window.dispatchEvent(new CustomEvent('bl-badges-refresh'));
    } catch (err) {
      toast.error(err.response?.data?.message || 'KYC update failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateDueSchedule = async () => {
    if (!selectedPlan) return;
    setBusy(true);
    try {
      const res = await gullakService.updateDueDate(selectedPlan._id, {
        dueDayOfMonth: Number(dueDayEdit),
        gracePeriodDays: Number(graceEdit),
      });
      toast.success('Due date & grace schedule updated.');
      setSelectedPlan(res.plan);
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update schedule.');
    } finally {
      setBusy(false);
    }
  };

  const handleRecordOfflinePayment = async (e) => {
    e.preventDefault();
    if (!selectedPlan) return;
    setBusy(true);
    try {
      const res = await gullakService.recordPayment(selectedPlan._id, offlineForm);
      toast.success(res.message || 'Payment recorded & receipt emailed.');
      setSelectedPlan(res.plan);
      setOfflineForm({ paymentMethod: 'bank_transfer', transactionId: '', markAsOnTime: false, note: '' });
      loadAll();
      window.dispatchEvent(new CustomEvent('bl-badges-refresh'));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to record payment.');
    } finally {
      setBusy(false);
    }
  };

  const handleSendManualReminder = async (planId) => {
    setBusy(true);
    try {
      const res = await gullakService.sendReminder(planId);
      toast.success(res.message || 'Reminder dispatched.');
      if (selectedPlan?._id === planId && res.plan) setSelectedPlan(res.plan);
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to dispatch reminder.');
    } finally {
      setBusy(false);
    }
  };

  const handleRunReminderSweep = async () => {
    setBusy(true);
    try {
      const res = await gullakService.triggerCronSweep(true);
      const s = res.summary || {};
      toast.success(
        `Sweep complete: ${s.plansChecked || 0} plans checked, ${s.remindersTriggered || 0} reminder(s) queued, ${s.maturedCount || 0} matured.`
      );
      loadAll();
    } catch (err) {
      toast.error('Failed to run reminder sweep.');
    } finally {
      setBusy(false);
    }
  };

  const handleAdminCancelPlan = async () => {
    if (!selectedPlan || !cancelModal.reason.trim()) {
      toast.error('Please enter cancellation/discrepancy reason.');
      return;
    }
    setBusy(true);
    try {
      const res = await gullakService.cancelPlan(selectedPlan._id, cancelModal);
      toast.success(res.message || 'Plan cancelled & refund recorded.');
      setCancelModal({ open: false, reason: '', refundMode: 'Bank Transfer (NEFT)', refundReference: '' });
      setSelectedPlan(res.plan);
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Cancellation failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteToTrace = (plan) => {
    setDeleteTraceModal({
      open: true,
      plan,
      reason: '',
    });
  };

  const confirmDeleteToTrace = async (e) => {
    e.preventDefault();
    if (!deleteTraceModal.plan) return;
    const reasonText = deleteTraceModal.reason.trim();
    if (!reasonText) {
      toast.error('Please enter a reason for deletion (this reason will be emailed to the user).');
      return;
    }
    setBusy(true);
    try {
      const res = await gullakService.deletePlan(deleteTraceModal.plan._id, reasonText);
      toast.success(res.message || 'Moved to 60-day trace vault & user notified.');
      if (selectedPlan?._id === deleteTraceModal.plan._id) setSelectedPlan(null);
      setDeleteTraceModal({ open: false, plan: null, reason: '' });
      loadAll();
      window.dispatchEvent(new CustomEvent('bl-badges-refresh'));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed.');
    } finally {
      setBusy(false);
    }
  };

  const confirmPermanentDeleteTrace = async () => {
    if (!permDeleteModal.trace) return;
    setBusy(true);
    try {
      const res = await gullakService.permanentDeleteTrace(permDeleteModal.trace._id);
      toast.success(res.message || 'Trace record permanently deleted.');
      if (selectedTrace?._id === permDeleteModal.trace._id) {
        setSelectedTrace(null);
      }
      setPermDeleteModal({ open: false, trace: null });
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Permanent deletion failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleBannerUpload = async (file, targetField) => {
    if (!file) return;
    setUploadingBanner(true);
    try {
      const res = await uploadService.uploadImage(file, 'bl-jewels/gullak-banners');
      if (res?.url) {
        setCmsDraft((prev) => ({ ...prev, [targetField]: res.url }));
        toast.success('Banner image uploaded!');
      }
    } catch (err) {
      toast.error('Banner upload failed.');
    } finally {
      setUploadingBanner(false);
    }
  };

  const handleSaveCms = async (e) => {
    e.preventDefault();
    if (!cmsDraft) return;
    setSavingCms(true);
    try {
      const res = await gullakService.updateConfig(cmsDraft);
      setConfig(res.config);
      setCmsDraft(res.config);
      toast.success(res.message || 'Shagun Gullak rules & banner saved!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save configuration.');
    } finally {
      setSavingCms(false);
    }
  };

  const printAdminReceipt = (plan, inst) => {
    const win = window.open('', '_blank', 'width=920,height=780');
    if (!win) {
      toast.error('Please allow popups to print receipt.');
      return;
    }
    const origin = window.location.origin;
    const logoUrl = `${origin}/images/bl-jewels-logo.png`;
    const bisUrl = `${origin}/images/bis-bureau-of-indian-standards.png`;
    const cdnLogo =
      'https://res.cloudinary.com/uuhuaten/image/upload/v1794913445/bl-jewels/branding/bl-jewels-official-logo-mwkl4c0d-fzya.png';
    const dueDate = inst.dueDate ? formatDate(inst.dueDate) : '—';
    const paidDate = inst.paidAt ? new Date(inst.paidAt).toLocaleString('en-IN') : '—';
    const maturityDate = plan.maturityDate ? formatDate(plan.maturityDate) : '—';
    const statusText = inst.isLate ? 'Paid (Late)' : 'Paid On Time';
    const statusBg = inst.isLate ? '#fffbeb' : '#ecfdf5';
    const statusColor = inst.isLate ? '#b45309' : '#047857';
    const statusBorder = inst.isLate ? '#fde68a' : '#a7f3d0';

    const html = `
      <!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>BL Jewels — Shagun Gullak Receipt (${plan.gullakId} • M${inst.monthNumber})</title>
          <link rel="preconnect" href="https://fonts.googleapis.com" />
          <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
          <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
          <style>
            @page { size: A4 portrait; margin: 10mm; }
            * { box-sizing: border-box; }
            body {
              font-family: 'DM Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
              font-variant-numeric: tabular-nums lining-nums;
              padding: 24px 16px 36px;
              margin: 0;
              color: #1c1410;
              background: #f5f0e8;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
            .box {
              background: #ffffff;
              border: 1.5px solid #dfcfb9;
              border-radius: 18px;
              max-width: 760px;
              margin: 0 auto;
              overflow: hidden;
              box-shadow: 0 18px 48px rgba(28, 20, 16, 0.08);
            }
            .inner { padding: 26px 32px 24px; }
            .top {
              display: flex;
              justify-content: space-between;
              align-items: center;
              gap: 16px;
              border-bottom: 1.5px solid #eadecf;
              padding-bottom: 18px;
              margin-bottom: 20px;
            }
            .logo { height: 46px; width: auto; max-width: 210px; object-fit: contain; display: block; }
            .tag { font-size: 10.5px; color: #9c7d46; text-transform: uppercase; letter-spacing: 1.8px; font-weight: 700; margin-top: 6px; }
            .badge {
              display: inline-block;
              padding: 4px 12px;
              background: ${statusBg};
              color: ${statusColor};
              border: 1px solid ${statusBorder};
              border-radius: 999px;
              font-size: 10px;
              font-weight: 800;
              letter-spacing: 0.6px;
              text-transform: uppercase;
              margin-bottom: 4px;
            }
            .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 20px; }
            .card { background: #faf7f2; border: 1px solid #eadecf; border-radius: 12px; padding: 13px 16px; font-size: 12px; line-height: 1.65; }
            .card-title { font-size: 10px; text-transform: uppercase; letter-spacing: 1.3px; color: #930303; font-weight: 800; margin-bottom: 6px; border-bottom: 1px solid #eadecf; padding-bottom: 4px; }
            table { width: 100%; border-collapse: collapse; font-size: 12.5px; border: 1px solid #eadecf; border-radius: 10px; overflow: hidden; }
            th { background: #930303; color: #ffffff; text-align: left; padding: 10px 14px; font-size: 10.5px; letter-spacing: 0.9px; text-transform: uppercase; }
            td { padding: 12px 14px; border-bottom: 1px solid #f1eae0; vertical-align: top; }
            .amount { text-align: right; font-weight: 800; color: #930303; font-size: 16px; white-space: nowrap; }
            .summary-strip {
              margin-top: 16px;
              padding: 14px 18px;
              background: linear-gradient(135deg, #faf7f2 0%, #fffdf9 100%);
              border: 1px solid #dfcfb9;
              border-radius: 12px;
              display: grid;
              grid-template-columns: repeat(3, 1fr);
              gap: 12px;
            }
            .stat-label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.8px; color: #78716c; font-weight: 700; }
            .stat-val { font-size: 15px; font-weight: 800; color: #1c1410; margin-top: 2px; }
            .footer {
              margin-top: 20px;
              padding-top: 16px;
              border-top: 1px dashed #d6c8b5;
              font-size: 11px;
              color: #57534e;
              display: flex;
              align-items: center;
              justify-content: space-between;
              gap: 14px;
              line-height: 1.5;
            }
            .bis { display: flex; align-items: center; gap: 10px; }
            .bis img { height: 30px; width: auto; object-fit: contain; }
            .actions { text-align: center; margin-top: 18px; display: flex; justify-content: center; gap: 10px; }
            .btn { background: #930303; color: #fff; border: none; padding: 10px 22px; border-radius: 10px; font-weight: 700; font-size: 12px; cursor: pointer; }
            .btn-sec { background: #fff; color: #44403c; border: 1px solid #d6d3d1; padding: 10px 18px; border-radius: 10px; font-weight: 600; font-size: 12px; cursor: pointer; }
            @media print {
              body { padding: 0; background: #ffffff; }
              .box { box-shadow: none; }
              .actions { display: none !important; }
            }
          </style>
        </head>
        <body>
          <div class="box">
            <div class="inner">
              <div class="top">
                <div>
                  <img src="${logoUrl}" onerror="this.onerror=null;this.src='${cdnLogo}';" alt="BL Jewels" class="logo" />
                  <div class="tag">Shagun Gullak (10+1) &bull; Official Installment Receipt</div>
                </div>
                <div style="text-align:right;font-size:12px;line-height:1.65;">
                  <div><span class="badge">${statusText}</span></div>
                  <div><strong>Receipt No:</strong> ${inst.receiptNumber || 'SGR-VERIFIED'}</div>
                  <div><strong>Gullak ID:</strong> <span style="color:#930303;font-weight:800;">${plan.gullakId}</span></div>
                </div>
              </div>

              <div class="grid">
                <div class="card">
                  <div class="card-title">Subscriber &amp; Nominee</div>
                  <div><strong>${plan.subscriberDetails?.fullName || 'Valued Patron'}</strong></div>
                  <div>Mobile: ${plan.subscriberDetails?.phone || '—'}</div>
                  <div>Email: ${plan.subscriberDetails?.email || '—'}</div>
                  <div>Nominee: <strong>${plan.nomineeDetails?.name || '—'} (${plan.nomineeDetails?.relationship || '—'})</strong></div>
                </div>
                <div class="card">
                  <div class="card-title">Payment &amp; Plan Metadata</div>
                  <div><strong>Paid Timestamp:</strong> ${paidDate}</div>
                  <div><strong>Installment Due:</strong> ${dueDate}</div>
                  <div><strong>Payment Mode:</strong> <span style="text-transform:uppercase;">${inst.paymentMethod}</span> (${inst.paidBy || 'self'})</div>
                  <div><strong>Transaction Ref:</strong> <span>${inst.transactionId || inst.razorpayPaymentId || 'VERIFIED'}</span></div>
                </div>
              </div>

              <table>
                <thead>
                  <tr>
                    <th>Installment Description</th>
                    <th>Schedule</th>
                    <th>Status</th>
                    <th style="text-align:right;">Amount Paid</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>
                      <strong>Shagun Gullak 10+1 Monthly Installment (#${inst.monthNumber} of ${plan.tenureMonths})</strong><br/>
                      <span style="font-size:11px;color:#78716c;">Advance purchase credit towards BIS 916 gold, diamond &amp; gemstone jewellery.</span>
                    </td>
                    <td>Month ${inst.monthNumber}/${plan.tenureMonths}</td>
                    <td>${inst.isLate ? 'Late Paid' : 'On Time'}</td>
                    <td class="amount">${formatINR(inst.amountPaid)}</td>
                  </tr>
                </tbody>
              </table>

              <div class="summary-strip">
                <div>
                  <div class="stat-label">Installments Paid</div>
                  <div class="stat-val">${plan.paidCount || inst.monthNumber} / ${plan.tenureMonths}</div>
                </div>
                <div>
                  <div class="stat-label">Total Principal Deposited</div>
                  <div class="stat-val" style="color:#930303;">${formatINR(plan.totalPrincipalPaid)}</div>
                </div>
                <div style="text-align:right;">
                  <div class="stat-label">Plan Maturity Date</div>
                  <div class="stat-val">${maturityDate}</div>
                </div>
              </div>

              <div class="footer">
                <div class="bis">
                  <img src="${bisUrl}" onerror="this.style.display='none'" alt="BIS Hallmark" />
                  <span>
                    <strong style="color:#1c1410;">100% Certified BIS 916 Hallmark Purity Guarantee</strong><br/>
                    Official Shagun Gullak Installment Receipt issued by BL Jewels.
                  </span>
                </div>
                <div style="text-align:right;">
                  <strong style="color:#930303;">BL Jewels Atelier</strong><br/>
                  Suresh Mall, Civil Lines, Agra 282002
                </div>
              </div>
            </div>
          </div>

          <div class="actions">
            <button class="btn" onclick="window.print()">Print / Save as PDF</button>
            <button class="btn-sec" onclick="window.close()">Close</button>
          </div>

          <script>
            window.addEventListener('load', () => {
              const imgs = Array.from(document.images || []);
              const waitImgs = Promise.all(
                imgs.map((img) =>
                  img.complete
                    ? Promise.resolve()
                    : new Promise((res) => {
                        img.onload = res;
                        img.onerror = res;
                      })
                )
              );
              Promise.race([waitImgs, new Promise((r) => setTimeout(r, 1200))]).then(() => {
                setTimeout(() => window.print(), 180);
              });
            });
          </script>
        </body>
      </html>
    `;
    win.document.write(html);
    win.document.close();
  };

  const filteredPlans = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return plans;
    return plans.filter(
      (p) =>
        p.gullakId?.toLowerCase().includes(q) ||
        p.subscriberDetails?.fullName?.toLowerCase().includes(q) ||
        p.subscriberDetails?.phone?.includes(q) ||
        p.subscriberDetails?.email?.toLowerCase().includes(q)
    );
  }, [plans, search]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-stone-200 rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[#FAF0ED] text-[#930303] border border-[#930303]/15 flex items-center justify-center shrink-0">
            <GullakIcon size={26} />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#930303]">
              BL Jewels &bull; 10+1 Jewellery Savings Engine
            </p>
            <h1 className="text-xl sm:text-2xl font-bold text-stone-900 mt-0.5">
              Shagun Gullak Management
            </h1>
            <p className="text-xs text-stone-500 mt-1">
              Manage 10+1 subscriptions, KYC ID proofs, 5-day (3x/day) payment reminders, CMS banner &amp; 60-day trace logs.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRunReminderSweep}
            disabled={busy}
            className="px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Bell size={14} />
            <span>Run Reminder Sweep Now</span>
          </button>
          <button
            type="button"
            onClick={() => {
              gullakService.markAllViewed().then(() => {
                window.dispatchEvent(new CustomEvent('bl-badges-refresh'));
                loadAll();
              });
            }}
            className="px-3.5 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-xl text-xs font-semibold cursor-pointer"
          >
            ✓ Mark Viewed
          </button>
          <button
            type="button"
            onClick={loadAll}
            disabled={loading}
            className="px-3.5 py-2 bg-white border border-stone-200 hover:border-[#930303]/40 text-stone-700 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin text-[#930303]' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* KPI Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="bg-white p-4 rounded-2xl border border-stone-200">
          <p className="text-[11px] font-medium text-stone-500">Active Gullaks</p>
          <p className="text-2xl font-bold text-stone-900 mt-1">{stats.totalActive || 0}</p>
          <p className="text-[10px] text-emerald-600 mt-0.5">{stats.totalPlans || 0} total enrolled</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-stone-200">
          <p className="text-[11px] font-medium text-stone-500">Total Deposited</p>
          <p className="text-2xl font-bold text-[#930303] mt-1">{formatINR(stats.totalCollected)}</p>
          <p className="text-[10px] text-stone-400 mt-0.5">Principal across all plans</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-stone-200">
          <p className="text-[11px] font-medium text-stone-500">Pending KYC Proofs</p>
          <p className="text-2xl font-bold text-blue-700 mt-1">{stats.pendingKyc || 0}</p>
          <p className="text-[10px] text-stone-400 mt-0.5">30-day compliance window</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-stone-200">
          <p className="text-[11px] font-medium text-stone-500">Due Within 5 Days</p>
          <p className="text-2xl font-bold text-amber-700 mt-1">{stats.dueSoonCount || 0}</p>
          <p className="text-[10px] text-stone-400 mt-0.5">3x/day email reminder active</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-stone-200">
          <p className="text-[11px] font-medium text-stone-500">60-Day Deleted Traces</p>
          <p className="text-2xl font-bold text-stone-700 mt-1">{stats.traceCount || 0}</p>
          <p className="text-[10px] text-stone-400 mt-0.5">Auto-purges after 60 days</p>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-2 bg-white p-2 rounded-2xl border border-stone-200">
        {[
          { id: 'plans', label: `Subscriptions (${plans.length})`, icon: GullakIcon },
          { id: 'reminders', label: `Payment Reminders & Bell (${notifications.length})`, icon: Bell },
          { id: 'cms', label: 'Banner, Calculator & Rules CMS', icon: Settings },
          { id: 'traces', label: `60-Day Trace Vault (${traces.length})`, icon: History },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => switchTab(id)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
              activeTab === id
                ? 'bg-[#930303] text-white shadow-xs'
                : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            <Icon size={15} />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: SUBSCRIPTIONS LIST */}
      {activeTab === 'plans' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-stone-200 flex flex-col md:flex-row items-center justify-between gap-3">
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search Gullak ID, name, mobile, email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs focus:outline-none focus:border-[#930303]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-medium text-stone-700"
              >
                <option value="all">All Statuses</option>
                <option value="pending_kyc_verification">Pending KYC (24–48h Review)</option>
                <option value="awaiting_first_payment">KYC Verified (Awaiting 1st Pay)</option>
                <option value="kyc_rejected">KYC Rejected</option>
                <option value="active">Active</option>
                <option value="matured">Matured</option>
                <option value="early_redeemed">Early Redeemed</option>
                <option value="cancelled_by_user">User Cancelled</option>
                <option value="cancelled_by_admin">Admin Cancelled</option>
              </select>

              <select
                value={kycFilter}
                onChange={(e) => setKycFilter(e.target.value)}
                className="px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-medium text-stone-700"
              >
                <option value="all">All KYC States</option>
                <option value="submitted">Submitted (Needs Review)</option>
                <option value="pending">Pending Proof</option>
                <option value="verified">Verified</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden">
            {loading ? (
              <div className="p-12 text-center text-xs text-stone-500">Loading Shagun Gullak subscriptions...</div>
            ) : filteredPlans.length === 0 ? (
              <div className="p-12 text-center text-xs text-stone-500">
                No Shagun Gullak subscriptions match your filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF7F2] text-stone-600 font-semibold uppercase tracking-wider text-[10px] border-b border-stone-200">
                    <tr>
                      <th className="py-3.5 px-4">Gullak ID &amp; Start</th>
                      <th className="py-3.5 px-4">Subscriber &amp; Nominee</th>
                      <th className="py-3.5 px-4">Monthly / Deposited</th>
                      <th className="py-3.5 px-4">Progress &amp; Bonus</th>
                      <th className="py-3.5 px-4">KYC Status</th>
                      <th className="py-3.5 px-4">Next Due</th>
                      <th className="py-3.5 px-4">Plan Status</th>
                      <th className="py-3.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {filteredPlans.map((plan) => {
                      const nextInst = plan.installments?.find(
                        (i) => i.status !== 'paid' && i.status !== 'late_paid'
                      );
                      return (
                        <tr key={plan._id} className="hover:bg-stone-50/70 transition-colors">
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono font-bold text-[#930303] text-[11px]">
                                {plan.gullakId}
                              </span>
                              {plan.adminViewed === false && (
                                <span className="px-1.5 py-0.5 text-[9px] font-black rounded bg-red-600 text-white">
                                  NEW
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-stone-400 mt-0.5">
                              Started {formatDate(plan.startDate)} &bull; Pay Day: {plan.dueDayOfMonth}th
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-stone-900">{plan.subscriberDetails?.fullName}</div>
                            <div className="text-[10px] text-stone-500">{plan.subscriberDetails?.phone}</div>
                            <div className="text-[10px] text-stone-400">
                              Nominee: {plan.nomineeDetails?.name} ({plan.nomineeDetails?.relationship})
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-bold text-stone-900">{formatINR(plan.monthlyAmount)}/mo</div>
                            <div className="text-[10px] text-emerald-700 font-medium">
                              Paid: {formatINR(plan.totalPrincipalPaid)}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-stone-800">
                              {plan.paidCount}/{plan.tenureMonths} paid
                              {plan.lateCount > 0 && (
                                <span className="ml-1 text-amber-700">({plan.lateCount} late)</span>
                              )}
                            </div>
                            <div className="text-[10px] text-stone-500">
                              Eligible Bonus: {plan.eligibleDiscountPercent}% ({formatINR(plan.projectedBonusAmount)})
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase border ${
                                KYC_PILLS[plan.subscriberDetails?.kycStatus] || KYC_PILLS.pending
                              }`}
                            >
                              {plan.subscriberDetails?.kycStatus || 'pending'}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            {nextInst ? (
                              <div>
                                <div className="font-semibold text-stone-800">M{nextInst.monthNumber}: {formatDate(nextInst.dueDate)}</div>
                                <div className="text-[10px] text-stone-400 capitalize">{nextInst.status}</div>
                              </div>
                            ) : (
                              <span className="text-emerald-700 font-medium">All Paid</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase border ${
                                STATUS_PILLS[plan.status] || 'bg-stone-100 text-stone-700'
                              }`}
                            >
                              {plan.status.replaceAll('_', ' ')}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openPlanDetail(plan._id)}
                                className="px-3 py-1.5 bg-[#930303] hover:bg-[#7A0303] text-white rounded-lg font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Eye size={13} />
                                <span>Manage</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteToTrace(plan)}
                                title="Delete & Archive to 60-Day Trace"
                                className="p-1.5 text-stone-400 hover:text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: PAYMENT REMINDERS & BELL ALERTS */}
      {activeTab === 'reminders' && (
        <div className="bg-white rounded-2xl border border-stone-200 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-4">
            <div>
              <h2 className="text-base font-bold text-stone-900">
                Active Payment Reminders (5 Days Before Due &bull; 3x Daily Email) &amp; KYC Alerts
              </h2>
              <p className="text-xs text-stone-500 mt-0.5">
                Automated email notifications fire at 09:00 AM, 02:00 PM &amp; 07:00 PM IST for dues within {config?.reminderDaysBefore || 5} days.
              </p>
            </div>
            <button
              type="button"
              onClick={handleRunReminderSweep}
              disabled={busy}
              className="px-4 py-2 bg-[#930303] hover:bg-[#7A0303] text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Send size={13} />
              <span>Dispatch Due Sweep Now</span>
            </button>
          </div>

          {notifications.length === 0 ? (
            <div className="py-12 text-center text-xs text-stone-500">
              All active Shagun Gullak subscribers are up to date with no pending reminders or missing KYC.
            </div>
          ) : (
            <div className="divide-y divide-stone-100">
              {notifications.map((n) => (
                <div key={n.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-xs text-[#930303]">{n.gullakId}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          n.type === 'overdue'
                            ? 'bg-red-100 text-red-800'
                            : n.type === 'due_soon'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-blue-100 text-blue-800'
                        }`}
                      >
                        {n.type.replaceAll('_', ' ')}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-stone-900 mt-1">
                      {n.subscriberName} &bull; {n.phone} &bull; {n.email}
                    </p>
                    <p className="text-xs text-stone-600 mt-0.5">{n.message}</p>
                    {n.lastReminderAt && (
                      <p className="text-[10px] text-stone-400 mt-0.5">
                        Last reminder sent: {new Date(n.lastReminderAt).toLocaleString('en-IN')}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openPlanDetail(n.planId)}
                      className="px-3 py-1.5 border border-stone-200 rounded-lg text-xs font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
                    >
                      Open Plan
                    </button>
                    {n.type !== 'kyc_review' && n.type !== 'kyc_missing' && (
                      <button
                        type="button"
                        onClick={() => handleSendManualReminder(n.planId)}
                        disabled={busy}
                        className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Send size={12} />
                        <span>Send Reminder Email</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: BANNER, CALCULATOR & RULES CMS */}
      {activeTab === 'cms' && cmsDraft && (
        <form onSubmit={handleSaveCms} className="bg-white rounded-2xl border border-stone-200 p-5 sm:p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-4">
            <div>
              <h2 className="text-base font-bold text-stone-900">Shagun Gullak Banner, EMI Calculator &amp; Rules CMS</h2>
              <p className="text-xs text-stone-500 mt-0.5">
                Configure dynamic plan limits (no hardcoded amounts), pay dates, reminder slots &amp; storefront hero banners.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(cmsDraft.isActive)}
                onChange={(e) => setCmsDraft({ ...cmsDraft, isActive: e.target.checked })}
                className="accent-[#930303] w-4 h-4"
              />
              <span>Accepting New Enrollments</span>
            </label>
          </div>

          <div className="p-3.5 rounded-xl bg-amber-50/75 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <label className="inline-flex items-center gap-2 font-semibold text-stone-800 cursor-pointer">
              <input
                type="checkbox"
                checked={cmsDraft.heroBannerImageOnly !== false}
                onChange={(e) => setCmsDraft({ ...cmsDraft, heroBannerImageOnly: e.target.checked })}
                className="accent-[#930303] w-4 h-4"
              />
              <span>Show Banner Image Only (Full 100% Clarity • No Text Overlay on Banner)</span>
            </label>
            <span className="text-[11px] text-amber-900">
              When checked and a banner image is uploaded, only the clear image is displayed without title/subtitle text over it.
            </span>
          </div>

          {/* Hero Banner Upload */}
          <div className="grid md:grid-cols-2 gap-5">
            <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-stone-200 space-y-3">
              <label className="block text-xs font-bold text-stone-800">Desktop Hero Banner Image</label>
              {cmsDraft.heroBannerImage && (
                <img
                  src={cmsDraft.heroBannerImage}
                  alt="Hero Banner"
                  className="w-full h-36 object-cover rounded-xl border border-stone-200"
                />
              )}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="https://... or upload image"
                  value={cmsDraft.heroBannerImage || ''}
                  onChange={(e) => setCmsDraft({ ...cmsDraft, heroBannerImage: e.target.value })}
                  className="flex-1 px-3 py-2 bg-white border border-stone-200 rounded-xl text-xs"
                />
                <label className="px-3 py-2 bg-[#930303] text-white rounded-xl text-xs font-semibold cursor-pointer flex items-center gap-1.5">
                  <Upload size={13} />
                  <span>{uploadingBanner ? '...' : 'Upload'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleBannerUpload(e.target.files?.[0], 'heroBannerImage')}
                  />
                </label>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-stone-200 space-y-3">
              <label className="block text-xs font-bold text-stone-800">Mobile Hero Banner Image (Optional)</label>
              {cmsDraft.heroMobileBannerImage && (
                <img
                  src={cmsDraft.heroMobileBannerImage}
                  alt="Mobile Hero Banner"
                  className="w-full h-36 object-cover rounded-xl border border-stone-200"
                />
              )}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="https://... or upload mobile banner"
                  value={cmsDraft.heroMobileBannerImage || ''}
                  onChange={(e) => setCmsDraft({ ...cmsDraft, heroMobileBannerImage: e.target.value })}
                  className="flex-1 px-3 py-2 bg-white border border-stone-200 rounded-xl text-xs"
                />
                <label className="px-3 py-2 bg-stone-800 text-white rounded-xl text-xs font-semibold cursor-pointer flex items-center gap-1.5">
                  <Upload size={13} />
                  <span>Upload</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleBannerUpload(e.target.files?.[0], 'heroMobileBannerImage')}
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Copy & CTA */}
          <div className="grid md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Hero Badge</label>
              <input
                type="text"
                value={cmsDraft.heroBadgeText || ''}
                onChange={(e) => setCmsDraft({ ...cmsDraft, heroBadgeText: e.target.value })}
                className="w-full px-3 py-2 border border-stone-200 rounded-xl text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Hero Title</label>
              <input
                type="text"
                value={cmsDraft.heroTitle || ''}
                onChange={(e) => setCmsDraft({ ...cmsDraft, heroTitle: e.target.value })}
                className="w-full px-3 py-2 border border-stone-200 rounded-xl text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">CTA Button Text</label>
              <input
                type="text"
                value={cmsDraft.ctaText || ''}
                onChange={(e) => setCmsDraft({ ...cmsDraft, ctaText: e.target.value })}
                className="w-full px-3 py-2 border border-stone-200 rounded-xl text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Hero Subtitle</label>
            <textarea
              rows={2}
              value={cmsDraft.heroSubtitle || ''}
              onChange={(e) => setCmsDraft({ ...cmsDraft, heroSubtitle: e.target.value })}
              className="w-full px-3 py-2 border border-stone-200 rounded-xl text-xs"
            />
          </div>

          {/* Calculator & Financial Limits */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Min Monthly Amount (₹)</label>
              <input
                type="number"
                value={cmsDraft.minInstallmentAmount ?? 1000}
                onChange={(e) => setCmsDraft({ ...cmsDraft, minInstallmentAmount: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-stone-200 rounded-xl text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Step Multiple (₹)</label>
              <input
                type="number"
                value={cmsDraft.installmentStep ?? 100}
                onChange={(e) => setCmsDraft({ ...cmsDraft, installmentStep: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-stone-200 rounded-xl text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Max Monthly Amount (₹)</label>
              <input
                type="number"
                value={cmsDraft.maxInstallmentAmount ?? 500000}
                onChange={(e) => setCmsDraft({ ...cmsDraft, maxInstallmentAmount: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-stone-200 rounded-xl text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Calculator Default (₹)</label>
              <input
                type="number"
                value={cmsDraft.defaultCalculatorAmount ?? 5000}
                onChange={(e) => setCmsDraft({ ...cmsDraft, defaultCalculatorAmount: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-stone-200 rounded-xl text-xs"
              />
            </div>
          </div>

          {/* Rules & Reminder Settings */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Reminder Days Before Due</label>
              <input
                type="number"
                value={cmsDraft.reminderDaysBefore ?? 5}
                onChange={(e) => setCmsDraft({ ...cmsDraft, reminderDaysBefore: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-stone-200 rounded-xl text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Grace Period (Days)</label>
              <input
                type="number"
                value={cmsDraft.gracePeriodDays ?? 0}
                onChange={(e) => setCmsDraft({ ...cmsDraft, gracePeriodDays: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-stone-200 rounded-xl text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Max Late Payments Allowed</label>
              <input
                type="number"
                value={cmsDraft.maxLatePaymentsAllowed ?? 2}
                onChange={(e) => setCmsDraft({ ...cmsDraft, maxLatePaymentsAllowed: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-stone-200 rounded-xl text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Voucher Validity (Months)</label>
              <input
                type="number"
                value={cmsDraft.voucherValidityMonths ?? 7}
                onChange={(e) => setCmsDraft({ ...cmsDraft, voucherValidityMonths: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-stone-200 rounded-xl text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">1st Inst Extra Discount (%)</label>
              <input
                type="number"
                value={cmsDraft.firstInstallmentDiscountPercent ?? 0}
                onChange={(e) => setCmsDraft({ ...cmsDraft, firstInstallmentDiscountPercent: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-stone-200 rounded-xl text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={savingCms}
              className="px-6 py-2.5 bg-[#930303] hover:bg-[#7A0303] text-white rounded-xl text-xs font-bold cursor-pointer shadow-sm"
            >
              {savingCms ? 'Saving Settings...' : 'Save Shagun Gullak CMS & Rules'}
            </button>
          </div>
        </form>
      )}

      {/* TAB 4: 60-DAY DELETED TRACE VAULT */}
      {activeTab === 'traces' && (
        <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden">
          <div className="p-5 border-b border-stone-200 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-stone-900">60-Day Deletion Trace Vault</h2>
              <p className="text-xs text-stone-500 mt-0.5">
                Deleted users and Gullak subscriptions are completely wiped from live tables and preserved here for 60 days before permanent auto-purge.
              </p>
            </div>
          </div>
          {traces.length === 0 ? (
            <div className="p-12 text-center text-xs text-stone-500">No deleted user or Gullak trace records in the last 60 days.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF7F2] text-stone-600 font-semibold uppercase tracking-wider text-[10px] border-b border-stone-200">
                  <tr>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Identifier / Gullak ID</th>
                    <th className="py-3 px-4">Summary &amp; Reason</th>
                    <th className="py-3 px-4">Deleted By / Date</th>
                    <th className="py-3 px-4">Auto-Purge Countdown</th>
                    <th className="py-3 px-4 text-right">Snapshot</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {traces.map((tr) => {
                    const daysLeft = Math.max(
                      0,
                      Math.ceil((new Date(tr.purgeAt).getTime() - Date.now()) / (24 * 60 * 60 * 1000))
                    );
                    return (
                      <tr key={tr._id} className="hover:bg-stone-50/70">
                        <td className="py-3 px-4 uppercase font-bold text-[10px] text-[#930303]">
                          {tr.entityType.replaceAll('_', ' ')}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-stone-900">{tr.displayName}</div>
                          <div className="font-mono text-[11px] text-stone-500">{tr.identifier}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-stone-800">{tr.summary}</div>
                          <div className="text-[10px] text-stone-400">Reason: {tr.deleteReason}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-stone-800">{tr.deletedByAdminName}</div>
                          <div className="text-[10px] text-stone-400">{formatDate(tr.deletedAt)}</div>
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-semibold text-[10px]">
                            {daysLeft} day(s) remaining
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedTrace(tr)}
                              className="px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Eye size={12} /> View Trace
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setPermDeleteModal({ open: true, trace: tr })}
                              title="Permanently Delete Trace"
                              className="px-2.5 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 size={12} /> Permanent Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* PLAN MANAGEMENT MODAL */}
      {selectedPlan &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs overflow-y-auto">
            <div className="bg-white rounded-2xl max-w-4xl w-full p-5 sm:p-6 max-h-[92vh] overflow-y-auto space-y-5 shadow-2xl border border-stone-200 my-auto">
              {/* Top Header */}
              <div className="flex items-start justify-between border-b border-stone-200 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-base text-[#930303]">{selectedPlan.gullakId}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${STATUS_PILLS[selectedPlan.status]}`}>
                      {selectedPlan.status.replaceAll('_', ' ')}
                    </span>
                  </div>
                  <p className="text-xs text-stone-500 mt-1">
                    {formatINR(selectedPlan.monthlyAmount)}/month &bull; {selectedPlan.paidCount}/{selectedPlan.tenureMonths} Paid &bull; Total Deposited: <strong>{formatINR(selectedPlan.totalPrincipalPaid)}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPlan(null)}
                  className="p-1.5 rounded-lg text-stone-400 hover:text-stone-800 hover:bg-stone-100 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              {planLoading ? (
                <div className="py-10 text-center text-xs text-stone-500">Refreshing plan details...</div>
              ) : (
                <>
                  {/* Locked Subscriber, Nominee & KYC Proof */}
                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl bg-[#FAF7F2] border border-stone-200 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-stone-900 flex items-center gap-1.5">
                          <Lock size={13} className="text-[#930303]" />
                          Subscriber Details (Locked for User)
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${KYC_PILLS[selectedPlan.subscriberDetails?.kycStatus]}`}>
                          KYC: {selectedPlan.subscriberDetails?.kycStatus}
                        </span>
                      </div>
                      <p><strong>Name:</strong> {selectedPlan.subscriberDetails?.fullName}</p>
                      <p><strong>Phone:</strong> {selectedPlan.subscriberDetails?.phone} &bull; <strong>Email:</strong> {selectedPlan.subscriberDetails?.email}</p>
                      <p><strong>DOB:</strong> {formatDate(selectedPlan.subscriberDetails?.dob)} (18+ &amp; Resident Indian)</p>
                      <p>
                        <strong>Aadhaar No.:</strong>{' '}
                        <span className="font-mono">{selectedPlan.subscriberDetails?.aadhaarNumber || selectedPlan.subscriberDetails?.idProofNumber || 'Not submitted'}</span>
                        {' '}&bull;{' '}
                        <strong>PAN No.:</strong>{' '}
                        <span className="font-mono">{selectedPlan.subscriberDetails?.panNumber || 'Not submitted'}</span>
                      </p>
                      {selectedPlan.subscriberDetails?.address?.addressLine && (
                        <p>
                          <strong>Address:</strong> {selectedPlan.subscriberDetails.address.addressLine}, {selectedPlan.subscriberDetails.address.city}, {selectedPlan.subscriberDetails.address.state} — <strong>{selectedPlan.subscriberDetails.address.pincode}</strong>
                        </p>
                      )}

                      <div className="grid grid-cols-3 gap-2 pt-1.5">
                        <KycDocThumb
                          label="Aadhaar Front"
                          url={selectedPlan.subscriberDetails?.aadhaarFrontUrl}
                          onPreview={setPreviewDoc}
                        />
                        <KycDocThumb
                          label="Aadhaar Back"
                          url={selectedPlan.subscriberDetails?.aadhaarBackUrl}
                          onPreview={setPreviewDoc}
                        />
                        <KycDocThumb
                          label="PAN Card"
                          url={selectedPlan.subscriberDetails?.panCardUrl}
                          onPreview={setPreviewDoc}
                        />
                        {!selectedPlan.subscriberDetails?.aadhaarFrontUrl && selectedPlan.subscriberDetails?.idProofUrl && (
                          <KycDocThumb
                            label="Uploaded ID"
                            url={selectedPlan.subscriberDetails.idProofUrl}
                            onPreview={setPreviewDoc}
                          />
                        )}
                      </div>

                      {selectedPlan.subscriberDetails?.kycStatus !== 'verified' && (
                        <div className="pt-2 border-t border-stone-200 space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleKycDecision('verified')}
                              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                            >
                              <CheckCircle2 size={13} />{' '}
                              {selectedPlan.paidCount === 0
                                ? 'Verify KYC & Send Payment Email'
                                : 'Verify KYC'}
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleKycDecision('rejected')}
                              className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                            >
                              <XCircle size={13} /> Reject KYC
                            </button>
                          </div>
                          <input
                            type="text"
                            placeholder="Rejection reason (if rejecting)..."
                            value={kycRejectReason}
                            onChange={(e) => setKycRejectReason(e.target.value)}
                            className="w-full px-2.5 py-1.5 bg-white border border-stone-200 rounded-lg text-[11px]"
                          />
                        </div>
                      )}
                    </div>

                    <div className="space-y-4">
                      <div className="p-4 rounded-xl bg-[#FAF7F2] border border-stone-200 space-y-1.5 text-xs">
                        <div className="font-bold text-stone-900 flex items-center gap-1.5">
                          <Lock size={13} className="text-[#930303]" />
                          Nominee Details &amp; KYC (Locked for Succession)
                        </div>
                        <p><strong>Nominee Name:</strong> {selectedPlan.nomineeDetails?.name} &bull; <strong>Relation:</strong> {selectedPlan.nomineeDetails?.relationship}</p>
                        <p>
                          <strong>Contact:</strong> {selectedPlan.nomineeDetails?.phone}
                          {selectedPlan.nomineeDetails?.email && ` • ${selectedPlan.nomineeDetails.email}`}
                        </p>
                        <p>
                          <strong>Nominee Aadhaar:</strong>{' '}
                          <span className="font-mono">{selectedPlan.nomineeDetails?.aadhaarNumber || selectedPlan.nomineeDetails?.idNumber || 'Not submitted'}</span>
                          {' '}&bull;{' '}
                          <strong>PAN:</strong>{' '}
                          <span className="font-mono">{selectedPlan.nomineeDetails?.panNumber || 'Not submitted'}</span>
                        </p>
                        {selectedPlan.nomineeDetails?.address?.addressLine && (
                          <p>
                            <strong>Address:</strong> {selectedPlan.nomineeDetails.address.addressLine}, {selectedPlan.nomineeDetails.address.city}, {selectedPlan.nomineeDetails.address.state} — <strong>{selectedPlan.nomineeDetails.address.pincode}</strong>
                          </p>
                        )}
                        <div className="grid grid-cols-3 gap-2 pt-1.5">
                          <KycDocThumb
                            label="Nominee Aadhaar Front"
                            url={selectedPlan.nomineeDetails?.aadhaarFrontUrl}
                            onPreview={setPreviewDoc}
                          />
                          <KycDocThumb
                            label="Nominee Aadhaar Back"
                            url={selectedPlan.nomineeDetails?.aadhaarBackUrl}
                            onPreview={setPreviewDoc}
                          />
                          <KycDocThumb
                            label="Nominee PAN Card"
                            url={selectedPlan.nomineeDetails?.panCardUrl}
                            onPreview={setPreviewDoc}
                          />
                        </div>
                        {selectedPlan.voucherCode && (
                          <div className="mt-2 p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900">
                            <strong>Issued Voucher:</strong> <span className="font-mono">{selectedPlan.voucherCode}</span> ({formatINR(selectedPlan.voucherValue)}, valid till {formatDate(selectedPlan.voucherExpiresAt)})
                          </div>
                        )}
                      </div>

                      {/* Pay Date & Grace Period Override */}
                      {selectedPlan.status === 'active' && (
                        <div className="p-4 rounded-xl border border-stone-200 space-y-2.5 text-xs">
                          <p className="font-bold text-stone-900 flex items-center gap-1.5">
                            <Calendar size={13} className="text-[#930303]" />
                            Manage Monthly Pay Date &amp; Grace Window
                          </p>
                          <div className="flex flex-wrap items-end gap-2">
                            <div>
                              <label className="block text-[10px] text-stone-500">Pay Day (1–28)</label>
                              <input
                                type="number"
                                min={1}
                                max={28}
                                value={dueDayEdit}
                                onChange={(e) => setDueDayEdit(e.target.value)}
                                className="w-20 px-2.5 py-1.5 border border-stone-200 rounded-lg text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-stone-500">Grace Days</label>
                              <input
                                type="number"
                                min={0}
                                max={15}
                                value={graceEdit}
                                onChange={(e) => setGraceEdit(e.target.value)}
                                className="w-20 px-2.5 py-1.5 border border-stone-200 rounded-lg text-xs"
                              />
                            </div>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={handleUpdateDueSchedule}
                              className="px-3 py-1.5 bg-stone-900 hover:bg-black text-white rounded-lg text-[11px] font-semibold cursor-pointer"
                            >
                              Update Schedule
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Record Offline / Showroom Payment */}
                  {selectedPlan.status === 'active' && selectedPlan.paidCount < selectedPlan.tenureMonths && (
                    <form onSubmit={handleRecordOfflinePayment} className="p-4 rounded-xl border border-amber-200 bg-amber-50/40 space-y-3 text-xs">
                      <p className="font-bold text-stone-900 flex items-center gap-1.5">
                        <PlusCircle size={14} className="text-[#930303]" />
                        Record Next Installment Payment (Showroom Cash / Bank Transfer)
                      </p>
                      <div className="grid sm:grid-cols-4 gap-2.5">
                        <select
                          value={offlineForm.paymentMethod}
                          onChange={(e) => setOfflineForm({ ...offlineForm, paymentMethod: e.target.value })}
                          className="px-2.5 py-1.5 bg-white border border-stone-200 rounded-lg text-xs"
                        >
                          <option value="bank_transfer">Bank / UPI Transfer</option>
                          <option value="showroom_cash">Showroom Cash</option>
                          <option value="card">Showroom Card POS</option>
                        </select>
                        <input
                          type="text"
                          placeholder="UTR / Cash Receipt Ref"
                          value={offlineForm.transactionId}
                          onChange={(e) => setOfflineForm({ ...offlineForm, transactionId: e.target.value })}
                          className="px-2.5 py-1.5 bg-white border border-stone-200 rounded-lg text-xs"
                        />
                        <label className="flex items-center gap-1.5 text-[11px] text-stone-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={offlineForm.markAsOnTime}
                            onChange={(e) => setOfflineForm({ ...offlineForm, markAsOnTime: e.target.checked })}
                            className="accent-[#930303]"
                          />
                          <span>Waive late mark</span>
                        </label>
                        <button
                          type="submit"
                          disabled={busy}
                          className="px-3 py-1.5 bg-[#930303] hover:bg-[#7A0303] text-white rounded-lg text-xs font-semibold cursor-pointer"
                        >
                          Mark Next Month Paid ({formatINR(selectedPlan.monthlyAmount)})
                        </button>
                      </div>
                    </form>
                  )}

                  {/* 10+1 Installment Timeline */}
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-stone-600">
                      10-Month Installment Schedule &amp; Receipts
                    </h3>
                    <div className="grid sm:grid-cols-2 gap-2">
                      {selectedPlan.installments?.map((inst) => {
                        const isPaid = inst.status === 'paid' || inst.status === 'late_paid';
                        return (
                          <div
                            key={inst.monthNumber}
                            className={`p-3 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                              isPaid
                                ? inst.isLate
                                  ? 'bg-amber-50/70 border-amber-200'
                                  : 'bg-emerald-50/60 border-emerald-200'
                                : inst.status === 'missed'
                                ? 'bg-red-50/60 border-red-200'
                                : 'bg-stone-50 border-stone-200'
                            }`}
                          >
                            <div>
                              <div className="font-bold text-stone-900">
                                Month {inst.monthNumber} &bull; {formatDate(inst.dueDate)}
                              </div>
                              <div className="text-[10px] text-stone-500 mt-0.5">
                                {isPaid
                                  ? `Paid ${formatINR(inst.amountPaid)} on ${formatDate(inst.paidAt)} (${inst.paidBy})${inst.isLate ? ' • LATE' : ''}`
                                  : `Due: ${formatINR(selectedPlan.monthlyAmount)} • ${inst.status.toUpperCase()}`}
                              </div>
                            </div>
                            {isPaid && (
                              <button
                                type="button"
                                onClick={() => printAdminReceipt(selectedPlan, inst)}
                                className="px-2.5 py-1 bg-white border border-stone-200 hover:border-[#930303] rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                              >
                                <Printer size={12} /> Receipt
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Admin Footer Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-stone-200">
                    <div className="flex flex-wrap items-center gap-2">
                      {selectedPlan.status === 'active' && (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleSendManualReminder(selectedPlan._id)}
                            className="px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                          >
                            <Send size={13} /> Send Reminder Email
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setCancelModal({ ...cancelModal, open: true })}
                            className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                          >
                            <ShieldAlert size={13} /> Discrepancy Cancel &amp; Refund
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDeleteToTrace(selectedPlan)}
                        className="px-3.5 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 size={13} /> Delete to 60-Day Trace
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedPlan(null)}
                      className="px-4 py-2 bg-stone-200 hover:bg-stone-300 text-stone-800 rounded-xl text-xs font-semibold cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>,
          document.body
        )}

      {/* DISCREPANCY CANCEL MODAL */}
      {cancelModal.open &&
        createPortal(
          <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/60">
            <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl border border-stone-200">
              <h3 className="text-sm font-bold text-stone-900">Admin Cancel &amp; Refund (KYC / Discrepancy)</h3>
              <p className="text-xs text-stone-500">
                Per terms, BL Jewels may cancel &amp; refund {formatINR(selectedPlan?.totalPrincipalPaid)} if valid ID proof is not submitted within 30 days or details have discrepancies.
              </p>
              <input
                type="text"
                placeholder="Reason (e.g., ID proof not submitted within 30 days)"
                value={cancelModal.reason}
                onChange={(e) => setCancelModal({ ...cancelModal, reason: e.target.value })}
                className="w-full px-3 py-2 border border-stone-200 rounded-xl text-xs"
              />
              <input
                type="text"
                placeholder="Refund Mode (e.g., NEFT / Bank Transfer)"
                value={cancelModal.refundMode}
                onChange={(e) => setCancelModal({ ...cancelModal, refundMode: e.target.value })}
                className="w-full px-3 py-2 border border-stone-200 rounded-xl text-xs"
              />
              <input
                type="text"
                placeholder="Refund Reference / UTR"
                value={cancelModal.refundReference}
                onChange={(e) => setCancelModal({ ...cancelModal, refundReference: e.target.value })}
                className="w-full px-3 py-2 border border-stone-200 rounded-xl text-xs"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCancelModal({ ...cancelModal, open: false })}
                  className="px-4 py-2 bg-stone-100 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleAdminCancelPlan}
                  className="px-4 py-2 bg-red-600 text-white rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Confirm Cancel &amp; Refund
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* 60-DAY TRACE SNAPSHOT MODAL (CLEAN HUMAN-READABLE CARDS) */}
      {selectedTrace &&
        createPortal(
          <div
            className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs"
            onClick={() => setSelectedTrace(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl max-w-3xl w-full max-h-[88vh] overflow-y-auto shadow-2xl border border-stone-200"
            >
              {/* Modal Header */}
              <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-xs px-6 py-4 border-b border-stone-200 flex items-center justify-between gap-3">
                <div>
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#FAF0ED] text-[#930303] border border-[#930303]/20 text-[10px] font-bold uppercase tracking-wider mb-1">
                    {selectedTrace.entityType?.replaceAll('_', ' ')} &bull; 60-Day Archive
                  </span>
                  <h3 className="text-base font-bold text-stone-900 font-mono">
                    {selectedTrace.identifier}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedTrace(null)}
                  className="p-1.5 rounded-lg text-stone-400 hover:text-stone-800 hover:bg-stone-100 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="p-6 space-y-5 text-xs">
                {/* Deletion Metadata + Reason */}
                <div className="p-4 rounded-2xl bg-red-50/75 border border-red-200 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-700">
                    <span><strong>Deleted By:</strong> {selectedTrace.deletedByAdminName}</span>
                    <span><strong>Deleted On:</strong> {formatDate(selectedTrace.deletedAt)}</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold">
                      Auto-Purge: {formatDate(selectedTrace.purgeAt)}
                    </span>
                  </div>
                  <div className="pt-1 border-t border-red-200/70 text-red-900">
                    <strong>Deletion Reason:</strong> {selectedTrace.deleteReason || 'Removed by administrator'}
                  </div>
                </div>

                {/* Snapshot Content rendered cleanly as structured cards */}
                {selectedTrace.snapshot?.plan ? (
                  (() => {
                    const p = selectedTrace.snapshot.plan;
                    const vList = selectedTrace.snapshot.vouchers || [];
                    const sub = p.subscriberDetails || {};
                    const nom = p.nomineeDetails || {};
                    return (
                      <>
                        {/* Financial KPI Row */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          <div className="p-3 rounded-xl bg-[#FAF7F2] border border-stone-200">
                            <p className="text-[10px] text-stone-500 uppercase font-semibold">Monthly Plan</p>
                            <p className="text-sm font-bold text-stone-900 mt-0.5">{formatINR(p.monthlyAmount)}</p>
                          </div>
                          <div className="p-3 rounded-xl bg-[#FAF7F2] border border-stone-200">
                            <p className="text-[10px] text-stone-500 uppercase font-semibold">Total Paid</p>
                            <p className="text-sm font-bold text-[#930303] mt-0.5">{formatINR(p.totalPrincipalPaid)}</p>
                          </div>
                          <div className="p-3 rounded-xl bg-[#FAF7F2] border border-stone-200">
                            <p className="text-[10px] text-stone-500 uppercase font-semibold">Installments</p>
                            <p className="text-sm font-bold text-stone-900 mt-0.5">{p.paidCount || 0} / {p.tenureMonths || 10}</p>
                          </div>
                          <div className="p-3 rounded-xl bg-[#FAF7F2] border border-stone-200">
                            <p className="text-[10px] text-stone-500 uppercase font-semibold">Last Status</p>
                            <p className="text-xs font-bold text-stone-900 uppercase mt-1">{String(p.status || 'archived').replaceAll('_', ' ')}</p>
                          </div>
                        </div>

                        {/* Subscriber & Nominee Details */}
                        <div className="grid md:grid-cols-2 gap-4">
                          <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-stone-200 space-y-1.5">
                            <p className="font-bold text-[#930303] text-[10px] uppercase tracking-wider">Subscriber Details</p>
                            <p><strong>Full Name:</strong> {sub.fullName || '—'}</p>
                            <p><strong>Mobile:</strong> {sub.phone || '—'}</p>
                            <p><strong>Email:</strong> {sub.email || '—'}</p>
                            <p><strong>Aadhaar No.:</strong> <span className="font-mono">{sub.aadhaarNumber || sub.idProofNumber || '—'}</span></p>
                            <p><strong>PAN No.:</strong> <span className="font-mono">{sub.panNumber || '—'}</span></p>
                            {sub.address?.addressLine && (
                              <p>
                                <strong>Address:</strong> {sub.address.addressLine}, {sub.address.city}, {sub.address.state} — {sub.address.pincode}
                              </p>
                            )}
                            <p><strong>KYC Status:</strong> <span className="uppercase font-bold">{sub.kycStatus || '—'}</span></p>
                            <div className="grid grid-cols-3 gap-2 pt-1.5">
                              <KycDocThumb label="Aadhaar Front" url={sub.aadhaarFrontUrl} onPreview={setPreviewDoc} />
                              <KycDocThumb label="Aadhaar Back" url={sub.aadhaarBackUrl} onPreview={setPreviewDoc} />
                              <KycDocThumb label="PAN Card" url={sub.panCardUrl} onPreview={setPreviewDoc} />
                            </div>
                          </div>

                          <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-stone-200 space-y-1.5">
                            <p className="font-bold text-[#930303] text-[10px] uppercase tracking-wider">Nominee Details</p>
                            <p><strong>Nominee Name:</strong> {nom.name || '—'}</p>
                            <p><strong>Relationship:</strong> {nom.relationship || '—'}</p>
                            <p><strong>Mobile:</strong> {nom.phone || '—'}</p>
                            <p><strong>Nominee Aadhaar:</strong> <span className="font-mono">{nom.aadhaarNumber || nom.idNumber || '—'}</span></p>
                            <p><strong>Nominee PAN:</strong> <span className="font-mono">{nom.panNumber || '—'}</span></p>
                            {nom.address?.addressLine && (
                              <p>
                                <strong>Address:</strong> {nom.address.addressLine}, {nom.address.city}, {nom.address.state} — {nom.address.pincode}
                              </p>
                            )}
                            <div className="grid grid-cols-3 gap-2 pt-1.5">
                              <KycDocThumb label="Nominee Front" url={nom.aadhaarFrontUrl} onPreview={setPreviewDoc} />
                              <KycDocThumb label="Nominee Back" url={nom.aadhaarBackUrl} onPreview={setPreviewDoc} />
                              <KycDocThumb label="Nominee PAN" url={nom.panCardUrl} onPreview={setPreviewDoc} />
                            </div>
                          </div>
                        </div>

                        {/* Vouchers Snapshot if any */}
                        {vList.length > 0 && (
                          <div className="p-4 rounded-2xl border border-stone-200 space-y-2">
                            <p className="font-bold text-stone-900">Archived Vouchers ({vList.length})</p>
                            <div className="flex flex-wrap gap-2">
                              {vList.map((v, i) => (
                                <span key={i} className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 font-mono text-[11px]">
                                  {v.code} • {formatINR(v.totalValue)} ({v.isUsed ? 'Used' : 'Unused'})
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    );
                  })()
                ) : selectedTrace.snapshot?.user ? (
                  <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-stone-200 space-y-2">
                    <p className="font-bold text-[#930303] text-[10px] uppercase tracking-wider">Deleted Customer Account Summary</p>
                    <p><strong>Name:</strong> {selectedTrace.snapshot.user.name || '—'}</p>
                    <p><strong>Email:</strong> {selectedTrace.snapshot.user.email || '—'}</p>
                    <p><strong>Phone:</strong> {selectedTrace.snapshot.user.phone || '—'}</p>
                    <p>
                      <strong>Linked Archive Counts:</strong>{' '}
                      {(selectedTrace.snapshot.gullakPlans || []).length} Gullak Plan(s) &bull;{' '}
                      {(selectedTrace.snapshot.orders || []).length} Order(s) &bull;{' '}
                      {(selectedTrace.snapshot.tickets || []).length} Support Ticket(s)
                    </p>
                  </div>
                ) : (
                  <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 text-stone-600">
                    {selectedTrace.summary}
                  </div>
                )}

                {/* Collapsible Technical JSON only if needed */}
                <details className="text-[11px] text-stone-500">
                  <summary className="cursor-pointer font-semibold hover:text-stone-800">
                    Technical Audit Raw Data (Optional)
                  </summary>
                  <pre className="mt-2 p-3 bg-stone-900 text-stone-100 rounded-xl text-[10.5px] overflow-x-auto max-h-60">
                    {JSON.stringify(selectedTrace.snapshot, null, 2)}
                  </pre>
                </details>

                {/* Modal Footer Actions */}
                <div className="pt-3 border-t border-stone-200 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setPermDeleteModal({ open: true, trace: selectedTrace })}
                    className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 size={14} /> Permanently Delete from Vault
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedTrace(null)}
                    className="px-4 py-2 border border-stone-200 text-stone-700 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* BRANDED ARCHIVE-TO-TRACE REASON POPUP (REPLACES BROWSER WINDOW.PROMPT) */}
      {deleteTraceModal.open && deleteTraceModal.plan &&
        createPortal(
          <div
            className="fixed inset-0 z-[10010] flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs"
            onClick={() => !busy && setDeleteTraceModal({ open: false, plan: null, reason: '' })}
          >
            <form
              onSubmit={confirmDeleteToTrace}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-stone-200 space-y-4 text-xs"
            >
              <div className="flex items-start justify-between border-b border-stone-200 pb-3">
                <div>
                  <h3 className="text-base font-bold text-stone-900">Delete Plan &amp; Move to 60-Day Trace Vault</h3>
                  <p className="text-[11px] font-mono text-[#930303] font-bold mt-0.5">
                    {deleteTraceModal.plan.gullakId} &bull; {deleteTraceModal.plan.subscriberDetails?.fullName}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setDeleteTraceModal({ open: false, plan: null, reason: '' })}
                  className="p-1 text-stone-400 hover:text-stone-800 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 space-y-1">
                <p className="font-bold">Paid EMIs Protected + Email Notification Sent</p>
                <p className="text-[11px] leading-relaxed">
                  Any paid installments ({formatINR(deleteTraceModal.plan.totalPrincipalPaid)}) automatically convert into a 7-month <strong>Shopping Voucher</strong> in the user&apos;s dashboard (usable in Showroom &amp; Online Checkout). The plan record stays visible to{' '}
                  <strong>{deleteTraceModal.plan.subscriberDetails?.email}</strong> for 60 days alongside your deletion reason below.
                </p>
              </div>

              <div className="space-y-2">
                <label className="block font-bold text-stone-800">Reason for Deletion *</label>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    'KYC Documents Mismatch / Verification Failed',
                    'Duplicate Application Entry',
                    'Removed per Subscriber Request',
                    'Test / Incomplete Entry',
                  ].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setDeleteTraceModal((prev) => ({ ...prev, reason: preset }))}
                      className={`px-2.5 py-1 rounded-full text-[11px] border cursor-pointer transition-colors ${
                        deleteTraceModal.reason === preset
                          ? 'bg-[#930303] text-white border-[#930303] font-semibold'
                          : 'bg-stone-50 text-stone-700 border-stone-200 hover:border-[#930303]'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={3}
                  required
                  placeholder="Write exact reason for deleting this Shagun Gullak plan (sent to subscriber email)..."
                  value={deleteTraceModal.reason}
                  onChange={(e) => setDeleteTraceModal((prev) => ({ ...prev, reason: e.target.value }))}
                  className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#930303]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-stone-100">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setDeleteTraceModal({ open: false, plan: null, reason: '' })}
                  className="px-4 py-2 border border-stone-200 rounded-xl font-semibold text-stone-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-5 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Trash2 size={14} />
                  <span>{busy ? 'Archiving & Sending Mail...' : 'Delete, Archive & Email User'}</span>
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

      {/* BRANDED PERMANENT DELETE FROM 60-DAY VAULT CONFIRMATION POPUP */}
      {permDeleteModal.open && permDeleteModal.trace &&
        createPortal(
          <div
            className="fixed inset-0 z-[10015] flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
            onClick={() => !busy && setPermDeleteModal({ open: false, trace: null })}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-red-200 space-y-4 text-xs"
            >
              <div className="flex items-start justify-between border-b border-stone-200 pb-3">
                <div className="flex items-center gap-2 text-red-700">
                  <ShieldAlert size={20} />
                  <h3 className="text-base font-bold text-stone-900">Permanent Delete Confirmation</h3>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setPermDeleteModal({ open: false, trace: null })}
                  className="p-1 text-stone-400 hover:text-stone-800 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
              <p className="text-stone-700 leading-relaxed">
                Are you sure you want to <strong>permanently purge</strong>{' '}
                <span className="font-mono font-bold text-[#930303]">{permDeleteModal.trace.identifier}</span> ({permDeleteModal.trace.displayName}) from the 60-Day Trace Vault?
                <br />
                <span className="text-red-700 font-semibold">This action removes the trace snapshot immediately and cannot be undone.</span>
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setPermDeleteModal({ open: false, trace: null })}
                  className="px-4 py-2 border border-stone-200 rounded-xl font-semibold text-stone-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={confirmPermanentDeleteTrace}
                  className="px-5 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Trash2 size={14} />
                  <span>{busy ? 'Purging...' : 'Yes, Permanently Delete'}</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* INLINE DOCUMENT LIGHTBOX PREVIEW */}
      {previewDoc &&
        createPortal(
          <div
            className="fixed inset-0 z-[10020] flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs"
            onClick={() => setPreviewDoc(null)}
          >
            <div
              className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-stone-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-4 py-3 border-b border-stone-200 bg-[#FAF7F2]">
                <span className="text-xs font-bold text-stone-900">{previewDoc.label} — KYC Document Preview</span>
                <div className="flex items-center gap-2">
                  <a
                    href={previewDoc.url}
                    target="_blank"
                    rel="noreferrer"
                    className="px-2.5 py-1 bg-white border border-stone-200 rounded-lg text-[11px] font-semibold text-stone-700 hover:text-[#930303] inline-flex items-center gap-1"
                  >
                    <ExternalLink size={12} /> Open Tab
                  </a>
                  <button
                    type="button"
                    onClick={() => setPreviewDoc(null)}
                    className="p-1 text-stone-500 hover:text-stone-900 cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>
              <div className="flex-1 overflow-auto bg-stone-900/95 flex items-center justify-center p-4">
                {isPdfUrl(previewDoc.url) ? (
                  <iframe src={previewDoc.url} title={previewDoc.label} className="w-full h-[72vh] rounded-lg bg-white" />
                ) : (
                  <img src={previewDoc.url} alt={previewDoc.label} className="max-w-full max-h-[75vh] object-contain rounded-lg" />
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default AdminGullak;
