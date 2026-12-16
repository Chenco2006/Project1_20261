const express = require('express');
const cors = require('cors');
const { uploadsDir } = require('./db');
const { seed } = require('./seed');

const authRoutes = require('./routes/auth');
const groupRoutes = require('./routes/groups');
const billRoutes = require('./routes/bills');
const paymentRoutes = require('./routes/payments');
const statsRoutes = require('./routes/stats');

// Auto-seed demo data if database is empty
seed();

const app = express();
const PORT = Number(process.env.PORT || 4001);

const corsOrigin = process.env.CORS_ORIGIN || true;
app.use(cors({ origin: corsOrigin }));
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  next();
});
app.use(express.json({ limit: '5mb' }));
app.use('/uploads', express.static(uploadsDir));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'student-expense-splitter-api' });
});

app.use('/api/auth', authRoutes);
app.use('/api/groups', groupRoutes);
app.use('/api', billRoutes);
app.use('/api', paymentRoutes);
app.use('/api', statsRoutes);

// Global error handler (including multer errors)
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(400).json({ error: err.message || 'Đã xảy ra lỗi hệ thống.' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Student Expense Splitter API running at http://localhost:${PORT}`);
});
