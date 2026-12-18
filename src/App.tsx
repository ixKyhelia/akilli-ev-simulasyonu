import { useEffect } from 'react';
import { useVillaStore } from './store/useVillaStore';
import { LoginScreen } from './components/LoginScreen';
import { TopBar } from './components/TopBar';
import { ControlSidebar } from './components/ControlSidebar';
import { CctvOverlay } from './components/CctvOverlay';
import { VillaScene } from './three/VillaScene';

export function App() {
  const isAuthenticated = useVillaStore((s) => s.isAuthenticated);
  const initFirebaseSync = useVillaStore((s) => s.initFirebaseSync);

  useEffect(() => {
    if (!isAuthenticated) return;
    const unsubscribe = initFirebaseSync();
    return () => {
      unsubscribe();
    };
  }, [isAuthenticated, initFirebaseSync]);

  if (!isAuthenticated) {
    return <LoginScreen />;
  }

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-slate-950">
      <VillaScene />
      <TopBar />
      <CctvOverlay />
      <ControlSidebar />
    </main>
  );
}

export default App;
