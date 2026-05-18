import { Router } from 'express';
import bcrypt from 'bcryptjs';
import db from '../db/store';
import { signToken, requireAuth } from '../middleware/auth';

const router = Router();

interface UserRow {
  id: number;
  email: string;
  password: string;
  role: string;
}

// Seed admin on first startup if no users exist
export function seedAdminIfEmpty() {
  const count = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
  if (count === 0) {
    const defaultPass = process.env.ADMIN_PASSWORD || 'admin';
    const hash = bcrypt.hashSync(defaultPass, 10);
    db.prepare('INSERT INTO users (email, password, role) VALUES (?, ?, ?)').run(
      'admin@localhost', hash, 'admin'
    );
    console.log('[auth] Default admin created: admin@localhost / ' + defaultPass);
    console.log('[auth] Change the password immediately via PUT /api/auth/password');
  }
}

router.post('/login', (req, res) => {
  const { email, password } = req.body as { email?: string; password?: string };
  if (!email || !password) {
    res.status(400).json({ error: 'email and password required' });
    return;
  }
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as UserRow | undefined;
  if (!user || !bcrypt.compareSync(password, user.password)) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }
  const token = signToken({ userId: user.id, email: user.email, role: user.role });
  res.json({ token, user: { id: user.id, email: user.email, role: user.role } });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

router.put('/password', requireAuth, (req, res) => {
  const { currentPassword, newPassword } = req.body as { currentPassword?: string; newPassword?: string };
  if (!currentPassword || !newPassword || newPassword.length < 8) {
    res.status(400).json({ error: 'currentPassword and newPassword (min 8 chars) required' });
    return;
  }
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user!.userId) as UserRow;
  if (!bcrypt.compareSync(currentPassword, user.password)) {
    res.status(401).json({ error: 'Current password incorrect' });
    return;
  }
  db.prepare('UPDATE users SET password = ? WHERE id = ?').run(
    bcrypt.hashSync(newPassword, 10), req.user!.userId
  );
  res.json({ success: true });
});

// Admin: list and create users
router.get('/users', requireAuth, (req, res) => {
  if (req.user?.role !== 'admin') { res.status(403).json({ error: 'Admin only' }); return; }
  const users = db.prepare('SELECT id, email, role, created_at FROM users').all();
  res.json(users);
});

router.post('/users', requireAuth, (req, res) => {
  if (req.user?.role !== 'admin') { res.status(403).json({ error: 'Admin only' }); return; }
  const { email, password, role = 'viewer' } = req.body as { email?: string; password?: string; role?: string };
  if (!email || !password || password.length < 8) {
    res.status(400).json({ error: 'email and password (min 8 chars) required' });
    return;
  }
  try {
    const info = db.prepare('INSERT INTO users (email, password, role) VALUES (?, ?, ?)').run(
      email, bcrypt.hashSync(password, 10), role
    );
    res.status(201).json({ id: info.lastInsertRowid, email, role });
  } catch {
    res.status(409).json({ error: 'Email already exists' });
  }
});

export default router;
