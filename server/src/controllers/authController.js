import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import Setting from '../models/Setting.js';
import User, { PLAN_QUOTA_BYTES } from '../models/User.js';
import { logAudit } from '../services/auditService.js';
import { seedUserWorkspace } from '../services/vfsSeedService.js';

function signToken(userId) {
  const secret = process.env.JWT_SECRET || 'webos_dev_fallback_secret';
  return jwt.sign({ id: userId }, secret, { expiresIn: '7d' });
}

function formatUser(user) {
  const plan = user.plan || (user.role === 'guest' ? 'guest' : 'free');
  const storageLimitBytes =
    user.storageLimitBytes || PLAN_QUOTA_BYTES[plan] || PLAN_QUOTA_BYTES.free;
  return {
    id: user._id,
    username: user.username,
    email: user.email,
    role: user.role,
    plan,
    storageLimitBytes,
    avatar: user.avatar,
    createdAt: user.createdAt,
  };
}

/**
 * POST /api/auth/register
 */
export async function register(req, res) {
  const { username, email, password } = req.body;

  if (!username || !email || !password) {
    return res.status(400).json({ message: 'Username, email, and password are required' });
  }
  if (password.length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const normalizedUsername = username.trim();

  const existing = await User.findOne({
    $or: [{ email: normalizedEmail }, { username: normalizedUsername }],
  });
  if (existing) {
    return res.status(409).json({ message: 'Username or email is already registered' });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({
    username: normalizedUsername,
    email: normalizedEmail,
    passwordHash,
    role: 'user',
    plan: 'free',
    storageLimitBytes: PLAN_QUOTA_BYTES.free,
  });

  const settings = await seedUserWorkspace(user._id, user.username);
  const token = signToken(user._id);

  await logAudit({
    userId: user._id,
    action: 'auth.register',
    targetType: 'user',
    targetId: user._id,
    summary: `Registered account "${user.username}"`,
    req,
  });

  res.status(201).json({
    token,
    user: formatUser(user),
    settings,
  });
}

/**
 * POST /api/auth/login
 */
export async function login(req, res) {
  const { identifier, email, password } = req.body;
  const loginKey = (identifier || email || '').trim();

  if (!loginKey || !password) {
    return res.status(400).json({ message: 'Credentials and password are required' });
  }

  const user = await User.findOne({
    $or: [{ email: loginKey.toLowerCase() }, { username: loginKey }],
  });

  if (!user) {
    return res.status(401).json({ message: 'Invalid username/email or password' });
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    return res.status(401).json({ message: 'Invalid username/email or password' });
  }

  let settings = await Setting.findOne({ userId: user._id });
  if (!settings) {
    settings = await seedUserWorkspace(user._id, user.username);
  }

  const token = signToken(user._id);
  await logAudit({
    userId: user._id,
    action: 'auth.login',
    targetType: 'user',
    targetId: user._id,
    summary: `Signed in as "${user.username}"`,
    req,
  });
  res.json({
    token,
    user: formatUser(user),
    settings,
  });
}

/**
 * POST /api/auth/guest
 * Creates an isolated ephemeral guest workspace (auto-expires in 24h) for instant portfolio demos.
 */
export async function guestLogin(req, res) {
  const suffix = crypto.randomBytes(3).toString('hex');
  const username = `guest_${suffix}`;
  const email = `${username}@guest.webos.local`;
  const passwordHash = await bcrypt.hash(crypto.randomBytes(12).toString('hex'), 8);
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

  const user = await User.create({
    username,
    email,
    passwordHash,
    role: 'guest',
    plan: 'guest',
    storageLimitBytes: PLAN_QUOTA_BYTES.guest,
    avatar: 'nebula',
    expiresAt,
  });

  const settings = await seedUserWorkspace(user._id, 'Guest');
  const token = signToken(user._id);

  await logAudit({
    userId: user._id,
    action: 'auth.guest',
    targetType: 'user',
    targetId: user._id,
    summary: `Started guest workspace "${user.username}"`,
    req,
  });

  res.status(201).json({
    token,
    user: formatUser(user),
    settings,
  });
}

/**
 * GET /api/auth/me
 */
export async function getMe(req, res) {
  let settings = await Setting.findOne({ userId: req.user._id });
  if (!settings) {
    settings = await seedUserWorkspace(req.user._id, req.user.username);
  }
  res.json({
    user: formatUser(req.user),
    settings,
  });
}

/**
 * POST /api/auth/verify-password
 * Verify the signed-in user's password to unlock a locked desktop session.
 */
export async function verifyPassword(req, res) {
  if (req.user.role === 'guest') {
    return res.json({ verified: true });
  }

  const { password } = req.body || {};
  if (!password) {
    return res.status(400).json({ message: 'Password is required to unlock' });
  }

  const user = await User.findById(req.user._id).select('passwordHash');
  if (!user) {
    return res.status(404).json({ message: 'User account not found' });
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    return res.status(401).json({ message: 'Incorrect password' });
  }

  res.json({ verified: true });
}

/**
 * POST /api/auth/change-password
 * Update password for a registered user after verifying currentPassword.
 */
export async function changePassword(req, res) {
  if (req.user.role === 'guest') {
    return res.status(403).json({ message: 'Guest accounts cannot change passwords' });
  }

  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ message: 'Current and new password are required' });
  }
  if (newPassword.length < 6) {
    return res.status(400).json({ message: 'New password must be at least 6 characters' });
  }

  const user = await User.findById(req.user._id);
  if (!user) {
    return res.status(404).json({ message: 'User account not found' });
  }

  const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!isMatch) {
    return res.status(401).json({ message: 'Current password is incorrect' });
  }

  user.passwordHash = await bcrypt.hash(newPassword, 10);
  await user.save();

  await logAudit({
    userId: user._id,
    action: 'auth.password_changed',
    targetType: 'user',
    targetId: user._id,
    summary: 'Updated account password',
    req,
  });

  res.json({ message: 'Password updated successfully' });
}
