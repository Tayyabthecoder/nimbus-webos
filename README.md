# WebOS — MERN Cloud Desktop Operating System

A custom browser-based Operating System built with the **MERN Stack (MongoDB, Express.js, React, Node.js)** in plain JavaScript and **MongoDB GridFS** for binary media storage.

---

## Core Capabilities

### OS Kernel & Desktop Shell
- **Authentication & 1-Click Guest Mode:** JWT authentication, bcrypt password hashing, lock screen, and isolated 24-hour TTL Guest workspaces seeded automatically with starter folders and documents.
- **Window Manager:** Smooth titlebar dragging, 8-edge resizing, minimize/maximize, left/right screen-edge snapping, z-index focus stacking, and `Alt + Tab` window switcher.
- **Process Manager:** Every open window registers a `PID`, memory estimate, and uptime tracked across **Task Manager** and **Terminal**.
- **Virtual File System (VFS):** Hierarchical folder/file tree in MongoDB with Trash/Recycle Bin, duplicate/copy, file associations, and **MongoDB GridFS** streaming (`206 Partial Content` range requests).
- **Custom Spatial UI:** Dark/Light theme engine, customizable accent colors, 5 spatial wallpapers, floating Dock, Top Status Bar, Notification Center, and `Ctrl + Space` Global Launcher.

### 8 Built-in Applications
1. **File Explorer** — Quick access sidebar, breadcrumbs, Grid/List views, CRUD, context menus, Trash/Restore, and drag-and-drop GridFS media upload.
2. **Notepad** — Multi-tab text & markdown editor with line numbers, word wrap, Open/Save As modals, and `Ctrl + S` persistence.
3. **Office Suite** — 2-in-1 **Docs** (TipTap rich-text editor + PDF/Print export) and **Sheets** (formula engine supporting `SUM`, `AVG`, `MIN`, `MAX`, `COUNT`, arithmetic, and CSV export).
4. **Media Viewer** — Image zoom/rotate, audio playback, and HTTP range-streamed video from MongoDB GridFS.
5. **Terminal** — VFS shell (`ls`, `cd`, `pwd`, `mkdir`, `touch`, `cat`, `echo ... > file`, `rm`, `mv`, `cp`, `neofetch`) and live process control (`ps`, `kill <pid>`, `open <file|app>`).
6. **Calculator** — Standard & Scientific modes with safe recursive-descent parser, keyboard bindings, and history.
7. **Task Manager** — Live process monitoring (`PID`, status, memory, uptime) with **End Task**.
8. **Settings** — Theme, accent color, wallpaper, account controls, and live MongoDB/GridFS storage footprint.

---

## Tech Stack
- **Frontend:** React 18, Vite, Tailwind CSS, Zustand, Lucide React, TipTap
- **Backend:** Node.js, Express.js, Mongoose, MongoDB + GridFSBucket, Multer, JWT, bcryptjs

---

## Local Setup

### Prerequisites
- Node.js v18+
- MongoDB running locally (`mongodb://127.0.0.1:27017/webos`) or a MongoDB Atlas URI

### 1. Configure Environment
```bash
cp server/.env.example server/.env
```
Update `MONGO_URI` and `JWT_SECRET` in `server/.env` as needed.

### 2. Install Dependencies
```bash
npm --prefix server install
npm --prefix client install
```

### 3. Run Development Servers
In two terminals:
```bash
# Terminal 1 — Backend API (http://localhost:5000)
npm --prefix server run dev

# Terminal 2 — Frontend Vite Dev Server (http://localhost:5173)
npm --prefix client run dev
```

Open `http://localhost:5173` and click **Continue as Guest (1-Click Demo)** or register a new account.

---

## License
Released under the [MIT License](LICENSE).
