import express from 'express';
import session from 'express-session';
import bodyParser from 'body-parser';
import cors from 'cors';
import { initializeDatabase } from './database.js';
import { loginRoutes, buRoutes, productRoutes, reportRoutes, dashboardRoutes, adminRoutes, calendarRoutes } from './routes/index.js';

const app = express();
const PORT = process.env.PORT || 3000;

// Middlewares
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static('public'));
app.use('/simulacion-3d', express.static('simulacion-3d'));

app.use(session({
  secret: 'manufacturing-secret-key-2024',
  resave: false,
  saveUninitialized: true,
  cookie: { secure: false, httpOnly: true, maxAge: 24 * 60 * 60 * 1000 }
}));

// Initialize Database
initializeDatabase();

// Routes
app.use('/api/auth', loginRoutes);
app.use('/api/bu', buRoutes);
app.use('/api/products', productRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/calendar', calendarRoutes);

// Home route
app.get('/', (req, res) => {
  if (req.session.user) {
    res.sendFile(process.cwd() + '/public/dashboard.html');
  } else {
    res.sendFile(process.cwd() + '/public/login.html');
  }
});

// Error handling
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Server error', message: err.message });
});

app.listen(PORT, () => {
  console.log(`Manufacturing Efficiency App running on http://localhost:${PORT}`);
  console.log('Demo login: admin / Admin123!');
});
