const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');
const fs = require('fs');

// Import routes
const authRoutes = require('./routes/auth');
const posRoutes = require('./routes/pos');
const inventoryRoutes = require('./routes/inventory');
const transactionRoutes = require('./routes/transactions');
const expenseRoutes = require('./routes/expenses');
const financialRoutes = require('./routes/financials');
const employeeRoutes = require('./routes/employees');
const auditRoutes = require('./routes/audit');
const backupRoutes = require('./routes/backup');
const dashboardRoutes = require('./routes/dashboard');

// Import middleware
const { authenticateToken, authorizeRoles } = require('./middleware/auth');
const { errorHandler } = require('./middleware/errorHandler');
const { logger } = require('./middleware/logger');

// Import services
const { initDatabase } = require('./services/database');
const { initWebSocket } = require('./services/websocket');
const { initBackupScheduler } = require('./services/backup');

const app = express();
const PORT = process.env.PORT || 3000;

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'", "ws:", "wss:"]
    }
  }
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.'
});
app.use('/api/', limiter);

// CORS configuration
app.use(cors({
  origin: process.env.NODE_ENV === 'production'
    ? process.env.FRONTEND_URL
    : ['http://localhost:3000', 'http://127.0.0.1:3000'],
  credentials: true
}));

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Logging middleware
app.use(logger);

// Static files
app.use(express.static(path.join(__dirname, 'public')));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/pos', authenticateToken, posRoutes);
app.use('/api/inventory', authenticateToken, inventoryRoutes);
app.use('/api/transactions', authenticateToken, transactionRoutes);
app.use('/api/expenses', authenticateToken, expenseRoutes);
app.use('/api/financials', authenticateToken, authorizeRoles(['admin', 'manager']), financialRoutes);
app.use('/api/employees', authenticateToken, authorizeRoles(['admin']), employeeRoutes);
app.use('/api/audit', authenticateToken, authorizeRoles(['admin']), auditRoutes);
app.use('/api/backup', authenticateToken, authorizeRoles(['admin']), backupRoutes);
app.use('/api/dashboard', authenticateToken, dashboardRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    version: require('./package.json').version
  });
});

// Serve frontend for all non-API routes
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Error handling middleware
app.use(errorHandler);

// Initialize services
async function initializeApp() {
  try {
    // Initialize database
    await initDatabase();

    // Start server
    const server = app.listen(PORT, () => {
      console.log(`🚀 POS System running on port ${PORT}`);
      console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
      console.log(`🔗 Frontend URL: ${process.env.FRONTEND_URL || 'http://localhost:3000'}`);
    });

    // Initialize WebSocket
    initWebSocket(server);

    // Initialize backup scheduler
    initBackupScheduler();

    // Graceful shutdown
    process.on('SIGTERM', () => {
      console.log('🛑 SIGTERM received, shutting down gracefully');
      server.close(() => {
        console.log('✅ Server closed');
        process.exit(0);
      });
    });

    process.on('SIGINT', () => {
      console.log('🛑 SIGINT received, shutting down gracefully');
      server.close(() => {
        console.log('✅ Server closed');
        process.exit(0);
      });
    });

  } catch (error) {
    console.error('❌ Failed to initialize application:', error);
    process.exit(1);
  }
}

// Start the application
initializeApp();
