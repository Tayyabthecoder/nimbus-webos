import { FileExplorerApp } from '../../apps/FileExplorer/FileExplorerApp.jsx';
import { SettingsApp } from '../../apps/Settings/SettingsApp.jsx';
import { TaskManagerApp } from '../../apps/TaskManager/TaskManagerApp.jsx';
import { useWindowStore } from '../../store/useWindowStore.js';
import { AppPlaceholder } from './AppPlaceholder.jsx';
import { WindowFrame } from './WindowFrame.jsx';
import { WindowSwitcher } from './WindowSwitcher.jsx';

function renderAppBody(win) {
  switch (win.appId) {
    case 'file-explorer':
      return <FileExplorerApp win={win} />;
    case 'task-manager':
      return <TaskManagerApp win={win} />;
    case 'settings':
      return <SettingsApp win={win} />;
    case 'office-suite':
      return <AppPlaceholder win={win} phaseLabel="Phase 4" />;
    default:
      return <AppPlaceholder win={win} phaseLabel="Phase 3" />;
  }
}

export function WindowManager() {
  const windows = useWindowStore((s) => s.windows);

  return (
    <>
      {windows.map((win) => (
        <WindowFrame key={win.id} win={win}>
          {renderAppBody(win)}
        </WindowFrame>
      ))}
      <WindowSwitcher />
    </>
  );
}
