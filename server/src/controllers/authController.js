import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import Setting from '../models/Setting.js';
import User from '../models/User.js';
import { seedUserWorkspace } from '../services/vfsSeedService.js';

function signToken(userId) {
  const secret = process.env.JWT_SECRET || 'webos_dev_fallback_secret';
  return jwt.sign({ id: userId }, secret, { expiresIn: '7d' });
}

function formatUser(user) {
  return {
    id: user._id,
    username: user.username,
    email: user.email,
    role: user.role,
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
  });

  const settings = await seedUserWorkspace(user._id, user.username);
  const token = signToken(user._id);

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
    avatar: 'nebula',
    expiresAt,
  });

  const settings = await seedUserWorkspace(user._id, 'Guest');
  const token = signToken(user._id);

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
