import FsNode from '../models/FsNode.js';
import Setting, {
  DEFAULT_DESKTOP_ICONS,
  DEFAULT_PINNED_APPS,
} from '../models/Setting.js';

/**
 * Initialize default OS settings and Virtual File System hierarchy for a newly created user.
 */
export async function seedUserWorkspace(userId, username) {
  const settings = await Setting.create({
    userId,
    theme: 'dark',
    accentColor: '#38BDF8',
    wallpaper: 'midnight-aurora',
    pinnedApps: DEFAULT_PINNED_APPS,
    desktopIcons: DEFAULT_DESKTOP_ICONS,
  });

  const [desktopDir, documentsDir, mediaDir, trashDir] = await FsNode.insertMany([
    { userId, name: 'Desktop', type: 'folder', parentId: null },
    { userId, name: 'Documents', type: 'folder', parentId: null },
    { userId, name: 'Media', type: 'folder', parentId: null },
    { userId, name: 'Trash', type: 'folder', parentId: null },
  ]);

  const welcomeText = [
    `Welcome to WebOS, ${username}!`,
    '',
    'This workspace is synced with MongoDB & GridFS.',
    'Core directories:',
    '  /Desktop   - Desktop shortcuts and quick files',
    '  /Documents - Notes, markdown, and Office Suite docs',
    '  /Media     - Uploaded images, audio, and videos',
    '  /Trash     - Soft-deleted items',
    '',
    'Press Ctrl + Space anytime to open the Global Launcher.',
  ].join('\n');

  const readmeMd = [
    '# WebOS Workspace Guide',
    '',
    '- **File Explorer**: Browse, create, and upload files.',
    '- **Terminal**: Manage files and inspect processes (`ps`, `kill`).',
    '- **Office Suite**: Write Docs and Sheets persisted to MongoDB.',
    '- **Settings**: Customize Dark/Light mode, accent color, and wallpapers.',
  ].join('\n');

  const sampleWdoc = JSON.stringify({
    type: 'doc',
    content: [
      {
        type: 'heading',
        attrs: { level: 1 },
        content: [{ type: 'text', text: 'WebOS Capstone Overview' }],
      },
      {
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: 'WebOS is a full-stack browser desktop built on the MERN stack with MongoDB GridFS media streaming, a Virtual File System, and live process management.',
          },
        ],
      },
      {
        type: 'heading',
        attrs: { level: 2 },
        content: [{ type: 'text', text: 'Key Highlights' }],
      },
      {
        type: 'bulletList',
        content: [
          {
            type: 'listItem',
            content: [
              {
                type: 'paragraph',
                content: [{ type: 'text', text: 'Multi-window desktop with edge snapping and Alt+Tab switching' }],
              },
            ],
          },
          {
            type: 'listItem',
            content: [
              {
                type: 'paragraph',
                content: [{ type: 'text', text: 'Terminal connected to VFS and Process Manager (ps / kill)' }],
              },
            ],
          },
          {
            type: 'listItem',
            content: [
              {
                type: 'paragraph',
                content: [{ type: 'text', text: '2-in-1 Office Suite with rich Docs and formula-driven Sheets' }],
              },
            ],
          },
        ],
      },
    ],
  });

  const sampleWsheet = JSON.stringify({
    rows: 20,
    cols: 10,
    cells: {
      A1: { raw: 'Module', bold: true },
      B1: { raw: 'Hours', bold: true },
      C1: { raw: 'Progress (%)', bold: true },
      A2: { raw: 'OS Kernel & Auth' },
      B2: { raw: '18' },
      C2: { raw: '100' },
      A3: { raw: 'Window Manager & VFS' },
      B3: { raw: '24' },
      C3: { raw: '100' },
      A4: { raw: 'Terminal & GridFS Media' },
      B4: { raw: '22' },
      C4: { raw: '100' },
      A5: { raw: 'Office Suite & Polish' },
      B5: { raw: '20' },
      C5: { raw: '100' },
      A7: { raw: 'Total Hours', bold: true },
      B7: { raw: '=SUM(B2:B5)', bold: true },
      A8: { raw: 'Avg Progress (%)', bold: true },
      C8: { raw: '=AVG(C2:C5)', bold: true },
    },
  });

  const sampleWslide = JSON.stringify({
    slides: [
      {
        id: 'slide_intro',
        title: 'WebOS — Cloud Desktop OS',
        body: '• MERN Stack + MongoDB GridFS Media Streaming\n• Multi-Window Desktop & Process Manager\n• Per-User Quotas, Public Share Links & Live Sync',
        theme: 'slate',
      },
      {
        id: 'slide_arch',
        title: 'Core Architecture',
        body: '• Client Kernel: Zustand Stores (Process, Window, VFS, System)\n• Backend Kernel: Express + Mongoose + GridFSBucket\n• Sandboxed Terminal with Web Worker JS Runner',
        theme: 'emerald',
      },
    ],
  });

  await FsNode.insertMany([
    {
      userId,
      name: 'welcome.txt',
      type: 'file',
      parentId: desktopDir._id,
      mimeType: 'text/plain',
      extension: '.txt',
      size: Buffer.byteLength(welcomeText, 'utf8'),
      content: welcomeText,
    },
    {
      userId,
      name: 'workspace-guide.md',
      type: 'file',
      parentId: documentsDir._id,
      mimeType: 'text/markdown',
      extension: '.md',
      size: Buffer.byteLength(readmeMd, 'utf8'),
      content: readmeMd,
    },
    {
      userId,
      name: 'notes.txt',
      type: 'file',
      parentId: documentsDir._id,
      mimeType: 'text/plain',
      extension: '.txt',
      size: 46,
      content: 'Semester Project Checklist:\n- Phase 4 Complete\n',
    },
    {
      userId,
      name: 'project-proposal.wdoc',
      type: 'file',
      parentId: documentsDir._id,
      mimeType: 'application/vnd.webos.doc+json',
      extension: '.wdoc',
      size: Buffer.byteLength(sampleWdoc, 'utf8'),
      content: sampleWdoc,
    },
    {
      userId,
      name: 'project-metrics.wsheet',
      type: 'file',
      parentId: documentsDir._id,
      mimeType: 'application/vnd.webos.sheet+json',
      extension: '.wsheet',
      size: Buffer.byteLength(sampleWsheet, 'utf8'),
      content: sampleWsheet,
    },
    {
      userId,
      name: 'webos-overview.wslide',
      type: 'file',
      parentId: documentsDir._id,
      mimeType: 'application/vnd.webos.slide+json',
      extension: '.wslide',
      size: Buffer.byteLength(sampleWslide, 'utf8'),
      content: sampleWslide,
    },
  ]);

  void mediaDir;
  void trashDir;

  return settings;
}
