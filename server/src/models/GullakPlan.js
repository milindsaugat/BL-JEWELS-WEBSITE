import mongoose from 'mongoose';

const installmentSchema = new mongoose.Schema(
  {
    monthNumber: {
      type: Number,
      required: true,
      min: 1,
      max: 12,
    },
    dueDate: {
      type: Date,
      required: true,
    },
    status: {
      type: String,
      enum: ['upcoming', 'due', 'paid', 'late_paid', 'missed'],
      default: 'upcoming',
    },
    amountPaid: {
      type: Number,
      default: 0,
      min: 0,
    },
    paidAt: {
      type: Date,
      default: null,
    },
    isLate: {
      type: Boolean,
      default: false,
    },
    paymentMethod: {
      type: String,
      enum: ['razorpay', 'bank_transfer', 'showroom_cash', 'upi', 'card', 'other'],
      default: 'razorpay',
    },
    razorpayOrderId: {
      type: String,
      default: '',
      trim: true,
    },
    razorpayPaymentId: {
      type: String,
      default: '',
      trim: true,
    },
    razorpaySignature: {
      type: String,
      default: '',
      trim: true,
    },
    transactionId: {
      type: String,
      default: '',
      trim: true,
    },
    proofImage: {
      type: String,
      default: '',
      trim: true,
    },
    receiptNumber: {
      type: String,
      default: '',
      trim: true,
    },
    paidBy: {
      type: String,
      enum: ['self', 'guest', 'admin'],
      default: 'self',
    },
    payerName: {
      type: String,
      default: '',
      trim: true,
    },
    payerNote: {
      type: String,
      default: '',
      trim: true,
    },
    // Map key: 'YYYY-MM-DD' -> ['slot1', 'slot2', 'slot3'] (09:00, 14:00, 19:00 IST)
    reminderSlotsSent: {
      type: Map,
      of: [String],
      default: {},
    },
    lastReminderAt: {
      type: Date,
      default: null,
    },
  },
  { _id: false }
);

const gullakPlanSchema = new mongoose.Schema(
  {
    gullakId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    monthlyAmount: {
      type: Number,
      required: true,
      min: 100,
    },
    tenureMonths: {
      type: Number,
      default: 10,
      min: 6,
      max: 24,
    },
    startDate: {
      type: Date,
      required: true,
    },
    dueDayOfMonth: {
      type: Number,
      required: true,
      min: 1,
      max: 28,
    },
    maturityDate: {
      type: Date,
      required: true,
      index: true,
    },
    gracePeriodDays: {
      type: Number,
      default: 0,
      min: 0,
    },
    subscriberDetails: {
      fullName: { type: String, required: true, trim: true },
      phone: { type: String, required: true, trim: true, index: true },
      email: { type: String, required: true, trim: true, lowercase: true },
      dob: { type: Date, required: true },
      isResidentIndian: { type: Boolean, required: true, default: true },
      isAbove18: { type: Boolean, required: true, default: true },
      panNumber: { type: String, default: '', trim: true, uppercase: true },
      panCardUrl: { type: String, default: '', trim: true },
      panCardPublicId: { type: String, default: '', trim: true },
      aadhaarNumber: { type: String, default: '', trim: true },
      aadhaarFrontUrl: { type: String, default: '', trim: true },
      aadhaarFrontPublicId: { type: String, default: '', trim: true },
      aadhaarBackUrl: { type: String, default: '', trim: true },
      aadhaarBackPublicId: { type: String, default: '', trim: true },
      address: {
        addressLine: { type: String, default: '', trim: true },
        city: { type: String, default: '', trim: true },
        state: { type: String, default: '', trim: true },
        pincode: { type: String, default: '', trim: true },
      },
      idProofType: {
        type: String,
        enum: ['aadhaar', 'pan', 'passport', 'voter_id', 'driving_license', 'pending'],
        default: 'aadhaar',
      },
      idProofNumber: { type: String, default: '', trim: true },
      idProofUrl: { type: String, default: '', trim: true },
      idProofPublicId: { type: String, default: '', trim: true },
      kycStatus: {
        type: String,
        enum: ['pending', 'submitted', 'verified', 'rejected'],
        default: 'submitted',
        index: true,
      },
      kycSubmittedAt: { type: Date, default: null },
      kycVerifiedAt: { type: Date, default: null },
      kycDueDate: { type: Date, required: true },
      kycRejectionReason: { type: String, default: '', trim: true },
    },
    nomineeDetails: {
      name: { type: String, required: true, trim: true },
      relationship: { type: String, required: true, trim: true },
      phone: { type: String, required: true, trim: true },
      email: { type: String, default: '', trim: true, lowercase: true },
      dob: { type: Date, default: null },
      idNumber: { type: String, default: '', trim: true },
      panNumber: { type: String, default: '', trim: true, uppercase: true },
      panCardUrl: { type: String, default: '', trim: true },
      panCardPublicId: { type: String, default: '', trim: true },
      aadhaarNumber: { type: String, default: '', trim: true },
      aadhaarFrontUrl: { type: String, default: '', trim: true },
      aadhaarFrontPublicId: { type: String, default: '', trim: true },
      aadhaarBackUrl: { type: String, default: '', trim: true },
      aadhaarBackPublicId: { type: String, default: '', trim: true },
      sameAsSubscriberAddress: { type: Boolean, default: false },
      address: {
        addressLine: { type: String, default: '', trim: true },
        city: { type: String, default: '', trim: true },
        state: { type: String, default: '', trim: true },
        pincode: { type: String, default: '', trim: true },
      },
    },
    detailsLocked: {
      type: Boolean,
      default: true,
    },
    installments: {
      type: [installmentSchema],
      default: [],
    },
    paidCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    lateCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    missedCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalPrincipalPaid: {
      type: Number,
      default: 0,
      min: 0,
    },
    eligibleDiscountPercent: {
      type: Number,
      default: 0,
      min: 0,
    },
    projectedBonusAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    firstInstallmentDiscountBonus: {
      type: Number,
      default: 0,
      min: 0,
    },
    status: {
      type: String,
      enum: [
        'pending_kyc_verification',
        'awaiting_first_payment',
        'kyc_rejected',
        'active',
        'matured',
        'early_redeemed',
        'redeemed',
        'cancelled_by_user',
        'cancelled_by_admin',
        'completed',
      ],
      default: 'pending_kyc_verification',
      index: true,
    },
    voucherCode: {
      type: String,
      default: '',
      trim: true,
      uppercase: true,
    },
    voucherValue: {
      type: Number,
      default: 0,
      min: 0,
    },
    voucherIssuedAt: {
      type: Date,
      default: null,
    },
    voucherExpiresAt: {
      type: Date,
      default: null,
    },
    cancelReason: {
      type: String,
      default: '',
      trim: true,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    adminRefundDetails: {
      refunded: { type: Boolean, default: false },
      refundAmount: { type: Number, default: 0 },
      refundMode: { type: String, default: '' },
      refundReference: { type: String, default: '' },
      refundedAt: { type: Date, default: null },
    },
    // Prevents concurrent double-payments or stuck states during checkout
    paymentLock: {
      installmentNumber: { type: Number, default: null },
      orderRef: { type: String, default: '' },
      lockedAt: { type: Date, default: null },
      lockExpiresAt: { type: Date, default: null },
    },
    adminViewed: {
      type: Boolean,
      default: false,
      index: true,
    },
    auditTrail: [
      {
        action: { type: String, required: true },
        note: { type: String, default: '' },
        actorRole: { type: String, enum: ['customer', 'guest', 'admin', 'system'], default: 'system' },
        actorName: { type: String, default: 'System' },
        createdAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

gullakPlanSchema.index({ status: 1, 'installments.dueDate': 1 });
gullakPlanSchema.index({ user: 1, createdAt: -1 });

const GullakPlan = mongoose.models.GullakPlan || mongoose.model('GullakPlan', gullakPlanSchema);
export default GullakPlan;
