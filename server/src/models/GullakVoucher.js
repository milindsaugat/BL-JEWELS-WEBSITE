import mongoose from 'mongoose';

const gullakVoucherSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    gullakPlan: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'GullakPlan',
      required: true,
      index: true,
    },
    gullakId: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    redemptionType: {
      type: String,
      enum: ['maturity_10_plus_1', 'early_8th_month', 'early_6th_month', 'no_bonus_principal', 'user_cancelled', 'admin_deleted'],
      required: true,
    },
    principalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    bonusAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    deductedDiscount: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalValue: {
      type: Number,
      required: true,
      min: 0,
    },
    validFrom: {
      type: Date,
      default: Date.now,
    },
    validUntil: {
      type: Date,
      required: true,
      index: true,
    },
    isUsed: {
      type: Boolean,
      default: false,
      index: true,
    },
    usedOnOrderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      default: null,
    },
    usedAt: {
      type: Date,
      default: null,
    },
    // BlueStone rule: Vouchers from different accounts cannot be clubbed
    cannotClubWithOtherAccounts: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

const GullakVoucher = mongoose.models.GullakVoucher || mongoose.model('GullakVoucher', gullakVoucherSchema);
export default GullakVoucher;
