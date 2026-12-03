import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Lock,
  Bell,
  CheckCircle2,
  Clock,
  AlertCircle,
  Printer,
  Copy,
  Check,
  UploadCloud,
  CreditCard,
  ShieldAlert,
  Sparkles,
  Plus,
  Eye,
  X,
  FileText,
  Store,
  ShoppingBag,
  Gift,
} from 'lucide-react';
import { gullakService, uploadService } from '../../services/api';
import { openGullakReceiptWindow } from './gullakReceipt';
import { GullakQuickPayModal } from './GullakQuickPayModal';
import { GullakEnrollModal } from './GullakEnrollModal';
import { ShagunGullakLogoIcon } from './GullakIcons';

const formatINR = (val) => `₹${Number(val || 0).toLocaleString('en-IN')}`;
const isPdfUrl = (url = '') => /\.pdf(\?|$)/i.test(String(url || ''));
const formatAadhaarInput = (val = '') =>
  String(val || '')
    .replace(/\D/g, '')
    .slice(0, 12)
    .replace(/(\d{4})(?=\d)/g, '$1-');
const formatDate = (d) =>
  d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

const CANCEL_REASON_PRESETS = [
  'Personal / Family Requirement',
  'Want to purchase jewellery early',
  'Financial / Budget priority changed',
  'Moving / Relocation',
];

export const AccountGullakPanel = () => {
  const [loading, setLoading] = useState(true);
  const [plans, setPlans] = useState([]);
  const [vouchers, setVouchers] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [config, setConfig] = useState(null);
  const [selectedPlanId, setSelectedPlanId] = useState('');

  // Quick Pay / Enroll Modals
  const [quickPayId, setQuickPayId] = useState('');
  const [enrollOpen, setEnrollOpen] = useState(false);

  // One-time missing KYC upload (allowed ONLY if pending or rejected; never edits name/nominee)
  const [kycType, setKycType] = useState('aadhaar');
  const [kycNumber, setKycNumber] = useState('');
  const [kycUrl, setKycUrl] = useState('');
  const [kycPublicId, setKycPublicId] = useState('');
  const [kycBackUrl, setKycBackUrl] = useState('');
  const [kycBackPublicId, setKycBackPublicId] = useState('');
  const [kycPanNumber, setKycPanNumber] = useState('');
  const [kycPanUrl, setKycPanUrl] = useState('');
  const [kycPanPublicId, setKycPanPublicId] = useState('');
  const [uploadingKyc, setUploadingKyc] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [copiedVoucher, setCopiedVoucher] = useState('');

  // Inline Document Preview Popup + Cancel / Redeem Popups (No browser prompt/confirm)
  const [previewDoc, setPreviewDoc] = useState(null); // { label, url }
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelError, setCancelError] = useState('');
  const [earlyRedeemOpen, setEarlyRedeemOpen] = useState(false);
  const [issuedVoucherPopup, setIssuedVoucherPopup] = useState(null);

  const loadGullakData = async () => {
    setLoading(true);
    try {
      const res = await gullakService.getMyPlans();
      const list = res?.plans || [];
      setPlans(list);
      setVouchers(res?.vouchers || []);
      setAlerts(res?.alerts || []);
      if (res?.config) setConfig(res.config);
      if (list.length > 0 && (!selectedPlanId || !list.some((p) => p._id === selectedPlanId))) {
        setSelectedPlanId(list[0]._id);
      }
      const p0 = list[0];
      if (p0?.subscriberDetails) {
        setKycNumber((prev) => prev || formatAadhaarInput(p0.subscriberDetails.aadhaarNumber || p0.subscriberDetails.idProofNumber || ''));
        setKycPanNumber((prev) => prev || p0.subscriberDetails.panNumber || '');
      }
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Unable to load Shagun Gullak details.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGullakData();
  }, []);

  const activePlan = plans.find((p) => p._id === selectedPlanId) || plans[0] || null;

  const handleKycFile = async (e, target = 'front') => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingKyc(true);
    try {
      const res = await uploadService.uploadImage(file, 'bl-jewels/gullak-kyc');
      if (res?.url) {
        if (target === 'back') {
          setKycBackUrl(res.url);
          setKycBackPublicId(res.publicId || '');
        } else if (target === 'pan') {
          setKycPanUrl(res.url);
          setKycPanPublicId(res.publicId || '');
        } else {
          setKycUrl(res.url);
          setKycPublicId(res.publicId || '');
        }
      }
    } catch {
      setMsg({ type: 'error', text: 'Failed to upload KYC document.' });
    } finally {
      setUploadingKyc(false);
    }
  };

  const handleSubmitMissingKyc = async (e) => {
    e.preventDefault();
    if (!activePlan || !kycNumber.trim() || (!kycUrl && !activePlan.subscriberDetails?.aadhaarFrontUrl)) {
      setMsg({ type: 'error', text: 'Please enter Aadhaar number and upload Aadhaar Front document.' });
      return;
    }
    setBusy(true);
    try {
      const res = await gullakService.submitKyc(activePlan._id, {
        idProofType: kycType,
        idProofNumber: kycNumber.trim(),
        aadhaarNumber: kycNumber.trim(),
        aadhaarFrontUrl: kycUrl || activePlan.subscriberDetails?.aadhaarFrontUrl,
        aadhaarFrontPublicId: kycPublicId,
        aadhaarBackUrl: kycBackUrl || activePlan.subscriberDetails?.aadhaarBackUrl,
        aadhaarBackPublicId: kycBackPublicId,
        panNumber: kycPanNumber.trim(),
        panCardUrl: kycPanUrl || activePlan.subscriberDetails?.panCardUrl,
        panCardPublicId: kycPanPublicId,
      });
      setMsg({ type: 'success', text: res.message || 'KYC submitted for 24–48h Admin verification.' });
      loadGullakData();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'KYC submission failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmEarlyRedeem = async () => {
    if (!activePlan) return;
    setBusy(true);
    try {
      const res = await gullakService.redeemEarly(activePlan._id);
      setEarlyRedeemOpen(false);
      if (res.voucher) setIssuedVoucherPopup(res.voucher);
      setMsg({ type: 'success', text: `Voucher ${res.voucher?.code} worth ${formatINR(res.voucher?.totalValue)} issued!` });
      loadGullakData();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Early redemption failed.' });
    } finally {
      setBusy(false);
    }
  };

  const openCancelModal = () => {
    setCancelReason('');
    setCancelError('');
    setCancelModalOpen(true);
  };

  const handleConfirmCancelPlan = async (e) => {
    e.preventDefault();
    if (!activePlan) return;
    const trimmedReason = cancelReason.trim();
    if (!trimmedReason) {
      setCancelError('Please select or enter a reason for cancellation.');
      return;
    }
    setCancelError('');
    setBusy(true);
    try {
      const res = await gullakService.cancelPlan(activePlan._id, trimmedReason);
      setCancelModalOpen(false);
      if (res.voucher) {
        setIssuedVoucherPopup(res.voucher);
      }
      setMsg({
        type: 'success',
        text: res.message || 'Plan cancelled & direct shopping voucher generated in your dashboard.',
      });
      loadGullakData();
    } catch (err) {
      setCancelError(err.response?.data?.message || 'Cancellation failed.');
    } finally {
      setBusy(false);
    }
  };

  const buildReceiptObj = (plan, inst) => ({
    receiptNumber: inst.receiptNumber,
    gullakId: plan.gullakId,
    subscriberName: plan.subscriberDetails?.fullName,
    subscriberPhone: plan.subscriberDetails?.phone,
    subscriberEmail: plan.subscriberDetails?.email,
    nomineeName: plan.nomineeDetails?.name,
    nomineeRelationship: plan.nomineeDetails?.relationship,
    monthNumber: inst.monthNumber,
    tenureMonths: plan.tenureMonths,
    amountPaid: inst.amountPaid,
    totalPrincipalPaid: plan.totalPrincipalPaid,
    paidCount: plan.paidCount,
    isLate: inst.isLate,
    paymentMethod: inst.paymentMethod,
    transactionId: inst.transactionId || inst.razorpayPaymentId || 'VERIFIED',
    paidAt: inst.paidAt,
    paidBy: inst.paidBy,
    dueDate: inst.dueDate,
    maturityDate: plan.maturityDate,
  });

  if (loading) {
    return <div className="p-8 bg-white rounded-2xl border border-stone-200 text-xs text-stone-500">Loading your Shagun Gullak 10+1 plans...</div>;
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#FAF0ED] text-[#930303] flex items-center justify-center border border-[#930303]/15">
            <ShagunGullakLogoIcon size={24} />
          </div>
          <div>
            <h2 className="text-xl font-semibold text-stone-900">Shagun Gullak (10+1 Plan)</h2>
            <p className="text-xs text-stone-500">Your locked monthly savings timeline, KYC status, receipts &amp; jewellery vouchers</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setEnrollOpen(true)}
          className="px-4 py-2.5 bg-[#930303] hover:bg-[#7A0303] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
        >
          <Plus size={14} /> Start New Gullak
        </button>
      </div>

      {msg.text && (
        <div
          className={`p-3.5 rounded-xl text-xs border ${
            msg.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* Bell Alerts Banner (5-day due reminders & 30-day KYC) */}
      {alerts.length > 0 && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-2">
          <p className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
            <Bell size={14} className="text-amber-700 animate-bounce" />
            Shagun Gullak Notifications ({alerts.length})
          </p>
          <div className="space-y-1.5">
            {alerts.map((al, i) => (
              <div key={i} className="flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950 bg-white/80 px-3 py-2 rounded-xl border border-amber-200/70">
                <span>{al.message}</span>
                {!['kyc_pending', 'kyc_under_review'].includes(al.type) && (
                  <button
                    type="button"
                    onClick={() => setQuickPayId(al.gullakId)}
                    className="px-3 py-1 bg-[#930303] text-white rounded-lg text-[11px] font-bold cursor-pointer"
                  >
                    {al.type === 'kyc_verified_pay' ? 'Pay 1st Installment Now' : 'Pay Now'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Empty State */}
      {!activePlan ? (
        <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center space-y-3">
          <ShagunGullakLogoIcon size={40} className="mx-auto text-[#930303]" />
          <h3 className="font-display text-xl font-bold text-stone-900">Start Your First Shagun Gullak</h3>
          <p className="text-xs text-stone-600 max-w-md mx-auto">
            Pay 10 fixed monthly installments starting from ₹1,000/month and get 100% of 1 installment FREE as a jewellery discount in the 11th month.
          </p>
          <div className="flex flex-wrap justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setEnrollOpen(true)}
              className="px-5 py-2.5 bg-[#930303] text-white rounded-xl text-xs font-bold cursor-pointer"
            >
              Enroll Now
            </button>
            <Link
              to="/shagun-gullak"
              className="px-5 py-2.5 border border-stone-200 text-stone-700 rounded-xl text-xs font-semibold"
            >
              Explore 10+1 Calculator →
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Multiple Plans Switcher */}
          {plans.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {plans.map((p) => (
                <button
                  key={p._id}
                  type="button"
                  onClick={() => setSelectedPlanId(p._id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-mono font-bold border cursor-pointer ${
                    activePlan._id === p._id
                      ? 'bg-[#930303] text-white border-[#930303]'
                      : 'bg-white text-stone-700 border-stone-200'
                  }`}
                >
                  {p.gullakId} ({formatINR(p.monthlyAmount)}/mo)
                </button>
              ))}
            </div>
          )}

          {/* Plan Summary Header */}
          <div className="bg-white rounded-2xl border border-stone-200 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-100 pb-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-stone-400">Shagun Gullak ID</p>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="font-mono text-lg sm:text-xl font-black text-[#930303]">
                    {activePlan.gullakId}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-800 text-[10px] font-bold uppercase">
                    {activePlan.status.replaceAll('_', ' ')}
                  </span>
                </div>
                <p className="text-xs text-stone-500 mt-1">
                  {formatINR(activePlan.monthlyAmount)}/month &bull; Pay Day: <strong>{activePlan.dueDayOfMonth}th</strong> &bull; Maturity: <strong>{formatDate(activePlan.maturityDate)}</strong>
                </p>
              </div>

              {['active', 'awaiting_first_payment'].includes(activePlan.status) && activePlan.paidCount < activePlan.tenureMonths && (
                <button
                  type="button"
                  onClick={() => setQuickPayId(activePlan.gullakId)}
                  className="px-5 py-2.5 bg-[#930303] hover:bg-[#7A0303] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <CreditCard size={14} />{' '}
                  {activePlan.status === 'awaiting_first_payment'
                    ? 'Pay 1st Installment to Activate'
                    : 'Pay Next Installment'}
                </button>
              )}
              {activePlan.status === 'pending_kyc_verification' && (
                <span className="px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold flex items-center gap-1.5">
                  <Clock size={14} className="text-amber-700" />
                  KYC Verification in Progress (24–48 Hours)
                </span>
              )}
            </div>

            {activePlan.isArchivedTrace && (
              <div className="p-4 rounded-xl bg-red-50 border border-red-200 space-y-1.5 text-xs text-red-950">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-red-900">
                    Closed / Removed by BL Jewels Administration
                  </p>
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold text-[10px]">
                    Record retained for {activePlan.daysRemainingInDashboard || 60} day(s) (till {formatDate(activePlan.purgeAt)})
                  </span>
                </div>
                <p>
                  <strong>Reason:</strong> {activePlan.deleteReason}
                </p>
                {activePlan.totalPrincipalPaid > 0 && (
                  <p className="text-emerald-800 font-semibold pt-0.5">
                    ✓ Your paid EMIs ({formatINR(activePlan.totalPrincipalPaid)}) have been converted into a direct Shopping Voucher below — redeem at BL Jewels Store or apply at Online Checkout!
                  </p>
                )}
              </div>
            )}

            {activePlan.status === 'pending_kyc_verification' && (
              <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-200 text-xs text-amber-950">
                <strong>What&apos;s Next?</strong> Our team is verifying your Subscriber &amp; Nominee Aadhaar/PAN documents (takes <strong>24–48 hours</strong>). Once approved, you will receive an email with a payment link to pay your 1st installment ({formatINR(activePlan.monthlyAmount)}).
              </div>
            )}

            {activePlan.status === 'awaiting_first_payment' && (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-3 text-xs text-emerald-950">
                <div>
                  <p className="font-bold text-emerald-900">✨ Congratulations! Your KYC &amp; Nominee Documents Are Verified.</p>
                  <p className="text-emerald-800 mt-0.5">Pay your 1st installment ({formatINR(activePlan.monthlyAmount)}) now to activate your 10+1 Shagun Gullak Plan.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setQuickPayId(activePlan.gullakId)}
                  className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold cursor-pointer"
                >
                  Pay {formatINR(activePlan.monthlyAmount)} Now →
                </button>
              </div>
            )}

            {/* Progress & Discount Meter */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-[#FAF7F2] border border-stone-200">
                <p className="text-[10px] text-stone-500">Installments Paid</p>
                <p className="text-base font-bold text-stone-900 mt-0.5">
                  {activePlan.paidCount} / {activePlan.tenureMonths}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#FAF7F2] border border-stone-200">
                <p className="text-[10px] text-stone-500">Total Deposited</p>
                <p className="text-base font-bold text-[#930303] mt-0.5">
                  {formatINR(activePlan.totalPrincipalPaid)}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#FAF7F2] border border-stone-200">
                <p className="text-[10px] text-stone-500">Late Payments Used</p>
                <p className={`text-base font-bold mt-0.5 ${activePlan.lateCount > 2 ? 'text-red-700' : 'text-stone-900'}`}>
                  {activePlan.lateCount} / 2 Allowed
                </p>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200">
                <p className="text-[10px] text-emerald-800">Current Unlocked Bonus</p>
                <p className="text-base font-bold text-emerald-700 mt-0.5">
                  {activePlan.eligibleDiscountPercent}% ({formatINR(activePlan.projectedBonusAmount)})
                </p>
              </div>
            </div>
          </div>

          {/* 10+1 VISUAL TIMELINE */}
          <div className="bg-white rounded-2xl border border-stone-200 p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-stone-900">10+1 Monthly Payment Timeline &amp; Receipts</h3>
              <span className="text-[11px] text-stone-500">11th Month Maturity: {formatDate(activePlan.maturityDate)}</span>
            </div>

            <div className="space-y-2.5">
              {activePlan.installments?.map((inst) => {
                const isPaid = inst.status === 'paid' || inst.status === 'late_paid';
                return (
                  <div
                    key={inst.monthNumber}
                    className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 text-xs ${
                      isPaid
                        ? inst.isLate
                          ? 'bg-amber-50/60 border-amber-200'
                          : 'bg-emerald-50/60 border-emerald-200'
                        : inst.status === 'due' || inst.status === 'missed'
                        ? 'bg-rose-50/60 border-rose-200'
                        : 'bg-stone-50 border-stone-200'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`w-8 h-8 rounded-full font-bold flex items-center justify-center shrink-0 ${
                          isPaid
                            ? inst.isLate
                              ? 'bg-amber-500 text-white'
                              : 'bg-emerald-600 text-white'
                            : inst.status === 'due' || inst.status === 'missed'
                            ? 'bg-[#930303] text-white'
                            : 'bg-stone-200 text-stone-700'
                        }`}
                      >
                        {isPaid ? <CheckCircle2 size={15} /> : inst.monthNumber}
                      </span>
                      <div>
                        <p className="font-bold text-stone-900">
                          Month {inst.monthNumber} of {activePlan.tenureMonths} &bull; Due {formatDate(inst.dueDate)}
                        </p>
                        <p className="text-[11px] text-stone-600 mt-0.5">
                          {isPaid
                            ? `Paid ${formatINR(inst.amountPaid)} on ${formatDate(inst.paidAt)} • Receipt: ${inst.receiptNumber}${inst.isLate ? ' (Late Payment)' : ' (On Time)'}`
                            : `Amount: ${formatINR(activePlan.monthlyAmount)} • Status: ${inst.status.toUpperCase()}`}
                        </p>
                      </div>
                    </div>

                    {isPaid ? (
                      <button
                        type="button"
                        onClick={() => openGullakReceiptWindow(buildReceiptObj(activePlan, inst))}
                        className="px-3 py-1.5 bg-white border border-stone-200 hover:border-[#930303] text-stone-800 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Printer size={13} /> Print / Download Receipt
                      </button>
                    ) : (
                      ['active', 'awaiting_first_payment'].includes(activePlan.status) && (
                        <button
                          type="button"
                          onClick={() => setQuickPayId(activePlan.gullakId)}
                          className="px-3.5 py-1.5 bg-[#930303] hover:bg-[#7A0303] text-white rounded-lg text-[11px] font-bold cursor-pointer"
                        >
                          Pay Installment
                        </button>
                      )
                    )}
                  </div>
                );
              })}

              {/* 11th Month Maturity Node */}
              <div className="p-4 rounded-xl border border-dashed border-[#C9A44A] bg-[#FAF7F2] flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-3">
                  <span className="w-8 h-8 rounded-full bg-[#C9A44A] text-white font-bold flex items-center justify-center shrink-0">
                    <Sparkles size={15} />
                  </span>
                  <div>
                    <p className="font-bold text-stone-900">11th Month — Auto Redemption &amp; 100% Bonus Voucher</p>
                    <p className="text-[11px] text-stone-600">
                      Maturity Date: {formatDate(activePlan.maturityDate)} &bull; Voucher valid for 7 months on eligible jewellery.
                    </p>
                  </div>
                </div>
                {activePlan.voucherCode && (
                  <span className="font-mono font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-lg border border-emerald-200">
                    {activePlan.voucherCode} ({formatINR(activePlan.voucherValue)})
                  </span>
                )}
              </div>
            </div>

            {/* Early Redemption / User Cancel Controls */}
            {['active', 'pending_kyc_verification', 'awaiting_first_payment'].includes(activePlan.status) && (
              <div className="pt-3 border-t border-stone-200 flex flex-wrap items-center justify-between gap-3">
                <p className="text-[11px] text-stone-500">
                  Early redemption unlocks after 5 paid installments (6th month onwards).
                </p>
                <div className="flex flex-wrap gap-2">
                  {activePlan.status === 'active' && activePlan.paidCount >= 5 && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setEarlyRedeemOpen(true)}
                      className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold cursor-pointer"
                    >
                      Redeem Early ({activePlan.eligibleDiscountPercent}% Bonus)
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={openCancelModal}
                    className="px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    {activePlan.totalPrincipalPaid > 0 ? 'Cancel Plan (Voucher Only)' : 'Cancel Application'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* LOCKED SUBSCRIBER & NOMINEE DETAILS (READ-ONLY) */}
          <div className="bg-white rounded-2xl border border-stone-200 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3">
              <div className="flex items-center gap-2">
                <Lock size={15} className="text-[#930303]" />
                <h3 className="text-sm font-bold text-stone-900">Subscriber &amp; Nominee Record (Locked)</h3>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-700 text-[10px] font-bold uppercase">
                🔒 Non-Editable by User
              </span>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-[#FAF7F2] border border-stone-200 space-y-1.5">
                <p className="font-bold text-[#930303] uppercase text-[10px] tracking-wider">Subscriber Details</p>
                <p><strong>Full Name:</strong> {activePlan.subscriberDetails?.fullName}</p>
                <p><strong>Mobile:</strong> {activePlan.subscriberDetails?.phone}</p>
                <p><strong>Email:</strong> {activePlan.subscriberDetails?.email}</p>
                <p><strong>DOB:</strong> {formatDate(activePlan.subscriberDetails?.dob)} (18+ &amp; Resident Indian)</p>
                {activePlan.subscriberDetails?.aadhaarNumber && (
                  <p><strong>Aadhaar No.:</strong> <span className="font-mono">{activePlan.subscriberDetails.aadhaarNumber}</span></p>
                )}
                {activePlan.subscriberDetails?.panNumber && (
                  <p><strong>PAN No.:</strong> <span className="font-mono">{activePlan.subscriberDetails.panNumber}</span></p>
                )}
                {activePlan.subscriberDetails?.address?.addressLine && (
                  <p>
                    <strong>Address:</strong> {activePlan.subscriberDetails.address.addressLine}, {activePlan.subscriberDetails.address.city}, {activePlan.subscriberDetails.address.state} — {activePlan.subscriberDetails.address.pincode}
                  </p>
                )}
                <div className="flex flex-wrap gap-2 pt-1.5">
                  {activePlan.subscriberDetails?.aadhaarFrontUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewDoc({
                          label: 'Subscriber Aadhaar Front',
                          url: activePlan.subscriberDetails.aadhaarFrontUrl,
                        })
                      }
                      className="px-2.5 py-1 bg-white border border-stone-200 hover:border-[#930303] rounded-lg text-[11px] font-semibold text-[#930303] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Eye size={12} /> Aadhaar Front
                    </button>
                  )}
                  {activePlan.subscriberDetails?.aadhaarBackUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewDoc({
                          label: 'Subscriber Aadhaar Back',
                          url: activePlan.subscriberDetails.aadhaarBackUrl,
                        })
                      }
                      className="px-2.5 py-1 bg-white border border-stone-200 hover:border-[#930303] rounded-lg text-[11px] font-semibold text-[#930303] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Eye size={12} /> Aadhaar Back
                    </button>
                  )}
                  {activePlan.subscriberDetails?.panCardUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewDoc({
                          label: 'Subscriber PAN Card',
                          url: activePlan.subscriberDetails.panCardUrl,
                        })
                      }
                      className="px-2.5 py-1 bg-white border border-stone-200 hover:border-[#930303] rounded-lg text-[11px] font-semibold text-[#930303] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Eye size={12} /> PAN Card
                    </button>
                  )}
                </div>
                <p>
                  <strong>KYC Status:</strong>{' '}
                  <span className="uppercase font-bold text-stone-900">
                    {activePlan.subscriberDetails?.kycStatus}
                  </span>
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#FAF7F2] border border-stone-200 space-y-1.5">
                <p className="font-bold text-[#930303] uppercase text-[10px] tracking-wider">Nominee Details</p>
                <p><strong>Nominee Name:</strong> {activePlan.nomineeDetails?.name}</p>
                <p><strong>Relationship:</strong> {activePlan.nomineeDetails?.relationship}</p>
                <p><strong>Nominee Phone:</strong> {activePlan.nomineeDetails?.phone}</p>
                {activePlan.nomineeDetails?.aadhaarNumber && (
                  <p><strong>Nominee Aadhaar:</strong> <span className="font-mono">{activePlan.nomineeDetails.aadhaarNumber}</span></p>
                )}
                {activePlan.nomineeDetails?.panNumber && (
                  <p><strong>Nominee PAN:</strong> <span className="font-mono">{activePlan.nomineeDetails.panNumber}</span></p>
                )}
                {activePlan.nomineeDetails?.address?.addressLine && (
                  <p>
                    <strong>Address:</strong> {activePlan.nomineeDetails.address.addressLine}, {activePlan.nomineeDetails.address.city}, {activePlan.nomineeDetails.address.state} — {activePlan.nomineeDetails.address.pincode}
                  </p>
                )}
                <div className="flex flex-wrap gap-2 pt-1.5">
                  {activePlan.nomineeDetails?.aadhaarFrontUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewDoc({
                          label: 'Nominee Aadhaar Front',
                          url: activePlan.nomineeDetails.aadhaarFrontUrl,
                        })
                      }
                      className="px-2.5 py-1 bg-white border border-stone-200 hover:border-[#930303] rounded-lg text-[11px] font-semibold text-[#930303] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Eye size={12} /> Nominee Aadhaar Front
                    </button>
                  )}
                  {activePlan.nomineeDetails?.aadhaarBackUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewDoc({
                          label: 'Nominee Aadhaar Back',
                          url: activePlan.nomineeDetails.aadhaarBackUrl,
                        })
                      }
                      className="px-2.5 py-1 bg-white border border-stone-200 hover:border-[#930303] rounded-lg text-[11px] font-semibold text-[#930303] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Eye size={12} /> Nominee Aadhaar Back
                    </button>
                  )}
                  {activePlan.nomineeDetails?.panCardUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewDoc({
                          label: 'Nominee PAN Card',
                          url: activePlan.nomineeDetails.panCardUrl,
                        })
                      }
                      className="px-2.5 py-1 bg-white border border-stone-200 hover:border-[#930303] rounded-lg text-[11px] font-semibold text-[#930303] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Eye size={12} /> Nominee PAN
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-stone-500 pt-1">
                  Plan is non-transferable. Nominee has the right to pay balance installments and claim jewellery in event of subscriber&apos;s demise.
                </p>
              </div>
            </div>

            {/* Allow KYC re-upload only on non-archived plans if proof is pending or rejected */}
            {!activePlan.isArchivedTrace && ['pending', 'rejected'].includes(activePlan.subscriberDetails?.kycStatus) && (
              <form onSubmit={handleSubmitMissingKyc} className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-3 text-xs">
                <p className="font-bold text-amber-950">
                  Submit / Re-Upload KYC Documents (Aadhaar Front, Back &amp; PAN Card)
                </p>
                {activePlan.subscriberDetails?.kycRejectionReason && (
                  <p className="text-red-700 font-medium">Previous submission rejected: {activePlan.subscriberDetails.kycRejectionReason}</p>
                )}
                <div className="grid sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={14}
                    placeholder="1234-5678-9012"
                    value={kycNumber}
                    onChange={(e) => setKycNumber(formatAadhaarInput(e.target.value))}
                    className="px-3 py-2 bg-white border border-stone-200 rounded-lg font-mono"
                  />
                  <input
                    type="text"
                    placeholder="PAN Number (ABCDE1234F)"
                    value={kycPanNumber}
                    onChange={(e) => setKycPanNumber(e.target.value.toUpperCase())}
                    className="px-3 py-2 bg-white border border-stone-200 rounded-lg font-mono uppercase"
                  />
                </div>
                <div className="grid sm:grid-cols-3 gap-2.5">
                  <label className="px-3 py-2 bg-[#930303] text-white rounded-lg font-semibold text-center cursor-pointer flex items-center justify-center gap-1.5">
                    <UploadCloud size={14} />
                    <span>{uploadingKyc ? 'Uploading...' : kycUrl ? '✓ Aadhaar Front' : 'Aadhaar Front'}</span>
                    <input type="file" accept="image/*,.pdf" className="hidden" onChange={(e) => handleKycFile(e, 'front')} />
                  </label>
                  <label className="px-3 py-2 bg-[#930303] text-white rounded-lg font-semibold text-center cursor-pointer flex items-center justify-center gap-1.5">
                    <UploadCloud size={14} />
                    <span>{uploadingKyc ? 'Uploading...' : kycBackUrl ? '✓ Aadhaar Back' : 'Aadhaar Back'}</span>
                    <input type="file" accept="image/*,.pdf" className="hidden" onChange={(e) => handleKycFile(e, 'back')} />
                  </label>
                  <label className="px-3 py-2 bg-[#930303] text-white rounded-lg font-semibold text-center cursor-pointer flex items-center justify-center gap-1.5">
                    <UploadCloud size={14} />
                    <span>{uploadingKyc ? 'Uploading...' : kycPanUrl ? '✓ PAN Card' : 'PAN Card'}</span>
                    <input type="file" accept="image/*,.pdf" className="hidden" onChange={(e) => handleKycFile(e, 'pan')} />
                  </label>
                </div>
                <button
                  type="submit"
                  disabled={busy || uploadingKyc}
                  className="px-4 py-2 bg-stone-900 text-white rounded-lg text-xs font-bold cursor-pointer"
                >
                  Submit KYC Documents for 24–48h Review
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* VOUCHERS WALLET (Always visible even after 60-day archived plan purge so paid EMI credit is never lost) */}
      {vouchers.length > 0 && (
        <div className="bg-white rounded-2xl border border-stone-200 p-5 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-stone-900">Your Shagun Gullak Vouchers</h3>
              <p className="text-[11px] text-stone-500">
                Redeem at any BL Jewels Showroom or apply your voucher code at Online Checkout
              </p>
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            {vouchers.map((v) => (
              <div key={v._id} className="p-4 rounded-xl border border-dashed border-[#C9A44A] bg-[#FAF7F2] space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-base font-black text-[#930303]">{v.code}</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(v.code);
                      setCopiedVoucher(v.code);
                      setTimeout(() => setCopiedVoucher(''), 1800);
                    }}
                    className="px-2.5 py-1 bg-white border border-stone-200 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    {copiedVoucher === v.code ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                    {copiedVoucher === v.code ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="font-bold text-stone-900">
                  Value: {formatINR(v.totalValue)} <span className="font-normal text-stone-500">(Principal {formatINR(v.principalAmount)} + Bonus {formatINR(v.bonusAmount)})</span>
                </p>
                <p className="text-[11px] text-stone-500">
                  Valid till: <strong>{formatDate(v.validUntil)}</strong> &bull; {v.isUsed ? 'REDEEMED' : 'SHOWROOM + ONLINE CHECKOUT READY'}
                </p>
                {!v.isUsed && (
                  <div className="pt-1 flex items-center justify-between gap-2 border-t border-[#C9A44A]/30">
                    <span className="text-[10px] text-stone-600">Use at Showroom or apply code at Online Checkout</span>
                    <Link
                      to="/collections"
                      className="text-[10px] font-bold text-[#930303] hover:underline shrink-0"
                    >
                      Shop &amp; Claim →
                    </Link>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* IN-PAGE DOCUMENT PREVIEW POPUP (NO NEW TAB) */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs"
          onClick={() => setPreviewDoc(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-3xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl border border-stone-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-stone-200 bg-[#FAF7F2]">
              <div className="flex items-center gap-2">
                <FileText size={15} className="text-[#930303]" />
                <span className="text-xs font-bold text-stone-900">{previewDoc.label}</span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-200/70 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div className="flex-1 overflow-auto bg-stone-900/95 flex items-center justify-center p-4">
              {isPdfUrl(previewDoc.url) ? (
                <iframe src={previewDoc.url} title={previewDoc.label} className="w-full h-[72vh] rounded-lg bg-white" />
              ) : (
                <img src={previewDoc.url} alt={previewDoc.label} className="max-w-full max-h-[75vh] object-contain rounded-lg shadow-lg" />
              )}
            </div>
          </div>
        </div>
      )}

      {/* BRANDED CANCEL PLAN & DIRECT VOUCHER POPUP */}
      {cancelModalOpen && activePlan && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs overflow-y-auto"
          onClick={() => !busy && setCancelModalOpen(false)}
        >
          <form
            onSubmit={handleConfirmCancelPlan}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-stone-200 space-y-4 my-auto text-xs"
          >
            <div className="flex items-start justify-between border-b border-stone-200 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-rose-50 text-[#930303] flex items-center justify-center border border-rose-200">
                  <ShieldAlert size={20} />
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold text-stone-900">
                    Cancel Shagun Gullak Plan
                  </h3>
                  <p className="text-[11px] font-mono text-stone-500">{activePlan.gullakId}</p>
                </div>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => setCancelModalOpen(false)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-800 hover:bg-stone-100 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {activePlan.totalPrincipalPaid > 0 ? (
              <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#C9A44A]/50 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-stone-800">Direct Shopping Voucher Value:</span>
                  <span className="text-lg font-black text-[#930303]">
                    {formatINR(activePlan.totalPrincipalPaid)}
                  </span>
                </div>
                <p className="text-[11px] text-stone-700 leading-relaxed">
                  <strong>No Cash Refund Policy:</strong> Your paid principal ({formatINR(activePlan.totalPrincipalPaid)}) will <strong>not</strong> be refunded in cash/bank. Instead, a <strong>7-month Shopping Voucher</strong> is generated immediately in your User Dashboard (11th-month bonus excluded on cancellation).
                </p>
                <div className="grid sm:grid-cols-2 gap-2 pt-1 text-[11px]">
                  <div className="p-2.5 rounded-xl bg-white border border-stone-200 flex items-start gap-2">
                    <Store size={14} className="text-[#930303] shrink-0 mt-0.5" />
                    <span>Show voucher in Dashboard to redeem at <strong>BL Jewels Showroom</strong></span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white border border-stone-200 flex items-start gap-2">
                    <ShoppingBag size={14} className="text-[#930303] shrink-0 mt-0.5" />
                    <span>Apply voucher code on your next <strong>Online Checkout Purchase</strong></span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-[11px]">
                No installment payment has been made yet on this application. Cancelling will close this application cleanly.
              </div>
            )}

            <div className="space-y-2">
              <label className="block font-bold text-stone-800">Reason for Cancellation *</label>
              <div className="flex flex-wrap gap-1.5">
                {CANCEL_REASON_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setCancelReason(preset)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium border cursor-pointer transition-colors ${
                      cancelReason === preset
                        ? 'bg-[#930303] text-white border-[#930303]'
                        : 'bg-stone-50 text-stone-700 border-stone-200 hover:border-[#930303]'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <textarea
                rows={3}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Write your cancellation reason here..."
                className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#930303]"
              />
            </div>

            {cancelError && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 font-medium">
                {cancelError}
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-stone-100">
              <button
                type="button"
                disabled={busy}
                onClick={() => setCancelModalOpen(false)}
                className="px-4 py-2 border border-stone-200 rounded-xl font-semibold text-stone-700 cursor-pointer"
              >
                Keep My Plan
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2.5 bg-[#930303] hover:bg-[#7A0303] text-white rounded-xl font-bold cursor-pointer disabled:opacity-60"
              >
                {busy
                  ? 'Processing...'
                  : activePlan.totalPrincipalPaid > 0
                  ? 'Confirm Cancel & Issue Voucher'
                  : 'Confirm Cancellation'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* EARLY REDEEM POPUP (REPLACES WINDOW.CONFIRM) */}
      {earlyRedeemOpen && activePlan && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs"
          onClick={() => !busy && setEarlyRedeemOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-stone-200 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <div className="flex items-center gap-2">
                <Sparkles size={18} className="text-amber-600" />
                <h3 className="font-display text-lg font-bold text-stone-900">Early Redemption Confirmation</h3>
              </div>
              <button
                type="button"
                onClick={() => setEarlyRedeemOpen(false)}
                className="p-1 text-stone-400 hover:text-stone-800 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <p className="text-stone-700 leading-relaxed">
              You have completed <strong>{activePlan.paidCount}</strong> installments on{' '}
              <strong className="font-mono text-[#930303]">{activePlan.gullakId}</strong>. Redeeming now will close the plan and issue a <strong>7-month Shopping Voucher</strong> with your eligible{' '}
              <strong>{activePlan.eligibleDiscountPercent}% bonus</strong> (Principal {formatINR(activePlan.totalPrincipalPaid)} + Bonus {formatINR(activePlan.projectedBonusAmount)}).
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setEarlyRedeemOpen(false)}
                className="px-4 py-2 border border-stone-200 rounded-xl font-semibold text-stone-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleConfirmEarlyRedeem}
                className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-bold cursor-pointer"
              >
                {busy ? 'Issuing Voucher...' : 'Redeem & Issue Voucher'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* NEWLY GENERATED VOUCHER SUCCESS POPUP */}
      {issuedVoucherPopup && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
          onClick={() => setIssuedVoucherPopup(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-[#C9A44A]/50 text-center space-y-4 text-xs"
          >
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 mx-auto flex items-center justify-center border border-emerald-200">
              <Gift size={24} />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">Shopping Voucher Ready!</p>
              <h3 className="font-mono text-2xl font-black text-[#930303] mt-1">{issuedVoucherPopup.code}</h3>
              <p className="text-sm font-bold text-stone-900 mt-1">
                Worth {formatINR(issuedVoucherPopup.totalValue)}
              </p>
              <p className="text-[11px] text-stone-600 mt-1.5 leading-relaxed">
                Saved to your Dashboard Vouchers (valid till <strong>{formatDate(issuedVoucherPopup.validUntil)}</strong>). Redeem it at any <strong>BL Jewels Showroom</strong> or apply this code during your next <strong>Online Checkout</strong>.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(issuedVoucherPopup.code);
                  setCopiedVoucher(issuedVoucherPopup.code);
                  setTimeout(() => setCopiedVoucher(''), 1800);
                }}
                className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedVoucher === issuedVoucherPopup.code ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                {copiedVoucher === issuedVoucherPopup.code ? 'Copied' : 'Copy Code'}
              </button>
              <Link
                to="/collections"
                className="px-5 py-2 bg-[#930303] hover:bg-[#7A0303] text-white rounded-xl font-bold inline-flex items-center gap-1"
              >
                <ShoppingBag size={13} /> Shop Jewellery &amp; Claim
              </Link>
              <button
                type="button"
                onClick={() => setIssuedVoucherPopup(null)}
                className="px-4 py-2 border border-stone-200 text-stone-700 rounded-xl font-semibold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      <GullakQuickPayModal
        isOpen={Boolean(quickPayId)}
        onClose={() => setQuickPayId('')}
        initialGullakId={quickPayId}
        onPaidSuccess={() => loadGullakData()}
      />
      <GullakEnrollModal
        isOpen={enrollOpen}
        onClose={() => setEnrollOpen(false)}
        config={config}
        onEnrolled={() => loadGullakData()}
      />
    </div>
  );
};
