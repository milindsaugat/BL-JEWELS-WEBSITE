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
} from 'lucide-react';
import { gullakService, uploadService } from '../../services/api';
import { openGullakReceiptWindow } from './gullakReceipt';
import { GullakQuickPayModal } from './GullakQuickPayModal';
import { GullakEnrollModal } from './GullakEnrollModal';
import { ShagunGullakLogoIcon } from './GullakIcons';

const formatINR = (val) => `₹${Number(val || 0).toLocaleString('en-IN')}`;
const formatDate = (d) =>
  d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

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
  const [uploadingKyc, setUploadingKyc] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [copiedVoucher, setCopiedVoucher] = useState('');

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

  const handleKycFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingKyc(true);
    try {
      const res = await uploadService.uploadImage(file, 'bl-jewels/gullak-kyc');
      if (res?.url) {
        setKycUrl(res.url);
        setKycPublicId(res.publicId || '');
      }
    } catch {
      setMsg({ type: 'error', text: 'Failed to upload ID proof image.' });
    } finally {
      setUploadingKyc(false);
    }
  };

  const handleSubmitMissingKyc = async (e) => {
    e.preventDefault();
    if (!activePlan || !kycNumber.trim() || !kycUrl) {
      setMsg({ type: 'error', text: 'Please enter ID number and upload document photo.' });
      return;
    }
    setBusy(true);
    try {
      const res = await gullakService.submitKyc(activePlan._id, {
        idProofType: kycType,
        idProofNumber: kycNumber.trim(),
        idProofUrl: kycUrl,
        idProofPublicId: kycPublicId,
      });
      setMsg({ type: 'success', text: res.message || 'KYC submitted for Admin verification.' });
      loadGullakData();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'KYC submission failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleEarlyRedeem = async () => {
    if (!activePlan) return;
    const bonusText =
      activePlan.lateCount > 2
        ? '0% bonus (more than 2 late payments)'
        : activePlan.paidCount >= 7
        ? '50% of one installment bonus'
        : '25% of one installment bonus';
    if (
      !window.confirm(
        `Redeem ${activePlan.gullakId} early now?\n\nYou have paid ${activePlan.paidCount} installments (${bonusText}). A 7-month shopping voucher will be issued and the plan will close.`
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      const res = await gullakService.redeemEarly(activePlan._id);
      setMsg({ type: 'success', text: `Voucher ${res.voucher?.code} worth ${formatINR(res.voucher?.totalValue)} issued!` });
      loadGullakData();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Early redemption failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleCancelPlan = async () => {
    if (!activePlan) return;
    const reason = window.prompt(
      `Cancel ${activePlan.gullakId}?\n\nPer T&C: Cash refunds are NOT issued on subscriber cancellation. You will receive a shopping voucher for your principal paid (${formatINR(activePlan.totalPrincipalPaid)}), valid 7 months.\n\nEnter cancellation reason:`,
      'Personal requirement'
    );
    if (reason === null) return;
    setBusy(true);
    try {
      const res = await gullakService.cancelPlan(activePlan._id, reason);
      setMsg({ type: 'success', text: res.message || 'Plan cancelled & principal voucher issued.' });
      loadGullakData();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Cancellation failed.' });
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
                {al.type !== 'kyc_pending' && (
                  <button
                    type="button"
                    onClick={() => setQuickPayId(al.gullakId)}
                    className="px-3 py-1 bg-[#930303] text-white rounded-lg text-[11px] font-bold cursor-pointer"
                  >
                    Pay Now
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

              {activePlan.status === 'active' && activePlan.paidCount < activePlan.tenureMonths && (
                <button
                  type="button"
                  onClick={() => setQuickPayId(activePlan.gullakId)}
                  className="px-5 py-2.5 bg-[#930303] hover:bg-[#7A0303] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <CreditCard size={14} /> Pay Next Installment
                </button>
              )}
            </div>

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
                      activePlan.status === 'active' && (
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
            {activePlan.status === 'active' && (
              <div className="pt-3 border-t border-stone-200 flex flex-wrap items-center justify-between gap-3">
                <p className="text-[11px] text-stone-500">
                  Early redemption unlocks after 5 paid installments (6th month onwards).
                </p>
                <div className="flex flex-wrap gap-2">
                  {activePlan.paidCount >= 5 && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleEarlyRedeem}
                      className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold cursor-pointer"
                    >
                      Redeem Early ({activePlan.eligibleDiscountPercent}% Bonus)
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleCancelPlan}
                    className="px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    Cancel Plan (Voucher Only)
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
                <p>
                  <strong>KYC Status:</strong>{' '}
                  <span className="uppercase font-bold text-stone-900">
                    {activePlan.subscriberDetails?.kycStatus}
                  </span>{' '}
                  (Deadline: {formatDate(activePlan.subscriberDetails?.kycDueDate)})
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#FAF7F2] border border-stone-200 space-y-1.5">
                <p className="font-bold text-[#930303] uppercase text-[10px] tracking-wider">Nominee Details</p>
                <p><strong>Nominee Name:</strong> {activePlan.nomineeDetails?.name}</p>
                <p><strong>Relationship:</strong> {activePlan.nomineeDetails?.relationship}</p>
                <p><strong>Nominee Phone:</strong> {activePlan.nomineeDetails?.phone}</p>
                <p className="text-[11px] text-stone-500 pt-1">
                  Plan is non-transferable. Nominee has the right to pay balance installments and claim jewellery in event of subscriber&apos;s demise.
                </p>
              </div>
            </div>

            {/* Allow one-time KYC upload ONLY if proof is pending or rejected */}
            {['pending', 'rejected'].includes(activePlan.subscriberDetails?.kycStatus) && (
              <form onSubmit={handleSubmitMissingKyc} className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-3 text-xs">
                <p className="font-bold text-amber-950">
                  Submit Missing ID Proof (Required before {formatDate(activePlan.subscriberDetails?.kycDueDate)})
                </p>
                {activePlan.subscriberDetails?.kycRejectionReason && (
                  <p className="text-red-700">Previous submission rejected: {activePlan.subscriberDetails.kycRejectionReason}</p>
                )}
                <div className="grid sm:grid-cols-3 gap-2.5">
                  <select
                    value={kycType}
                    onChange={(e) => setKycType(e.target.value)}
                    className="px-3 py-2 bg-white border border-stone-200 rounded-lg"
                  >
                    <option value="aadhaar">Aadhaar Card</option>
                    <option value="pan">PAN Card</option>
                    <option value="passport">Passport</option>
                  </select>
                  <input
                    type="text"
                    placeholder="ID Proof Number"
                    value={kycNumber}
                    onChange={(e) => setKycNumber(e.target.value)}
                    className="px-3 py-2 bg-white border border-stone-200 rounded-lg"
                  />
                  <label className="px-3 py-2 bg-[#930303] text-white rounded-lg font-semibold text-center cursor-pointer flex items-center justify-center gap-1.5">
                    <UploadCloud size={14} />
                    <span>{uploadingKyc ? 'Uploading...' : kycUrl ? '✓ Uploaded' : 'Upload ID'}</span>
                    <input type="file" accept="image/*,.pdf" className="hidden" onChange={handleKycFile} />
                  </label>
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 bg-stone-900 text-white rounded-lg text-xs font-bold cursor-pointer"
                >
                  Submit KYC Document
                </button>
              </form>
            )}
          </div>

          {/* VOUCHERS WALLET */}
          {vouchers.length > 0 && (
            <div className="bg-white rounded-2xl border border-stone-200 p-5 sm:p-6 space-y-3">
              <h3 className="text-sm font-bold text-stone-900">Your Shagun Gullak Vouchers</h3>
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
                      Valid till: <strong>{formatDate(v.validUntil)}</strong> &bull; {v.isUsed ? 'REDEEMED' : 'READY TO APPLY AT CHECKOUT'}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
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
