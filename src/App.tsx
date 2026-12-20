import React, { Component, Suspense, lazy, useEffect, useState } from 'react';
import { useOfficeStore } from './store/officeStore';
import { autonomousEngine } from './engine/AutonomousEngine';
import { opsSocket } from './services/opsSocket';
import { startZaloDailyReportSync } from './services/zaloReportSync';
import { startCloudBusinessSync } from './services/cloudSync';
import { AuthUser, fetchAuthStatus } from './services/authService';
import { autoConnectAIBrain } from './engine/LLMClient';
import { OfficeScene } from './components/OfficeScene';
import { OfficeHUD } from './components/OfficeHUD';
import { AgentDrawer } from './components/AgentDrawer';
import { LiveChatPanel } from './components/LiveChatPanel';
import { AuthLoginModal } from './components/AuthLoginModal';
import { CinematicCameraBar } from './components/CinematicCameraBar';
import { LiveVoiceSubtitleBar } from './components/LiveVoiceSubtitleBar';
import { AIBrainHUD } from './components/AIBrainHUD';

const BusinessOSModal = lazy(() =>
  import('./components/BusinessOSModal').then((m) => ({ default: m.BusinessOSModal }))
);
const DailyReportModal = lazy(() =>
  import('./components/DailyReportModal').then((m) => ({ default: m.DailyReportModal }))
);
const ApprovalsModal = lazy(() =>
  import('./components/ApprovalsModal').then((m) => ({ default: m.ApprovalsModal }))
);
const KanbanModal = lazy(() =>
  import('./components/KanbanModal').then((m) => ({ default: m.KanbanModal }))
);
const TelemetryPanel = lazy(() =>
  import('./components/TelemetryPanel').then((m) => ({ default: m.TelemetryPanel }))
);
const CommandPalette = lazy(() =>
  import('./components/CommandPalette').then((m) => ({ default: m.CommandPalette }))
);
const PublicShopPage = lazy(() =>
  import('./components/PublicShopPage').then((m) => ({ default: m.PublicShopPage }))
);
const MobileExecutiveApp = lazy(() =>
  import('./components/MobileExecutiveApp').then((m) => ({ default: m.MobileExecutiveApp }))
);
const OnboardingWizardModal = lazy(() =>
  import('./components/OnboardingWizardModal').then((m) => ({ default: m.OnboardingWizardModal }))
);

class AppErrorBoundary extends Component<
  { children: React.ReactNode },
  { hasError: boolean; errorMsg: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMsg: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, errorMsg: error?.message || 'Lỗi hiển thị không xác định' };
  }

  componentDidCatch(error: Error) {
    console.error('[CLAW3D ErrorBoundary]', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-screen h-screen bg-[#0B1120] text-white flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-slate-900/90 border border-rose-500/40 p-6 space-y-4 text-center shadow-2xl">
            <div className="text-2xl">🛡️</div>
            <h2 className="text-base font-black text-rose-300">
              CLAW3D CORP HQ vừa phát hiện lỗi hiển thị
            </h2>
            <p className="text-xs text-slate-300 font-mono bg-slate-950/80 p-3 rounded-xl break-words">
              {this.state.errorMsg}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-black transition"
            >
              🔄 Tải lại Văn phòng 3D
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function App() {
  const pathname = typeof window !== 'undefined' ? window.location.pathname.replace(/\/+$/, '') : '';
  const searchParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const isPublicShop =
    pathname === '/shop' || pathname === '/track' || pathname.startsWith('/track/') || searchParams?.get('shop') === '1';
  const defaultMobile =
    pathname === '/mobile' ||
    searchParams?.get('mobile') === '1' ||
    (typeof window !== 'undefined' && window.innerWidth < 768);

  const [mobileMode, setMobileMode] = useState<boolean>(defaultMobile);
  const [authGateEnabled, setAuthGateEnabled] = useState(false);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [showManualLogin, setShowManualLogin] = useState(false);

  const connect = useOfficeStore((s) => s.connect);
  const showBusinessOS = useOfficeStore((s) => s.showBusinessOS);
  const showDailyReport = useOfficeStore((s) => s.showDailyReport);
  const showApprovals = useOfficeStore((s) => s.showApprovals);
  const showKanban = useOfficeStore((s) => s.showKanban);
  const showTelemetry = useOfficeStore((s) => s.showTelemetry);

  // Register lightweight PWA service worker once
  useEffect(() => {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  // Check RBAC Auth Gate state on boot (never blocks public /shop)
  useEffect(() => {
    if (isPublicShop) return;
    void fetchAuthStatus().then((st) => {
      if (st.ok) {
        setAuthGateEnabled(st.authGateEnabled);
        setCurrentUser(st.user);
      }
    });
  }, [isPublicShop]);

  useEffect(() => {
    if (isPublicShop) return;
    if (!mobileMode) {
      connect();
      autonomousEngine.start();
    }
    opsSocket.connect();
    void autoConnectAIBrain();
    const stopZaloSync = startZaloDailyReportSync();
    const stopCloudSync = startCloudBusinessSync();
    return () => {
      if (!mobileMode) autonomousEngine.stop();
      opsSocket.disconnect();
      stopZaloSync();
      stopCloudSync();
    };
  }, [connect, isPublicShop, mobileMode]);

  if (isPublicShop) {
    return (
      <AppErrorBoundary>
        <Suspense
          fallback={
            <div className="w-screen h-screen bg-[#070C18] text-cyan-300 flex items-center justify-center text-sm font-bold">
              Đang mở cửa hàng CLAW3D Store...
            </div>
          }
        >
          <PublicShopPage />
        </Suspense>
      </AppErrorBoundary>
    );
  }

  const mustLogin = authGateEnabled && !currentUser;

  if (mobileMode) {
    return (
      <AppErrorBoundary>
        <Suspense
          fallback={
            <div className="w-screen h-screen bg-[#070C18] text-cyan-300 flex items-center justify-center text-sm font-bold">
              Đang mở CLAW3D Mobile Executive OS...
            </div>
          }
        >
          <MobileExecutiveApp
            currentUser={currentUser}
            onSwitchTo3D={() => setMobileMode(false)}
            onLogout={() => setCurrentUser(null)}
            onOpenLogin={() => setShowManualLogin(true)}
          />
          {(mustLogin || showManualLogin) && (
            <AuthLoginModal
              canDismiss={!mustLogin}
              onClose={() => setShowManualLogin(false)}
              onSuccess={(u) => {
                setCurrentUser(u);
                setShowManualLogin(false);
              }}
            />
          )}
        </Suspense>
      </AppErrorBoundary>
    );
  }

  return (
    <AppErrorBoundary>
      <main className="relative w-screen h-screen bg-slate-950 overflow-hidden">
        <OfficeScene />
        <OfficeHUD />
        <LiveChatPanel />
        <AgentDrawer />
        <AIBrainHUD />
        <LiveVoiceSubtitleBar />
        <CinematicCameraBar />
        <Suspense fallback={null}>
          {showBusinessOS && <BusinessOSModal />}
          {showDailyReport && <DailyReportModal />}
          {showApprovals && <ApprovalsModal />}
          {showKanban && <KanbanModal />}
          {showTelemetry && <TelemetryPanel />}
          <CommandPalette />
          <OnboardingWizardModal />
        </Suspense>
        {(mustLogin || showManualLogin) && (
          <AuthLoginModal
            canDismiss={!mustLogin}
            onClose={() => setShowManualLogin(false)}
            onSuccess={(u) => {
              setCurrentUser(u);
              setShowManualLogin(false);
            }}
          />
        )}
      </main>
    </AppErrorBoundary>
  );
}

export default App;
