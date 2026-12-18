import Setting from '../models/Setting.js';
import { emitUserEvent } from '../services/realtimeService.js';
import { seedUserWorkspace } from '../services/vfsSeedService.js';

const ALLOWED_SETTING_KEYS = [
  'theme',
  'accentColor',
  'wallpaper',
  'pinnedApps',
  'desktopIcons',
  'windowSession',
];

/**
 * GET /api/settings
 */
export async function getSettings(req, res) {
  let settings = await Setting.findOne({ userId: req.user._id });
  if (!settings) {
    settings = await seedUserWorkspace(req.user._id, req.user.username);
  }
  res.json({ settings });
}

/**
 * PATCH /api/settings
 */
export async function updateSettings(req, res) {
  const updates = {};
  for (const key of ALLOWED_SETTING_KEYS) {
    if (req.body[key] !== undefined) {
      updates[key] = req.body[key];
    }
  }

  const settings = await Setting.findOneAndUpdate(
    { userId: req.user._id },
    { $set: updates },
    { new: true, runValidators: true }
  );

  if (!settings) {
    return res.status(404).json({ message: 'Settings record not found' });
  }

  const hasVisualUpdate = Object.keys(updates).some((k) => k !== 'windowSession');
  if (hasVisualUpdate) {
    emitUserEvent(req.user._id, 'settings:changed', { settings });
  }

  res.json({ settings });
}
