import mongoose from 'mongoose';
import Razorpay from 'razorpay';
import crypto from 'node:crypto';
import GullakPlan from '../models/GullakPlan.js';
import GullakConfig from '../models/GullakConfig.js';
import GullakVoucher from '../models/GullakVoucher.js';
import DeletedRecordTrace from '../models/DeletedRecordTrace.js';
import { getDbStatus } from '../config/db.js';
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
  sendGullakPaymentReceiptEmail,
  sendGullakReminderEmail,
  sendGullakMaturityVoucherEmail,
} from '../services/emailService.js';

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
  return true;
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
    if (plan.status !== 'active') {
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
        status: 'active',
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
      key: process.env.RAZORPAY_KEY_ID || 'rzp_test_U1X7Tha64ITwiE',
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
  const session = await mongoose.startSession();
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
    let receiptData = null;
    let updatedPlan = null;
    let shouldSendEmail = false;

    await session.withTransaction(async () => {
      const plan = await GullakPlan.findOne({ gullakId: String(gullakId || '').trim().toUpperCase() }).session(session);
      if (!plan) throw new Error('Shagun Gullak plan not found.');

      // Idempotency guard: if paymentId already recorded, return existing receipt safely
      const existingPaid = plan.installments.find((i) => i.razorpayPaymentId === razorpay_payment_id);
      if (existingPaid) {
        updatedPlan = plan;
        receiptData = buildReceiptPayload(plan, existingPaid);
        return;
      }

      const inst = monthNumber
        ? plan.installments.find((i) => i.monthNumber === Number(monthNumber))
        : plan.installments.find((i) => i.status !== 'paid' && i.status !== 'late_paid');

      if (!inst) throw new Error('Target installment not found.');
      if (inst.status === 'paid' || inst.status === 'late_paid') {
        throw new Error(`Installment #${inst.monthNumber} is already paid.`);
      }

      const now = new Date();
      const graceEnd = new Date(
        new Date(inst.dueDate).getTime() + Number(plan.gracePeriodDays || config.gracePeriodDays || 0) * 24 * 60 * 60 * 1000
      );
      const isLate = now > graceEnd;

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

      // Release lock & mark admin notification
      plan.paymentLock = { installmentNumber: null, orderRef: '', lockedAt: null, lockExpiresAt: null };
      plan.adminViewed = false;
      recalculateGullakLedger(plan, config);

      plan.auditTrail.push({
        action: 'INSTALLMENT_PAID',
        note: `Installment #${inst.monthNumber}/${plan.tenureMonths} paid (₹${plan.monthlyAmount}) via ${inst.paidBy}. Receipt ${inst.receiptNumber}${isLate ? ' [LATE]' : ''}.`,
        actorRole: inst.paidBy === 'guest' ? 'guest' : 'customer',
        actorName: inst.payerName || 'Subscriber',
      });

      await plan.save({ session });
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
  } finally {
    await session.endSession();
  }
};

// ═══════════════════════════════════════════════════════════════
// CUSTOMER PROTECTED ENDPOINTS
// ═══════════════════════════════════════════════════════════════

/**
 * POST /api/v1/gullak/enroll
 * Creates a locked Shagun Gullak 10+1 subscription and verifies 1st installment payment.
 */
export const enrollGullakPlan = async (req, res) => {
  const session = await mongoose.startSession();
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
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      paymentMethod = 'razorpay',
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
    if (!nomineeDetails?.name || !nomineeDetails?.relationship || !nomineeDetails?.phone) {
      return res.status(400).json({ success: false, message: 'Nominee full name, relationship and contact number are required.' });
    }

    // Verify 1st installment payment if paid via Razorpay during enrollment
    if (paymentMethod === 'razorpay') {
      if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
        return res.status(400).json({ success: false, message: 'First installment payment verification is required.' });
      }
      if (!verifyRzpSignature(razorpay_order_id, razorpay_payment_id, razorpay_signature)) {
        return res.status(400).json({ success: false, message: 'Payment verification signature invalid.' });
      }
    }

    const gullakId = await generateUniqueGullakId(fullName, phone);
    const now = new Date();
    const preferredDueDay = Math.min(28, Math.max(1, Number(dueDayOfMonth) || now.getDate()));
    const { installments, maturityDate } = buildInstallmentSchedule({
      startDate: now,
      dueDayOfMonth: preferredDueDay,
      tenureMonths: config.tenureMonths || 10,
    });

    const receiptNumber = generateReceiptNumber();
    installments[0].status = 'paid';
    installments[0].amountPaid = monthlyAmount;
    installments[0].paidAt = now;
    installments[0].isLate = false;
    installments[0].paymentMethod = paymentMethod;
    installments[0].razorpayOrderId = razorpay_order_id || '';
    installments[0].razorpayPaymentId = razorpay_payment_id || '';
    installments[0].razorpaySignature = razorpay_signature || '';
    installments[0].transactionId = razorpay_payment_id || `ENROLL-${Date.now()}`;
    installments[0].receiptNumber = receiptNumber;
    installments[0].paidBy = 'self';
    installments[0].payerName = fullName;

    const hasIdProof = Boolean(subscriberDetails.idProofUrl && subscriberDetails.idProofNumber);
    const kycDueDate = new Date(now.getTime() + Number(config.kycGraceDays || 30) * 24 * 60 * 60 * 1000);

    let createdPlan = null;
    await session.withTransaction(async () => {
      const [doc] = await GullakPlan.create(
        [
          {
            gullakId,
            user: req.user._id,
            monthlyAmount,
            tenureMonths: config.tenureMonths || 10,
            startDate: now,
            dueDayOfMonth: preferredDueDay,
            maturityDate,
            gracePeriodDays: config.gracePeriodDays || 0,
            subscriberDetails: {
              fullName,
              phone,
              email,
              dob: new Date(dob),
              isResidentIndian: true,
              isAbove18: true,
              panNumber: String(subscriberDetails.panNumber || '').toUpperCase().trim(),
              idProofType: hasIdProof ? subscriberDetails.idProofType || 'aadhaar' : 'pending',
              idProofNumber: String(subscriberDetails.idProofNumber || '').trim(),
              idProofUrl: String(subscriberDetails.idProofUrl || '').trim(),
              idProofPublicId: String(subscriberDetails.idProofPublicId || '').trim(),
              kycStatus: hasIdProof ? 'submitted' : 'pending',
              kycSubmittedAt: hasIdProof ? now : null,
              kycDueDate,
            },
            nomineeDetails: {
              name: String(nomineeDetails.name).trim(),
              relationship: String(nomineeDetails.relationship).trim(),
              phone: String(nomineeDetails.phone).trim(),
              dob: nomineeDetails.dob ? new Date(nomineeDetails.dob) : null,
              idNumber: String(nomineeDetails.idNumber || '').trim(),
            },
            detailsLocked: true,
            installments,
            adminViewed: false,
            auditTrail: [
              {
                action: 'ENROLLED',
                note: `Shagun Gullak ${gullakId} started (₹${monthlyAmount}/mo). Installment #1 paid (${receiptNumber}).`,
                actorRole: 'customer',
                actorName: fullName,
              },
            ],
          },
        ],
        { session }
      );

      recalculateGullakLedger(doc, config);
      await doc.save({ session });
      createdPlan = doc;
    });

    const receipt = buildReceiptPayload(createdPlan, createdPlan.installments[0]);

    await sendGullakPaymentReceiptEmail({
      to: email,
      subscriberName: fullName,
      gullakId: createdPlan.gullakId,
      monthNumber: 1,
      tenureMonths: createdPlan.tenureMonths,
      amountPaid: monthlyAmount,
      totalPrincipalPaid: monthlyAmount,
      receiptNumber,
      paymentMethod,
      transactionId: installments[0].transactionId,
      paidAt: now,
      nextDueDate: createdPlan.installments[1]?.dueDate || null,
      paidBy: 'self',
    }).catch(() => {});

    return res.status(201).json({
      success: true,
      message: `Shagun Gullak enrolled! Your ID is ${createdPlan.gullakId}.`,
      plan: createdPlan,
      receipt,
    });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  } finally {
    await session.endSession();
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
      key: process.env.RAZORPAY_KEY_ID || 'rzp_test_U1X7Tha64ITwiE',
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
    const plans = await GullakPlan.find({ user: req.user._id }).sort({ createdAt: -1 });
    const vouchers = await GullakVoucher.find({ user: req.user._id }).sort({ createdAt: -1 });

    const now = new Date();
    const windowMs = Number(config.reminderDaysBefore || 5) * 24 * 60 * 60 * 1000;
    const alerts = [];

    for (const plan of plans) {
      recalculateGullakLedger(plan, config);
      if (plan.status === 'active') {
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

    return res.json({ success: true, plans, vouchers, alerts, config });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/v1/gullak/my/:id/kyc
 * Allows customer ONLY to submit missing/rejected ID proof within 30 days (personal/nominee remain locked).
 */
export const submitGullakKyc = async (req, res) => {
  try {
    const plan = await GullakPlan.findOne({ _id: req.params.id, user: req.user._id });
    if (!plan) return res.status(404).json({ success: false, message: 'Shagun Gullak plan not found.' });

    if (plan.subscriberDetails?.kycStatus === 'verified') {
      return res.status(400).json({ success: false, message: 'KYC is already verified and locked.' });
    }

    const { idProofType, idProofNumber, idProofUrl, idProofPublicId, panNumber } = req.body;
    if (!idProofUrl || !idProofNumber) {
      return res.status(400).json({ success: false, message: 'ID proof number and document upload are required.' });
    }

    plan.subscriberDetails.idProofType = idProofType || 'aadhaar';
    plan.subscriberDetails.idProofNumber = String(idProofNumber).trim();
    plan.subscriberDetails.idProofUrl = String(idProofUrl).trim();
    plan.subscriberDetails.idProofPublicId = String(idProofPublicId || '').trim();
    if (panNumber) plan.subscriberDetails.panNumber = String(panNumber).toUpperCase().trim();
    plan.subscriberDetails.kycStatus = 'submitted';
    plan.subscriberDetails.kycSubmittedAt = new Date();
    plan.subscriberDetails.kycRejectionReason = '';
    plan.adminViewed = false;
    plan.auditTrail.push({
      action: 'KYC_SUBMITTED',
      note: `Subscriber uploaded ${plan.subscriberDetails.idProofType} ID proof for verification.`,
      actorRole: 'customer',
      actorName: req.user.name || 'Customer',
    });

    await plan.save();
    return res.json({ success: true, message: 'KYC ID proof submitted for Admin verification.', plan });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/v1/gullak/my/:id/redeem-early
 * Early redemption allowed from 6th month (5+ installments paid).
 */
export const redeemEarlyGullak = async (req, res) => {
  const session = await mongoose.startSession();
  try {
    const config = await getOrCreateGullakConfig();
    let planDoc = null;
    let voucherDoc = null;

    await session.withTransaction(async () => {
      const plan = await GullakPlan.findOne({ _id: req.params.id, user: req.user._id }).session(session);
      if (!plan) throw new Error('Shagun Gullak plan not found.');
      if (plan.status !== 'active') throw new Error('Only active plans can be redeemed.');

      const ledger = recalculateGullakLedger(plan, config);
      if (ledger.paidCount < 5) {
        throw new Error('Early redemption is available from the 6th month onwards after at least 5 paid installments.');
      }

      const redemptionType = ledger.isDisqualifiedByLate
        ? 'no_bonus_principal'
        : ledger.paidCount >= plan.tenureMonths
        ? 'maturity_10_plus_1'
        : ledger.paidCount >= 7
        ? 'early_8th_month'
        : 'early_6th_month';

      voucherDoc = await issueGullakVoucher({ plan, redemptionType, config, session });
      plan.status = ledger.paidCount >= plan.tenureMonths ? 'matured' : 'early_redeemed';
      plan.auditTrail.push({
        action: 'EARLY_REDEEMED',
        note: `Subscriber redeemed after ${ledger.paidCount} installments. Voucher ${voucherDoc.code} worth ₹${voucherDoc.totalValue} issued.`,
        actorRole: 'customer',
        actorName: req.user.name || 'Customer',
      });
      await plan.save({ session });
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
  } finally {
    await session.endSession();
  }
};

/**
 * POST /api/v1/gullak/my/:id/cancel
 * Terms: No cash refund; issues principal-only voucher valid for 7 months (discounts deducted).
 */
export const cancelMyGullakPlan = async (req, res) => {
  const session = await mongoose.startSession();
  try {
    const config = await getOrCreateGullakConfig();
    let planDoc = null;
    let voucherDoc = null;

    await session.withTransaction(async () => {
      const plan = await GullakPlan.findOne({ _id: req.params.id, user: req.user._id }).session(session);
      if (!plan) throw new Error('Shagun Gullak plan not found.');
      if (plan.status !== 'active') throw new Error('This plan cannot be cancelled.');

      voucherDoc = await issueGullakVoucher({ plan, redemptionType: 'user_cancelled', config, session });
      plan.status = 'cancelled_by_user';
      plan.cancelReason = String(req.body.reason || 'Cancelled by subscriber').trim();
      plan.cancelledAt = new Date();
      plan.adminViewed = false;
      plan.auditTrail.push({
        action: 'CANCELLED_BY_USER',
        note: `Subscriber cancelled plan (${plan.cancelReason}). Non-refundable principal voucher ${voucherDoc.code} (₹${voucherDoc.totalValue}) issued.`,
        actorRole: 'customer',
        actorName: req.user.name || 'Customer',
      });
      await plan.save({ session });
      planDoc = plan;
    });

    return res.json({
      success: true,
      message: 'Plan cancelled. Principal voucher issued (valid for 7 months).',
      plan: planDoc,
      voucher: voucherDoc,
    });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  } finally {
    await session.endSession();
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

      if (plan.status === 'active') {
        totalActive += 1;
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
                ? `KYC document uploaded — awaiting admin verification`
                : `KYC proof missing (${kycDaysLeft}d left of 30-day deadline)`,
          });
        }

        const nextInst = plan.installments.find((i) => i.status !== 'paid' && i.status !== 'late_paid');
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
    const { decision, rejectionReason } = req.body; // 'verified' | 'rejected'
    if (!['verified', 'rejected'].includes(decision)) {
      return res.status(400).json({ success: false, message: 'Invalid KYC decision.' });
    }
    const plan = await GullakPlan.findById(req.params.id);
    if (!plan) return res.status(404).json({ success: false, message: 'Plan not found.' });

    plan.subscriberDetails.kycStatus = decision;
    if (decision === 'verified') {
      plan.subscriberDetails.kycVerifiedAt = new Date();
      plan.subscriberDetails.kycRejectionReason = '';
    } else {
      plan.subscriberDetails.kycRejectionReason = String(rejectionReason || 'Document unclear / mismatch').trim();
    }
    plan.auditTrail.push({
      action: decision === 'verified' ? 'KYC_VERIFIED' : 'KYC_REJECTED',
      note: decision === 'verified' ? 'Admin verified subscriber ID proof.' : `Admin rejected KYC: ${plan.subscriberDetails.kycRejectionReason}`,
      actorRole: 'admin',
      actorName: req.user?.name || 'Administrator',
    });

    await plan.save();
    return res.json({ success: true, message: `KYC marked as ${decision}.`, plan });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const updateAdminGullakDueDay = async (req, res) => {
  try {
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
  const session = await mongoose.startSession();
  try {
    const { monthNumber, paymentMethod = 'showroom_cash', transactionId = '', markAsOnTime = false, note = '' } = req.body;
    const config = await getOrCreateGullakConfig();
    let updatedPlan = null;
    let receiptData = null;

    await session.withTransaction(async () => {
      const plan = await GullakPlan.findById(req.params.id).session(session);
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
      await plan.save({ session });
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
  } finally {
    await session.endSession();
  }
};

export const sendAdminGullakReminder = async (req, res) => {
  try {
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
    const { reason, refundMode = 'Bank Transfer (NEFT)', refundReference = '' } = req.body;
    const plan = await GullakPlan.findById(req.params.id);
    if (!plan) return res.status(404).json({ success: false, message: 'Plan not found.' });

    plan.status = 'cancelled_by_admin';
    plan.cancelReason = String(reason || 'Cancelled due to KYC / discrepancy').trim();
    plan.cancelledAt = new Date();
    plan.adminRefundDetails = {
      refunded: true,
      refundAmount: plan.totalPrincipalPaid,
      refundMode: String(refundMode).trim(),
      refundReference: String(refundReference || `REF-${Date.now().toString().slice(-6)}`).trim(),
      refundedAt: new Date(),
    };
    plan.auditTrail.push({
      action: 'CANCELLED_BY_ADMIN',
      note: `Admin cancelled (${plan.cancelReason}). Refund of ₹${plan.totalPrincipalPaid} via ${plan.adminRefundDetails.refundMode} (${plan.adminRefundDetails.refundReference}).`,
      actorRole: 'admin',
      actorName: req.user?.name || 'Administrator',
    });
    await plan.save();

    return res.json({ success: true, message: 'Plan cancelled & refund recorded.', plan });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * DELETE /api/v1/gullak/admin/plans/:id
 * Soft-purges the plan & linked vouchers into 60-Day DeletedRecordTrace vault and cleans active DB.
 */
export const deleteAdminGullakPlan = async (req, res) => {
  const session = await mongoose.startSession();
  try {
    const reason = String(req.body?.reason || req.query?.reason || 'Deleted by administrator').trim();

    await session.withTransaction(async () => {
      const plan = await GullakPlan.findById(req.params.id).session(session);
      if (!plan) throw new Error('Plan not found.');

      const vouchers = await GullakVoucher.find({ gullakPlan: plan._id }).session(session);
      const deletedAt = new Date();
      const purgeAt = new Date(deletedAt.getTime() + 60 * 24 * 60 * 60 * 1000);

      await DeletedRecordTrace.create(
        [
          {
            entityType: 'gullak_plan',
            originalId: String(plan._id),
            identifier: plan.gullakId,
            displayName: plan.subscriberDetails?.fullName || plan.gullakId,
            summary: `Gullak ₹${plan.monthlyAmount}/mo • ${plan.paidCount}/${plan.tenureMonths} paid (₹${plan.totalPrincipalPaid})`,
            snapshot: { plan: plan.toObject(), vouchers: vouchers.map((v) => v.toObject()) },
            deletedByAdminId: String(req.user?._id || ''),
            deletedByAdminName: req.user?.name || 'Administrator',
            deleteReason: reason,
            deletedAt,
            purgeAt,
          },
        ],
        { session }
      );

      await GullakVoucher.deleteMany({ gullakPlan: plan._id }).session(session);
      await GullakPlan.deleteOne({ _id: plan._id }).session(session);
    });

    return res.json({
      success: true,
      message: 'Shagun Gullak removed from active database and archived in 60-day trace vault.',
    });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  } finally {
    await session.endSession();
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

export const updateAdminGullakConfig = async (req, res) => {
  try {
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
