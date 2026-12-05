import Razorpay from 'razorpay';
import crypto from 'crypto';
import PaymentConfig from '../config/payment.config.js';
import HostelFeePayment from '../models/HostelFeePayment.js';
import Transaction from '../models/Transaction.js';
import Wallet from '../models/Wallet.js';
import User from '../models/User.js';
import mongoose from 'mongoose';
import notificationService from '../services/notificationService.js';
import { isRazorpayConfigured, isValidCheckoutSignature, PaymentVerificationError } from '../services/razorpayService.js';
import { processPaidOrder, fulfillSimulatedOrder, sendPaymentResult, sendPaymentError } from '../services/paymentFulfillment.js';

// Initialize Razorpay
let razorpay;
try {
  if (PaymentConfig.razorpayKeyId && PaymentConfig.razorpayKeySecret) {
    razorpay = new Razorpay({
      key_id: PaymentConfig.razorpayKeyId,
      key_secret: PaymentConfig.razorpayKeySecret
    });
  } else {
    console.warn("⚠️ Razorpay Keys missing for Hostel Fees. Demo order mode enabled.");
  }
} catch (err) {
  console.error("Razorpay Init Error in Hostel Fee Controller:", err.message);
}

/**
 * @desc    Create Razorpay / Gateway Order for Hostel Fee Payment
 * @route   POST /api/hostel-fees/create-order
 * @access  Public / Optional Auth
 */
export const createHostelFeeOrder = async (req, res) => {
  try {
    const { amount, studentName, studentId, hostelName, feePeriod, paymentMethod } = req.body;

    if (!amount || amount <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid payment amount' });
    }
    if (!studentName || !studentId || !hostelName) {
      return res.status(400).json({ success: false, message: 'Student Name, Student ID/Room No, and Hostel Name are required.' });
    }

    const receiptNumber = 'HST-REC-' + Date.now().toString().slice(-6) + Math.floor(1000 + Math.random() * 9000);
    const amountInPaise = Math.round(Number(amount) * 100);

    let orderId = 'order_sim_' + Date.now();
    let currency = PaymentConfig.currency || 'INR';

    if (razorpay && razorpay.orders) {
      try {
        const options = {
          amount: amountInPaise,
          currency: currency,
          receipt: receiptNumber,
          notes: {
            studentName,
            studentId,
            hostelName,
            feePeriod: feePeriod || 'Current Month',
            paymentMethod: paymentMethod || 'Online',
            type: 'hostel_fee'
          }
        };
        const rzpOrder = await razorpay.orders.create(options);
        orderId = rzpOrder.id;
      } catch (rzpErr) {
        console.error('Razorpay order creation failed for hostel fee:', rzpErr?.error || rzpErr?.message || rzpErr);
        return res.status(502).json({ success: false, message: 'Payment gateway unavailable. Please try again.' });
      }
    }

    // Save pending record in DB
    const userId = req.user ? req.user._id : null;
    const newFeePayment = await HostelFeePayment.create({
      receiptNumber,
      userId,
      studentName,
      studentId,
      hostelName,
      feePeriod: feePeriod || 'Current Month',
      amount: Number(amount),
      paymentMethod: paymentMethod || 'Online',
      razorpayOrderId: orderId,
      paymentStatus: 'pending'
    });

    res.json({
      success: true,
      order: {
        id: orderId,
        amount: amountInPaise,
        currency
      },
      receiptNumber,
      hostelFeeId: newFeePayment._id,
      razorpayKeyId: PaymentConfig.razorpayKeyId || 'rzp_test_demo'
    });
  } catch (error) {
    console.error('Create Hostel Fee Order Error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create fee payment order',
      error: error.message
    });
  }
};

/**
 * @desc    Verify Hostel Fee Payment & Finalize Receipt
 * @route   POST /api/hostel-fees/verify
 * @access  Private
 */
export const verifyHostelFeePayment = async (req, res) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      receiptNumber,
      hostelFeeId
    } = req.body;

    let feeRecord = null;
    if (hostelFeeId && mongoose.isValidObjectId(hostelFeeId)) {
      feeRecord = await HostelFeePayment.findById(hostelFeeId);
    } else if (receiptNumber) {
      feeRecord = await HostelFeePayment.findOne({ receiptNumber });
    }

    if (!feeRecord) {
      return res.status(404).json({ success: false, message: 'Fee payment record not found' });
    }
    if (feeRecord.userId && req.user && String(feeRecord.userId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Not allowed' });
    }

    // Development only: no Razorpay keys, the order was simulated in createHostelFeeOrder
    if (!isRazorpayConfigured()) {
      if (feeRecord.paymentStatus === 'paid') {
        return res.status(400).json({ success: false, message: 'This fee payment is already completed.' });
      }
      const data = await fulfillSimulatedOrder('hostel_fee', feeRecord.razorpayOrderId, 'pay_sim_' + Date.now());
      return res.json({
        success: true,
        message: 'Hostel fee payment verified and receipt generated successfully.',
        receipt: data.receipt
      });
    }

    if (!razorpay_order_id || razorpay_order_id !== feeRecord.razorpayOrderId) {
      return res.status(400).json({ success: false, message: 'Order mismatch for this fee payment.' });
    }
    if (!isValidCheckoutSignature(razorpay_order_id, razorpay_payment_id, razorpay_signature)) {
      return res.status(400).json({ success: false, message: 'Invalid payment signature' });
    }

    const result = await processPaidOrder({
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      source: 'verify',
      authorize: (order, type) => {
        if (type !== 'hostel_fee') throw new PaymentVerificationError('This payment is not for a hostel fee');
      }
    });

    return sendPaymentResult(res, result, (data) => ({
      message: 'Hostel fee payment verified and receipt generated successfully.',
      receipt: data.receipt
    }));
  } catch (error) {
    return sendPaymentError(res, error, 'Failed to verify payment');
  }
};

/**
 * @desc    Get Student Payment History
 * @route   GET /api/hostel-fees/history
 * @access  Private / Public (filtered by user if authenticated)
 */
export const getHostelFeeHistory = async (req, res) => {
  try {
    const query = req.user ? { userId: req.user._id } : { paymentStatus: 'paid' };
    const payments = await HostelFeePayment.find(query).sort({ createdAt: -1 }).limit(20);
    res.json({ success: true, payments });
  } catch (error) {
    console.error('Get Fee History Error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch payment history' });
  }
};

/**
 * @desc    Get Receipt Details by Receipt Number
 * @route   GET /api/hostel-fees/receipt/:receiptNumber
 * @access  Public
 */
export const getReceiptDetails = async (req, res) => {
  try {
    const { receiptNumber } = req.params;
    const feeRecord = await HostelFeePayment.findOne({ receiptNumber });
    if (!feeRecord) {
      return res.status(404).json({ success: false, message: 'Receipt not found' });
    }
    res.json({ success: true, receipt: feeRecord });
  } catch (error) {
    console.error('Get Receipt Error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch receipt details' });
  }
};
