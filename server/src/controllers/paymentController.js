import Razorpay from 'razorpay';
import crypto from 'node:crypto';
import Order from '../models/Order.js';
import { getDbStatus } from '../config/db.js';
import { calculateCouponDiscount } from './couponController.js';

const getRazorpayInstance = () => {
  const key_id = process.env.RAZORPAY_KEY_ID;
  const key_secret = process.env.RAZORPAY_KEY_SECRET;
  if (!key_id || !key_secret || key_id === 'rzp_test_bljewels_dummy') {
    return null;
  }
  return new Razorpay({ key_id, key_secret });
};

export const createRazorpayOrder = async (req, res) => {
  try {
    const { amount, currency = 'INR', receipt, orderId } = req.body;
    const rzp = getRazorpayInstance();
    let payableAmount = Number(amount);
    let targetOrder = null;

    if (orderId && getDbStatus()) {
      targetOrder = await Order.findOne({
        ...(req.user?.role === 'admin' ? {} : { user: req.user._id }),
        $or: [
          ...(/^[0-9a-fA-F]{24}$/.test(String(orderId)) ? [{ _id: orderId }] : []),
          { orderNumber: String(orderId) },
        ],
      });
      if (!targetOrder) {
        return res.status(404).json({ success: false, message: 'Order not found for this account.' });
      }
      if (targetOrder.payment?.status === 'paid') {
        return res.status(400).json({ success: false, message: 'This order has already been paid.' });
      }
      payableAmount = Number(targetOrder.pricing?.total || 0);
    }

    if (!Number.isFinite(payableAmount) || payableAmount <= 0) {
      return res.status(400).json({ success: false, message: 'Valid payment amount is required' });
    }

    const amountInPaise = Math.round(payableAmount * 100);
    let razorpayOrder;

    if (rzp) {
      razorpayOrder = await rzp.orders.create({
        amount: amountInPaise,
        currency,
        receipt: (receipt || targetOrder?.orderNumber || `rec_${Date.now()}`).slice(0, 40),
        notes: {
          brand: 'BL Jewels',
          orderId: String(targetOrder?._id || orderId || '').slice(0, 40),
        },
      });
    } else {
      if (process.env.NODE_ENV === 'production') {
        return res.status(503).json({
          success: false,
          message: 'Payment gateway is not configured on the server.',
        });
      }
      razorpayOrder = {
        id: `order_${Math.random().toString(36).substring(2, 15)}`,
        entity: 'order',
        amount: amountInPaise,
        amount_paid: 0,
        amount_due: amountInPaise,
        currency,
        receipt: receipt || `rec_${Date.now()}`,
        status: 'created',
      };
    }

    if (targetOrder) {
      targetOrder.payment.razorpayOrderId = razorpayOrder.id;
      await targetOrder.save();
    }

    return res.json({
      success: true,
      order: razorpayOrder,
      key: process.env.RAZORPAY_KEY_ID || '',
    });
  } catch (error) {
    console.error('Razorpay createRazorpayOrder error:', error);
    res.status(500).json({
      success: false,
      message: error?.error?.description || error.message || 'Failed to initialize Razorpay payment',
    });
  }
};

export const verifyPayment = async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, orderId } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({
        success: false,
        message: 'Missing required Razorpay payment verification parameters.',
      });
    }

    const secret = process.env.RAZORPAY_KEY_SECRET;
    let isValid = false;

    if (secret && secret !== 'dummy_secret') {
      const generatedSignature = crypto
        .createHmac('sha256', secret)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest('hex');

      isValid = generatedSignature === razorpay_signature;
    } else if (process.env.NODE_ENV !== 'production') {
      isValid = true;
    }

    if (!isValid) {
      return res.status(400).json({
        success: false,
        message: 'Payment verification failed: invalid signature. Security check rejected.',
      });
    }

    // Update order status in MongoDB Atlas with strict order/amount binding
    if (getDbStatus()) {
      const query = {
        ...(req.user?.role === 'admin' ? {} : { user: req.user._id }),
        $or: [
          ...(orderId && /^[0-9a-fA-F]{24}$/.test(String(orderId)) ? [{ _id: orderId }] : []),
          ...(orderId ? [{ orderNumber: String(orderId) }] : []),
          { 'payment.razorpayOrderId': razorpay_order_id },
        ],
      };

      const order = await Order.findOne(query);
      if (!order) {
        return res.status(404).json({ success: false, message: 'Matching order not found for payment verification.' });
      }

      if (order.payment?.razorpayOrderId && order.payment.razorpayOrderId !== razorpay_order_id) {
        return res.status(400).json({ success: false, message: 'Razorpay order mismatch for this order.' });
      }

      const rzp = getRazorpayInstance();
      if (rzp) {
        const remoteOrder = await rzp.orders.fetch(razorpay_order_id);
        const expectedPaise = Math.round(Number(order.pricing?.total || 0) * 100);
        if (!remoteOrder || Number(remoteOrder.amount) < expectedPaise) {
          return res.status(400).json({ success: false, message: 'Razorpay order amount does not match order total.' });
        }
      }

      if (order.payment?.status !== 'paid') {
        order.payment.status = 'paid';
        order.payment.paidAt = new Date();
        order.payment.razorpayOrderId = razorpay_order_id;
        order.payment.razorpayPaymentId = razorpay_payment_id;
        order.payment.razorpaySignature = razorpay_signature;
        order.status = 'confirmed';
        order.statusHistory.push({
          status: 'confirmed',
          note: `Payment verified successfully via Razorpay (Payment ID: ${razorpay_payment_id}).`,
          updatedAt: new Date(),
        });
        await order.save();
      }
    }

    return res.json({
      success: true,
      message: 'Payment verified successfully.',
      paymentId: razorpay_payment_id,
      orderId,
    });
  } catch (error) {
    console.error('Razorpay verifyPayment error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

export const validateCoupon = async (req, res) => {
  try {
    const { code, cartTotal = 0, cartItems = [] } = req.body;
    const result = await calculateCouponDiscount(code, cartTotal, {
      userId: req.user?._id || req.user?.id || null,
      cartItems,
    });

    if (!result.valid) {
      return res.status(400).json({
        success: false,
        valid: false,
        message: result.message,
        shortfall: result.shortfall,
        minOrderValue: result.minOrderValue,
      });
    }

    return res.json({
      success: true,
      valid: true,
      coupon: result.coupon,
      message: result.message,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
