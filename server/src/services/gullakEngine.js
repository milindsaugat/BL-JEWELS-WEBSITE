import crypto from 'node:crypto';
import GullakConfig from '../models/GullakConfig.js';
import GullakPlan from '../models/GullakPlan.js';
import GullakVoucher from '../models/GullakVoucher.js';

/**
 * Fetches or initializes the singleton Shagun Gullak configuration document.
 */
export async function getOrCreateGullakConfig() {
  let cfg = await GullakConfig.findOne({ key: 'shagun_gullak' });
  if (!cfg) {
    cfg = await GullakConfig.create({ key: 'shagun_gullak' });
  }
  return cfg;
}

/**
 * Builds the 5-letter uppercase name code using First Name + Surname combined.
 * Example: "Milind Saugat" -> "MILIN", "Om Sharma" -> "OMSHA".
 * Pads with 'X' only if the entire alphabetic name+surname is under 5 chars.
 */
export function buildFiveLetterCode(fullName = '') {
  const lettersOnly = String(fullName || '')
    .toUpperCase()
    .replace(/[^A-Z]/g, '');
  if (!lettersOnly) return 'USERX';
  if (lettersOnly.length >= 5) return lettersOnly.slice(0, 5);
  return lettersOnly.padEnd(5, 'X');
}

/**
 * Extracts last 6 numeric digits from mobile number.
 */
export function extractLastSixDigits(phone = '') {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length < 6) {
    throw new Error('Valid mobile number with at least 6 digits is required.');
  }
  return digits.slice(-6);
}

/**
 * Generates collision-free Gullak ID:
 * GULLAK-<4_DIGITS>-<5_LETTERS>-<LAST_6_DIGITS>
 */
export async function generateUniqueGullakId(fullName, phone) {
  const fiveLetters = buildFiveLetterCode(fullName);
  const lastSix = extractLastSixDigits(phone);

  for (let attempt = 0; attempt < 20; attempt++) {
    const fourDigits = String(crypto.randomInt(1000, 10000));
    const candidate = `GULLAK-${fourDigits}-${fiveLetters}-${lastSix}`;
    const exists = await GullakPlan.exists({ gullakId: candidate });
    if (!exists) return candidate;
  }

  // Fallback with timestamp-derived 4 digits
  const tsDigits = String(Date.now()).slice(-4);
  return `GULLAK-${tsDigits}-${fiveLetters}-${lastSix}`;
}

export function generateReceiptNumber() {
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `SGR-${Date.now().toString().slice(-6)}-${rand}`;
}

export function generateVoucherCode(gullakId = '') {
  const fourDigits = String(gullakId).split('-')[1] || String(crypto.randomInt(1000, 9999));
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `SGV-${fourDigits}-${suffix}`;
}

/**
 * Computes subscriber age in years accurately.
 */
export function computeAgeYears(dob) {
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return -1;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const m = now.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) {
    age--;
  }
  return age;
}

/**
 * Validates enrollment monthly installment amount dynamically from config (zero hardcoding).
 */
export function validateGullakAmount(rawAmount, config) {
  const amount = Number(rawAmount);
  const minAmt = Number(config?.minInstallmentAmount || 1000);
  const step = Number(config?.installmentStep || 100);
  const maxAmt = Number(config?.maxInstallmentAmount || 500000);

  if (!Number.isFinite(amount) || amount < minAmt) {
    throw new Error(`Minimum monthly installment is ₹${minAmt.toLocaleString('en-IN')}.`);
  }
  if (amount > maxAmt) {
    throw new Error(`Maximum monthly installment allowed is ₹${maxAmt.toLocaleString('en-IN')}.`);
  }
  if (amount % step !== 0) {
    throw new Error(`Monthly installment amount must be in multiples of ₹${step}.`);
  }
  return amount;
}

/**
 * Adds months while pinning day-of-month safely at 23:59:59.999 IST regardless of host timezone.
 */
export function addMonthsWithDay(baseDate, monthsToAdd, targetDay) {
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const istBase = new Date(new Date(baseDate).getTime() + istOffsetMs);
  const year = istBase.getUTCFullYear();
  const month = istBase.getUTCMonth() + monthsToAdd;
  const maxDayInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const safeDay = Math.min(Math.max(1, Number(targetDay) || 1), maxDayInMonth);
  // 23:59:59.999 IST === 18:29:59.999 UTC on that IST date
  return new Date(Date.UTC(year, month, safeDay, 18, 29, 59, 999));
}

/**
 * Builds the 10-month installment schedule + 11th month maturity date.
 * Month 1 due date is today (enrollment day), Month 2..10 follow dueDayOfMonth.
 */
export function buildInstallmentSchedule({ startDate = new Date(), dueDayOfMonth, tenureMonths = 10 }) {
  const start = new Date(startDate);
  const safeDay = Math.min(28, Math.max(1, Number(dueDayOfMonth) || start.getDate()));
  const installments = [];

  for (let m = 1; m <= tenureMonths; m++) {
    const dueDate =
      m === 1
        ? new Date(start.getFullYear(), start.getMonth(), start.getDate(), 23, 59, 59, 999)
        : addMonthsWithDay(start, m - 1, safeDay);

    installments.push({
      monthNumber: m,
      dueDate,
      status: m === 1 ? 'due' : 'upcoming',
      amountPaid: 0,
      paidAt: null,
      isLate: false,
    });
  }

  // Maturity is in month (tenureMonths + 1), e.g., 11th month for 10+1
  const maturityDate = addMonthsWithDay(start, tenureMonths, safeDay);
  return { installments, maturityDate, dueDayOfMonth: safeDay };
}

/**
 * Pure deterministic ledger recalculation implementing all 10+1 Terms & Conditions:
 * - Late count > maxLatePaymentsAllowed (2) OR paidCount < 5 -> 0% bonus
 * - 10 paid (11th month) -> 100% of 1 installment (+ optional 1st inst discount)
 * - 7 paid (8th month early) -> 50% of 1 installment (+ optional 1st inst discount)
 * - 5 paid (6th month early) -> 25% of 1 installment (+ optional 1st inst discount)
 */
export function recalculateGullakLedger(plan, config = {}) {
  const now = new Date();
  const reminderDaysBefore = Number(config.reminderDaysBefore ?? 5);
  const graceDays = Number(plan.gracePeriodDays ?? config.gracePeriodDays ?? 0);
  const maxLate = Number(config.maxLatePaymentsAllowed ?? 2);
  const firstInstDiscountPct = Number(config.firstInstallmentDiscountPercent ?? 0);
  const tenure = Number(plan.tenureMonths || 10);

  let paidCount = 0;
  let lateCount = 0;
  let missedCount = 0;
  let totalPrincipalPaid = 0;

  const isAwaitingKyc = ['pending_kyc_verification', 'kyc_rejected'].includes(plan.status);

  for (const inst of plan.installments) {
    if (inst.status === 'paid' || inst.status === 'late_paid') {
      paidCount += 1;
      totalPrincipalPaid += Number(inst.amountPaid || 0);
      if (inst.isLate) lateCount += 1;
    } else if (isAwaitingKyc) {
      inst.status = 'upcoming';
    } else if (plan.status === 'awaiting_first_payment' && inst.monthNumber === 1) {
      inst.status = 'due';
    } else {
      const dueWithGrace = new Date(inst.dueDate.getTime() + graceDays * 24 * 60 * 60 * 1000);
      const reminderStart = new Date(inst.dueDate.getTime() - reminderDaysBefore * 24 * 60 * 60 * 1000);
      if (now > dueWithGrace) {
        inst.status = 'missed';
        missedCount += 1;
      } else if (now >= reminderStart) {
        inst.status = 'due';
      } else {
        inst.status = 'upcoming';
      }
    }
  }

  const isDisqualifiedByLate = lateCount > maxLate;
  let eligibleDiscountPercent = 0;

  if (!isDisqualifiedByLate) {
    if (paidCount >= tenure) {
      eligibleDiscountPercent = 100;
    } else if (paidCount >= 7) {
      eligibleDiscountPercent = 50;
    } else if (paidCount >= 5) {
      eligibleDiscountPercent = 25;
    }
  }

  const baseBonus = Math.round((Number(plan.monthlyAmount || 0) * eligibleDiscountPercent) / 100);
  const firstInstBonus =
    !isDisqualifiedByLate && paidCount >= 5 && firstInstDiscountPct > 0
      ? Math.round((Number(plan.monthlyAmount || 0) * firstInstDiscountPct) / 100)
      : 0;

  plan.paidCount = paidCount;
  plan.lateCount = lateCount;
  plan.missedCount = missedCount;
  plan.totalPrincipalPaid = totalPrincipalPaid;
  plan.eligibleDiscountPercent = eligibleDiscountPercent;
  plan.projectedBonusAmount = baseBonus;
  plan.firstInstallmentDiscountBonus = firstInstBonus;

  return {
    paidCount,
    lateCount,
    missedCount,
    totalPrincipalPaid,
    eligibleDiscountPercent,
    projectedBonusAmount: baseBonus,
    firstInstallmentDiscountBonus: firstInstBonus,
    totalRedeemableValue: totalPrincipalPaid + baseBonus + firstInstBonus,
    isDisqualifiedByLate,
  };
}

/**
 * Generates an exclusive account-locked Shagun Gullak Voucher valid for 7 months.
 */
export async function issueGullakVoucher({ plan, redemptionType, config, session = null }) {
  if (plan.voucherCode) {
    const existing = await GullakVoucher.findOne({ code: plan.voucherCode }).session(session || null);
    if (existing) return existing;
  }
  const existingForPlan = await GullakVoucher.findOne({ gullakPlan: plan._id, isUsed: false }).session(session || null);
  if (existingForPlan) {
    plan.voucherCode = existingForPlan.code;
    plan.voucherValue = existingForPlan.totalValue;
    return existingForPlan;
  }

  const ledger = recalculateGullakLedger(plan, config);
  const validityMonths = Number(config?.voucherValidityMonths || 7);

  let bonusAmount = 0;
  let deductedDiscount = 0;

  if (redemptionType === 'user_cancelled' || redemptionType === 'admin_deleted') {
    // Terms: No cash refund; only principal voucher; any bonus/discount is deducted
    bonusAmount = 0;
    deductedDiscount = ledger.projectedBonusAmount + ledger.firstInstallmentDiscountBonus;
  } else if (ledger.isDisqualifiedByLate || ledger.paidCount < 5) {
    bonusAmount = 0;
  } else {
    bonusAmount = ledger.projectedBonusAmount + ledger.firstInstallmentDiscountBonus;
  }

  const totalValue = Math.max(0, ledger.totalPrincipalPaid + bonusAmount);
  const validFrom = new Date();
  const validUntil = new Date(validFrom);
  validUntil.setMonth(validUntil.getMonth() + validityMonths);

  const code = generateVoucherCode(plan.gullakId);

  const [voucher] = await GullakVoucher.create(
    [
      {
        code,
        gullakPlan: plan._id,
        gullakId: plan.gullakId,
        user: plan.user,
        redemptionType,
        principalAmount: ledger.totalPrincipalPaid,
        bonusAmount,
        deductedDiscount,
        totalValue,
        validFrom,
        validUntil,
        isUsed: false,
        cannotClubWithOtherAccounts: true,
      },
    ],
    session ? { session } : undefined
  );

  plan.voucherCode = voucher.code;
  plan.voucherValue = voucher.totalValue;
  plan.voucherIssuedAt = validFrom;
  plan.voucherExpiresAt = validUntil;

  return voucher;
}
