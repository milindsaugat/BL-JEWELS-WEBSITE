import mongoose from 'mongoose';

const faqSchema = new mongoose.Schema(
  {
    question: { type: String, required: true, trim: true },
    answer: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const gullakConfigSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'shagun_gullak',
      unique: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    planName: {
      type: String,
      default: 'Shagun Gullak 10+1 Monthly Installment Plan',
      trim: true,
    },
    // Configurable calculator & installment constraints (never hardcoded)
    minInstallmentAmount: {
      type: Number,
      default: 1000,
      min: 100,
    },
    installmentStep: {
      type: Number,
      default: 100,
      min: 50,
    },
    maxInstallmentAmount: {
      type: Number,
      default: 500000,
      min: 1000,
    },
    defaultCalculatorAmount: {
      type: Number,
      default: 5000,
      min: 1000,
    },
    quickAmountPresets: {
      type: [Number],
      default: [2000, 5000, 10000, 25000],
    },
    tenureMonths: {
      type: Number,
      default: 10,
      min: 10,
      max: 12,
    },
    allowedDueDays: {
      type: [Number],
      default: [1, 5, 10, 15, 20, 25],
    },
    allowCustomDueDay: {
      type: Boolean,
      default: true,
    },
    gracePeriodDays: {
      type: Number,
      default: 0,
      min: 0,
      max: 15,
    },
    maxLatePaymentsAllowed: {
      type: Number,
      default: 2,
      min: 0,
    },
    firstInstallmentDiscountPercent: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    voucherValidityMonths: {
      type: Number,
      default: 7,
      min: 1,
      max: 24,
    },
    kycGraceDays: {
      type: Number,
      default: 30,
      min: 7,
      max: 90,
    },
    reminderDaysBefore: {
      type: Number,
      default: 5,
      min: 1,
      max: 15,
    },
    reminderSlotsIST: {
      type: [String],
      default: ['09:00', '14:00', '19:00'],
    },
    // CMS Hero Banner & Copy
    heroBadgeText: {
      type: String,
      default: '10+1 MONTHLY JEWELLERY PLAN',
      trim: true,
    },
    heroTitle: {
      type: String,
      default: 'Shagun Gullak',
      trim: true,
    },
    heroSubtitle: {
      type: String,
      default: 'Pay 10 monthly installments & enjoy up to 100% special discount on the 11th month towards hallmark gold, diamond & gemstone jewellery.',
      trim: true,
    },
    heroBannerImage: {
      type: String,
      default: '',
      trim: true,
    },
    heroMobileBannerImage: {
      type: String,
      default: '',
      trim: true,
    },
    heroBannerImageOnly: {
      type: Boolean,
      default: true,
    },
    ctaText: {
      type: String,
      default: 'START NOW',
      trim: true,
    },
    restrictedItemsNote: {
      type: String,
      default:
        'Eligible for diamond studded, gemstone studded, plain gold and preset solitaire jewellery. Cannot be redeemed on Gold Coins, Silver Coins, Silver Jewellery and loose Solitaires.',
      trim: true,
    },
    faqs: {
      type: [faqSchema],
      default: [
        {
          question: 'What is the minimum monthly installment for BL Jewels Shagun Gullak?',
          answer:
            'You can start your Shagun Gullak 10+1 plan with a minimum monthly installment of ₹1,000, and choose any amount in multiples of ₹100.',
        },
        {
          question: 'Who is eligible to enroll in Shagun Gullak?',
          answer:
            'Any resident Indian aged 18 years or above can subscribe. Valid Government ID proof must be submitted during enrollment or within 30 days.',
        },
        {
          question: 'Can I redeem my Shagun Gullak plan early before 10 months?',
          answer:
            'Yes, you can redeem early from the 6th month onwards (after 5 paid installments for 25% bonus) or 8th month onwards (after 7 paid installments for 50% bonus), provided you have no more than 2 late payments.',
        },
        {
          question: 'Can someone else pay my monthly installment using my Gullak ID?',
          answer:
            'Yes! Using the "Click to Pay" option on the Shagun Gullak page, anyone with your Gullak ID can check pending installment details, complete payment, and download/print the payment receipt immediately.',
        },
        {
          question: 'What happens if I miss more than 2 due dates or cancel midway?',
          answer:
            'If more than 2 installments are paid late, no bonus discount applies — you receive a voucher equal to the total amount you paid. If you cancel midway, a shopping voucher for the principal amount paid (less any prior discount) is issued with 7-month validity.',
        },
      ],
    },
    termsSections: {
      type: [
        {
          heading: { type: String, required: true },
          points: { type: [String], default: [] },
        },
      ],
      default: [
        {
          heading: 'Subscription',
          points: [
            'You can subscribe for BL Jewels Shagun Gullak 10+1 Plan by selecting a fixed monthly installment amount. Minimum installment amount is INR 1,000 and can be any amount in multiples of INR 100. At the end of the 11th month you will be eligible for a special discount equivalent to one-month amount.',
            'Any person subscribing to Shagun Gullak 10+1 Plan must be 18 years or above and a resident Indian.',
            'Your Shagun Gullak plan is not transferable. However, in the event of the death of the subscriber, the nominee specified at the time of subscription will have the right to pay the balance installment amount(s) (if any) and buy jewellery using the Shagun Gullak plan.',
            'BL Jewels reserves the right to cancel and refund the money towards your Shagun Gullak installment if there is any discrepancy in submitted details, or valid ID proof is not submitted within 30 days of enrollment, or upon breach of terms. Refund need not be in the same payment mode and will follow company policy.',
            'In any case whatsoever, BL Jewels will not pay any interest on the installment amount.',
          ],
        },
        {
          heading: 'Payment and Redemption',
          points: [
            'The monthly installment amount needs to be paid on or before the monthly due date online or at our showroom.',
            'Under Shagun Gullak 10+1 Plan you are entitled to purchase diamond studded, gemstone studded, plain gold and preset solitaire jewellery. You cannot purchase Silver Coins, Gold Coins, Silver Jewellery and loose solitaires under this plan.',
            'Your Shagun Gullak 10+1 Plan will be auto redeemed on the maturity date. A voucher (value based on installments paid and payment timeliness) will be issued against your plan and remains valid for 7 months online and at our showroom.',
            'If you wish to redeem early, you may do so from the 6th month onwards with adjusted special discount tiers.',
          ],
        },
        {
          heading: 'Delay in Installment Payments',
          points: [
            'If you miss paying more than 2 installments within the due date, you will not be eligible for any bonus discount (including any 1st installment discount). The voucher amount will equal the sum of installment amounts paid by you.',
          ],
        },
        {
          heading: 'Cancellation / Termination',
          points: [
            'If you choose to cancel/terminate the Shagun Gullak 10+1 Plan, you will receive a voucher for the total principal amount paid against the plan (eligible for diamond studded, gemstone studded, plain gold and preset solitaire jewellery; excluding coins, silver jewellery and loose solitaires). Cash/bank refunds are not issued on subscriber cancellation.',
            'Any discount given under the plan will be deducted at the time of cancellation/termination.',
            'Vouchers from different BL Jewels accounts cannot be clubbed, including any 1st installment discount vouchers.',
          ],
        },
      ],
    },
  },
  { timestamps: true }
);

const GullakConfig = mongoose.models.GullakConfig || mongoose.model('GullakConfig', gullakConfigSchema);
export default GullakConfig;
