import { useEffect } from 'react';
import { Desktop } from './components/desktop/Desktop.jsx';
import { BootScreen } from './components/lockscreen/BootScreen.jsx';
import { LockScreen } from './components/lockscreen/LockScreen.jsx';
import { PublicSharePage } from './components/share/PublicSharePage.jsx';
import { ToastContainer } from './components/ui/ToastContainer.jsx';
import { useAuthStore } from './store/useAuthStore.js';

function DesktopShell() {
  const isBooting = useAuthStore((s) => s.isBooting);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isLocked = useAuthStore((s) => s.isLocked);
  const restoreSession = useAuthStore((s) => s.restoreSession);

  useEffect(() => {
    restoreSession();
  }, [restoreSession]);

  return (
    <>
      {isBooting ? (
        <BootScreen />
      ) : !isAuthenticated || isLocked ? (
        <LockScreen />
      ) : (
        <Desktop />
      )}
      <ToastContainer />
    </>
  );
}

export default function App() {
  const shareMatch = window.location.pathname.match(/^\/share\/([A-Za-z0-9_-]+)/);
  if (shareMatch) {
    return <PublicSharePage token={shareMatch[1]} />;
  }
  return <DesktopShell />;
}
