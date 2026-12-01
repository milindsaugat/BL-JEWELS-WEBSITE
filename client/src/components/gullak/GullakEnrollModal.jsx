import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  X,
  CheckCircle2,
  Upload,
  Lock,
  Printer,
  RotateCw,
  ShieldCheck,
  CreditCard,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react';
import { gullakService, uploadService } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { openGullakReceiptWindow } from './gullakReceipt';
import { ShagunGullakLogoIcon } from './GullakIcons';

const formatINR = (val) => `₹${Number(val || 0).toLocaleString('en-IN')}`;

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

export const GullakEnrollModal = ({
  isOpen,
  onClose,
  config,
  initialAmount = 5000,
  initialPhone = '',
  onEnrolled,
}) => {
  const { user, isAuthenticated } = useAuthStore();
  const navigate = useNavigate();

  const minAmt = Number(config?.minInstallmentAmount || 1000);
  const stepAmt = Number(config?.installmentStep || 100);
  const maxAmt = Number(config?.maxInstallmentAmount || 500000);

  const [step, setStep] = useState(1); // 1: Plan & Pay Date | 2: Subscriber & KYC | 3: Nominee & Pay 1st | 4: Confirmed
  const [monthlyAmount, setMonthlyAmount] = useState(initialAmount || 5000);
  const [dueDayOfMonth, setDueDayOfMonth] = useState(new Date().getDate() > 28 ? 28 : new Date().getDate());

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState(initialPhone || '');
  const [email, setEmail] = useState('');
  const [dob, setDob] = useState('');
  const [isResidentIndian, setIsResidentIndian] = useState(true);
  const [panNumber, setPanNumber] = useState('');
  const [submitKycNow, setSubmitKycNow] = useState(true);
  const [idProofType, setIdProofType] = useState('aadhaar');
  const [idProofNumber, setIdProofNumber] = useState('');
  const [idProofUrl, setIdProofUrl] = useState('');
  const [idProofPublicId, setIdProofPublicId] = useState('');
  const [uploadingDoc, setUploadingDoc] = useState(false);

  const [nomineeName, setNomineeName] = useState('');
  const [nomineeRelationship, setNomineeRelationship] = useState('Spouse');
  const [nomineePhone, setNomineePhone] = useState('');
  const [nomineeDob, setNomineeDob] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [enrolledPlan, setEnrolledPlan] = useState(null);
  const [firstReceipt, setFirstReceipt] = useState(null);

  useEffect(() => {
    if (isOpen) {
      setStep(1);
      setErrorMsg('');
      setEnrolledPlan(null);
      setFirstReceipt(null);
      if (initialAmount) setMonthlyAmount(initialAmount);
      if (initialPhone) setPhone(initialPhone);
      if (user) {
        setFullName((prev) => prev || user.name || '');
        setPhone((prev) => prev || user.phone || '');
        setEmail((prev) => prev || user.email || '');
        setPanNumber((prev) => prev || user.panNumber || '');
      }
    }
  }, [isOpen, initialAmount, initialPhone, user]);

  // Live Gullak ID preview matching GULLAK-XXXX-AAAAA-MMMMMM
  const gullakIdPreview = useMemo(() => {
    const cleanAlpha = String(fullName || '')
      .toUpperCase()
      .replace(/[^A-Z]/g, '');
    const fiveLetters = cleanAlpha ? cleanAlpha.padEnd(5, 'X').slice(0, 5) : 'XXXXX';
    const digits = String(phone || '').replace(/\D/g, '');
    const lastSix = digits.length >= 6 ? digits.slice(-6) : 'XXXXXX';
    return `GULLAK-XXXX-${fiveLetters}-${lastSix}`;
  }, [fullName, phone]);

  if (!isOpen) return null;

  if (!isAuthenticated) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs">
        <div className="bg-white rounded-3xl max-w-md w-full p-6 text-center space-y-4 shadow-2xl border border-stone-200">
          <div className="w-12 h-12 rounded-2xl bg-[#FAF0ED] text-[#930303] mx-auto flex items-center justify-center">
            <ShagunGullakLogoIcon size={28} />
          </div>
          <h3 className="font-display text-xl font-bold text-stone-900">Sign In to Start Shagun Gullak</h3>
          <p className="text-xs text-stone-600 leading-relaxed">
            For KYC compliance, nominee protection, and issuing your exclusive 10+1 voucher, please sign in or create an account first.
          </p>
          <div className="flex gap-2.5 justify-center pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 border border-stone-200 rounded-xl text-xs font-semibold text-stone-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                navigate('/auth?next=/shagun-gullak');
              }}
              className="px-5 py-2.5 bg-[#930303] hover:bg-[#7A0303] text-white rounded-xl text-xs font-bold cursor-pointer"
            >
              Sign In / Register →
            </button>
          </div>
        </div>
      </div>
    );
  }

  const validateStep1 = () => {
    const amt = Number(monthlyAmount);
    if (!Number.isFinite(amt) || amt < minAmt || amt > maxAmt || amt % stepAmt !== 0) {
      setErrorMsg(
        `Monthly installment must be between ${formatINR(minAmt)} and ${formatINR(maxAmt)} in multiples of ₹${stepAmt}.`
      );
      return false;
    }
    setErrorMsg('');
    return true;
  };

  const validateStep2 = () => {
    if (!fullName.trim() || !phone.trim() || !email.trim() || !dob) {
      setErrorMsg('Please fill Full Name, Mobile Number, Email and Date of Birth.');
      return false;
    }
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10) {
      setErrorMsg('Please enter a valid 10-digit mobile number.');
      return false;
    }
    const birth = new Date(dob);
    const now = new Date();
    let age = now.getFullYear() - birth.getFullYear();
    const m = now.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) age--;
    if (age < 18) {
      setErrorMsg('Subscriber must be 18 years or older to enroll in Shagun Gullak.');
      return false;
    }
    if (!isResidentIndian) {
      setErrorMsg('Subscriber must confirm Resident Indian status.');
      return false;
    }
    if (submitKycNow && (!idProofNumber.trim() || !idProofUrl)) {
      setErrorMsg('Please upload your valid ID proof document or uncheck "Submit ID proof now" (must submit within 30 days).');
      return false;
    }
    setErrorMsg('');
    return true;
  };

  const handleDocUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingDoc(true);
    setErrorMsg('');
    try {
      const res = await uploadService.uploadImage(file, 'bl-jewels/gullak-kyc');
      if (res?.url) {
        setIdProofUrl(res.url);
        setIdProofPublicId(res.publicId || '');
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Document upload failed.');
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleCompleteEnrollment = async (e) => {
    e.preventDefault();
    if (!nomineeName.trim() || !nomineeRelationship.trim() || !nomineePhone.trim()) {
      setErrorMsg('Nominee full name, relationship and contact number are required.');
      return;
    }
    if (!acceptedTerms) {
      setErrorMsg('Please accept the Shagun Gullak 10+1 Terms & Conditions and lock policy.');
      return;
    }

    setErrorMsg('');
    setSubmitting(true);
    try {
      const initRes = await gullakService.initEnrollPay(Number(monthlyAmount));
      const isMock = !initRes.order?.id || String(initRes.order.id).startsWith('order_sg_');
      const sdkLoaded = !isMock && (await loadRazorpaySdk());

      const finalizeEnrollment = async (rzpPayload) => {
        const enrollRes = await gullakService.enroll({
          monthlyAmount: Number(monthlyAmount),
          dueDayOfMonth: Number(dueDayOfMonth),
          subscriberDetails: {
            fullName: fullName.trim(),
            phone: phone.trim(),
            email: email.trim(),
            dob,
            isResidentIndian,
            panNumber: panNumber.trim(),
            idProofType: submitKycNow ? idProofType : 'pending',
            idProofNumber: submitKycNow ? idProofNumber.trim() : '',
            idProofUrl: submitKycNow ? idProofUrl : '',
            idProofPublicId: submitKycNow ? idProofPublicId : '',
          },
          nomineeDetails: {
            name: nomineeName.trim(),
            relationship: nomineeRelationship.trim(),
            phone: nomineePhone.trim(),
            dob: nomineeDob || null,
          },
          razorpay_order_id: rzpPayload.razorpay_order_id,
          razorpay_payment_id: rzpPayload.razorpay_payment_id,
          razorpay_signature: rzpPayload.razorpay_signature,
          paymentMethod: 'razorpay',
        });

        setEnrolledPlan(enrollRes.plan);
        setFirstReceipt(enrollRes.receipt);
        setStep(4);
        if (onEnrolled) onEnrolled(enrollRes.plan);
      };

      if (!sdkLoaded || isMock) {
        await finalizeEnrollment({
          razorpay_order_id: initRes.order.id,
          razorpay_payment_id: `pay_sg_init_${Date.now()}`,
          razorpay_signature: `sig_sg_init_${Date.now()}`,
        });
        setSubmitting(false);
        return;
      }

      const rzp = new window.Razorpay({
        key: initRes.key,
        amount: initRes.order.amount,
        currency: 'INR',
        name: 'BL Jewels — Shagun Gullak 10+1',
        description: `1st Installment Subscription (${formatINR(monthlyAmount)}/mo)`,
        order_id: initRes.order.id,
        prefill: { name: fullName, email, contact: phone },
        theme: { color: '#930303' },
        handler: async (response) => {
          try {
            await finalizeEnrollment(response);
          } catch (err) {
            setErrorMsg(err.response?.data?.message || 'Enrollment failed.');
          } finally {
            setSubmitting(false);
          }
        },
        modal: {
          ondismiss: () => setSubmitting(false),
        },
      });
      rzp.open();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Unable to start enrollment.');
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/65 backdrop-blur-xs overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        className="relative bg-white rounded-3xl max-w-2xl w-full p-5 sm:p-7 shadow-2xl border border-stone-200 space-y-5 my-auto max-h-[92vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between border-b border-stone-200 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#FAF0ED] text-[#930303] flex items-center justify-center border border-[#930303]/15">
              <ShagunGullakLogoIcon size={26} />
            </div>
            <div>
              <h3 className="font-display text-xl font-bold text-stone-900">Start Your Shagun Gullak (10+1)</h3>
              <p className="text-[11px] text-stone-500">
                {step < 4 ? `Step ${step} of 3 • Personal & Nominee details lock after registration` : 'Subscription Confirmed'}
              </p>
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

        {errorMsg && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 font-medium">
            {errorMsg}
          </div>
        )}

        {/* STEP 1: AMOUNT & PAY DATE */}
        {step === 1 && (
          <div className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-stone-800 mb-1.5">
                Monthly Installment Amount (Min {formatINR(minAmt)}, multiples of ₹{stepAmt}) *
              </label>
              <input
                type="number"
                min={minAmt}
                step={stepAmt}
                max={maxAmt}
                value={monthlyAmount}
                onChange={(e) => setMonthlyAmount(e.target.value)}
                className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl text-base font-bold text-[#930303]"
              />
              <div className="flex flex-wrap gap-2 mt-2">
                {(config?.quickAmountPresets || [2000, 5000, 10000, 25000]).map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setMonthlyAmount(amt)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${
                      Number(monthlyAmount) === amt
                        ? 'bg-[#930303] text-white border-[#930303]'
                        : 'bg-white text-stone-700 border-stone-200 hover:border-[#930303]'
                    }`}
                  >
                    {formatINR(amt)}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block font-bold text-stone-800 mb-1.5">Preferred Monthly Pay Date (1st–28th) *</label>
              <select
                value={dueDayOfMonth}
                onChange={(e) => setDueDayOfMonth(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-semibold"
              >
                {Array.from({ length: 28 }, (_, i) => i + 1).map((day) => (
                  <option key={day} value={day}>
                    {day}th of every month
                  </option>
                ))}
              </select>
            </div>

            <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-stone-200 grid grid-cols-3 gap-3 text-center">
              <div>
                <p className="text-[10px] uppercase text-stone-500 font-semibold">You Pay (10 Mo)</p>
                <p className="text-sm font-bold text-stone-900 mt-0.5">{formatINR(Number(monthlyAmount || 0) * 10)}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-emerald-700 font-semibold">11th Mo Bonus</p>
                <p className="text-sm font-bold text-emerald-700 mt-0.5">+{formatINR(Number(monthlyAmount || 0))}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-[#930303] font-semibold">Jewellery Worth</p>
                <p className="text-sm font-extrabold text-[#930303] mt-0.5">{formatINR(Number(monthlyAmount || 0) * 11)}</p>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => validateStep1() && setStep(2)}
                className="px-6 py-2.5 bg-[#930303] hover:bg-[#7A0303] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <span>Next: Subscriber &amp; KYC</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: SUBSCRIBER KYC & DOCUMENT UPLOAD */}
        {step === 2 && (
          <div className="space-y-4 text-xs">
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-stone-700 mb-1">Subscriber Full Name *</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="First Name + Surname"
                  className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-stone-700 mb-1">Mobile Number *</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-stone-700 mb-1">Email Address *</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-stone-700 mb-1">Date of Birth (18+ Mandatory) *</label>
                <input
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl"
                />
              </div>
            </div>

            <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 flex items-center justify-between">
              <span className="text-[11px] text-amber-900 font-medium">Preview Gullak ID Format:</span>
              <span className="font-mono font-bold text-[#930303]">{gullakIdPreview}</span>
            </div>

            <label className="flex items-center gap-2 font-medium text-stone-700 cursor-pointer">
              <input
                type="checkbox"
                checked={isResidentIndian}
                onChange={(e) => setIsResidentIndian(e.target.checked)}
                className="accent-[#930303] w-4 h-4"
              />
              <span>I confirm I am a Resident Indian aged 18 years or above.</span>
            </label>

            <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-stone-200 space-y-3">
              <label className="flex items-center justify-between font-bold text-stone-800 cursor-pointer">
                <span>Upload Valid ID Proof Now (Recommended)</span>
                <input
                  type="checkbox"
                  checked={submitKycNow}
                  onChange={(e) => setSubmitKycNow(e.target.checked)}
                  className="accent-[#930303]"
                />
              </label>

              {submitKycNow ? (
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-stone-600 mb-1">ID Document Type</label>
                    <select
                      value={idProofType}
                      onChange={(e) => setIdProofType(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-stone-200 rounded-xl"
                    >
                      <option value="aadhaar">Aadhaar Card</option>
                      <option value="pan">PAN Card</option>
                      <option value="passport">Passport</option>
                      <option value="voter_id">Voter ID</option>
                      <option value="driving_license">Driving License</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-stone-600 mb-1">ID Document Number *</label>
                    <input
                      type="text"
                      value={idProofNumber}
                      onChange={(e) => setIdProofNumber(e.target.value)}
                      placeholder="Enter ID number"
                      className="w-full px-3 py-2 bg-white border border-stone-200 rounded-xl"
                    />
                  </div>
                  <div className="sm:col-span-2 flex items-center gap-3">
                    <label className="px-4 py-2 bg-[#930303] text-white rounded-xl font-semibold cursor-pointer inline-flex items-center gap-1.5">
                      <Upload size={13} />
                      <span>{uploadingDoc ? 'Uploading...' : idProofUrl ? 'Re-upload ID Proof' : 'Upload ID Image / PDF'}</span>
                      <input type="file" accept="image/*,.pdf" className="hidden" onChange={handleDocUpload} />
                    </label>
                    {idProofUrl && <span className="text-emerald-700 font-semibold">✓ Document uploaded</span>}
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-amber-800">
                  Note: Valid ID proof must be submitted within 30 days of enrollment, otherwise BL Jewels reserves the right to cancel &amp; refund the plan.
                </p>
              )}
            </div>

            <div className="flex justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-4 py-2 border border-stone-200 rounded-xl font-semibold text-stone-700 flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft size={14} /> Back
              </button>
              <button
                type="button"
                onClick={() => validateStep2() && setStep(3)}
                className="px-6 py-2.5 bg-[#930303] hover:bg-[#7A0303] text-white rounded-xl font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <span>Next: Nominee &amp; Pay 1st Installment</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: NOMINEE DETAILS & 1ST INSTALLMENT PAYMENT */}
        {step === 3 && (
          <form onSubmit={handleCompleteEnrollment} className="space-y-4 text-xs">
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-stone-700 mb-1">Nominee Full Name *</label>
                <input
                  type="text"
                  required
                  value={nomineeName}
                  onChange={(e) => setNomineeName(e.target.value)}
                  className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-stone-700 mb-1">Relationship with Subscriber *</label>
                <select
                  value={nomineeRelationship}
                  onChange={(e) => setNomineeRelationship(e.target.value)}
                  className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl"
                >
                  <option value="Spouse">Spouse</option>
                  <option value="Mother">Mother</option>
                  <option value="Father">Father</option>
                  <option value="Son">Son</option>
                  <option value="Daughter">Daughter</option>
                  <option value="Sibling">Sibling</option>
                  <option value="Other Legal Heir">Other Legal Heir</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-stone-700 mb-1">Nominee Contact Number *</label>
                <input
                  type="tel"
                  required
                  value={nomineePhone}
                  onChange={(e) => setNomineePhone(e.target.value)}
                  className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-stone-700 mb-1">Nominee Date of Birth (Optional)</label>
                <input
                  type="date"
                  value={nomineeDob}
                  onChange={(e) => setNomineeDob(e.target.value)}
                  className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl"
                />
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#FAF0ED] border border-[#930303]/20 text-[11px] text-stone-700 flex items-start gap-2">
              <Lock size={15} className="text-[#930303] shrink-0 mt-0.5" />
              <span>
                <strong>Regulatory Lock Notice:</strong> Your subscriber details and nominee details will be permanently locked in your dashboard once enrolled and cannot be changed online.
              </span>
            </div>

            <label className="flex items-start gap-2 text-[11px] text-stone-700 cursor-pointer">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="accent-[#930303] w-4 h-4 mt-0.5"
              />
              <span>
                I accept all BL Jewels Shagun Gullak 10+1 Terms &amp; Conditions (no interest paid, non-transferable, voucher-only redemption excluding coins, silver &amp; loose solitaires).
              </span>
            </label>

            <div className="flex justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="px-4 py-2 border border-stone-200 rounded-xl font-semibold text-stone-700 flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft size={14} /> Back
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-3 bg-gradient-to-r from-[#930303] to-[#7A0303] text-white rounded-xl font-bold flex items-center gap-2 cursor-pointer shadow-md"
              >
                {submitting ? (
                  <>
                    <RotateCw size={15} className="animate-spin" />
                    <span>Processing 1st Installment...</span>
                  </>
                ) : (
                  <>
                    <CreditCard size={15} />
                    <span>Pay {formatINR(monthlyAmount)} &amp; Generate Gullak ID</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* STEP 4: ENROLLED CONFIRMATION */}
        {step === 4 && enrolledPlan && (
          <div className="p-5 bg-emerald-50/70 border border-emerald-200 rounded-2xl text-center space-y-4">
            <CheckCircle2 size={42} className="mx-auto text-emerald-600" />
            <div>
              <p className="text-xs uppercase font-bold tracking-wider text-emerald-800">Shagun Gullak Activated!</p>
              <h4 className="font-mono text-2xl font-black text-[#930303] mt-1">{enrolledPlan.gullakId}</h4>
              <p className="text-xs text-stone-600 mt-1">
                Installment #1 ({formatINR(enrolledPlan.monthlyAmount)}) is confirmed. Save your Gullak ID to pay anytime via Click to Pay or track in My Account.
              </p>
            </div>

            <div className="flex flex-wrap justify-center gap-2.5 pt-1">
              {firstReceipt && (
                <button
                  type="button"
                  onClick={() => openGullakReceiptWindow(firstReceipt)}
                  className="px-5 py-2.5 bg-[#930303] hover:bg-[#7A0303] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer size={14} />
                  <span>Print / Download Receipt</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate('/account?tab=gullak');
                }}
                className="px-5 py-2.5 bg-white border border-stone-200 hover:border-[#930303] text-stone-800 rounded-xl text-xs font-semibold cursor-pointer"
              >
                View Timeline in Dashboard →
              </button>
            </div>
            <p className="text-[10px] text-stone-400 flex items-center justify-center gap-1">
              <ShieldCheck size={12} className="text-emerald-600" />
              Payment reminders start 5 days before every monthly due date (3 emails/day).
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
