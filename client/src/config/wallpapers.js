import { mediaApi } from '../api/mediaApi.js';

export const WALLPAPERS = [
  {
    id: 'midnight-aurora',
    name: 'Midnight Aurora',
    style:
      'radial-gradient(circle at 18% 22%, rgba(56, 189, 248, 0.35), transparent 45%), radial-gradient(circle at 82% 28%, rgba(99, 102, 241, 0.32), transparent 48%), radial-gradient(circle at 52% 85%, rgba(16, 185, 129, 0.22), transparent 50%), linear-gradient(135deg, #070b14 0%, #0f172a 55%, #090d16 100%)',
  },
  {
    id: 'ocean-glass',
    name: 'Ocean Glass',
    style:
      'radial-gradient(circle at 75% 20%, rgba(14, 165, 233, 0.38), transparent 46%), radial-gradient(circle at 20% 80%, rgba(37, 99, 235, 0.32), transparent 50%), linear-gradient(145deg, #061320 0%, #0b253c 60%, #091322 100%)',
  },
  {
    id: 'solar-dusk',
    name: 'Solar Dusk',
    style:
      'radial-gradient(circle at 25% 25%, rgba(244, 63, 94, 0.32), transparent 45%), radial-gradient(circle at 80% 70%, rgba(245, 158, 11, 0.28), transparent 50%), linear-gradient(135deg, #130b14 0%, #231426 50%, #100e17 100%)',
  },
  {
    id: 'obsidian-grid',
    name: 'Obsidian Mesh',
    style:
      'radial-gradient(circle at 50% 0%, rgba(148, 163, 184, 0.18), transparent 55%), linear-gradient(180deg, #090d16 0%, #111827 100%)',
  },
  {
    id: 'arctic-frost',
    name: 'Arctic Frost',
    style:
      'radial-gradient(circle at 20% 25%, rgba(56, 189, 248, 0.28), transparent 50%), radial-gradient(circle at 85% 75%, rgba(16, 185, 129, 0.2), transparent 50%), linear-gradient(135deg, #dbeafe 0%, #e2e8f0 55%, #f1f5f9 100%)',
  },
];

export const ACCENT_COLORS = [
  { name: 'Sky', value: '#38BDF8' },
  { name: 'Emerald', value: '#10B981' },
  { name: 'Amber', value: '#F59E0B' },
  { name: 'Rose', value: '#F43F5E' },
  { name: 'Indigo', value: '#6366F1' },
];

export function getWallpaperStyle(wallpaperId) {
  if (typeof wallpaperId === 'string' && wallpaperId.startsWith('gridfs:')) {
    const gridFsId = wallpaperId.slice('gridfs:'.length);
    if (gridFsId) {
      const url = mediaApi.getStreamUrl(gridFsId);
      return `url("${url}") center / cover no-repeat, #070b14`;
    }
  }
  const match = WALLPAPERS.find((w) => w.id === wallpaperId);
  return match ? match.style : WALLPAPERS[0].style;
}
