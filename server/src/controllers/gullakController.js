import Razorpay from 'razorpay';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import GullakPlan from '../models/GullakPlan.js';
import GullakConfig from '../models/GullakConfig.js';
import GullakVoucher from '../models/GullakVoucher.js';
import DeletedRecordTrace from '../models/DeletedRecordTrace.js';
import EmailChallenge from '../models/EmailChallenge.js';
import User from '../models/User.js';
import { getDbStatus } from '../config/db.js';
import { memoryStore } from '../config/memoryStore.js';
import { generateTokens } from '../utils/generateToken.js';
import { runWithOptionalTransaction } from '../utils/dbTransaction.js';
import {
  getOrCreateGullakConfig,
  generateUniqueGullakId,
  generateReceiptNumber,
  computeAgeYears,
  validateGullakAmount,
  buildInstallmentSchedule,
  addMonthsWithDay,
  recalculateGullakLedger,
  issueGullakVoucher,
} from '../services/gullakEngine.js';
import { runGullakSweep } from '../services/gullakScheduler.js';
import {
  isEmailConfigured,
  sendAuthOtpEmail,
  sendGullakPaymentReceiptEmail,
  sendGullakReminderEmail,
  sendGullakMaturityVoucherEmail,
  sendGullakKycSubmittedEmail,
  sendGullakKycApprovedEmail,
  sendGullakKycRejectedEmail,
  sendGullakPlanDeletedEmail,
} from '../services/emailService.js';

const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
const PINCODE_REGEX = /^\d{6}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const getJwtSecret = () => {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be set in production environment');
  }
  return 'bl_jewels_super_secret_jwt_key_2026_dev';
};
const makeOtpDigest = (email, otp) =>
  crypto
    .createHmac('sha256', getJwtSecret())
    .update(`${String(email).toLowerCase().trim()}:gullak_enroll:${String(otp).trim()}`)
    .digest('hex');

const formatSafeUser = (user) => ({
  id: user._id,
  _id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone || '',
  role: user.role,
  avatar: user.avatar || '',
  panNumber: user.panNumber || '',
  wishlist: user.wishlist || [],
  addresses: user.addresses || [],
});

const normalizeAadhaar = (val = '') => String(val || '').replace(/\D/g, '');
const normalizePan = (val = '') => String(val || '').toUpperCase().replace(/\s+/g, '');
const normalizePincode = (val = '') => String(val || '').replace(/\D/g, '');

const getRazorpayInstance = () => {
  const key_id = process.env.RAZORPAY_KEY_ID;
  const key_secret = process.env.RAZORPAY_KEY_SECRET;
  if (!key_id || !key_secret || key_id === 'rzp_test_bljewels_dummy') {
    return null;
  }
  return new Razorpay({ key_id, key_secret });
};

const maskName = (name = '') => {
  const parts = String(name).trim().split(/\s+/);
  return parts
    .map((p) => (p.length <= 2 ? p[0] + '*' : p[0] + '*'.repeat(Math.min(4, p.length - 2)) + p[p.length - 1]))
    .join(' ');
};

const maskPhone = (phone = '') => {
  const digits = String(phone).replace(/\D/g, '');
  if (digits.length < 4) return '******';
  return `${'*'.repeat(Math.max(4, digits.length - 4))}${digits.slice(-4)}`;
};

const verifyRzpSignature = (orderId, paymentId, signature) => {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (secret && secret !== 'dummy_secret') {
    const generated = crypto
      .createHmac('sha256', secret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');
    return generated === signature;
  }
  return process.env.NODE_ENV !== 'production';
};

const buildReceiptPayload = (plan, inst) => ({
  receiptNumber: inst.receiptNumber,
  gullakId: plan.gullakId,
  subscriberName: plan.subscriberDetails?.fullName || 'Valued Patron',
  subscriberPhone: plan.subscriberDetails?.phone || '',
  subscriberEmail: plan.subscriberDetails?.email || '',
  nomineeName: plan.nomineeDetails?.name || '',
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
  payerName: inst.payerName || plan.subscriberDetails?.fullName,
  dueDate: inst.dueDate,
  maturityDate: plan.maturityDate,
});

// ═══════════════════════════════════════════════════════════════
// PUBLIC / STOREFRONT ENDPOINTS
// ═══════════════════════════════════════════════════════════════

export const getGullakConfig = async (req, res) => {
  try {
    if (!getDbStatus()) {
      return res.json({ success: true, config: new GullakConfig({ key: 'shagun_gullak' }).toObject() });
    }
    const config = await getOrCreateGullakConfig();
    return res.json({ success: true, config });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * GET /api/v1/gullak/lookup/:gullakId
 * Guest-safe lookup for "Click to Pay" popup. Masks sensitive fields.
 */
export const lookupGullakById = async (req, res) => {
  try {
    if (!getDbStatus()) {
      return res.status(503).json({ success: false, message: 'Database unavailable.' });
    }
    const rawId = String(req.params.gullakId || '').trim().toUpperCase();
    if (!rawId) {
      return res.status(400).json({ success: false, message: 'Please enter a valid Shagun Gullak ID.' });
    }

    const plan = await GullakPlan.findOne({ gullakId: rawId });
    if (!plan) {
      return res.status(404).json({ success: false, message: `No Shagun Gullak plan found for ID "${rawId}".` });
    }

    const config = await getOrCreateGullakConfig();
    const ledger = recalculateGullakLedger(plan, config);
    const nextInstallment = plan.installments.find(
      (i) => i.status !== 'paid' && i.status !== 'late_paid'
    );

    return res.json({
      success: true,
      planSummary: {
        _id: plan._id,
        gullakId: plan.gullakId,
        status: plan.status,
        kycStatus: plan.subscriberDetails?.kycStatus || 'pending',
        kycRejectionReason: plan.subscriberDetails?.kycRejectionReason || '',
        maskedName: maskName(plan.subscriberDetails?.fullName),
        maskedPhone: maskPhone(plan.subscriberDetails?.phone),
        monthlyAmount: plan.monthlyAmount,
        tenureMonths: plan.tenureMonths,
        paidCount: ledger.paidCount,
        lateCount: ledger.lateCount,
        totalPrincipalPaid: ledger.totalPrincipalPaid,
        maturityDate: plan.maturityDate,
        nextInstallment: nextInstallment
          ? {
              monthNumber: nextInstallment.monthNumber,
              dueDate: nextInstallment.dueDate,
              status: nextInstallment.status,
              amountDue: plan.monthlyAmount,
            }
          : null,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/v1/gullak/pay/init
 * Initializes Razorpay payment for a pending installment (supports logged-in owner OR guest Click to Pay).
 * Uses atomic lock to prevent concurrent duplicate payments or stuck states.
 */
export const initInstallmentPayment = async (req, res) => {
  try {
    if (!getDbStatus()) {
      return res.status(503).json({ success: false, message: 'Database unavailable.' });
    }

    const { gullakId, monthNumber } = req.body;
    const cleanId = String(gullakId || '').trim().toUpperCase();
    if (!cleanId) {
      return res.status(400).json({ success: false, message: 'Gullak ID is required.' });
    }

    const plan = await GullakPlan.findOne({ gullakId: cleanId });
    if (!plan) {
      return res.status(404).json({ success: false, message: 'Shagun Gullak plan not found.' });
    }
    if (plan.status === 'pending_kyc_verification' || (plan.paidCount === 0 && plan.subscriberDetails?.kycStatus !== 'verified')) {
      return res.status(400).json({
        success: false,
        message: 'KYC verification is currently under review (24–48 hours). You will receive an email once KYC is approved to pay your 1st installment.',
      });
    }
    if (plan.status === 'kyc_rejected') {
      return res.status(400).json({
        success: false,
        message: `KYC documents need re-submission (${plan.subscriberDetails?.kycRejectionReason || 'Document mismatch'}). Please re-upload in My Account.`,
      });
    }
    if (!['active', 'awaiting_first_payment'].includes(plan.status)) {
      return res.status(400).json({
        success: false,
        message: `Installments cannot be paid because this plan status is "${plan.status}".`,
      });
    }

    const targetInst = monthNumber
      ? plan.installments.find((i) => i.monthNumber === Number(monthNumber))
      : plan.installments.find((i) => i.status !== 'paid' && i.status !== 'late_paid');

    if (!targetInst) {
      return res.status(400).json({ success: false, message: 'All installments for this plan are already paid.' });
    }
    if (targetInst.status === 'paid' || targetInst.status === 'late_paid') {
      return res.status(400).json({
        success: false,
        message: `Installment #${targetInst.monthNumber} is already paid.`,
      });
    }

    const now = new Date();
    const lockActive =
      plan.paymentLock?.lockExpiresAt &&
      new Date(plan.paymentLock.lockExpiresAt) > now &&
      plan.paymentLock.installmentNumber === targetInst.monthNumber;

    // Acquire / refresh atomic 15-minute payment lock (prevents stuck forever if closed)
    const lockUntil = new Date(now.getTime() + 15 * 60 * 1000);
    const amountInPaise = Math.round(Number(plan.monthlyAmount) * 100);
    const rzp = getRazorpayInstance();

    let razorpayOrder;
    if (rzp) {
      razorpayOrder = await rzp.orders.create({
        amount: amountInPaise,
        currency: 'INR',
        receipt: `${plan.gullakId.slice(0, 20)}_M${targetInst.monthNumber}_${Date.now().toString().slice(-6)}`.slice(0, 40),
        notes: {
          type: 'shagun_gullak',
          gullakId: plan.gullakId,
          monthNumber: String(targetInst.monthNumber),
        },
      });
    } else {
      razorpayOrder = {
        id: `order_sg_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
        entity: 'order',
        amount: amountInPaise,
        currency: 'INR',
        status: 'created',
      };
    }

    // Atomic conditional update so concurrent clicks don't double charge
    const locked = await GullakPlan.findOneAndUpdate(
      {
        _id: plan._id,
        status: { $in: ['active', 'awaiting_first_payment'] },
        $or: [
          { 'paymentLock.lockExpiresAt': null },
          { 'paymentLock.lockExpiresAt': { $lt: now } },
          ...(lockActive ? [{ 'paymentLock.installmentNumber': targetInst.monthNumber }] : []),
        ],
      },
      {
        $set: {
          paymentLock: {
            installmentNumber: targetInst.monthNumber,
            orderRef: razorpayOrder.id,
            lockedAt: now,
            lockExpiresAt: lockUntil,
          },
        },
      },
      { new: true }
    );

    if (!locked) {
      return res.status(409).json({
        success: false,
        message: 'Another payment for this plan is currently in progress. Please wait a moment and retry.',
      });
    }

    return res.json({
      success: true,
      order: razorpayOrder,
      key: process.env.RAZORPAY_KEY_ID || '',
      installmentNumber: targetInst.monthNumber,
      amount: plan.monthlyAmount,
      gullakId: plan.gullakId,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/v1/gullak/pay/verify
 * Verifies installment payment atomically inside a transaction (idempotent against retries).
 */
export const verifyInstallmentPayment = async (req, res) => {
  try {
    if (!getDbStatus()) {
      return res.status(503).json({ success: false, message: 'Database unavailable.' });
    }

    const {
      gullakId,
      monthNumber,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      payerName,
      paidBy = 'self',
      paymentMethod = 'razorpay',
    } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ success: false, message: 'Missing Razorpay verification credentials.' });
    }

    if (!verifyRzpSignature(razorpay_order_id, razorpay_payment_id, razorpay_signature)) {
      return res.status(400).json({ success: false, message: 'Payment signature verification failed.' });
    }

    const config = await getOrCreateGullakConfig();
    const rzp = getRazorpayInstance();
    let fetchedRzpOrder = null;
    if (rzp && !String(razorpay_order_id).startsWith('order_sg_')) {
      fetchedRzpOrder = await rzp.orders.fetch(razorpay_order_id);
    }

    let receiptData = null;
    let updatedPlan = null;
    let shouldSendEmail = false;

    await runWithOptionalTransaction(async (session) => {
      const planQuery = GullakPlan.findOne({ gullakId: String(gullakId || '').trim().toUpperCase() });
      const plan = session ? await planQuery.session(session) : await planQuery;
      if (!plan) throw new Error('Shagun Gullak plan not found.');

      // Idempotency guard: if paymentId already recorded, return existing receipt safely
      const existingPaid = plan.installments.find((i) => i.razorpayPaymentId === razorpay_payment_id);
      if (existingPaid) {
        updatedPlan = plan;
        receiptData = buildReceiptPayload(plan, existingPaid);
        return;
      }

      if (plan.status === 'pending_kyc_verification' || (plan.paidCount === 0 && plan.subscriberDetails?.kycStatus !== 'verified')) {
        throw new Error('KYC verification must be approved before paying the 1st installment.');
      }
      if (!['active', 'awaiting_first_payment'].includes(plan.status)) {
        throw new Error(`Installments cannot be paid while plan status is "${plan.status}".`);
      }

      if (fetchedRzpOrder) {
        const expectedPaise = Math.round(Number(plan.monthlyAmount) * 100);
        if (Number(fetchedRzpOrder.amount) !== expectedPaise || String(fetchedRzpOrder.notes?.gullakId || '').toUpperCase() !== plan.gullakId) {
          throw new Error('Razorpay order amount or Gullak ID mismatch.');
        }
      } else if (plan.paymentLock?.orderRef && plan.paymentLock.orderRef !== razorpay_order_id) {
        throw new Error('Payment order reference does not match active lock.');
      }

      const inst = monthNumber
        ? plan.installments.find((i) => i.monthNumber === Number(monthNumber))
        : plan.installments.find((i) => i.status !== 'paid' && i.status !== 'late_paid');

      if (!inst) throw new Error('Target installment not found.');
      if (inst.status === 'paid' || inst.status === 'late_paid') {
        throw new Error(`Installment #${inst.monthNumber} is already paid.`);
      }

      const now = new Date();
      const wasAwaitingFirstPayment = plan.status === 'awaiting_first_payment';
      const graceEnd = new Date(
        new Date(inst.dueDate).getTime() + Number(plan.gracePeriodDays || config.gracePeriodDays || 0) * 24 * 60 * 60 * 1000
      );
      const isLate = wasAwaitingFirstPayment && inst.monthNumber === 1 ? false : now > graceEnd;

      inst.status = isLate ? 'late_paid' : 'paid';
      inst.amountPaid = plan.monthlyAmount;
      inst.paidAt = now;
      inst.isLate = isLate;
      inst.paymentMethod = paymentMethod;
      inst.razorpayOrderId = razorpay_order_id;
      inst.razorpayPaymentId = razorpay_payment_id;
      inst.razorpaySignature = razorpay_signature;
      inst.transactionId = razorpay_payment_id;
      inst.receiptNumber = generateReceiptNumber();
      inst.paidBy = paidBy === 'guest' ? 'guest' : 'self';
      inst.payerName = String(payerName || plan.subscriberDetails?.fullName || '').trim();

      if (wasAwaitingFirstPayment) {
        plan.status = 'active';
      }

      // Release lock & mark admin notification
      plan.paymentLock = { installmentNumber: null, orderRef: '', lockedAt: null, lockExpiresAt: null };
      plan.adminViewed = false;
      recalculateGullakLedger(plan, config);

      plan.auditTrail.push({
        action: wasAwaitingFirstPayment ? 'FIRST_INSTALLMENT_ACTIVATED' : 'INSTALLMENT_PAID',
        note: `Installment #${inst.monthNumber}/${plan.tenureMonths} paid (₹${plan.monthlyAmount}) via ${inst.paidBy}. Receipt ${inst.receiptNumber}${isLate ? ' [LATE]' : ''}.${wasAwaitingFirstPayment ? ' Plan Activated after KYC!' : ''}`,
        actorRole: inst.paidBy === 'guest' ? 'guest' : 'customer',
        actorName: inst.payerName || 'Subscriber',
      });

      await plan.save(session ? { session } : undefined);
      updatedPlan = plan;
      receiptData = buildReceiptPayload(plan, inst);
      shouldSendEmail = true;
    });

    if (shouldSendEmail && updatedPlan && receiptData) {
      const nextDue = updatedPlan.installments.find((i) => i.status !== 'paid' && i.status !== 'late_paid');
      await sendGullakPaymentReceiptEmail({
        to: updatedPlan.subscriberDetails?.email,
        subscriberName: updatedPlan.subscriberDetails?.fullName,
        gullakId: updatedPlan.gullakId,
        monthNumber: receiptData.monthNumber,
        tenureMonths: updatedPlan.tenureMonths,
        amountPaid: receiptData.amountPaid,
        totalPrincipalPaid: receiptData.totalPrincipalPaid,
        receiptNumber: receiptData.receiptNumber,
        paymentMethod: receiptData.paymentMethod,
        transactionId: receiptData.transactionId,
        paidAt: receiptData.paidAt,
        nextDueDate: nextDue?.dueDate || null,
        paidBy: receiptData.paidBy,
      }).catch(() => {});
    }

    return res.json({
      success: true,
      message: 'Installment payment verified and receipt generated.',
      receipt: receiptData,
      plan: updatedPlan,
    });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};

// ═══════════════════════════════════════════════════════════════
// CUSTOMER PROTECTED ENDPOINTS
// ═══════════════════════════════════════════════════════════════

/**
 * POST /api/v1/gullak/enroll/send-email-otp
 * Sends 6-digit Email OTP for Shagun Gullak registration (no mobile OTP required).
 */
export const sendGullakEmailOtp = async (req, res) => {
  try {
    const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
    const userName = String(req.body?.name || 'Valued Patron').trim();

    if (!EMAIL_REGEX.test(cleanEmail)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid Email Address.' });
    }

    if (getDbStatus()) {
      const existing = await EmailChallenge.findOne({ email: cleanEmail, purpose: 'gullak_enroll' });
      if (existing?.sentAt) {
        const elapsed = Date.now() - new Date(existing.sentAt).getTime();
        if (elapsed < 45000) {
          const remaining = Math.ceil((45000 - elapsed) / 1000);
          return res.status(429).json({
            success: false,
            message: `Please wait ${remaining}s before requesting a new Email OTP.`,
            remainingSeconds: remaining,
          });
        }
      }
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    const digest = makeOtpDigest(cleanEmail, otp);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    if (getDbStatus()) {
      await EmailChallenge.findOneAndUpdate(
        { email: cleanEmail, purpose: 'gullak_enroll' },
        {
          $set: {
            digest,
            attempts: 0,
            sentAt: new Date(),
            expiresAt,
            pendingData: { name: userName },
          },
        },
        { upsert: true, new: true }
      );
    } else {
      if (!Array.isArray(memoryStore.challenges)) memoryStore.challenges = [];
      memoryStore.challenges = memoryStore.challenges.filter(
        (c) => !(c.email === cleanEmail && c.purpose === 'gullak_enroll')
      );
      memoryStore.challenges.push({
        email: cleanEmail,
        purpose: 'gullak_enroll',
        digest,
        attempts: 0,
        sentAt: new Date(),
        expiresAt,
      });
    }

    let emailSent = false;
    if (isEmailConfigured()) {
      try {
        await sendAuthOtpEmail({
          to: cleanEmail,
          otp,
          userName,
          type: 'gullak_enroll',
        });
        emailSent = true;
      } catch (mailErr) {
        console.warn('sendGullakEmailOtp email dispatch failed:', mailErr.message);
      }
    }

    return res.json({
      success: true,
      email: cleanEmail,
      emailSent,
      message: `6-digit Email OTP sent to ${cleanEmail}. Check your inbox/spam folder.`,
      ...(process.env.NODE_ENV !== 'production' ? { otp, demoOtp: otp } : {}),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/v1/gullak/enroll/verify-email-otp
 * Verifies 6-digit Email OTP and returns a short-lived signed emailVerificationToken.
 */
export const verifyGullakEmailOtp = async (req, res) => {
  try {
    const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
    const otp = String(req.body?.otp || '').trim();

    if (!EMAIL_REGEX.test(cleanEmail) || !otp) {
      return res.status(400).json({ success: false, message: 'Email address and 6-digit OTP are required.' });
    }

    let challenge = null;
    if (getDbStatus()) {
      challenge = await EmailChallenge.findOne({ email: cleanEmail, purpose: 'gullak_enroll' });
    } else {
      challenge = (memoryStore.challenges || []).find(
        (c) => c.email === cleanEmail && c.purpose === 'gullak_enroll'
      );
    }

    if (!challenge || !challenge.expiresAt || new Date(challenge.expiresAt) < new Date()) {
      return res.status(400).json({
        success: false,
        message: 'Email OTP expired or not found. Please send a fresh OTP.',
      });
    }

    if (Number(challenge.attempts || 0) >= 5) {
      return res.status(429).json({
        success: false,
        message: 'Too many invalid attempts. Please request a new Email OTP.',
      });
    }

    if (challenge.digest !== makeOtpDigest(cleanEmail, otp)) {
      if (getDbStatus()) {
        await EmailChallenge.updateOne({ _id: challenge._id }, { $inc: { attempts: 1 } });
      } else {
        challenge.attempts = Number(challenge.attempts || 0) + 1;
      }
      return res.status(400).json({
        success: false,
        message: 'Invalid Email OTP. Please check the 6-digit code and try again.',
      });
    }

    if (getDbStatus()) {
      await EmailChallenge.deleteOne({ _id: challenge._id });
    } else {
      memoryStore.challenges = (memoryStore.challenges || []).filter(
        (c) => !(c.email === cleanEmail && c.purpose === 'gullak_enroll')
      );
    }

    const emailVerificationToken = jwt.sign(
      { email: cleanEmail, purpose: 'gullak_enroll' },
      getJwtSecret(),
      { expiresIn: '45m' }
    );

    return res.json({
      success: true,
      verifiedEmail: cleanEmail,
      emailVerificationToken,
      message: `Email ${cleanEmail} verified successfully!`,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/v1/gullak/enroll
 * Submits Shagun Gullak 10+1 KYC Application (Guest with Email OTP OR Authenticated user).
 * Automatically links or creates customer account & signs in user seamlessly.
 * Enters 24–48 hour Admin KYC Verification queue BEFORE 1st installment payment.
 */
export const enrollGullakPlan = async (req, res) => {
  try {
    if (!getDbStatus()) {
      return res.status(503).json({ success: false, message: 'Database unavailable.' });
    }

    const config = await getOrCreateGullakConfig();
    if (!config.isActive) {
      return res.status(400).json({ success: false, message: 'Shagun Gullak enrollment is currently paused.' });
    }

    const {
      monthlyAmount: rawAmount,
      dueDayOfMonth,
      subscriberDetails = {},
      nomineeDetails = {},
      emailVerificationToken = '',
    } = req.body;

    const monthlyAmount = validateGullakAmount(rawAmount, config);

    const fullName = String(subscriberDetails.fullName || req.user?.name || '').trim();
    const phone = String(subscriberDetails.phone || req.user?.phone || '').trim();
    const email = String(subscriberDetails.email || req.user?.email || '').trim().toLowerCase();
    const dob = subscriberDetails.dob;
    const isResidentIndian = Boolean(subscriberDetails.isResidentIndian);

    if (!fullName || !phone || !email || !dob) {
      return res.status(400).json({ success: false, message: 'Subscriber name, phone, email and date of birth are required.' });
    }
    if (!isResidentIndian) {
      return res.status(400).json({ success: false, message: 'Only Resident Indians are eligible to subscribe.' });
    }
    if (computeAgeYears(dob) < 18) {
      return res.status(400).json({ success: false, message: 'Subscriber must be 18 years or older to enroll.' });
    }

    // Verify ownership via authenticated session matching email OR signed Email OTP token (no mobile OTP)
    const loggedInWithSameEmail =
      Boolean(req.user?._id) && String(req.user.email || '').toLowerCase() === email;

    if (!loggedInWithSameEmail) {
      if (!emailVerificationToken) {
        return res.status(400).json({
          success: false,
          message: 'Please verify your Email Address via OTP before submitting your Shagun Gullak KYC.',
        });
      }
      try {
        const decoded = jwt.verify(emailVerificationToken, getJwtSecret());
        if (decoded?.purpose !== 'gullak_enroll' || String(decoded?.email || '').toLowerCase() !== email) {
          return res.status(400).json({
            success: false,
            message: 'Email verification mismatch. Please verify your email OTP again.',
          });
        }
      } catch {
        return res.status(400).json({
          success: false,
          message: 'Email verification session expired. Please verify your Email OTP again.',
        });
      }
    }

    // Subscriber Real KYC & Address validation
    const subAadhaar = normalizeAadhaar(subscriberDetails.aadhaarNumber || subscriberDetails.idProofNumber);
    const subPan = normalizePan(subscriberDetails.panNumber);
    const subAadhaarFrontUrl = String(subscriberDetails.aadhaarFrontUrl || subscriberDetails.idProofUrl || '').trim();
    const subAadhaarBackUrl = String(subscriberDetails.aadhaarBackUrl || '').trim();
    const subPanCardUrl = String(subscriberDetails.panCardUrl || '').trim();
    const subAddr = subscriberDetails.address || {};
    const subAddressLine = String(subAddr.addressLine || '').trim();
    const subCity = String(subAddr.city || '').trim();
    const subState = String(subAddr.state || '').trim();
    const subPincode = normalizePincode(subAddr.pincode);

    if (!/^\d{12}$/.test(subAadhaar)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid 12-digit Subscriber Aadhaar number.' });
    }
    if (!subAadhaarFrontUrl || !subAadhaarBackUrl) {
      return res.status(400).json({ success: false, message: 'Please upload both Aadhaar Front Side and Back Side for Subscriber.' });
    }
    if (!PAN_REGEX.test(subPan)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid 10-character Subscriber PAN number (e.g. ABCDE1234F).' });
    }
    if (!subPanCardUrl) {
      return res.status(400).json({ success: false, message: 'Please upload Subscriber PAN Card document.' });
    }
    if (!subAddressLine || !subCity || !subState || !PINCODE_REGEX.test(subPincode)) {
      return res.status(400).json({ success: false, message: 'Please fill Subscriber full Address, City, State and 6-digit PIN Code.' });
    }

    // Nominee Full Details + Real KYC & Address validation
    const nomName = String(nomineeDetails?.name || '').trim();
    const nomRel = String(nomineeDetails?.relationship || '').trim();
    const nomPhone = String(nomineeDetails?.phone || '').trim();
    const nomEmail = String(nomineeDetails?.email || '').trim().toLowerCase();
    if (!nomName || !nomRel || !nomPhone) {
      return res.status(400).json({ success: false, message: 'Nominee full name, relationship and contact number are required.' });
    }

    const nomAadhaar = normalizeAadhaar(nomineeDetails.aadhaarNumber || nomineeDetails.idNumber);
    const nomPan = normalizePan(nomineeDetails.panNumber);
    const nomAadhaarFrontUrl = String(nomineeDetails.aadhaarFrontUrl || '').trim();
    const nomAadhaarBackUrl = String(nomineeDetails.aadhaarBackUrl || '').trim();
    const nomPanCardUrl = String(nomineeDetails.panCardUrl || '').trim();
    const sameAsSubAddr = Boolean(nomineeDetails.sameAsSubscriberAddress);
    const rawNomAddr = nomineeDetails.address || {};
    const nomAddr = sameAsSubAddr
      ? {
          addressLine: subAddressLine,
          city: subCity,
          state: subState,
          pincode: subPincode,
        }
      : {
          addressLine: String(rawNomAddr.addressLine || '').trim(),
          city: String(rawNomAddr.city || '').trim(),
          state: String(rawNomAddr.state || '').trim(),
          pincode: normalizePincode(rawNomAddr.pincode),
        };

    if (!/^\d{12}$/.test(nomAadhaar)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid 12-digit Nominee Aadhaar number.' });
    }
    if (!nomAadhaarFrontUrl || !nomAadhaarBackUrl) {
      return res.status(400).json({ success: false, message: 'Please upload both Aadhaar Front Side and Back Side for Nominee.' });
    }
    if (!PAN_REGEX.test(nomPan)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid 10-character Nominee PAN number (e.g. ABCDE1234F).' });
    }
    if (!nomPanCardUrl) {
      return res.status(400).json({ success: false, message: 'Please upload Nominee PAN Card document.' });
    }
    if (!nomAddr.addressLine || !nomAddr.city || !nomAddr.state || !PINCODE_REGEX.test(nomAddr.pincode)) {
      return res.status(400).json({ success: false, message: 'Please fill Nominee full Address, City, State and 6-digit PIN Code.' });
    }

    const gullakId = await generateUniqueGullakId(fullName, phone);
    const now = new Date();
    const preferredDueDay = Math.min(28, Math.max(1, Number(dueDayOfMonth) || now.getDate()));
    const { installments, maturityDate } = buildInstallmentSchedule({
      startDate: now,
      dueDayOfMonth: preferredDueDay,
      tenureMonths: config.tenureMonths || 10,
    });
    // Month #1 stays upcoming/unpaid until KYC verification completes in 24-48h
    installments[0].status = 'upcoming';

    const kycDueDate = new Date(now.getTime() + Number(config.kycGraceDays || 30) * 24 * 60 * 60 * 1000);

    let ownerUser = req.user || null;
    let issuedSessionTokens = null;

    let createdPlan = null;
    await runWithOptionalTransaction(async (session) => {
      if (!ownerUser || String(ownerUser.email || '').toLowerCase() !== email) {
        const userQuery = User.findOne({ email });
        ownerUser = session ? await userQuery.session(session) : await userQuery;
        if (!ownerUser) {
          const autoPassword = crypto.randomBytes(16).toString('hex');
          const [newCustomer] = await User.create(
            [
              {
                name: fullName,
                email,
                phone,
                password: autoPassword,
                panNumber: subPan,
                role: 'customer',
                adminViewed: false,
              },
            ],
            session ? { session } : undefined
          );
          ownerUser = newCustomer;
        }
      }

      const [doc] = await GullakPlan.create(
        [
          {
            gullakId,
            user: ownerUser._id,
            monthlyAmount,
            tenureMonths: config.tenureMonths || 10,
            startDate: now,
            dueDayOfMonth: preferredDueDay,
            maturityDate,
            gracePeriodDays: config.gracePeriodDays || 0,
            status: 'pending_kyc_verification',
            subscriberDetails: {
              fullName,
              phone,
              email,
              dob: new Date(dob),
              isResidentIndian: true,
              isAbove18: true,
              panNumber: subPan,
              panCardUrl: subPanCardUrl,
              panCardPublicId: String(subscriberDetails.panCardPublicId || '').trim(),
              aadhaarNumber: subAadhaar,
              aadhaarFrontUrl: subAadhaarFrontUrl,
              aadhaarFrontPublicId: String(subscriberDetails.aadhaarFrontPublicId || '').trim(),
              aadhaarBackUrl: subAadhaarBackUrl,
              aadhaarBackPublicId: String(subscriberDetails.aadhaarBackPublicId || '').trim(),
              address: {
                addressLine: subAddressLine,
                city: subCity,
                state: subState,
                pincode: subPincode,
              },
              idProofType: 'aadhaar',
              idProofNumber: subAadhaar,
              idProofUrl: subAadhaarFrontUrl,
              idProofPublicId: String(subscriberDetails.aadhaarFrontPublicId || '').trim(),
              kycStatus: 'submitted',
              kycSubmittedAt: now,
              kycDueDate,
            },
            nomineeDetails: {
              name: nomName,
              relationship: nomRel,
              phone: nomPhone,
              email: nomEmail,
              dob: nomineeDetails.dob ? new Date(nomineeDetails.dob) : null,
              idNumber: nomAadhaar,
              panNumber: nomPan,
              panCardUrl: nomPanCardUrl,
              panCardPublicId: String(nomineeDetails.panCardPublicId || '').trim(),
              aadhaarNumber: nomAadhaar,
              aadhaarFrontUrl: nomAadhaarFrontUrl,
              aadhaarFrontPublicId: String(nomineeDetails.aadhaarFrontPublicId || '').trim(),
              aadhaarBackUrl: nomAadhaarBackUrl,
              aadhaarBackPublicId: String(nomineeDetails.aadhaarBackPublicId || '').trim(),
              sameAsSubscriberAddress: sameAsSubAddr,
              address: nomAddr,
            },
            detailsLocked: true,
            installments,
            adminViewed: false,
            auditTrail: [
              {
                action: 'KYC_APPLICATION_SUBMITTED',
                note: `Shagun Gullak ${gullakId} KYC application submitted (₹${monthlyAmount}/mo). Subscriber & Nominee Aadhaar + PAN documents awaiting 24–48h verification.`,
                actorRole: 'customer',
                actorName: fullName,
              },
            ],
          },
        ],
        session ? { session } : undefined
      );

      recalculateGullakLedger(doc, config);
      await doc.save(session ? { session } : undefined);
      createdPlan = doc;
    });

    await sendGullakKycSubmittedEmail({
      to: email,
      subscriberName: fullName,
      gullakId: createdPlan.gullakId,
      monthlyAmount,
      tenureMonths: createdPlan.tenureMonths,
      nomineeName: nomName,
      nomineeRelationship: nomRel,
    }).catch(() => {});

    // Auto-sign in guest/email-verified customer so their User Dashboard works right away
    if (ownerUser && (!req.user?._id || String(req.user._id) !== String(ownerUser._id))) {
      issuedSessionTokens = generateTokens(ownerUser._id, ownerUser.role);
      res.cookie('refreshToken', issuedSessionTokens.refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
    }

    return res.status(201).json({
      success: true,
      message: `Application submitted! Your Gullak ID is ${createdPlan.gullakId}. KYC verifies within 24–48 hours and you will receive an email to pay your 1st installment.`,
      plan: createdPlan,
      ...(issuedSessionTokens
        ? {
            accessToken: issuedSessionTokens.accessToken,
            user: formatSafeUser(ownerUser),
          }
        : {}),
    });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/v1/gullak/enroll/init-payment
 * Initializes Razorpay order BEFORE enrollment submission (no plan created until payment verifies).
 */
export const initEnrollmentPayment = async (req, res) => {
  try {
    const config = await getOrCreateGullakConfig();
    const amount = validateGullakAmount(req.body.monthlyAmount, config);
    const amountInPaise = Math.round(amount * 100);
    const rzp = getRazorpayInstance();

    let razorpayOrder;
    if (rzp) {
      razorpayOrder = await rzp.orders.create({
        amount: amountInPaise,
        currency: 'INR',
        receipt: `sg_enroll_${Date.now()}`.slice(0, 40),
        notes: { type: 'shagun_gullak_enroll', userId: String(req.user?._id || '') },
      });
    } else {
      razorpayOrder = {
        id: `order_sg_new_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
        entity: 'order',
        amount: amountInPaise,
        currency: 'INR',
        status: 'created',
      };
    }

    return res.json({
      success: true,
      order: razorpayOrder,
      key: process.env.RAZORPAY_KEY_ID || '',
      amount,
    });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};

export const getMyGullakPlans = async (req, res) => {
  try {
    if (!getDbStatus()) {
      return res.json({ success: true, plans: [], vouchers: [], alerts: [] });
    }
    const config = await getOrCreateGullakConfig();
    const plansDocs = await GullakPlan.find({ user: req.user._id }).sort({ createdAt: -1 });
    const vouchers = await GullakVoucher.find({ user: req.user._id }).sort({ createdAt: -1 });

    const now = new Date();
    const windowMs = Number(config.reminderDaysBefore || 5) * 24 * 60 * 60 * 1000;
    const alerts = [];
    const plans = [];

    for (const plan of plansDocs) {
      recalculateGullakLedger(plan, config);
      plans.push(plan.toObject());
      if (plan.status === 'pending_kyc_verification') {
        alerts.push({
          type: 'kyc_under_review',
          gullakId: plan.gullakId,
          planId: plan._id,
          message: `${plan.gullakId}: KYC documents submitted — Verification takes 24–48 hours. Payment unlocks via email once verified.`,
        });
      } else if (plan.status === 'awaiting_first_payment') {
        alerts.push({
          type: 'kyc_verified_pay',
          gullakId: plan.gullakId,
          planId: plan._id,
          monthNumber: 1,
          amountDue: plan.monthlyAmount,
          message: `${plan.gullakId}: Your KYC is Verified! Pay your 1st installment (₹${plan.monthlyAmount.toLocaleString('en-IN')}) now to activate your plan.`,
        });
      } else if (plan.status === 'kyc_rejected') {
        alerts.push({
          type: 'kyc_pending',
          gullakId: plan.gullakId,
          planId: plan._id,
          kycDueDate: plan.subscriberDetails.kycDueDate,
          message: `${plan.gullakId}: KYC verification needs re-upload (${plan.subscriberDetails?.kycRejectionReason || 'Document mismatch'}).`,
        });
      } else if (plan.status === 'active') {
        const nextInst = plan.installments.find((i) => i.status !== 'paid' && i.status !== 'late_paid');
        if (nextInst) {
          const diffMs = new Date(nextInst.dueDate).getTime() - now.getTime();
          if (diffMs <= windowMs) {
            const daysLeft = Math.ceil(diffMs / (24 * 60 * 60 * 1000));
            alerts.push({
              type: daysLeft < 0 ? 'overdue' : 'due_soon',
              gullakId: plan.gullakId,
              monthNumber: nextInst.monthNumber,
              amountDue: plan.monthlyAmount,
              dueDate: nextInst.dueDate,
              daysLeft,
              message:
                daysLeft < 0
                  ? `${plan.gullakId}: Installment #${nextInst.monthNumber} is overdue by ${Math.abs(daysLeft)} day(s).`
                  : `${plan.gullakId}: Installment #${nextInst.monthNumber} (₹${plan.monthlyAmount.toLocaleString('en-IN')}) due in ${Math.max(0, daysLeft)} day(s).`,
            });
          }
        }
        if (['pending', 'rejected'].includes(plan.subscriberDetails?.kycStatus)) {
          alerts.push({
            type: 'kyc_pending',
            gullakId: plan.gullakId,
            planId: plan._id,
            kycDueDate: plan.subscriberDetails.kycDueDate,
            message: `${plan.gullakId}: Please upload valid ID proof before ${new Date(plan.subscriberDetails.kycDueDate).toLocaleDateString('en-IN')} to avoid cancellation.`,
          });
        }
      }
    }

    // Preserve Admin-deleted Gullak plan records in User Dashboard for 60 days (so history, receipts & EMI credit stay visible)
    const userEmailLower = String(req.user.email || '').trim().toLowerCase();
    const archivedTraces = await DeletedRecordTrace.find({
      entityType: 'gullak_plan',
      purgeAt: { $gt: now },
      $or: [
        { 'snapshot.plan.user': req.user._id },
        { 'snapshot.plan.user': String(req.user._id) },
        ...(userEmailLower ? [{ 'snapshot.plan.subscriberDetails.email': userEmailLower }] : []),
      ],
    })
      .sort({ deletedAt: -1 })
      .lean();

    for (const tr of archivedTraces) {
      const snapPlan = tr.snapshot?.plan;
      if (!snapPlan) continue;
      const daysLeft = Math.max(
        1,
        Math.ceil((new Date(tr.purgeAt).getTime() - now.getTime()) / (24 * 60 * 60 * 1000))
      );
      plans.push({
        ...snapPlan,
        _id: snapPlan._id || tr.originalId,
        status: 'removed_by_admin',
        isArchivedTrace: true,
        archivedAt: tr.deletedAt,
        purgeAt: tr.purgeAt,
        daysRemainingInDashboard: daysLeft,
        deleteReason: tr.deleteReason || 'Removed by administrator',
      });
    }

    return res.json({ success: true, plans, vouchers, alerts, config });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/v1/gullak/my/:id/kyc
 * Allows customer ONLY to submit/re-upload KYC documents if pending or rejected.
 */
export const submitGullakKyc = async (req, res) => {
  try {
    if (!getDbStatus()) {
      return res.status(503).json({ success: false, message: 'Database unavailable.' });
    }
    const plan = await GullakPlan.findOne({ _id: req.params.id, user: req.user._id });
    if (!plan) return res.status(404).json({ success: false, message: 'Shagun Gullak plan not found.' });

    if (plan.subscriberDetails?.kycStatus === 'verified') {
      return res.status(400).json({ success: false, message: 'KYC is already verified and locked.' });
    }

    const {
      idProofType,
      idProofNumber,
      idProofUrl,
      idProofPublicId,
      panNumber,
      panCardUrl,
      panCardPublicId,
      aadhaarNumber,
      aadhaarFrontUrl,
      aadhaarFrontPublicId,
      aadhaarBackUrl,
      aadhaarBackPublicId,
      nomineeDetails: nomDocs,
    } = req.body;

    const cleanAadhaar = normalizeAadhaar(aadhaarNumber || idProofNumber || plan.subscriberDetails?.aadhaarNumber);
    const frontUrl = String(aadhaarFrontUrl || idProofUrl || plan.subscriberDetails?.aadhaarFrontUrl || '').trim();
    const backUrl = String(aadhaarBackUrl || plan.subscriberDetails?.aadhaarBackUrl || '').trim();
    const cleanPan = normalizePan(panNumber || plan.subscriberDetails?.panNumber);
    const panUrl = String(panCardUrl || plan.subscriberDetails?.panCardUrl || '').trim();

    if (!frontUrl || !cleanAadhaar) {
      return res.status(400).json({ success: false, message: 'Aadhaar number and Front document upload are required.' });
    }

    plan.subscriberDetails.idProofType = idProofType || 'aadhaar';
    plan.subscriberDetails.idProofNumber = cleanAadhaar;
    plan.subscriberDetails.idProofUrl = frontUrl;
    plan.subscriberDetails.idProofPublicId = String(aadhaarFrontPublicId || idProofPublicId || plan.subscriberDetails?.idProofPublicId || '').trim();
    plan.subscriberDetails.aadhaarNumber = cleanAadhaar;
    plan.subscriberDetails.aadhaarFrontUrl = frontUrl;
    if (aadhaarFrontPublicId) plan.subscriberDetails.aadhaarFrontPublicId = String(aadhaarFrontPublicId).trim();
    if (backUrl) plan.subscriberDetails.aadhaarBackUrl = backUrl;
    if (aadhaarBackPublicId) plan.subscriberDetails.aadhaarBackPublicId = String(aadhaarBackPublicId).trim();
    if (cleanPan) plan.subscriberDetails.panNumber = cleanPan;
    if (panUrl) plan.subscriberDetails.panCardUrl = panUrl;
    if (panCardPublicId) plan.subscriberDetails.panCardPublicId = String(panCardPublicId).trim();

    // Update nominee KYC docs if re-submitted alongside
    if (nomDocs && typeof nomDocs === 'object') {
      if (nomDocs.aadhaarNumber) {
        const na = normalizeAadhaar(nomDocs.aadhaarNumber);
        plan.nomineeDetails.aadhaarNumber = na;
        plan.nomineeDetails.idNumber = na;
      }
      if (nomDocs.aadhaarFrontUrl) plan.nomineeDetails.aadhaarFrontUrl = String(nomDocs.aadhaarFrontUrl).trim();
      if (nomDocs.aadhaarFrontPublicId) plan.nomineeDetails.aadhaarFrontPublicId = String(nomDocs.aadhaarFrontPublicId).trim();
      if (nomDocs.aadhaarBackUrl) plan.nomineeDetails.aadhaarBackUrl = String(nomDocs.aadhaarBackUrl).trim();
      if (nomDocs.aadhaarBackPublicId) plan.nomineeDetails.aadhaarBackPublicId = String(nomDocs.aadhaarBackPublicId).trim();
      if (nomDocs.panNumber) plan.nomineeDetails.panNumber = normalizePan(nomDocs.panNumber);
      if (nomDocs.panCardUrl) plan.nomineeDetails.panCardUrl = String(nomDocs.panCardUrl).trim();
      if (nomDocs.panCardPublicId) plan.nomineeDetails.panCardPublicId = String(nomDocs.panCardPublicId).trim();
    }

    plan.subscriberDetails.kycStatus = 'submitted';
    plan.subscriberDetails.kycSubmittedAt = new Date();
    plan.subscriberDetails.kycRejectionReason = '';
    if (plan.status === 'kyc_rejected') {
      plan.status = 'pending_kyc_verification';
    }
    plan.adminViewed = false;
    plan.auditTrail.push({
      action: 'KYC_SUBMITTED',
      note: 'Subscriber uploaded Aadhaar & PAN KYC documents for 24–48h verification.',
      actorRole: 'customer',
      actorName: req.user.name || 'Customer',
    });

    await plan.save();
    return res.json({ success: true, message: 'KYC documents submitted for Admin verification (24–48 hours).', plan });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/v1/gullak/my/:id/redeem-early
 * Early redemption allowed from 6th month (5+ installments paid).
 */
export const redeemEarlyGullak = async (req, res) => {
  try {
    if (!getDbStatus()) {
      return res.status(503).json({ success: false, message: 'Database unavailable.' });
    }
    const config = await getOrCreateGullakConfig();
    let planDoc = null;
    let voucherDoc = null;

    await runWithOptionalTransaction(async (session) => {
      const planQuery = GullakPlan.findOne({ _id: req.params.id, user: req.user._id });
      const plan = session ? await planQuery.session(session) : await planQuery;
      if (!plan) throw new Error('Shagun Gullak plan not found.');
      if (plan.status !== 'active') throw new Error('Only active plans can be redeemed.');

      const ledger = recalculateGullakLedger(plan, config);
      if (ledger.paidCount < 5) {
        throw new Error('Early redemption is available from the 6th month onwards after at least 5 paid installments.');
      }

      const isMaturityReached =
        ledger.paidCount >= plan.tenureMonths &&
        (!plan.maturityDate || new Date() >= new Date(plan.maturityDate));

      const redemptionType = ledger.isDisqualifiedByLate
        ? 'no_bonus_principal'
        : isMaturityReached
        ? 'maturity_10_plus_1'
        : ledger.paidCount >= 7
        ? 'early_8th_month'
        : 'early_6th_month';

      voucherDoc = await issueGullakVoucher({ plan, redemptionType, config, session });
      plan.status = isMaturityReached ? 'matured' : 'early_redeemed';
      plan.auditTrail.push({
        action: isMaturityReached ? 'MATURITY_REDEEMED' : 'EARLY_REDEEMED',
        note: `Subscriber redeemed after ${ledger.paidCount} installments. Voucher ${voucherDoc.code} worth ₹${voucherDoc.totalValue} issued.`,
        actorRole: 'customer',
        actorName: req.user.name || 'Customer',
      });
      await plan.save(session ? { session } : undefined);
      planDoc = plan;
    });

    await sendGullakMaturityVoucherEmail({
      to: planDoc.subscriberDetails?.email,
      subscriberName: planDoc.subscriberDetails?.fullName,
      gullakId: planDoc.gullakId,
      voucherCode: voucherDoc.code,
      voucherValue: voucherDoc.totalValue,
      principalAmount: voucherDoc.principalAmount,
      bonusAmount: voucherDoc.bonusAmount,
      validUntil: voucherDoc.validUntil,
    }).catch(() => {});

    return res.json({ success: true, message: 'Shagun Gullak redeemed and voucher issued.', plan: planDoc, voucher: voucherDoc });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/v1/gullak/my/:id/cancel
 * Terms: No cash refund; issues principal-only voucher valid for 7 months (discounts deducted).
 */
export const cancelMyGullakPlan = async (req, res) => {
  try {
    if (!getDbStatus()) {
      return res.status(503).json({ success: false, message: 'Database unavailable.' });
    }
    const config = await getOrCreateGullakConfig();
    let planDoc = null;
    let voucherDoc = null;

    await runWithOptionalTransaction(async (session) => {
      const planQuery = GullakPlan.findOne({ _id: req.params.id, user: req.user._id });
      const plan = session ? await planQuery.session(session) : await planQuery;
      if (!plan) throw new Error('Shagun Gullak plan not found.');
      if (!['active', 'pending_kyc_verification', 'awaiting_first_payment'].includes(plan.status)) {
        throw new Error('This plan cannot be cancelled.');
      }

      const ledger = recalculateGullakLedger(plan, config);
      plan.status = 'cancelled_by_user';
      plan.cancelReason = String(req.body.reason || 'Cancelled by subscriber').trim();
      plan.cancelledAt = new Date();
      plan.adminViewed = false;

      if (ledger.totalPrincipalPaid > 0) {
        voucherDoc = await issueGullakVoucher({ plan, redemptionType: 'user_cancelled', config, session });
        plan.auditTrail.push({
          action: 'CANCELLED_BY_USER',
          note: `Subscriber cancelled plan (${plan.cancelReason}). No cash refund — shopping voucher ${voucherDoc.code} (₹${voucherDoc.totalValue}) issued for showroom & online purchase.`,
          actorRole: 'customer',
          actorName: req.user.name || 'Customer',
        });
      } else {
        plan.auditTrail.push({
          action: 'CANCELLED_BY_USER',
          note: `Subscriber cancelled application before 1st installment payment (${plan.cancelReason}).`,
          actorRole: 'customer',
          actorName: req.user.name || 'Customer',
        });
      }

      await plan.save(session ? { session } : undefined);
      planDoc = plan;
    });

    if (voucherDoc && planDoc?.subscriberDetails?.email) {
      await sendGullakMaturityVoucherEmail({
        to: planDoc.subscriberDetails.email,
        subscriberName: planDoc.subscriberDetails.fullName,
        gullakId: planDoc.gullakId,
        voucherCode: voucherDoc.code,
        voucherValue: voucherDoc.totalValue,
        principalAmount: voucherDoc.principalAmount,
        bonusAmount: voucherDoc.bonusAmount,
        validUntil: voucherDoc.validUntil,
        redemptionType: 'user_cancelled',
      }).catch(() => {});
    }

    return res.json({
      success: true,
      message: voucherDoc
        ? `Plan cancelled. Shopping voucher ${voucherDoc.code} (${voucherDoc.totalValue ? `₹${Number(voucherDoc.totalValue).toLocaleString('en-IN')}` : ''}) issued for BL Jewels Showroom & Online Checkout!`
        : 'Application cancelled successfully.',
      plan: planDoc,
      voucher: voucherDoc,
    });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};

// ═══════════════════════════════════════════════════════════════
// ADMIN MANAGEMENT ENDPOINTS
// ═══════════════════════════════════════════════════════════════

export const getAdminGullakOverview = async (req, res) => {
  try {
    if (!getDbStatus()) {
      return res.json({ success: true, stats: {}, notifications: [] });
    }
    const config = await getOrCreateGullakConfig();
    const allPlans = await GullakPlan.find().sort({ createdAt: -1 });
    const traceCount = await DeletedRecordTrace.countDocuments();

    const now = new Date();
    const reminderWindowMs = Number(config.reminderDaysBefore || 5) * 24 * 60 * 60 * 1000;

    let totalActive = 0;
    let totalMatured = 0;
    let pendingKyc = 0;
    let dueSoonCount = 0;
    let totalCollected = 0;
    const notifications = [];

    for (const plan of allPlans) {
      recalculateGullakLedger(plan, config);
      totalCollected += Number(plan.totalPrincipalPaid || 0);

      if (plan.status === 'active' || ['pending_kyc_verification', 'awaiting_first_payment', 'kyc_rejected'].includes(plan.status)) {
        if (plan.status === 'active') totalActive += 1;
        if (['pending', 'submitted', 'rejected'].includes(plan.subscriberDetails?.kycStatus)) {
          pendingKyc += 1;
          const kycDaysLeft = Math.ceil(
            (new Date(plan.subscriberDetails.kycDueDate).getTime() - now.getTime()) / (24 * 60 * 60 * 1000)
          );
          notifications.push({
            id: `kyc_${plan._id}`,
            type: plan.subscriberDetails.kycStatus === 'submitted' ? 'kyc_review' : 'kyc_missing',
            planId: plan._id,
            gullakId: plan.gullakId,
            subscriberName: plan.subscriberDetails.fullName,
            email: plan.subscriberDetails.email,
            phone: plan.subscriberDetails.phone,
            daysLeft: kycDaysLeft,
            message:
              plan.subscriberDetails.kycStatus === 'submitted'
                ? `Real Aadhaar & PAN KYC uploaded — awaiting 24–48h verification`
                : `KYC proof missing (${kycDaysLeft}d left of 30-day deadline)`,
          });
        }

        const nextInst =
          plan.status === 'active'
            ? plan.installments.find((i) => i.status !== 'paid' && i.status !== 'late_paid')
            : null;
        if (nextInst) {
          const diffMs = new Date(nextInst.dueDate).getTime() - now.getTime();
          if (diffMs <= reminderWindowMs) {
            dueSoonCount += 1;
            const daysLeft = Math.ceil(diffMs / (24 * 60 * 60 * 1000));
            notifications.push({
              id: `due_${plan._id}_m${nextInst.monthNumber}`,
              type: daysLeft < 0 ? 'overdue' : 'due_soon',
              planId: plan._id,
              gullakId: plan.gullakId,
              subscriberName: plan.subscriberDetails.fullName,
              email: plan.subscriberDetails.email,
              phone: plan.subscriberDetails.phone,
              monthNumber: nextInst.monthNumber,
              amountDue: plan.monthlyAmount,
              dueDate: nextInst.dueDate,
              daysLeft,
              lastReminderAt: nextInst.lastReminderAt,
              message:
                daysLeft < 0
                  ? `Installment #${nextInst.monthNumber} OVERDUE by ${Math.abs(daysLeft)} day(s)`
                  : `Installment #${nextInst.monthNumber} due in ${Math.max(0, daysLeft)} day(s)`,
            });
          }
        }
      } else if (['matured', 'early_redeemed', 'redeemed'].includes(plan.status)) {
        totalMatured += 1;
      }
    }

    return res.json({
      success: true,
      stats: {
        totalPlans: allPlans.length,
        totalActive,
        totalMatured,
        pendingKyc,
        dueSoonCount,
        totalCollected,
        traceCount,
      },
      notifications,
      config,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getAdminGullakPlans = async (req, res) => {
  try {
    if (!getDbStatus()) return res.json({ success: true, plans: [] });
    const { status, kycStatus, search } = req.query;
    const filter = {};
    if (status && status !== 'all') filter.status = status;
    if (kycStatus && kycStatus !== 'all') filter['subscriberDetails.kycStatus'] = kycStatus;
    if (search && search.trim()) {
      const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { gullakId: rx },
        { 'subscriberDetails.fullName': rx },
        { 'subscriberDetails.phone': rx },
        { 'subscriberDetails.email': rx },
      ];
    }

    const config = await getOrCreateGullakConfig();
    const plans = await GullakPlan.find(filter).sort({ createdAt: -1 });
    for (const p of plans) {
      recalculateGullakLedger(p, config);
    }

    return res.json({ success: true, plans });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getAdminGullakPlanById = async (req, res) => {
  try {
    if (!getDbStatus()) {
      return res.status(503).json({ success: false, message: 'Database unavailable.' });
    }
    const plan = await GullakPlan.findById(req.params.id);
    if (!plan) return res.status(404).json({ success: false, message: 'Shagun Gullak plan not found.' });

    const config = await getOrCreateGullakConfig();
    recalculateGullakLedger(plan, config);
    if (plan.adminViewed === false) {
      plan.adminViewed = true;
      await plan.save();
    }
    const vouchers = await GullakVoucher.find({ gullakPlan: plan._id });
    return res.json({ success: true, plan, vouchers });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const markAllGullakViewed = async (req, res) => {
  try {
    if (getDbStatus()) {
      await GullakPlan.updateMany({ adminViewed: { $ne: true } }, { $set: { adminViewed: true } });
    }
    return res.json({ success: true });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const verifyAdminGullakKyc = async (req, res) => {
  try {
    if (!getDbStatus()) {
      return res.status(503).json({ success: false, message: 'Database unavailable.' });
    }
    const { decision, rejectionReason } = req.body; // 'verified' | 'rejected'
    if (!['verified', 'rejected'].includes(decision)) {
      return res.status(400).json({ success: false, message: 'Invalid KYC decision.' });
    }
    const plan = await GullakPlan.findById(req.params.id);
    if (!plan) return res.status(404).json({ success: false, message: 'Plan not found.' });

    const now = new Date();
    const config = await getOrCreateGullakConfig();
    plan.subscriberDetails.kycStatus = decision;

    if (decision === 'verified') {
      plan.subscriberDetails.kycVerifiedAt = now;
      plan.subscriberDetails.kycRejectionReason = '';

      // If client submitted KYC-first and hasn't paid Month 1 yet, unlock 1st payment & align schedule
      if (
        plan.paidCount === 0 &&
        ['pending_kyc_verification', 'kyc_rejected', 'awaiting_first_payment'].includes(plan.status)
      ) {
        const { installments, maturityDate } = buildInstallmentSchedule({
          startDate: now,
          dueDayOfMonth: plan.dueDayOfMonth,
          tenureMonths: plan.tenureMonths || config.tenureMonths || 10,
        });
        plan.startDate = now;
        plan.maturityDate = maturityDate;
        plan.installments = installments;
        plan.status = 'awaiting_first_payment';
        recalculateGullakLedger(plan, config);
      }

      plan.auditTrail.push({
        action: 'KYC_VERIFIED',
        note:
          plan.status === 'awaiting_first_payment'
            ? 'Admin verified Subscriber & Nominee KYC. Celebration email sent & 1st installment payment unlocked.'
            : 'Admin verified subscriber & nominee KYC documents.',
        actorRole: 'admin',
        actorName: req.user?.name || 'Administrator',
      });

      await plan.save();

      // Send celebratory email to subscriber with direct Pay 1st Installment button
      const emailResult = await sendGullakKycApprovedEmail({
        to: plan.subscriberDetails?.email,
        subscriberName: plan.subscriberDetails?.fullName,
        gullakId: plan.gullakId,
        monthlyAmount: plan.monthlyAmount,
        tenureMonths: plan.tenureMonths,
        nomineeName: plan.nomineeDetails?.name,
        nomineeRelationship: plan.nomineeDetails?.relationship,
      }).catch(() => ({ sent: false }));

      return res.json({
        success: true,
        message: emailResult?.sent
          ? `KYC Verified! Celebration email with 1st installment payment link sent to ${plan.subscriberDetails?.email}.`
          : 'KYC Verified and 1st installment payment unlocked!',
        emailSent: Boolean(emailResult?.sent),
        plan,
      });
    } else {
      const reasonText = String(rejectionReason || 'Document unclear / details mismatch').trim();
      plan.subscriberDetails.kycRejectionReason = reasonText;
      if (plan.paidCount === 0 && ['pending_kyc_verification', 'awaiting_first_payment'].includes(plan.status)) {
        plan.status = 'kyc_rejected';
      }
      plan.auditTrail.push({
        action: 'KYC_REJECTED',
        note: `Admin rejected KYC: ${reasonText}`,
        actorRole: 'admin',
        actorName: req.user?.name || 'Administrator',
      });

      await plan.save();

      await sendGullakKycRejectedEmail({
        to: plan.subscriberDetails?.email,
        subscriberName: plan.subscriberDetails?.fullName,
        gullakId: plan.gullakId,
        rejectionReason: reasonText,
      }).catch(() => {});

      return res.json({
        success: true,
        message: 'KYC marked as rejected & subscriber notified via email.',
        plan,
      });
    }
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const updateAdminGullakDueDay = async (req, res) => {
  try {
    if (!getDbStatus()) {
      return res.status(503).json({ success: false, message: 'Database unavailable.' });
    }
    const { dueDayOfMonth, gracePeriodDays } = req.body;
    const plan = await GullakPlan.findById(req.params.id);
    if (!plan) return res.status(404).json({ success: false, message: 'Plan not found.' });

    const safeDay = Math.min(28, Math.max(1, Number(dueDayOfMonth || plan.dueDayOfMonth)));
    plan.dueDayOfMonth = safeDay;
    if (gracePeriodDays !== undefined) {
      plan.gracePeriodDays = Math.max(0, Number(gracePeriodDays));
    }

    // Realign future unpaid installment due dates cleanly
    for (const inst of plan.installments) {
      if (inst.status !== 'paid' && inst.status !== 'late_paid' && inst.monthNumber > 1) {
        inst.dueDate = addMonthsWithDay(plan.startDate, inst.monthNumber - 1, safeDay);
      }
    }
    plan.maturityDate = addMonthsWithDay(plan.startDate, plan.tenureMonths, safeDay);

    const config = await getOrCreateGullakConfig();
    recalculateGullakLedger(plan, config);

    plan.auditTrail.push({
      action: 'DUE_DATE_UPDATED',
      note: `Pay day set to ${safeDay}th of month; grace period ${plan.gracePeriodDays} day(s).`,
      actorRole: 'admin',
      actorName: req.user?.name || 'Administrator',
    });
    await plan.save();
    return res.json({ success: true, message: 'Due date schedule updated.', plan });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const recordAdminGullakPayment = async (req, res) => {
  try {
    if (!getDbStatus()) {
      return res.status(503).json({ success: false, message: 'Database unavailable.' });
    }
    const { monthNumber, paymentMethod = 'showroom_cash', transactionId = '', markAsOnTime = false, note = '' } = req.body;
    const config = await getOrCreateGullakConfig();
    let updatedPlan = null;
    let receiptData = null;

    await runWithOptionalTransaction(async (session) => {
      const planQuery = GullakPlan.findById(req.params.id);
      const plan = session ? await planQuery.session(session) : await planQuery;
      if (!plan) throw new Error('Plan not found.');
      if (plan.status !== 'active') throw new Error('Plan is not active.');

      const inst = monthNumber
        ? plan.installments.find((i) => i.monthNumber === Number(monthNumber))
        : plan.installments.find((i) => i.status !== 'paid' && i.status !== 'late_paid');

      if (!inst) throw new Error('No pending installment found.');
      if (inst.status === 'paid' || inst.status === 'late_paid') throw new Error('Installment is already paid.');

      const now = new Date();
      const isLate = markAsOnTime ? false : now > new Date(inst.dueDate);

      inst.status = isLate ? 'late_paid' : 'paid';
      inst.amountPaid = plan.monthlyAmount;
      inst.paidAt = now;
      inst.isLate = isLate;
      inst.paymentMethod = paymentMethod;
      inst.transactionId = transactionId || `ADM-${Date.now().toString().slice(-6)}`;
      inst.receiptNumber = generateReceiptNumber();
      inst.paidBy = 'admin';
      inst.payerName = req.user?.name || 'Showroom Admin';
      inst.payerNote = String(note || '').trim();

      plan.paymentLock = { installmentNumber: null, orderRef: '', lockedAt: null, lockExpiresAt: null };
      recalculateGullakLedger(plan, config);
      plan.auditTrail.push({
        action: 'ADMIN_RECORDED_PAYMENT',
        note: `Admin recorded Installment #${inst.monthNumber} (${paymentMethod}, Ref: ${inst.transactionId}).`,
        actorRole: 'admin',
        actorName: req.user?.name || 'Administrator',
      });
      await plan.save(session ? { session } : undefined);
      updatedPlan = plan;
      receiptData = buildReceiptPayload(plan, inst);
    });

    const nextDue = updatedPlan.installments.find((i) => i.status !== 'paid' && i.status !== 'late_paid');
    await sendGullakPaymentReceiptEmail({
      to: updatedPlan.subscriberDetails?.email,
      subscriberName: updatedPlan.subscriberDetails?.fullName,
      gullakId: updatedPlan.gullakId,
      monthNumber: receiptData.monthNumber,
      tenureMonths: updatedPlan.tenureMonths,
      amountPaid: receiptData.amountPaid,
      totalPrincipalPaid: receiptData.totalPrincipalPaid,
      receiptNumber: receiptData.receiptNumber,
      paymentMethod: receiptData.paymentMethod,
      transactionId: receiptData.transactionId,
      paidAt: receiptData.paidAt,
      nextDueDate: nextDue?.dueDate || null,
      paidBy: 'admin',
    }).catch(() => {});

    return res.json({ success: true, message: 'Installment recorded and receipt emailed.', plan: updatedPlan, receipt: receiptData });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};

export const sendAdminGullakReminder = async (req, res) => {
  try {
    if (!getDbStatus()) {
      return res.status(503).json({ success: false, message: 'Database unavailable.' });
    }
    const plan = await GullakPlan.findById(req.params.id);
    if (!plan) return res.status(404).json({ success: false, message: 'Plan not found.' });

    const nextInst = plan.installments.find((i) => i.status !== 'paid' && i.status !== 'late_paid');
    if (!nextInst) return res.status(400).json({ success: false, message: 'All installments are already paid.' });

    const daysRemaining = Math.ceil((new Date(nextInst.dueDate).getTime() - Date.now()) / (24 * 60 * 60 * 1000));
    const mailRes = await sendGullakReminderEmail({
      to: plan.subscriberDetails?.email,
      subscriberName: plan.subscriberDetails?.fullName,
      gullakId: plan.gullakId,
      monthNumber: nextInst.monthNumber,
      tenureMonths: plan.tenureMonths,
      amountDue: plan.monthlyAmount,
      dueDate: nextInst.dueDate,
      daysRemaining,
      slotLabel: 'Admin Priority Reminder',
    });

    nextInst.lastReminderAt = new Date();
    plan.auditTrail.push({
      action: 'MANUAL_REMINDER',
      note: `Admin triggered reminder for Installment #${nextInst.monthNumber} (Email sent: ${Boolean(mailRes?.sent)}).`,
      actorRole: 'admin',
      actorName: req.user?.name || 'Administrator',
    });
    await plan.save();

    return res.json({
      success: true,
      emailSent: Boolean(mailRes?.sent),
      message: mailRes?.sent
        ? `Reminder email sent to ${plan.subscriberDetails?.email}`
        : `Reminder logged (SMTP inactive: ${mailRes?.reason || 'no app password'}).`,
      plan,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const cancelAdminGullakPlan = async (req, res) => {
  try {
    if (!getDbStatus()) {
      return res.status(503).json({ success: false, message: 'Database unavailable.' });
    }
    const { reason, refundMode = 'Bank Transfer (NEFT)', refundReference = '' } = req.body;
    const config = await getOrCreateGullakConfig();

    let updatedPlan = null;
    await runWithOptionalTransaction(async (session) => {
      const planQuery = GullakPlan.findById(req.params.id);
      const plan = session ? await planQuery.session(session) : await planQuery;
      if (!plan) throw new Error('Plan not found.');
      if (['cancelled_by_admin', 'cancelled_by_user'].includes(plan.status)) {
        throw new Error('Plan is already cancelled.');
      }

      const ledger = recalculateGullakLedger(plan, config);
      await GullakVoucher.updateMany(
        { gullakPlan: plan._id, isUsed: false },
        { $set: { isUsed: true, validUntil: new Date() } },
        session ? { session } : undefined
      );

      plan.status = 'cancelled_by_admin';
      plan.cancelReason = String(reason || 'Cancelled due to KYC / discrepancy').trim();
      plan.cancelledAt = new Date();
      plan.adminRefundDetails = {
        refunded: true,
        refundAmount: ledger.totalPrincipalPaid,
        refundMode: String(refundMode).trim(),
        refundReference: String(refundReference || `REF-${Date.now().toString().slice(-6)}`).trim(),
        refundedAt: new Date(),
      };
      plan.auditTrail.push({
        action: 'CANCELLED_BY_ADMIN',
        note: `Admin cancelled (${plan.cancelReason}). Refund of ₹${ledger.totalPrincipalPaid} via ${plan.adminRefundDetails.refundMode} (${plan.adminRefundDetails.refundReference}).`,
        actorRole: 'admin',
        actorName: req.user?.name || 'Administrator',
      });
      await plan.save(session ? { session } : undefined);
      updatedPlan = plan;
    });

    return res.json({ success: true, message: 'Plan cancelled & refund recorded.', plan: updatedPlan });
  } catch (error) {
    const statusCode = error.message === 'Plan not found.' ? 404 : error.message === 'Plan is already cancelled.' ? 400 : 500;
    return res.status(statusCode).json({ success: false, message: error.message });
  }
};

/**
 * DELETE /api/v1/gullak/admin/plans/:id
 * Soft-purges the plan & linked vouchers into 60-Day DeletedRecordTrace vault and cleans active DB.
 */
export const deleteAdminGullakPlan = async (req, res) => {
  try {
    if (!getDbStatus()) {
      return res.status(503).json({ success: false, message: 'Database unavailable.' });
    }
    const reason = String(req.body?.reason || req.query?.reason || 'Deleted by administrator').trim();
    const config = await getOrCreateGullakConfig();
    let emailPayload = null;
    let issuedVoucher = null;

    await runWithOptionalTransaction(async (session) => {
      const planQuery = GullakPlan.findById(req.params.id);
      const plan = session ? await planQuery.session(session) : await planQuery;
      if (!plan) throw new Error('Plan not found.');

      const ledger = recalculateGullakLedger(plan, config);
      const voucherQuery = GullakVoucher.find({ gullakPlan: plan._id });
      let vouchers = session ? await voucherQuery.session(session) : await voucherQuery;

      // Protect subscriber's paid EMIs: auto-issue principal Shopping Voucher usable in Store & Online Checkout
      if (ledger.totalPrincipalPaid > 0) {
        const existingUnused = vouchers.find((v) => !v.isUsed);
        if (existingUnused) {
          issuedVoucher = existingUnused;
        } else if (!plan.voucherCode) {
          issuedVoucher = await issueGullakVoucher({
            plan,
            redemptionType: 'admin_deleted',
            config,
            session,
          });
          vouchers = [...vouchers, issuedVoucher];
        }
      }

      const deletedAt = new Date();
      const purgeAt = new Date(deletedAt.getTime() + 60 * 24 * 60 * 60 * 1000);

      plan.auditTrail.push({
        action: 'DELETED_TO_60_DAY_TRACE',
        note: `Admin archived plan to 60-day vault (${reason}).${issuedVoucher ? ` Paid EMI Voucher ${issuedVoucher.code} (₹${issuedVoucher.totalValue}) preserved in user dashboard.` : ''}`,
        actorRole: 'admin',
        actorName: req.user?.name || 'Administrator',
      });

      emailPayload = {
        to: plan.subscriberDetails?.email,
        subscriberName: plan.subscriberDetails?.fullName,
        gullakId: plan.gullakId,
        reason,
        monthlyAmount: plan.monthlyAmount,
        totalPrincipalPaid: ledger.totalPrincipalPaid,
        purgeDate: purgeAt,
        voucherCode: issuedVoucher?.code || plan.voucherCode || '',
        voucherValue: issuedVoucher?.totalValue || plan.voucherValue || 0,
        voucherValidUntil: issuedVoucher?.validUntil || plan.voucherExpiresAt || null,
      };

      await DeletedRecordTrace.create(
        [
          {
            entityType: 'gullak_plan',
            originalId: String(plan._id),
            identifier: plan.gullakId,
            displayName: plan.subscriberDetails?.fullName || plan.gullakId,
            summary: `Gullak ₹${plan.monthlyAmount}/mo • ${ledger.paidCount}/${plan.tenureMonths} paid (₹${ledger.totalPrincipalPaid})${issuedVoucher ? ` • Voucher ${issuedVoucher.code}` : ''}`,
            snapshot: { plan: plan.toObject(), vouchers: vouchers.map((v) => v.toObject()) },
            deletedByAdminId: String(req.user?._id || ''),
            deletedByAdminName: req.user?.name || 'Administrator',
            deleteReason: reason,
            deletedAt,
            purgeAt,
          },
        ],
        session ? { session } : undefined
      );

      // Keep GullakVoucher docs alive in user's account so they can redeem at Showroom or Online Checkout!
      const deleteQuery = GullakPlan.deleteOne({ _id: plan._id });
      if (session) {
        await deleteQuery.session(session);
      } else {
        await deleteQuery;
      }
    });

    let emailResult = { sent: false };
    if (emailPayload?.to) {
      emailResult = await sendGullakPlanDeletedEmail(emailPayload).catch(() => ({ sent: false }));
    }

    return res.json({
      success: true,
      emailSent: Boolean(emailResult?.sent),
      voucher: issuedVoucher,
      message: issuedVoucher
        ? `Archived to 60-day vault, ₹${Number(issuedVoucher.totalValue || 0).toLocaleString('en-IN')} Voucher (${issuedVoucher.code}) sent to user dashboard${emailResult?.sent ? ` & emailed to ${emailPayload.to}` : ''}.`
        : emailResult?.sent
        ? `Shagun Gullak archived to 60-day trace vault & email notice sent to ${emailPayload.to}.`
        : 'Shagun Gullak removed from active database and archived in 60-day trace vault.',
    });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};

export const getAdminDeletedTraces = async (req, res) => {
  try {
    if (!getDbStatus()) return res.json({ success: true, traces: [] });
    const traces = await DeletedRecordTrace.find().sort({ deletedAt: -1 }).limit(200).lean();
    return res.json({ success: true, traces });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const permanentDeleteTrace = async (req, res) => {
  try {
    if (!getDbStatus()) {
      return res.status(503).json({ success: false, message: 'Database unavailable.' });
    }
    const deleted = await DeletedRecordTrace.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Trace record not found or already purged.' });
    }
    return res.json({
      success: true,
      message: `Trace record ${deleted.identifier || ''} permanently purged from database.`,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const updateAdminGullakConfig = async (req, res) => {
  try {
    if (!getDbStatus()) {
      return res.status(503).json({ success: false, message: 'Database unavailable.' });
    }
    const config = await getOrCreateGullakConfig();
    const updatableFields = [
      'isActive',
      'planName',
      'minInstallmentAmount',
      'installmentStep',
      'maxInstallmentAmount',
      'defaultCalculatorAmount',
      'quickAmountPresets',
      'allowedDueDays',
      'allowCustomDueDay',
      'gracePeriodDays',
      'maxLatePaymentsAllowed',
      'firstInstallmentDiscountPercent',
      'voucherValidityMonths',
      'kycGraceDays',
      'reminderDaysBefore',
      'reminderSlotsIST',
      'heroBadgeText',
      'heroTitle',
      'heroSubtitle',
      'heroBannerImage',
      'heroMobileBannerImage',
      'heroBannerImageOnly',
      'ctaText',
      'restrictedItemsNote',
      'faqs',
      'termsSections',
    ];

    for (const field of updatableFields) {
      if (req.body[field] !== undefined) {
        config[field] = req.body[field];
      }
    }

    await config.save();
    return res.json({ success: true, message: 'Shagun Gullak settings & banner updated!', config });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};

export const triggerGullakCronSweep = async (req, res) => {
  try {
    const forceManual = req.query.manual === '1' || req.body?.manual === true;
    const summary = await runGullakSweep({ forceManual });
    return res.json({ success: true, summary });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
