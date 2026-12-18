import { useEffect } from 'react';
import { Desktop } from './components/desktop/Desktop.jsx';
import { BootScreen } from './components/lockscreen/BootScreen.jsx';
import { LockScreen } from './components/lockscreen/LockScreen.jsx';
import { ToastContainer } from './components/ui/ToastContainer.jsx';
import { useAuthStore } from './store/useAuthStore.js';

export default function App() {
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
