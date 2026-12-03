import React, { useEffect, useState } from 'react';
import { X, Search, CheckCircle2, Printer, CreditCard, RotateCw, Calendar, ShieldCheck } from 'lucide-react';
import { gullakService } from '../../services/api';
import { openGullakReceiptWindow } from './gullakReceipt';
import { ShagunGullakLogoIcon } from './GullakIcons';

const formatINR = (val) => `₹${Number(val || 0).toLocaleString('en-IN')}`;
const formatDate = (d) =>
  d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

const loadRazorpaySdk = () =>
  new Promise((resolve) => {
    if (typeof window !== 'undefined' && window.Razorpay) return resolve(true);
    const existing = document.getElementById('razorpay-checkout-js');
    if (existing) {
      existing.onload = () => resolve(true);
      existing.onerror = () => resolve(false);
      return;
    }
    const script = document.createElement('script');
    script.id = 'razorpay-checkout-js';
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });

export const GullakQuickPayModal = ({ isOpen, onClose, initialGullakId = '', onPaidSuccess }) => {
  const [gullakIdInput, setGullakIdInput] = useState(initialGullakId || '');
  const [payerName, setPayerName] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [paying, setPaying] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [planSummary, setPlanSummary] = useState(null);
  const [receipt, setReceipt] = useState(null);

  useEffect(() => {
    if (!isOpen) {
      setErrorMsg('');
      setReceipt(null);
      setPlanSummary(null);
      setPayerName('');
      setPaying(false);
      return;
    }
    if (initialGullakId) {
      setGullakIdInput(initialGullakId);
      handleLookup(null, initialGullakId);
    }
  }, [isOpen, initialGullakId]);

  if (!isOpen) return null;

  const handleLookup = async (e, overrideId) => {
    if (e) e.preventDefault();
    const targetId = String(overrideId ?? gullakIdInput).trim().toUpperCase();
    if (!targetId) {
      setErrorMsg('Shagun Gullak ID is required.');
      return;
    }
    setErrorMsg('');
    setReceipt(null);
    setLookupLoading(true);
    try {
      const res = await gullakService.lookupById(targetId);
      setPlanSummary(res.planSummary || null);
    } catch (err) {
      setPlanSummary(null);
      setErrorMsg(err.response?.data?.message || 'Unable to find Shagun Gullak plan with this ID.');
    } finally {
      setLookupLoading(false);
    }
  };

  const handlePayNow = async () => {
    if (!planSummary?.nextInstallment) return;
    setErrorMsg('');
    setPaying(true);
    try {
      const initRes = await gullakService.initPay({
        gullakId: planSummary.gullakId,
        monthNumber: planSummary.nextInstallment.monthNumber,
      });

      const isMock = !initRes.order?.id || String(initRes.order.id).startsWith('order_sg_');
      const sdkLoaded = !isMock && (await loadRazorpaySdk());

      const finalizeVerification = async (rzpPayload) => {
        const verRes = await gullakService.verifyPay({
          gullakId: planSummary.gullakId,
          monthNumber: initRes.installmentNumber,
          razorpay_order_id: rzpPayload.razorpay_order_id,
          razorpay_payment_id: rzpPayload.razorpay_payment_id,
          razorpay_signature: rzpPayload.razorpay_signature,
          payerName: payerName.trim() || undefined,
          paidBy: initRes.paidBy || 'guest',
        });
        setReceipt(verRes.receipt);
        if (onPaidSuccess) onPaidSuccess(verRes);
      };

      if (isMock) {
        // Test/Mock Razorpay confirmation (only when backend explicitly returns test order_sg_*)
        await finalizeVerification({
          razorpay_order_id: initRes.order.id,
          razorpay_payment_id: `pay_sg_${Date.now()}`,
          razorpay_signature: `sig_sg_${Date.now()}`,
        });
        setPaying(false);
        return;
      }

      if (!sdkLoaded || typeof window.Razorpay !== 'function') {
        setErrorMsg('Razorpay payment gateway failed to load. Please check your connection and retry.');
        setPaying(false);
        return;
      }

      const rzp = new window.Razorpay({
        key: initRes.key,
        amount: initRes.order.amount,
        currency: 'INR',
        name: 'BL Jewels — Shagun Gullak',
        description: `${planSummary.gullakId} • Installment #${initRes.installmentNumber}`,
        order_id: initRes.order.id,
        theme: { color: '#930303' },
        handler: async (response) => {
          try {
            await finalizeVerification(response);
          } catch (err) {
            setErrorMsg(err.response?.data?.message || 'Payment verification failed.');
          } finally {
            setPaying(false);
          }
        },
        modal: {
          ondismiss: () => setPaying(false),
        },
      });
      rzp.on('payment.failed', (resp) => {
        setErrorMsg(`Payment failed: ${resp.error?.description || resp.error?.reason || 'Transaction declined'}`);
        setPaying(false);
      });
      rzp.open();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Unable to initiate installment payment.');
      setPaying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        className="relative bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl border border-stone-200 space-y-5 my-auto"
      >
        <div className="flex items-start justify-between border-b border-stone-200 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#FAF0ED] text-[#930303] flex items-center justify-center border border-[#930303]/15">
              <ShagunGullakLogoIcon size={24} />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-stone-900">Click to Pay Installment</h3>
              <p className="text-[11px] text-stone-500">Quick guest payment using Shagun Gullak ID</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-800 hover:bg-stone-100 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Lookup Form */}
        {!receipt && (
          <form onSubmit={handleLookup} className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search size={15} className="text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={gullakIdInput}
                onChange={(e) => setGullakIdInput(e.target.value.toUpperCase())}
                placeholder="Enter Gullak ID (e.g. GULLAK-4829-MILIN-543210)"
                className="w-full pl-9 pr-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-mono font-semibold text-stone-900 focus:outline-none focus:border-[#930303]"
              />
            </div>
            <button
              type="submit"
              disabled={lookupLoading}
              className="px-5 py-2.5 bg-[#930303] hover:bg-[#7A0303] text-white rounded-xl text-xs font-bold tracking-wide cursor-pointer disabled:opacity-50 shrink-0"
            >
              {lookupLoading ? 'CHECKING...' : 'GET DETAILS'}
            </button>
          </form>
        )}

        {errorMsg && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 font-medium">
            {errorMsg}
          </div>
        )}

        {/* Step 2: Plan Summary & Pay */}
        {planSummary && !receipt && (
          <div className="bg-[#FAF7F2] border border-stone-200 rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-stone-400">Subscriber</p>
                <p className="text-sm font-bold text-stone-900">{planSummary.maskedName}</p>
                <p className="text-[11px] text-stone-500">Mobile: {planSummary.maskedPhone}</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-bold uppercase tracking-wider text-stone-400">Progress</p>
                <p className="text-sm font-bold text-[#930303]">
                  {planSummary.paidCount} / {planSummary.tenureMonths} Paid
                </p>
                <p className="text-[11px] text-stone-500">Total: {formatINR(planSummary.totalPrincipalPaid)}</p>
              </div>
            </div>

            {planSummary.status === 'pending_kyc_verification' ? (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-1">
                <p className="font-bold">⏳ KYC Verification in Progress (24–48 Hours)</p>
                <p>
                  Your Aadhaar, PAN &amp; Nominee documents are currently under review. You will receive a celebratory email as soon as KYC is verified, and then your 1st installment payment will unlock here.
                </p>
              </div>
            ) : planSummary.status === 'kyc_rejected' ? (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 space-y-1">
                <p className="font-bold">KYC Document Re-Upload Required</p>
                <p>{planSummary.kycRejectionReason || 'Document mismatch / unclear photo. Please re-upload clear documents in My Account.'}</p>
              </div>
            ) : !['active', 'awaiting_first_payment'].includes(planSummary.status) ? (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                This plan is currently <strong>{planSummary.status.replaceAll('_', ' ')}</strong> and cannot accept payments.
              </div>
            ) : !planSummary.nextInstallment ? (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                All {planSummary.tenureMonths} monthly installments are complete! Maturity Date: {formatDate(planSummary.maturityDate)}.
              </div>
            ) : (
              <div className="space-y-3">
                {planSummary.status === 'awaiting_first_payment' && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-semibold flex items-center gap-2">
                    <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
                    <span>KYC Verified ✓ Pay your 1st installment below to activate your Shagun Gullak 10+1 plan!</span>
                  </div>
                )}
                <div className="flex items-center justify-between bg-white p-3.5 rounded-xl border border-stone-200">
                  <div>
                    <p className="text-xs font-bold text-stone-900">
                      Installment #{planSummary.nextInstallment.monthNumber} of {planSummary.tenureMonths}
                    </p>
                    <p className="text-[11px] text-stone-500 flex items-center gap-1 mt-0.5">
                      <Calendar size={12} /> Due Date: {formatDate(planSummary.nextInstallment.dueDate)}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-lg font-extrabold text-[#930303]">
                      {formatINR(planSummary.nextInstallment.amountDue)}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                    Payer Name (Optional — shown on receipt)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., Family Member / Self"
                    value={payerName}
                    onChange={(e) => setPayerName(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-stone-200 rounded-xl text-xs"
                  />
                </div>

                <button
                  type="button"
                  disabled={paying}
                  onClick={handlePayNow}
                  className="w-full py-3 bg-gradient-to-r from-[#930303] to-[#7A0303] hover:from-[#7A0303] hover:to-[#5C0202] text-white rounded-xl text-xs font-bold tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-md"
                >
                  {paying ? (
                    <>
                      <RotateCw size={15} className="animate-spin" />
                      <span>PROCESSING PAYMENT...</span>
                    </>
                  ) : (
                    <>
                      <CreditCard size={15} />
                      <span>PAY {formatINR(planSummary.nextInstallment.amountDue)} NOW</span>
                    </>
                  )}
                </button>
              </div>
            )}

            <p className="text-[10px] text-stone-400 flex items-center gap-1.5">
              <ShieldCheck size={13} className="text-emerald-600 shrink-0" />
              Receipt is generated instantly for download &amp; emailed to the registered subscriber.
            </p>
          </div>
        )}

        {/* Step 3: Payment Success + Instant Guest Receipt Download */}
        {receipt && (
          <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-5 space-y-4 text-center">
            <CheckCircle2 size={38} className="mx-auto text-emerald-600" />
            <div>
              <h4 className="font-display text-lg font-bold text-stone-900">Installment Payment Confirmed!</h4>
              <p className="text-xs text-stone-600 mt-1">
                Receipt <strong>{receipt.receiptNumber}</strong> for <strong>{receipt.gullakId}</strong> (Month #{receipt.monthNumber}) has been generated and sent to subscriber email.
              </p>
            </div>
            <div className="bg-white rounded-xl p-3.5 border border-emerald-200 text-xs space-y-1 text-left">
              <div className="flex justify-between">
                <span className="text-stone-500">Amount Paid</span>
                <strong className="text-[#930303]">{formatINR(receipt.amountPaid)}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Transaction Ref</span>
                <span className="font-mono">{receipt.transactionId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Total Principal Paid</span>
                <strong>{formatINR(receipt.totalPrincipalPaid)}</strong>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 justify-center">
              <button
                type="button"
                onClick={() => openGullakReceiptWindow(receipt)}
                className="px-5 py-2.5 bg-[#930303] hover:bg-[#7A0303] text-white rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer shadow-sm"
              >
                <Printer size={15} />
                <span>Print / Download Receipt (PDF)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setReceipt(null);
                  handleLookup(null, receipt.gullakId);
                }}
                className="px-4 py-2.5 bg-white border border-stone-200 text-stone-700 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
