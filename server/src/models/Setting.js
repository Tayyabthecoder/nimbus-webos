import mongoose from 'mongoose';

export const DEFAULT_PINNED_APPS = [
  'file-explorer',
  'notepad',
  'office-suite',
  'media-viewer',
  'terminal',
  'calculator',
  'task-manager',
  'settings',
];

export const DEFAULT_DESKTOP_ICONS = [
  { id: 'icon-home', label: 'Home', type: 'app', target: 'file-explorer', x: 24, y: 24 },
  { id: 'icon-terminal', label: 'Terminal', type: 'app', target: 'terminal', x: 24, y: 124 },
  { id: 'icon-notepad', label: 'Notepad', type: 'app', target: 'notepad', x: 24, y: 224 },
  { id: 'icon-office', label: 'Office Suite', type: 'app', target: 'office-suite', x: 24, y: 324 },
];

const desktopIconSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    label: { type: String, required: true },
    type: { type: String, enum: ['app', 'node'], default: 'app' },
    target: { type: String, required: true },
    x: { type: Number, default: 24 },
    y: { type: Number, default: 24 },
  },
  { _id: false }
);

const windowSessionSchema = new mongoose.Schema(
  {
    appId: { type: String, required: true },
    title: { type: String, default: '' },
    x: { type: Number, default: 80 },
    y: { type: Number, default: 60 },
    width: { type: Number, default: 720 },
    height: { type: Number, default: 480 },
    isMinimized: { type: Boolean, default: false },
    isMaximized: { type: Boolean, default: false },
    snapState: { type: String, enum: ['none', 'left', 'right'], default: 'none' },
    launchProps: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { _id: false }
);

const settingSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    theme: {
      type: String,
      enum: ['dark', 'light'],
      default: 'dark',
    },
    accentColor: {
      type: String,
      default: '#38BDF8',
    },
    wallpaper: {
      type: String,
      default: 'midnight-aurora',
    },
    pinnedApps: {
      type: [String],
      default: DEFAULT_PINNED_APPS,
    },
    desktopIcons: {
      type: [desktopIconSchema],
      default: DEFAULT_DESKTOP_ICONS,
    },
    windowSession: {
      type: [windowSessionSchema],
      default: [],
    },
  },
  { timestamps: true }
);

const Setting = mongoose.model('Setting', settingSchema);
export default Setting;
