import {
  Activity,
  AppWindow,
  Calculator,
  FileSpreadsheet,
  FileText,
  Film,
  FolderOpen,
  Settings,
  Terminal,
} from 'lucide-react';

const ICON_MAP = {
  FolderOpen,
  FileText,
  FileSpreadsheet,
  Film,
  Terminal,
  Calculator,
  Activity,
  Settings,
};

export function AppIcon({ name, className = 'w-6 h-6', color }) {
  const IconComponent = ICON_MAP[name] || AppWindow;
  return <IconComponent className={className} style={color ? { color } : undefined} />;
}
