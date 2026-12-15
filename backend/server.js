import express from 'express';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import cors from 'cors';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: join(__dirname, '.env') });
import { initializeFirebase } from './config/firebase.js';
import { createServer } from 'http';
import { Server } from 'socket.io';
import morgan from 'morgan';
import dns from 'dns';
import { getFeatureFlags } from './middlewares/featureGuards.js';

// Use public DNS for SRV lookups (mongodb+srv) — local router DNS often refuses them
dns.setServers(['8.8.8.8', '1.1.1.1']);

// Initialize Firebase
initializeFirebase();



const app = express();
const server = createServer(app); // Create HTTP server
const PORT = process.env.PORT || 5000;

// Allowed origins configuration - supports FRONTEND_URL env (comma-separated if multiple)
const envFrontendUrls = process.env.FRONTEND_URL
  ? process.env.FRONTEND_URL.split(',').map((u) => u.trim().replace(/\/$/, '')).filter(Boolean)
  : [];

const allowedOrigins = [
  ...envFrontendUrls,
  'https://hoomzo.com/api',
  'https://www.hoomzo.com',
  'https://homezoo.vercel.app',
  'https://homezoo-rust.vercel.app',
  'https://rukkoo.in',
  'https://www.rukkoo.in',
  'https://rukkoo-project.vercel.app',
  'https://homezoo.onrender.com'
];

// Helper function to check allowed origin dynamically (any localhost port, local IP, or allowed domain)
const isOriginAllowed = (origin) => {
  if (!origin) return true; // Allow requests with no origin (mobile apps, curl, etc.)
  const normalizedOrigin = origin.replace(/\/$/, '');

  // Dynamic localhost / 127.0.0.1 (any port from env or dev server)
  const isLocalhost =
    normalizedOrigin.startsWith('http://localhost') ||
    normalizedOrigin.startsWith('http://127.0.0.1');

  // Dynamic local network IPs
  const isLocalNetwork =
    normalizedOrigin.startsWith('http://192.168.') ||
    normalizedOrigin.startsWith('http://10.') ||
    normalizedOrigin.startsWith('http://172.');

  return (
    allowedOrigins.includes(normalizedOrigin) ||
    isLocalhost ||
    isLocalNetwork ||
    normalizedOrigin.endsWith('.vercel.app')
  );
};

// Initialize Socket.io
const io = new Server(server, {
  cors: {
    origin: (origin, callback) => {
      if (isOriginAllowed(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH']
  }
});

// Attach socket.io instance to express app
app.set('io', io);

// Socket.io Logic
io.on('connection', (socket) => {
  console.log('🔌 New Client Connected:', socket.id);

  // Client requests initial feature flags over WebSocket
  socket.on('get_feature_flags', async () => {
    try {
      const flags = await getFeatureFlags();
      socket.emit('feature_flags_updated', flags);
    } catch (err) {
      console.error('Socket get_feature_flags error:', err.message);
    }
  });

  // User joins a tracking room (e.g., their booking ID or just a hotel room)
  socket.on('join_tracking', (room) => {
    socket.join(room);
    console.log(`User ${socket.id} joined room: ${room}`);
  });

  // User emits location updates
  socket.on('update_location', (data) => {
    const { room, location } = data;
    // Broadcast to others in the room (e.g., Hotel Dashboard)
    socket.to(room).emit('live_location_update', location);
    // console.log(`Location update from ${socket.id} in ${room}:`, location);
  });

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

// Middleware
app.use(morgan('dev'));
// Middleware to log request start
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] Incoming Request: ${req.method} ${req.url}`);
  next();
});

app.use(express.json({
  limit: '100mb',
  // Razorpay signs the exact bytes it sends; keep them for webhook signature checks
  verify: (req, res, buf) => {
    if (req.originalUrl && req.originalUrl.startsWith('/api/payments/webhook')) req.rawBody = buf;
  }
}));
app.use(express.urlencoded({ limit: '100mb', extended: true }));

// Dynamic CORS middleware
app.use(cors({
  origin: function (origin, callback) {
    if (isOriginAllowed(origin)) {
      callback(null, true);
    } else {
      console.log('Blocked by CORS:', origin); // Log blocked origin for debugging
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'Origin']
}));

// Routes
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import offerRoutes from './routes/offerRoutes.js';
import walletRoutes from './routes/walletRoutes.js';
import infoRoutes from './routes/infoRoutes.js';
import contactRoutes from './routes/contactRoutes.js';
import propertyRoutes from './routes/propertyRoutes.js';
import bookingRoutes from './routes/bookingRoutes.js';
import reviewRoutes from './routes/reviewRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import availabilityRoutes from './routes/availabilityRoutes.js';
import hotelRoutes from './routes/hotelRoutes.js';
import referralRoutes from './routes/referralRoutes.js';
import faqRoutes from './routes/faqRoutes.js';
import categoryRoutes from './routes/categoryRoutes.js';
import subscriptionRoutes from './routes/subscriptionRoutes.js';
import reelRoutes from './routes/reelRoutes.js';
import hostelFeeRoutes from './routes/hostelFeeRoutes.js';
import myPaymentsRoutes from './routes/myPaymentsRoutes.js';
import fcmRoutes from './routes/fcmRoutes.js';
import homeRoutes from './routes/homeRoutes.js';
import bannerRoutes from './routes/bannerRoutes.js';
import newsRoutes from './routes/newsRoutes.js';

app.use('/api/home', homeRoutes);
app.use('/api/banners', bannerRoutes);
app.use('/api/news', newsRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/offers', offerRoutes);
app.use('/api/wallet', walletRoutes);
app.use('/api/info', infoRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/properties', propertyRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/availability', availabilityRoutes);
app.use('/api/hotels', hotelRoutes);
app.use('/api/partners', hotelRoutes); // Partner-specific routes (e.g. /api/partners/fcm-token)
app.use('/api/referrals', referralRoutes);
app.use('/api/faqs', faqRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/subscriptions', subscriptionRoutes);
app.use('/api/reels', reelRoutes);
app.use('/api/hostel-fees', hostelFeeRoutes);
app.use('/api/my-payments', myPaymentsRoutes);
app.use('/api/v1/fcm-tokens', fcmRoutes);
app.use('/api/fcm-tokens', fcmRoutes);
app.use('/api/v1/fcm', fcmRoutes);
app.use('/api/fcm', fcmRoutes);

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('❌ Global Error Handler:', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error',
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
  });
});


// Basic Route
app.get('/', (req, res) => {
  res.send({ message: 'Rukkoin API is running successfully' });
});

// MongoDB Connection Options with retry logic
const mongoOptions = {
  serverSelectionTimeoutMS: 10000, // Timeout after 10s instead of 30s
  socketTimeoutMS: 45000,
  family: 4, // Use IPv4, skip trying IPv6
  maxPoolSize: 10,
  minPoolSize: 2,
  retryWrites: true,
  retryReads: true,
};

// Database Connection with Retry Logic
const connectWithRetry = async (retries = 5, delay = 5000) => {
  for (let i = 0; i < retries; i++) {
    try {
      console.log(`🔄 Attempting MongoDB connection... (Attempt ${i + 1}/${retries})`);

      await mongoose.connect(
        process.env.MONGODB_URL || "mongodb+srv://rukkooin:rukkooin@cluster0.6mzfrnp.mongodb.net/?appName=Cluster0",
        mongoOptions
      );

      console.log('✅ MongoDB connected successfully');

      // Debug: Check Admin counts
      const adminCount = await mongoose.connection.db.collection('admins').countDocuments();
      const userCount = await mongoose.connection.db.collection('users').countDocuments();
      console.log(`📊 DB Status - Admins: ${adminCount}, Users: ${userCount}`);

      // Give old properties their unique property code (HZ-PG-1001); no-op once all have one
      try {
        const { backfillPropertyCodes } = await import('./models/Property.js');
        const added = await backfillPropertyCodes();
        if (added) console.log(`🏷️ Property codes assigned to ${added} existing properties`);
      } catch (e) {
        console.error('Property code backfill failed:', e.message);
      }

      // Older reels without a city take it from their linked property (for the city picker on Reels)
      try {
        const { backfillReelCities } = await import('./services/reelRecommendationService.js');
        const fixed = await backfillReelCities();
        if (fixed) console.log(`📍 City set on ${fixed} existing reels`);
      } catch (e) {
        console.error('Reel city backfill failed:', e.message);
      }

      // Start server only after successful DB connection
      server.listen(PORT, () => {
        console.log(`🚀 Server is running on port ${PORT}`);
        const mapsKey = process.env.GOOGLE_MAP_API_KEY || process.env.GOOGLE_MAPS_API_KEY;
        if (mapsKey && String(mapsKey).trim()) {
          console.log('✅ Google Maps API key loaded');
        } else {
          console.warn('⚠️ GOOGLE_MAP_API_KEY not set – location search will return 500. Add it in backend/.env');
        }
      });

      return; // Exit function on success
    } catch (err) {
      console.error(`❌ MongoDB connection attempt ${i + 1} failed:`, err.message);

      if (i < retries - 1) {
        console.log(`⏳ Retrying in ${delay / 1000} seconds...`);
        await new Promise(resolve => setTimeout(resolve, delay));
      } else {
        console.error('❌ All MongoDB connection attempts failed. Please check:');
        console.error('   1. Your internet connection');
        console.error('   2. MongoDB Atlas IP whitelist (add 0.0.0.0/0 for testing)');
        console.error('   3. Your firewall/antivirus settings');
        console.error('   4. DNS settings (try flushing DNS: ipconfig /flushdns)');
        process.exit(1);
      }
    }
  }
};

// Handle MongoDB connection events
mongoose.connection.on('disconnected', () => {
  console.warn('⚠️ MongoDB disconnected. Attempting to reconnect...');
});

mongoose.connection.on('error', (err) => {
  console.error('❌ MongoDB connection error:', err.message);
});

mongoose.connection.on('reconnected', () => {
  console.log('✅ MongoDB reconnected successfully');
});

// Start connection
connectWithRetry();

export { io };
