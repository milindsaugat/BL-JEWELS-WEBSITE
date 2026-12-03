import GullakPlan from '../models/GullakPlan.js';
import { getDbStatus } from '../config/db.js';
import {
  getOrCreateGullakConfig,
  recalculateGullakLedger,
  issueGullakVoucher,
} from './gullakEngine.js';
import {
  sendGullakReminderEmail,
  sendGullakMaturityVoucherEmail,
} from './emailService.js';

/**
 * Computes current IST date ('YYYY-MM-DD') and reminder slot ('slot1' | 'slot2' | 'slot3').
 * Slots correspond to:
 *  - slot1: 09:00 - 13:59 IST (Morning)
 *  - slot2: 14:00 - 18:59 IST (Afternoon)
 *  - slot3: 19:00 - 23:59 IST (Evening)
 */
export function getISTSlotInfo(now = new Date()) {
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const istDate = new Date(now.getTime() + istOffsetMs);
  const dateKey = istDate.toISOString().slice(0, 10);
  const hour = istDate.getUTCHours();

  let slotKey = null;
  let slotLabel = '';
  if (hour >= 9 && hour < 14) {
    slotKey = 'slot1';
    slotLabel = 'Morning (09:00 IST)';
  } else if (hour >= 14 && hour < 19) {
    slotKey = 'slot2';
    slotLabel = 'Afternoon (14:00 IST)';
  } else if (hour >= 19 && hour <= 23) {
    slotKey = 'slot3';
    slotLabel = 'Evening (19:00 IST)';
  }

  return { dateKey, slotKey, slotLabel, istHour: hour };
}

/**
 * Executes a full Shagun Gullak automated sweep:
 * 1. Auto-matures plans that have reached 10 paid installments and maturityDate.
 * 2. Sends 3x/day email reminders starting `reminderDaysBefore` (5 days) before due date.
 * 3. Guarantees idempotent once-per-slot delivery using `reminderSlotsSent[dateKey]`.
 */
let sweepInFlight = false;

export async function runGullakSweep({ forceManual = false } = {}) {
  const summary = {
    sweptAt: new Date().toISOString(),
    plansChecked: 0,
    maturedCount: 0,
    remindersTriggered: 0,
    emailsSent: 0,
    skippedReason: null,
  };

  if (sweepInFlight) {
    summary.skippedReason = 'sweep_in_progress';
    return summary;
  }

  if (!getDbStatus()) {
    summary.skippedReason = 'db_disconnected';
    return summary;
  }

  sweepInFlight = true;
  try {

  const config = await getOrCreateGullakConfig();
  const { dateKey, slotKey, slotLabel } = getISTSlotInfo(new Date());
  const now = new Date();
  const reminderWindowMs = Number(config.reminderDaysBefore || 5) * 24 * 60 * 60 * 1000;

  const activePlans = await GullakPlan.find({ status: 'active' });
  summary.plansChecked = activePlans.length;

  for (const plan of activePlans) {
    let dirty = false;
    const ledger = recalculateGullakLedger(plan, config);

    // 1. Auto-redemption check on maturity date when all 10 installments are paid
    if (ledger.paidCount >= plan.tenureMonths && now >= new Date(plan.maturityDate)) {
      const redemptionType = ledger.isDisqualifiedByLate
        ? 'no_bonus_principal'
        : 'maturity_10_plus_1';

      const voucher = await issueGullakVoucher({
        plan,
        redemptionType,
        config,
      });

      plan.status = 'matured';
      plan.auditTrail.push({
        action: 'AUTO_MATURED',
        note: `Plan reached 11th month maturity. Voucher ${voucher.code} (₹${voucher.totalValue}) generated.`,
        actorRole: 'system',
        actorName: 'Gullak Scheduler',
      });
      await plan.save();
      summary.maturedCount += 1;

      await sendGullakMaturityVoucherEmail({
        to: plan.subscriberDetails?.email,
        subscriberName: plan.subscriberDetails?.fullName,
        gullakId: plan.gullakId,
        voucherCode: voucher.code,
        voucherValue: voucher.totalValue,
        principalAmount: voucher.principalAmount,
        bonusAmount: voucher.bonusAmount,
        validUntil: voucher.validUntil,
        redemptionType,
      }).catch(() => {});

      continue;
    }

    // 2. Find next unpaid installment for due reminder
    const nextInst = plan.installments.find(
      (i) => i.status !== 'paid' && i.status !== 'late_paid'
    );

    if (nextInst) {
      const dueMs = new Date(nextInst.dueDate).getTime();
      const diffMs = dueMs - now.getTime();
      const daysRemaining = Math.ceil(diffMs / (24 * 60 * 60 * 1000));

      // Within 5 days before due date (or overdue)
      if (diffMs <= reminderWindowMs) {
        const effectiveSlot = forceManual ? `manual_${Date.now()}` : slotKey;
        if (effectiveSlot) {
          const sentToday = nextInst.reminderSlotsSent?.get(dateKey) || [];
          const alreadySentInSlot = !forceManual && sentToday.includes(effectiveSlot);

          if (!alreadySentInSlot) {
            summary.remindersTriggered += 1;
            const mailRes = await sendGullakReminderEmail({
              to: plan.subscriberDetails?.email,
              subscriberName: plan.subscriberDetails?.fullName,
              gullakId: plan.gullakId,
              monthNumber: nextInst.monthNumber,
              tenureMonths: plan.tenureMonths,
              amountDue: plan.monthlyAmount,
              dueDate: nextInst.dueDate,
              daysRemaining,
              slotLabel: forceManual ? 'Manual Reminder' : slotLabel,
            }).catch((err) => ({ sent: false, reason: err.message }));

            if (mailRes?.sent) {
              summary.emailsSent += 1;
            }

            if (!forceManual) {
              if (!nextInst.reminderSlotsSent || typeof nextInst.reminderSlotsSent.set !== 'function') {
                nextInst.reminderSlotsSent = new Map(Object.entries(nextInst.reminderSlotsSent || {}));
              }
              nextInst.reminderSlotsSent.set(dateKey, [...sentToday, effectiveSlot]);
            }
            nextInst.lastReminderAt = now;
            dirty = true;
          }
        }
      }
    }

    if (dirty) {
      await plan.save();
    }
  }

  return summary;
  } finally {
    sweepInFlight = false;
  }
}

let schedulerInterval = null;

/**
 * Starts background interval when running on dedicated Node process.
 * On Vercel Serverless, Vercel Cron calls `/api/v1/gullak/cron/tick` instead.
 */
export function startGullakScheduler() {
  if (process.env.VERCEL || schedulerInterval) return;

  // Initial sweep 20s after boot
  setTimeout(() => {
    runGullakSweep().catch((err) => console.warn('Gullak warmup sweep note:', err.message));
  }, 20000);

  // Sweep every 15 minutes
  schedulerInterval = setInterval(() => {
    runGullakSweep().catch((err) => console.warn('Gullak interval sweep note:', err.message));
  }, 15 * 60 * 1000);
}
