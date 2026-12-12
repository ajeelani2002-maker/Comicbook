import { useState } from 'react';
import { LandingAuthView } from './components/LandingAuthView';
import { VaultDashboard } from './components/VaultDashboard';
import type { AuthSession, UserProfile, VaultStats } from './types';

const EMPTY_STATS: VaultStats = {
  comicCount: 0,
  totalPages: 0,
  totalBytes: 0,
};

export default function App() {
  // Auth session token is stored strictly in React memory (never localStorage/sessionStorage)
  const [session, setSession] = useState<AuthSession | null>(null);
  const [initialStats, setInitialStats] = useState<VaultStats>(EMPTY_STATS);

  if (!session) {
    return (
      <LandingAuthView
        onAuthenticated={(newSession, stats) => {
          setInitialStats(stats);
          setSession(newSession);
        }}
      />
    );
  }

  return (
    <VaultDashboard
      token={session.token}
      user={session.user}
      initialStats={initialStats}
      onTokenRotated={(newToken: string, updatedUser: UserProfile) => {
        setSession({ token: newToken, user: updatedUser });
      }}
      onSignedOut={() => {
        setSession(null);
        setInitialStats(EMPTY_STATS);
      }}
    />
  );
}
