import crypto from 'node:crypto';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import Coupon from '../models/Coupon.js';
import GullakVoucher from '../models/GullakVoucher.js';
import GullakPlan from '../models/GullakPlan.js';
import Setting from '../models/Setting.js';
import { isGullakRestrictedItem } from '../controllers/couponController.js';
import { runWithOptionalTransaction } from '../utils/dbTransaction.js';
export function orderLines(items) {
  if (!Array.isArray(items) || !items.length || items.length > 100) throw new Error('Add products to your bag first.');
  return items.map(item => {
    const sku = item.snapshot?.variant?.sku;
    if (!/^[a-f0-9]{24}$/i.test(item.product) || typeof sku !== 'string' || !sku || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 1000) throw new Error('A product option or quantity is invalid. Please update your bag.');
    return { product: item.product, sku, quantity: item.quantity };
  });
}
export async function createInventoryOrder(user, body) {
  const lines = orderLines(body.items);
  const address = body.shippingAddress;
  if (!address?.name || !address.line1 || !address.city || !address.state || !/^\d{6}$/.test(address.pincode) || !/^[+\d\s-]{7,20}$/.test(address.phone)) throw new Error('Complete your delivery address.');
  if (!['razorpay', 'cod', 'upi', 'card', 'bank_transfer'].includes(body.paymentMethod)) {
    throw new Error('Choose a payment method.');
  }

  let bankTransferMeta = null;
  if (body.paymentMethod === 'bank_transfer') {
    const bt = body.bankTransfer || {};
    const txId = String(bt.transactionId || '').trim();
    const proofUrl = String(bt.proofImage || '').trim();
    if (txId.length < 4) {
      throw new Error('Please enter a valid Transaction ID / UTR reference number for bank transfer.');
    }
    if (!/^https?:\/\/.+/i.test(proofUrl)) {
      throw new Error('Please upload your bank transfer / UPI payment proof screenshot before completing checkout.');
    }
    bankTransferMeta = {
      transactionId: txId.slice(0, 120),
      proofImage: proofUrl.slice(0, 1000),
      bankAccountId: String(bt.bankAccountId || '').slice(0, 80),
      bankLabel: String(bt.bankLabel || '').slice(0, 120),
      bankName: String(bt.bankName || '').slice(0, 120),
      accountNumberLast4: String(bt.accountNumberLast4 || '').slice(-4),
    };
  }

  return runWithOptionalTransaction(async (session) => {
    const sessOpt = session ? { session } : {};
    const items = [];
    const fetchedProducts = [];
    const reservedLines = [];
    let incrementedCouponId = null;

    try {
      // Reserve stock sequentially; rollback explicitly if running without transactions
      for (const line of lines) {
        const product = await Product.findOneAndUpdate(
          { _id: line.product, isActive: true, variants: { $elemMatch: { sku: line.sku, stock: { $gte: line.quantity } } } },
          { $inc: { 'variants.$.stock': -line.quantity } },
          { ...sessOpt, new: true }
        ).populate('category', 'name slug');
        if (!product) throw new Error('An item is no longer available in this quantity. Please update your bag.');
        reservedLines.push(line);
        fetchedProducts.push(product);
        const variant = product.variants.find(v => v.sku === line.sku);
        items.push({
          product: product._id,
          quantity: line.quantity,
          price: variant.discountPrice ?? variant.price,
          snapshot: { name: product.name, image: product.images[0]?.url, variant: variant.toObject(), metal: product.metal },
        });
      }

      const subtotal = items.reduce((sum, i) => sum + i.quantity * i.price, 0);
      let discount = 0;
      let cleanCode = null;
      let redeemedVoucher = null;

      if (body.couponCode) {
        cleanCode = String(body.couponCode).trim().toUpperCase();
        if (cleanCode.startsWith('SGV-')) {
          const voucher = await GullakVoucher.findOne({
            code: cleanCode,
            isUsed: false,
            validUntil: { $gt: new Date() },
          }).session(session);
          if (!voucher) {
            throw new Error('This Shagun Gullak voucher is invalid, already used, or expired.');
          }
          if (String(voucher.user) !== String(user)) {
            throw new Error('Vouchers from different BL Jewels accounts cannot be clubbed or transferred.');
          }
          for (const p of fetchedProducts) {
            const restricted = isGullakRestrictedItem(p);
            if (restricted) {
              throw new Error(`Shagun Gullak vouchers cannot be used to purchase ${restricted} (${p.name}).`);
            }
          }
          discount = Math.min(Math.round(Number(voucher.totalValue || 0)), subtotal);
          redeemedVoucher = voucher;
        } else {
          const coupon = await Coupon.findOneAndUpdate(
            {
              code: cleanCode,
              isActive: true,
              validUntil: { $gt: new Date() },
              minOrderValue: { $lte: subtotal },
              $or: [
                { usageLimit: null },
                { usageLimit: { $exists: false } },
                { $expr: { $lt: ['$usedCount', '$usageLimit'] } },
              ],
            },
            { $inc: { usedCount: 1 } },
            { ...sessOpt, new: true }
          );

          if (!coupon) {
            throw new Error('This coupon is invalid, expired, below minimum order value, or usage limit reached.');
          }
          incrementedCouponId = coupon._id;

          const calculated = coupon.discountType === 'percentage'
            ? ((coupon.maxDiscount && Number(coupon.maxDiscount) > 0)
                ? Math.min((subtotal * coupon.value) / 100, Number(coupon.maxDiscount))
                : (subtotal * coupon.value) / 100)
            : Math.min(coupon.value, subtotal);
          discount = Math.round(calculated);
        }
      }

      // Fetch dynamic shipping rules
      let shippingCharge = 500;
      let freeShippingThreshold = 5000;
      try {
        const globalSettings = await Setting.findOne({ key: 'global_site_settings' }).session(session);
        if (globalSettings?.shippingSettings) {
          const sc = globalSettings.shippingSettings.shippingCharge;
          shippingCharge = (sc !== undefined && sc !== null && sc !== '' && !isNaN(Number(sc))) ? Number(sc) : 0;
          const fst = globalSettings.shippingSettings.freeShippingThreshold;
          freeShippingThreshold = (fst !== undefined && fst !== null && fst !== '' && !isNaN(Number(fst))) ? Number(fst) : null;
        }
      } catch {
        // Fallback to default
      }

      let shipping = 0;
      if (shippingCharge > 0) {
        if (freeShippingThreshold !== null && freeShippingThreshold > 0 && subtotal >= freeShippingThreshold) {
          shipping = 0;
        } else {
          shipping = shippingCharge;
        }
      }

      const taxable = Math.max(0, subtotal - discount);
      const total = taxable + shipping;

      // Atomically claim the Gullak voucher before creating Order
      if (redeemedVoucher) {
        const claimed = await GullakVoucher.findOneAndUpdate(
          { _id: redeemedVoucher._id, isUsed: false },
          { $set: { isUsed: true, usedAt: new Date() } },
          { ...sessOpt, new: true }
        );
        if (!claimed) {
          throw new Error('This Shagun Gullak voucher was just redeemed by another session.');
        }
      }

      const [order] = await Order.create(
        [
          {
            user,
            orderNumber: `BLJ-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
            items,
            shippingAddress: address,
            pricing: { subtotal, discount, coupon: cleanCode, shipping, gst: 0, total },
            inventoryReserved: true,
            payment: {
              method: body.paymentMethod,
              status: body.paymentMethod === 'bank_transfer' ? 'verification_pending' : 'pending',
              ...(bankTransferMeta || {}),
            },
            status: 'placed',
            statusHistory: [
              {
                status: 'placed',
                note:
                  body.paymentMethod === 'bank_transfer'
                    ? `Order placed via Bank / QR transfer (Ref: ${bankTransferMeta.transactionId}); awaiting payment verification.`
                    : 'Order placed; payment pending.',
              },
            ],
            isGift: !!body.isGift,
            giftNote: String(body.giftNote || '').slice(0, 500),
            adminViewed: false,
          },
        ],
        sessOpt
      );

      if (redeemedVoucher) {
        await GullakVoucher.updateOne(
          { _id: redeemedVoucher._id },
          { $set: { usedOnOrderId: order._id } },
          sessOpt
        );
        await GullakPlan.updateOne(
          { _id: redeemedVoucher.gullakPlan },
          {
            $set: { status: 'redeemed' },
            $push: {
              auditTrail: {
                action: 'VOUCHER_REDEEMED',
                note: `Voucher ${redeemedVoucher.code} redeemed on order ${order.orderNumber}.`,
                actorRole: 'customer',
                actorName: address.name || 'Customer',
              },
            },
          },
          sessOpt
        );
      }

      return order;
    } catch (err) {
      if (!session) {
        // Standalone Mongo compensating rollback
        for (const r of reservedLines) {
          await Product.updateOne(
            { _id: r.product, 'variants.sku': r.sku },
            { $inc: { 'variants.$.stock': r.quantity } }
          ).catch(() => {});
        }
        if (incrementedCouponId) {
          await Coupon.updateOne(
            { _id: incrementedCouponId, usedCount: { $gt: 0 } },
            { $inc: { usedCount: -1 } }
          ).catch(() => {});
        }
      }
      throw err;
    }
  });
}

export async function cancelInventoryOrder(filter, note = 'Order cancelled', reason = '', comments = '', options = {}) {
  return runWithOptionalTransaction(async (session) => {
    const sessOpt = session ? { session } : {};
    const order = await Order.findOne(filter).session(session);
    const cancellable = options.allowAdminOverride
      ? ['placed', 'confirmed', 'processing', 'shipped', 'out_for_delivery', 'return_requested']
      : ['placed', 'confirmed', 'processing'];
    if (!order || !cancellable.includes(order.status)) {
      throw new Error('This order cannot be cancelled.');
    }

    if (order.inventoryReserved) {
      for (const item of order.items) {
        if (item.snapshot?.variant?.sku) {
          await Product.updateOne(
            { _id: item.product, 'variants.sku': item.snapshot.variant.sku },
            { $inc: { 'variants.$.stock': item.quantity } },
            sessOpt
          );
        }
      }
      order.inventoryReserved = false;
    }

    // Restore applied Gullak Voucher or decrement promo Coupon usage count
    const appliedCode = String(order.pricing?.coupon || '').trim().toUpperCase();
    if (appliedCode.startsWith('SGV-')) {
      const restoredVoucher = await GullakVoucher.findOneAndUpdate(
        { code: appliedCode, usedOnOrderId: order._id, isUsed: true },
        { $set: { isUsed: false, usedOnOrderId: null, usedAt: null } },
        sessOpt
      );
      if (restoredVoucher?.gullakPlan) {
        const plan = await GullakPlan.findById(restoredVoucher.gullakPlan).session(session);
        if (plan) {
          if (restoredVoucher.redemptionType === 'user_cancelled') plan.status = 'cancelled_by_user';
          else if (restoredVoucher.redemptionType === 'early_8th_month' || restoredVoucher.redemptionType === 'early_6th_month') plan.status = 'early_redeemed';
          else plan.status = 'matured';
          plan.auditTrail.push({
            action: 'VOUCHER_RESTORED',
            note: `Voucher ${restoredVoucher.code} restored because order ${order.orderNumber} was cancelled.`,
            actorRole: 'system',
            actorName: 'Order System',
          });
          await plan.save(sessOpt);
        }
      }
    } else if (appliedCode) {
      await Coupon.updateOne(
        { code: appliedCode, usedCount: { $gt: 0 } },
        { $inc: { usedCount: -1 } },
        sessOpt
      );
    }

    order.status = 'cancelled';
    order.cancelledAt = new Date();
    if (reason) order.cancelReason = reason;
    if (comments) order.cancelComments = comments;
    order.statusHistory.push({ status: 'cancelled', note, updatedAt: new Date() });
    await order.save(sessOpt);
    return order;
  });
}
