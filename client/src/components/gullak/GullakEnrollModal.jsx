import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  X,
  CheckCircle2,
  Upload,
  Lock,
  RotateCw,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  Clock,
  FileCheck2,
  MapPin,
  ExternalLink,
  Eye,
  FileText,
  ZoomIn,
  Mail,
} from 'lucide-react';
import { gullakService, uploadService } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { ShagunGullakLogoIcon } from './GullakIcons';

const formatINR = (val) => `₹${Number(val || 0).toLocaleString('en-IN')}`;
const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
const PINCODE_REGEX = /^\d{6}$/;

const formatAadhaarInput = (val = '') =>
  String(val || '')
    .replace(/\D/g, '')
    .slice(0, 12)
    .replace(/(\d{4})(?=\d)/g, '$1-');

const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Delhi (NCT)',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu & Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Chandigarh',
  'Andaman & Nicobar Islands',
  'Dadra & Nagar Haveli and Daman & Diu',
  'Lakshadweep',
];

const isPdfUrl = (url = '') => /\.pdf(\?|$)/i.test(String(url || ''));

const DocUploadTile = ({ label, url, uploading, onUpload, onPreview }) => (
  <div className="p-3 rounded-xl bg-white border border-stone-200 flex flex-col justify-between gap-2.5">
    <div className="flex items-center justify-between gap-1.5">
      <span className="text-[11px] font-bold text-stone-800 leading-tight">{label} *</span>
      {url && (
        <span className="text-[10px] font-bold text-emerald-700 inline-flex items-center gap-0.5 shrink-0">
          <FileCheck2 size={11} /> Ready
        </span>
      )}
    </div>

    {url && (
      <button
        type="button"
        onClick={() => onPreview({ label, url })}
        className="group relative w-full h-24 rounded-lg overflow-hidden border border-stone-200 bg-stone-50 flex items-center justify-center cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#930303]/40"
      >
        {isPdfUrl(url) ? (
          <div className="flex flex-col items-center justify-center gap-1 text-stone-700 p-2">
            <FileText size={24} className="text-[#930303]" />
            <span className="text-[10px] font-bold">PDF Document Uploaded</span>
          </div>
        ) : (
          <img
            src={url}
            alt={label}
            className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
          />
        )}
        <span className="absolute inset-0 bg-black/0 group-hover:bg-black/35 transition-colors flex items-center justify-center">
          <span className="opacity-0 group-hover:opacity-100 transition-opacity px-2.5 py-1 rounded-full bg-white/95 text-stone-900 text-[10px] font-bold inline-flex items-center gap-1 shadow-sm">
            <ZoomIn size={11} /> Preview
          </span>
        </span>
      </button>
    )}

    <div className="flex items-center gap-1.5">
      <label
        className={`flex-1 px-2.5 py-2 rounded-lg text-[11px] font-semibold cursor-pointer flex items-center justify-center gap-1.5 border transition-colors ${
          url
            ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
            : 'bg-[#930303] text-white border-[#930303] hover:bg-[#7A0303]'
        }`}
      >
        {uploading ? <RotateCw size={12} className="animate-spin" /> : <Upload size={12} />}
        <span>{uploading ? 'Uploading...' : url ? 'Replace' : 'Upload Photo / PDF'}</span>
        <input type="file" accept="image/*,.pdf" className="hidden" onChange={onUpload} />
      </label>
      {url && (
        <button
          type="button"
          onClick={() => onPreview({ label, url })}
          title={`Preview ${label}`}
          className="px-2.5 py-2 rounded-lg text-[11px] font-semibold border border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-700 inline-flex items-center gap-1 cursor-pointer shrink-0"
        >
          <Eye size={12} />
        </button>
      )}
    </div>
  </div>
);

export const GullakEnrollModal = ({
  isOpen,
  onClose,
  config,
  initialAmount = 5000,
  initialPhone = '',
  onEnrolled,
}) => {
  const { user, isAuthenticated, setSession } = useAuthStore();
  const navigate = useNavigate();

  const minAmt = Number(config?.minInstallmentAmount || 1000);
  const stepAmt = Number(config?.installmentStep || 100);
  const maxAmt = Number(config?.maxInstallmentAmount || 500000);

  const [step, setStep] = useState(1); // 1: Plan | 2: Subscriber Address & KYC | 3: Nominee Address & KYC | 4: Submitted
  const [monthlyAmount, setMonthlyAmount] = useState(initialAmount || 5000);
  const [dueDayOfMonth, setDueDayOfMonth] = useState(new Date().getDate() > 28 ? 28 : new Date().getDate());

  // Subscriber Details + Address + Real Docs
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState(initialPhone || '');
  const [email, setEmail] = useState('');
  const [dob, setDob] = useState('');
  const [isResidentIndian, setIsResidentIndian] = useState(true);
  const [subAddressLine, setSubAddressLine] = useState('');
  const [subCity, setSubCity] = useState('');
  const [subState, setSubState] = useState('');
  const [subPincode, setSubPincode] = useState('');
  const [subAadhaarNumber, setSubAadhaarNumber] = useState('');
  const [subAadhaarFront, setSubAadhaarFront] = useState({ url: '', publicId: '' });
  const [subAadhaarBack, setSubAadhaarBack] = useState({ url: '', publicId: '' });
  const [subPanNumber, setSubPanNumber] = useState('');
  const [subPanCard, setSubPanCard] = useState({ url: '', publicId: '' });

  // Nominee Details + Address + Real Docs
  const [nomineeName, setNomineeName] = useState('');
  const [nomineeRelationship, setNomineeRelationship] = useState('Spouse');
  const [nomineePhone, setNomineePhone] = useState('');
  const [nomineeEmail, setNomineeEmail] = useState('');
  const [nomineeDob, setNomineeDob] = useState('');
  const [sameAsSubAddress, setSameAsSubAddress] = useState(true);
  const [nomAddressLine, setNomAddressLine] = useState('');
  const [nomCity, setNomCity] = useState('');
  const [nomState, setNomState] = useState('');
  const [nomPincode, setNomPincode] = useState('');
  const [nomAadhaarNumber, setNomAadhaarNumber] = useState('');
  const [nomAadhaarFront, setNomAadhaarFront] = useState({ url: '', publicId: '' });
  const [nomAadhaarBack, setNomAadhaarBack] = useState({ url: '', publicId: '' });
  const [nomPanNumber, setNomPanNumber] = useState('');
  const [nomPanCard, setNomPanCard] = useState({ url: '', publicId: '' });

  const [uploadingField, setUploadingField] = useState('');
  const [previewDoc, setPreviewDoc] = useState(null); // { label, url }
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [enrolledPlan, setEnrolledPlan] = useState(null);

  // Email-only OTP verification state (no mobile OTP)
  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [emailOtpInput, setEmailOtpInput] = useState('');
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [otpInfoMsg, setOtpInfoMsg] = useState('');
  const [emailServerOtp, setEmailServerOtp] = useState('');
  const [verifiedEmail, setVerifiedEmail] = useState('');
  const [emailVerificationToken, setEmailVerificationToken] = useState('');

  useEffect(() => {
    if (otpCooldown <= 0) return undefined;
    const t = setTimeout(() => setOtpCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [otpCooldown]);

  useEffect(() => {
    if (isOpen) {
      setStep(1);
      setErrorMsg('');
      setEnrolledPlan(null);
      setEmailOtpSent(false);
      setEmailOtpInput('');
      setOtpInfoMsg('');
      if (initialAmount) setMonthlyAmount(initialAmount);
      if (initialPhone) setPhone(initialPhone);
      if (user) {
        setFullName((prev) => prev || user.name || '');
        setPhone((prev) => prev || user.phone || '');
        setEmail((prev) => prev || user.email || '');
        setSubPanNumber((prev) => prev || user.panNumber || '');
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

  const cleanSubEmail = email.trim().toLowerCase();
  const isEmailAlreadyVerified =
    (Boolean(isAuthenticated && user?.email && cleanSubEmail === String(user.email).toLowerCase())) ||
    (Boolean(emailVerificationToken) && cleanSubEmail === verifiedEmail);

  const handleSendEmailOtp = async () => {
    if (!cleanSubEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanSubEmail)) {
      setErrorMsg('Please enter a valid Email Address first to receive Email OTP.');
      return;
    }
    setErrorMsg('');
    setOtpInfoMsg('');
    setOtpSending(true);
    try {
      const res = await gullakService.sendEnrollEmailOtp({
        email: cleanSubEmail,
        name: fullName.trim() || 'Patron',
      });
      setEmailOtpSent(true);
      setOtpCooldown(45);
      setEmailServerOtp(res.otp || res.demoOtp || '');
      setOtpInfoMsg(res.message || `6-digit OTP sent to ${cleanSubEmail}`);
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Unable to send Email OTP.');
    } finally {
      setOtpSending(false);
    }
  };

  const handleVerifyEmailOtp = async () => {
    if (!emailOtpInput.trim()) {
      setErrorMsg('Please enter the 6-digit Email OTP.');
      return;
    }
    setErrorMsg('');
    setOtpVerifying(true);
    try {
      const res = await gullakService.verifyEnrollEmailOtp({
        email: cleanSubEmail,
        otp: emailOtpInput.trim(),
      });
      setVerifiedEmail(res.verifiedEmail || cleanSubEmail);
      setEmailVerificationToken(res.emailVerificationToken || '');
      setEmailOtpSent(false);
      setEmailOtpInput('');
      setEmailServerOtp('');
      setOtpInfoMsg('Email verified successfully!');
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Invalid or expired Email OTP.');
    } finally {
      setOtpVerifying(false);
    }
  };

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
      setErrorMsg('Please fill Subscriber Full Name, Mobile Number, Email and Date of Birth.');
      return false;
    }
    if (!isEmailAlreadyVerified) {
      setErrorMsg('Please verify your Email Address using the 6-digit Email OTP (no mobile OTP needed).');
      return false;
    }
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10) {
      setErrorMsg('Please enter a valid 10-digit Subscriber mobile number.');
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
    if (!subAddressLine.trim() || !subCity.trim() || !subState.trim() || !PINCODE_REGEX.test(subPincode.trim())) {
      setErrorMsg('Please enter complete Subscriber Address, City, State and valid 6-digit PIN Code.');
      return false;
    }
    const cleanAadhaar = subAadhaarNumber.replace(/\D/g, '');
    if (!/^\d{12}$/.test(cleanAadhaar)) {
      setErrorMsg('Please enter a valid 12-digit Subscriber Aadhaar number.');
      return false;
    }
    if (!subAadhaarFront.url || !subAadhaarBack.url) {
      setErrorMsg('Please upload BOTH Aadhaar Front Side and Back Side for Subscriber.');
      return false;
    }
    const cleanPan = subPanNumber.toUpperCase().replace(/\s+/g, '');
    if (!PAN_REGEX.test(cleanPan)) {
      setErrorMsg('Please enter a valid 10-character Subscriber PAN number (e.g. ABCDE1234F).');
      return false;
    }
    if (!subPanCard.url) {
      setErrorMsg('Please upload Subscriber PAN Card document.');
      return false;
    }
    setErrorMsg('');
    return true;
  };

  const handleUploadKycDoc = async (fieldKey, e, setter) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingField(fieldKey);
    setErrorMsg('');
    try {
      const res = await uploadService.uploadImage(file, 'bl-jewels/gullak-kyc');
      if (res?.url) {
        setter({ url: res.url, publicId: res.publicId || '' });
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Document upload failed. Please try a clear JPG/PNG/PDF.');
    } finally {
      setUploadingField('');
    }
  };

  const handleCompleteEnrollment = async (e) => {
    e.preventDefault();
    if (!nomineeName.trim() || !nomineeRelationship.trim() || !nomineePhone.trim()) {
      setErrorMsg('Nominee full name, relationship and contact number are required.');
      return;
    }
    if (nomineePhone.replace(/\D/g, '').length < 10) {
      setErrorMsg('Please enter a valid 10-digit Nominee mobile number.');
      return;
    }

    const effAddrLine = sameAsSubAddress ? subAddressLine.trim() : nomAddressLine.trim();
    const effCity = sameAsSubAddress ? subCity.trim() : nomCity.trim();
    const effState = sameAsSubAddress ? subState.trim() : nomState.trim();
    const effPin = sameAsSubAddress ? subPincode.trim() : nomPincode.trim();

    if (!effAddrLine || !effCity || !effState || !PINCODE_REGEX.test(effPin)) {
      setErrorMsg('Please fill complete Nominee Address, City, State and 6-digit PIN Code.');
      return;
    }
    const cleanNomAadhaar = nomAadhaarNumber.replace(/\D/g, '');
    if (!/^\d{12}$/.test(cleanNomAadhaar)) {
      setErrorMsg('Please enter a valid 12-digit Nominee Aadhaar number.');
      return;
    }
    if (!nomAadhaarFront.url || !nomAadhaarBack.url) {
      setErrorMsg('Please upload BOTH Aadhaar Front Side and Back Side for Nominee.');
      return;
    }
    const cleanNomPan = nomPanNumber.toUpperCase().replace(/\s+/g, '');
    if (!PAN_REGEX.test(cleanNomPan)) {
      setErrorMsg('Please enter a valid 10-character Nominee PAN number (e.g. ABCDE1234F).');
      return;
    }
    if (!nomPanCard.url) {
      setErrorMsg('Please upload Nominee PAN Card document.');
      return;
    }
    if (!acceptedTerms) {
      setErrorMsg('Please accept the Shagun Gullak 10+1 Terms & Conditions and KYC Verification policy.');
      return;
    }

    setErrorMsg('');
    setSubmitting(true);
    try {
      const enrollRes = await gullakService.enroll({
        monthlyAmount: Number(monthlyAmount),
        dueDayOfMonth: Number(dueDayOfMonth),
        subscriberDetails: {
          fullName: fullName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          dob,
          isResidentIndian,
          aadhaarNumber: subAadhaarNumber.replace(/\D/g, ''),
          aadhaarFrontUrl: subAadhaarFront.url,
          aadhaarFrontPublicId: subAadhaarFront.publicId,
          aadhaarBackUrl: subAadhaarBack.url,
          aadhaarBackPublicId: subAadhaarBack.publicId,
          panNumber: subPanNumber.toUpperCase().replace(/\s+/g, ''),
          panCardUrl: subPanCard.url,
          panCardPublicId: subPanCard.publicId,
          address: {
            addressLine: subAddressLine.trim(),
            city: subCity.trim(),
            state: subState.trim(),
            pincode: subPincode.trim(),
          },
        },
        nomineeDetails: {
          name: nomineeName.trim(),
          relationship: nomineeRelationship.trim(),
          phone: nomineePhone.trim(),
          email: nomineeEmail.trim(),
          dob: nomineeDob || null,
          sameAsSubscriberAddress: sameAsSubAddress,
          aadhaarNumber: cleanNomAadhaar,
          aadhaarFrontUrl: nomAadhaarFront.url,
          aadhaarFrontPublicId: nomAadhaarFront.publicId,
          aadhaarBackUrl: nomAadhaarBack.url,
          aadhaarBackPublicId: nomAadhaarBack.publicId,
          panNumber: cleanNomPan,
          panCardUrl: nomPanCard.url,
          panCardPublicId: nomPanCard.publicId,
          address: {
            addressLine: effAddrLine,
            city: effCity,
            state: effState,
            pincode: effPin,
          },
        },
        emailVerificationToken,
      });

      if (enrollRes?.accessToken && enrollRes?.user) {
        setSession({ accessToken: enrollRes.accessToken, user: enrollRes.user });
      }
      setEnrolledPlan(enrollRes.plan);
      setStep(4);
      if (onEnrolled) onEnrolled(enrollRes.plan);
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Unable to submit KYC application.');
    } finally {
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
                {step < 4
                  ? `Step ${step} of 3 • KYC verifies in 24–48 hrs before 1st installment payment`
                  : 'KYC Application Submitted'}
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

            <div className="p-3.5 rounded-2xl bg-amber-50/75 border border-amber-200 flex items-start gap-2.5 text-[11px] text-amber-950">
              <Clock size={16} className="text-[#930303] shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">How Enrollment Works (KYC First • Zero Upfront Payment)</p>
                <p className="text-amber-900/90 mt-0.5 leading-relaxed">
                  1. Submit Aadhaar (Front &amp; Back), PAN Card &amp; Address for Subscriber and Nominee → 2. Verification completes in <strong>24–48 hours</strong> → 3. You receive a confirmation email to pay your <strong>1st installment</strong>.
                </p>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => validateStep1() && setStep(2)}
                className="px-6 py-2.5 bg-[#930303] hover:bg-[#7A0303] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <span>Next: Subscriber Address &amp; KYC</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: SUBSCRIBER ADDRESS & REAL KYC DOCUMENTS */}
        {step === 2 && (
          <div className="space-y-4 text-xs">
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-stone-700 mb-1">Subscriber Full Name *</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="As per Aadhaar / PAN"
                  className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-stone-700 mb-1">
                  Mobile Number * <span className="font-normal text-stone-400">(No Mobile OTP)</span>
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl"
                />
              </div>
              <div className="sm:col-span-2 p-3.5 rounded-2xl bg-[#FAF7F2] border border-stone-200 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="font-semibold text-stone-800 flex items-center gap-1.5">
                    <Mail size={13} className="text-[#930303]" />
                    <span>Email Address (Email OTP Verified • No Mobile OTP) *</span>
                  </label>
                  {isEmailAlreadyVerified && (
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold">
                      ✓ Email Verified
                    </span>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setEmailOtpSent(false);
                      setOtpInfoMsg('');
                    }}
                    placeholder="Enter valid email for OTP & KYC updates"
                    className="flex-1 px-3 py-2.5 bg-white border border-stone-200 rounded-xl"
                  />
                  {!isEmailAlreadyVerified && (
                    <button
                      type="button"
                      disabled={otpSending || otpCooldown > 0}
                      onClick={handleSendEmailOtp}
                      className="px-4 py-2.5 bg-[#930303] hover:bg-[#7A0303] text-white rounded-xl font-bold text-xs cursor-pointer disabled:opacity-60 shrink-0"
                    >
                      {otpSending
                        ? 'Sending OTP...'
                        : otpCooldown > 0
                        ? `Resend in ${otpCooldown}s`
                        : emailOtpSent
                        ? 'Resend Email OTP'
                        : 'Send Email OTP'}
                    </button>
                  )}
                </div>

                {otpInfoMsg && (
                  <p className="text-[11px] font-medium text-emerald-700">{otpInfoMsg}</p>
                )}

                {!isEmailAlreadyVerified && emailOtpSent && emailServerOtp && (
                  <div className="p-2.5 bg-amber-50 border border-amber-300 rounded-xl flex items-center justify-between gap-3">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-amber-900 block">
                        Email Verification OTP
                      </span>
                      <span className="text-lg font-mono font-black text-[#930303] tracking-[0.2em] select-all">
                        {emailServerOtp}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEmailOtpInput(emailServerOtp)}
                      className="px-3 py-1.5 bg-[#930303] hover:bg-[#7A0303] text-white text-[11px] font-bold rounded-lg cursor-pointer shrink-0"
                    >
                      ⚡ Auto-Fill OTP
                    </button>
                  </div>
                )}

                {!isEmailAlreadyVerified && emailOtpSent && (
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={emailOtpInput}
                      onChange={(e) => setEmailOtpInput(e.target.value.replace(/\D/g, ''))}
                      placeholder="Enter 6-digit Email OTP"
                      className="flex-1 px-3 py-2 bg-white border border-[#930303]/40 rounded-xl font-mono text-sm tracking-widest"
                    />
                    <button
                      type="button"
                      disabled={otpVerifying}
                      onClick={handleVerifyEmailOtp}
                      className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold text-xs cursor-pointer disabled:opacity-60 shrink-0"
                    >
                      {otpVerifying ? 'Verifying...' : 'Verify Email OTP'}
                    </button>
                  </div>
                )}
              </div>
              <div className="sm:col-span-2">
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

            {/* Subscriber Address */}
            <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-3">
              <p className="font-bold text-stone-900 flex items-center gap-1.5">
                <MapPin size={14} className="text-[#930303]" />
                Subscriber Residential Address *
              </p>
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-stone-600 mb-1">House No., Building, Street / Area *</label>
                  <input
                    type="text"
                    value={subAddressLine}
                    onChange={(e) => setSubAddressLine(e.target.value)}
                    placeholder="Full residential address matching Aadhaar"
                    className="w-full px-3 py-2 bg-white border border-stone-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-stone-600 mb-1">City / District *</label>
                  <input
                    type="text"
                    value={subCity}
                    onChange={(e) => setSubCity(e.target.value)}
                    placeholder="e.g. Jaipur"
                    className="w-full px-3 py-2 bg-white border border-stone-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-stone-600 mb-1">State *</label>
                  <select
                    value={subState}
                    onChange={(e) => setSubState(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-stone-200 rounded-xl"
                  >
                    <option value="">Select State / UT</option>
                    {INDIAN_STATES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-stone-600 mb-1">PIN Code (6 Digits) *</label>
                  <input
                    type="text"
                    maxLength={6}
                    value={subPincode}
                    onChange={(e) => setSubPincode(e.target.value.replace(/\D/g, ''))}
                    placeholder="e.g. 302001"
                    className="w-full px-3 py-2 bg-white border border-stone-200 rounded-xl font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Subscriber Aadhaar Front + Back + PAN Card */}
            <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-stone-200 space-y-3">
              <div>
                <p className="font-bold text-stone-900">Subscriber Real KYC Documents (Mandatory) *</p>
                <p className="text-[11px] text-stone-500">Upload clear photos or PDFs of Aadhaar Front &amp; Back and PAN Card.</p>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-stone-600 mb-1">Aadhaar Card Number (12 Digits) *</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={14}
                    value={subAadhaarNumber}
                    onChange={(e) => setSubAadhaarNumber(formatAadhaarInput(e.target.value))}
                    placeholder="1234-5678-9012"
                    className="w-full px-3 py-2 bg-white border border-stone-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-stone-600 mb-1">PAN Card Number *</label>
                  <input
                    type="text"
                    maxLength={10}
                    value={subPanNumber}
                    onChange={(e) => setSubPanNumber(e.target.value.toUpperCase())}
                    placeholder="ABCDE1234F"
                    className="w-full px-3 py-2 bg-white border border-stone-200 rounded-xl font-mono uppercase"
                  />
                </div>
              </div>
              <div className="grid sm:grid-cols-3 gap-2.5">
                <DocUploadTile
                  label="Aadhaar Front Side"
                  url={subAadhaarFront.url}
                  uploading={uploadingField === 'sub_aadhaar_front'}
                  onUpload={(e) => handleUploadKycDoc('sub_aadhaar_front', e, setSubAadhaarFront)}
                  onPreview={setPreviewDoc}
                />
                <DocUploadTile
                  label="Aadhaar Back Side"
                  url={subAadhaarBack.url}
                  uploading={uploadingField === 'sub_aadhaar_back'}
                  onUpload={(e) => handleUploadKycDoc('sub_aadhaar_back', e, setSubAadhaarBack)}
                  onPreview={setPreviewDoc}
                />
                <DocUploadTile
                  label="PAN Card Photo"
                  url={subPanCard.url}
                  uploading={uploadingField === 'sub_pan'}
                  onUpload={(e) => handleUploadKycDoc('sub_pan', e, setSubPanCard)}
                  onPreview={setPreviewDoc}
                />
              </div>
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
                <span>Next: Nominee KYC &amp; Address</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: NOMINEE DETAILS, ADDRESS, KYC DOCUMENTS & SUBMIT FOR 24-48H VERIFICATION */}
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
                  placeholder="As per Nominee Aadhaar / PAN"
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
                  placeholder="10-digit mobile number"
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
              <div className="sm:col-span-2">
                <label className="block font-semibold text-stone-700 mb-1">Nominee Email (Optional)</label>
                <input
                  type="email"
                  value={nomineeEmail}
                  onChange={(e) => setNomineeEmail(e.target.value)}
                  placeholder="nominee@example.com"
                  className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl"
                />
              </div>
            </div>

            {/* Nominee Address */}
            <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold text-stone-900 flex items-center gap-1.5">
                  <MapPin size={14} className="text-[#930303]" />
                  Nominee Address *
                </p>
                <label className="flex items-center gap-1.5 text-[11px] font-semibold text-[#930303] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sameAsSubAddress}
                    onChange={(e) => setSameAsSubAddress(e.target.checked)}
                    className="accent-[#930303]"
                  />
                  <span>Same as Subscriber Address</span>
                </label>
              </div>

              {sameAsSubAddress ? (
                <div className="p-3 rounded-xl bg-white border border-stone-200 text-[11px] text-stone-700">
                  <strong>Nominee Address:</strong> {subAddressLine}, {subCity}, {subState} — <strong>{subPincode}</strong>
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-stone-600 mb-1">Nominee Address Line *</label>
                    <input
                      type="text"
                      value={nomAddressLine}
                      onChange={(e) => setNomAddressLine(e.target.value)}
                      placeholder="Full residential address"
                      className="w-full px-3 py-2 bg-white border border-stone-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-stone-600 mb-1">City / District *</label>
                    <input
                      type="text"
                      value={nomCity}
                      onChange={(e) => setNomCity(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-stone-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-stone-600 mb-1">State *</label>
                    <select
                      value={nomState}
                      onChange={(e) => setNomState(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-stone-200 rounded-xl"
                    >
                      <option value="">Select State / UT</option>
                      {INDIAN_STATES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-stone-600 mb-1">PIN Code (6 Digits) *</label>
                    <input
                      type="text"
                      maxLength={6}
                      value={nomPincode}
                      onChange={(e) => setNomPincode(e.target.value.replace(/\D/g, ''))}
                      className="w-full px-3 py-2 bg-white border border-stone-200 rounded-xl font-mono"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Nominee Real KYC Documents */}
            <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-stone-200 space-y-3">
              <div>
                <p className="font-bold text-stone-900">Nominee Real KYC Documents (Mandatory) *</p>
                <p className="text-[11px] text-stone-500">Same compliance protection for your registered Nominee.</p>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-stone-600 mb-1">Nominee Aadhaar Number (12 Digits) *</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={14}
                    value={nomAadhaarNumber}
                    onChange={(e) => setNomAadhaarNumber(formatAadhaarInput(e.target.value))}
                    placeholder="1234-5678-9012"
                    className="w-full px-3 py-2 bg-white border border-stone-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-stone-600 mb-1">Nominee PAN Number *</label>
                  <input
                    type="text"
                    maxLength={10}
                    value={nomPanNumber}
                    onChange={(e) => setNomPanNumber(e.target.value.toUpperCase())}
                    placeholder="ABCDE1234F"
                    className="w-full px-3 py-2 bg-white border border-stone-200 rounded-xl font-mono uppercase"
                  />
                </div>
              </div>
              <div className="grid sm:grid-cols-3 gap-2.5">
                <DocUploadTile
                  label="Nominee Aadhaar Front"
                  url={nomAadhaarFront.url}
                  uploading={uploadingField === 'nom_aadhaar_front'}
                  onUpload={(e) => handleUploadKycDoc('nom_aadhaar_front', e, setNomAadhaarFront)}
                  onPreview={setPreviewDoc}
                />
                <DocUploadTile
                  label="Nominee Aadhaar Back"
                  url={nomAadhaarBack.url}
                  uploading={uploadingField === 'nom_aadhaar_back'}
                  onUpload={(e) => handleUploadKycDoc('nom_aadhaar_back', e, setNomAadhaarBack)}
                  onPreview={setPreviewDoc}
                />
                <DocUploadTile
                  label="Nominee PAN Card"
                  url={nomPanCard.url}
                  uploading={uploadingField === 'nom_pan'}
                  onUpload={(e) => handleUploadKycDoc('nom_pan', e, setNomPanCard)}
                  onPreview={setPreviewDoc}
                />
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#FAF0ED] border border-[#930303]/20 text-[11px] text-stone-700 flex items-start gap-2">
              <Lock size={15} className="text-[#930303] shrink-0 mt-0.5" />
              <span>
                <strong>24–48 Hour Verification &amp; Payment Flow:</strong> No payment is collected right now. After we verify your Subscriber &amp; Nominee KYC documents (within 24–48 hours), you will receive an approval email to pay your <strong>1st installment ({formatINR(monthlyAmount)})</strong>.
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
                I confirm all Aadhaar, PAN &amp; Address details are genuine and accept all BL Jewels Shagun Gullak 10+1 Terms &amp; Conditions.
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
                disabled={submitting || Boolean(uploadingField)}
                className="px-6 py-3 bg-gradient-to-r from-[#930303] to-[#7A0303] text-white rounded-xl font-bold flex items-center gap-2 cursor-pointer shadow-md disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <RotateCw size={15} className="animate-spin" />
                    <span>Submitting KYC Documents...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck size={15} />
                    <span>Submit KYC for 24–48 Hr Verification →</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* STEP 4: KYC SUBMITTED CONFIRMATION */}
        {step === 4 && enrolledPlan && (
          <div className="p-6 bg-[#FAF7F2] border border-[#C9A44A]/40 rounded-2xl text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 mx-auto flex items-center justify-center">
              <CheckCircle2 size={32} />
            </div>
            <div>
              <span className="inline-block px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold uppercase tracking-wider mb-2">
                ⏳ KYC Verification In Progress (24–48 Hours)
              </span>
              <h4 className="font-mono text-2xl font-black text-[#930303] mt-1">{enrolledPlan.gullakId}</h4>
              <p className="text-xs text-stone-700 mt-2 max-w-md mx-auto leading-relaxed">
                Your Subscriber &amp; Nominee KYC documents (Aadhaar Front &amp; Back, PAN &amp; Address) have been submitted. Once verified in <strong>24–48 hours</strong>, we will send a confirmation email to <strong>{enrolledPlan.subscriberDetails?.email}</strong> with a direct link to pay your 1st installment ({formatINR(enrolledPlan.monthlyAmount)}).
              </p>
            </div>

            <div className="flex flex-wrap justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate('/account?tab=gullak');
                }}
                className="px-6 py-2.5 bg-[#930303] hover:bg-[#7A0303] text-white rounded-xl text-xs font-bold cursor-pointer shadow-sm"
              >
                Track KYC Status in My Account →
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 bg-white border border-stone-200 text-stone-700 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Inline Full-Resolution Document Preview Lightbox */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs"
          onClick={() => setPreviewDoc(null)}
        >
          <div
            className="relative bg-white rounded-2xl max-w-3xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl border border-stone-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-stone-200 bg-[#FAF7F2]">
              <div className="flex items-center gap-2">
                <FileCheck2 size={16} className="text-emerald-700" />
                <span className="text-xs font-bold text-stone-900">{previewDoc.label} — Preview</span>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={previewDoc.url}
                  target="_blank"
                  rel="noreferrer"
                  className="px-2.5 py-1 rounded-lg bg-white border border-stone-200 text-[11px] font-semibold text-stone-700 hover:text-[#930303] inline-flex items-center gap-1"
                >
                  <ExternalLink size={12} /> Open Tab
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-200/70 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto bg-stone-900/95 flex items-center justify-center p-3">
              {isPdfUrl(previewDoc.url) ? (
                <iframe
                  src={previewDoc.url}
                  title={previewDoc.label}
                  className="w-full h-[72vh] rounded-lg bg-white"
                />
              ) : (
                <img
                  src={previewDoc.url}
                  alt={previewDoc.label}
                  className="max-w-full max-h-[75vh] object-contain rounded-lg shadow-lg"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
