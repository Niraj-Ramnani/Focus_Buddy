const crypto = require('crypto');
const Razorpay = require('razorpay');
const User = require('../models/User');

const getRazorpay = () => {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    throw new Error('Razorpay keys are missing in environment');
  }
  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET
  });
};

const createOrder = async (req, res) => {
  try {
    const razorpay = getRazorpay();
    const order = await razorpay.orders.create({
      amount: 29900,
      currency: 'INR',
      receipt: `focusbuddy_${req.user._id}`
    });

    return res.json({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: process.env.RAZORPAY_KEY_ID
    });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Failed to create order' });
  }
};

const verifyPayment = async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ error: 'Missing payment verification fields' });
    }

    const sign = `${razorpay_order_id}|${razorpay_payment_id}`;
    const expected = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(sign)
      .digest('hex');

    if (expected !== razorpay_signature) {
      return res.status(400).json({ error: 'Invalid payment' });
    }

    const now = Date.now();
    const expires = new Date(now + 30 * 24 * 60 * 60 * 1000);

    await User.findByIdAndUpdate(req.user._id, {
      plan: 'premium',
      planActivatedAt: new Date(now),
      planExpiresAt: expires
    });

    return res.json({ success: true, plan: 'premium' });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Failed to verify payment' });
  }
};

const paymentStatus = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('plan planExpiresAt');
    if (!user) return res.status(404).json({ error: 'User not found' });

    return res.json({
      plan: user.plan || 'free',
      planExpiresAt: user.planExpiresAt || null
    });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Failed to fetch payment status' });
  }
};

module.exports = {
  createOrder,
  verifyPayment,
  paymentStatus
};
