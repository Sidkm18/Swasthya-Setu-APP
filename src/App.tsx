import { useEffect, useState } from 'react';
import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { getGetUserProfileQueryKey, getListChildrenQueryKey, useGetUserProfile, useListChildren } from "@workspace/api-client-react";

import { Layout } from "@/components/Layout";
import Home from "@/pages/Home";
import Schedule from "@/pages/Schedule";
import Centers from "@/pages/Centers";
import Assistant from "@/pages/Assistant";
import Emergency from "@/pages/Emergency";
import Children from "@/pages/Children";
import Settings from "@/pages/Settings";
import Guidance from "@/pages/Guidance";
import ABHA from "@/pages/ABHA";
import Onboarding from "@/pages/Onboarding";
import IntegrityDashboard from "@/pages/IntegrityDashboard";
import PinStatus from "@/pages/PinStatus";
import NotFound from "@/pages/not-found";
import {
  initializeVoiceInteractionTracking,
  stopSpeechPlayback,
  stopSpeechRecognition,
} from "@/lib/voice";

const ONBOARDING_KEY = 'swasthya-setu-onboarded-v5';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      staleTime: 5 * 60 * 1000,
      retry: 1,
    },
  },
});

const pageNames: Record<string, string> = {
  '/': 'Family dashboard', '/schedule': 'Appointment schedule', '/centers': 'Find a centre',
  '/assistant': 'Assistant', '/children': 'Family profiles', '/settings': 'Settings',
  '/emergency': 'Emergency information', '/abha': 'Health records', '/guidance': 'Family guide',
  '/integrity': 'Vaccine transport simulator', '/pin-status': 'Local availability',
};

function PageTitle({ onboarding }: { onboarding: boolean }) {
  const [path] = useLocation();
  useEffect(() => {
    const label = onboarding && path !== '/integrity'
      ? 'Family booking demo'
      : pageNames[path] ?? 'Page not found';
    document.title = label + ' | Swasthya Setu';
  }, [path, onboarding]);
  return null;
}

function VoiceRouteGuard() {
  const [location] = useLocation();

  useEffect(() => {
    stopSpeechPlayback();
    stopSpeechRecognition();
  }, [location]);

  return null;
}

function Router() {
  return (
    <Layout>
      <VoiceRouteGuard />
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/schedule" component={Schedule} />
        <Route path="/centers" component={Centers} />
        <Route path="/assistant" component={Assistant} />
        <Route path="/emergency" component={Emergency} />
        <Route path="/children" component={Children} />
        <Route path="/settings" component={Settings} />
        <Route path="/abha" component={ABHA} />
        <Route path="/guidance" component={Guidance} />
        <Route path="/integrity" component={IntegrityDashboard} />
        <Route path="/pin-status" component={PinStatus} />
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function AppContent() {
  const [authReady, setAuthReady] = useState(false);
  const [authFailed, setAuthFailed] = useState(false);
  const [authStatus, setAuthStatus] = useState<number | null>(null);
  const [authAttempt, setAuthAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    void fetch("/api/auth/demo-session", {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
    })
      .then((response) => {
        if (!response.ok) { setAuthStatus(response.status); throw new Error(`Session bootstrap failed with ${response.status}`); }
        if (!cancelled) setAuthReady(true);
      })
      .catch(() => {
        if (!cancelled) setAuthFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [authAttempt]);
  const [forceOnboarding, setForceOnboarding] = useState(() => {
    try { return !localStorage.getItem(ONBOARDING_KEY); } catch { return false; }
  });
  const [dismissOnboarding, setDismissOnboarding] = useState(false);
  const { data: profile, isLoading: profileLoading } = useGetUserProfile({ query: { queryKey: getGetUserProfileQueryKey(), enabled: authReady } });
  const { data: children, isLoading: childrenLoading } = useListChildren({ query: { queryKey: getListChildrenQueryKey(), enabled: authReady } });

  const normalizedName = profile?.name?.trim().toLowerCase() ?? '';
  const hasPlaceholderProfile = normalizedName === 'parent' && (children?.length ?? 0) <= 1;
  const hasLoadedSetupData = !profileLoading && !childrenLoading;
  const needsSetup = hasLoadedSetupData
    ? !profile?.name?.trim() || !children?.length || hasPlaceholderProfile
    : false;
  const showOnboarding = !dismissOnboarding && (forceOnboarding || needsSetup);

  useEffect(() => {
    stopSpeechPlayback();
    stopSpeechRecognition();
  }, [showOnboarding]);

  const handleOnboardingComplete = () => {
    try { localStorage.setItem(ONBOARDING_KEY, '1'); } catch {}
    setForceOnboarding(false);
    setDismissOnboarding(true);
  };

  if (authFailed && !authReady) {
    return (
      <div className="h-screen w-full bg-gray-50 flex items-center justify-center p-6">
        <div className="max-w-sm text-center">
          <p className="font-semibold text-gray-900">{authStatus === 403 ? 'Demo mode is disabled.' : 'A secure session could not be started.'}</p>
          <p className="mt-2 text-sm text-gray-600">{authStatus === 403 ? 'Set DEMO_MODE=true for local demo sessions.' : 'Check the connection and try again.'}</p>
          <button
            type="button"
            className="mt-5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white"
            onClick={() => {
              setAuthFailed(false);
              setAuthAttempt((attempt) => attempt + 1);
            }}
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (!authReady || (!forceOnboarding && !hasLoadedSetupData)) {
    return (
      <div className="h-screen w-full bg-gray-50 flex items-center justify-center">
        <div className="w-12 h-12 rounded-full border-4 border-gray-200 border-t-primary animate-spin" />
      </div>
    );
  }

  return (
    <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
      <PageTitle onboarding={showOnboarding} />
      {showOnboarding ? (
        <Switch>
          <Route path="/integrity"><div className="integrity-preview"><IntegrityDashboard /></div></Route>
          <Route><Onboarding onComplete={handleOnboardingComplete} /></Route>
        </Switch>
      ) : (
        <Router />
      )}
    </WouterRouter>
  );
}

function App() {
  useEffect(() => {
    initializeVoiceInteractionTracking();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AppContent />
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
