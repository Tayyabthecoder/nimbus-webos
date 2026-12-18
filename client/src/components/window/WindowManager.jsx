import { CalculatorApp } from '../../apps/Calculator/CalculatorApp.jsx';
import { FileExplorerApp } from '../../apps/FileExplorer/FileExplorerApp.jsx';
import { MediaViewerApp } from '../../apps/MediaViewer/MediaViewerApp.jsx';
import { NotepadApp } from '../../apps/Notepad/NotepadApp.jsx';
import { OfficeSuiteApp } from '../../apps/OfficeSuite/OfficeSuiteApp.jsx';
import { SettingsApp } from '../../apps/Settings/SettingsApp.jsx';
import { TaskManagerApp } from '../../apps/TaskManager/TaskManagerApp.jsx';
import { TerminalApp } from '../../apps/Terminal/TerminalApp.jsx';
import { useWindowStore } from '../../store/useWindowStore.js';
import { AppPlaceholder } from './AppPlaceholder.jsx';
import { WindowFrame } from './WindowFrame.jsx';
import { WindowSwitcher } from './WindowSwitcher.jsx';

function renderAppBody(win) {
  switch (win.appId) {
    case 'file-explorer':
      return <FileExplorerApp win={win} />;
    case 'notepad':
      return <NotepadApp win={win} />;
    case 'office-suite':
      return <OfficeSuiteApp win={win} />;
    case 'media-viewer':
      return <MediaViewerApp win={win} />;
    case 'terminal':
      return <TerminalApp win={win} />;
    case 'calculator':
      return <CalculatorApp win={win} />;
    case 'task-manager':
      return <TaskManagerApp win={win} />;
    case 'settings':
      return <SettingsApp win={win} />;
    default:
      return <AppPlaceholder win={win} phaseLabel="Future" />;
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
