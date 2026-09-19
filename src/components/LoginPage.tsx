import React, { useState } from 'react';
import { 
  Users, 
  BarChart3, 
  Tv, 
  AlertCircle,
  ChevronRight,
  ExternalLink
} from 'lucide-react';
import { signInWithGoogle } from '../lib/authService';

interface LoginPageProps {
  onLoginSuccess?: () => void;
  onDemoLogin?: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isFramed = typeof window !== 'undefined' && window.self !== window.top;

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithGoogle();
    } catch (err: any) {
      // User intentionally closed the popup or cancelled the sign-in prompt - not an application error
      if (err?.code === 'auth/popup-closed-by-user' || err?.code === 'auth/cancelled-popup-request') {
        // Silently reset loading without throwing console.error
        return;
      }

      console.warn('Sign-in notification:', err);

      if (err?.code === 'auth/popup-blocked') {
        setError('The sign-in popup was blocked by your browser. Please allow popups for this site or open in a new tab.');
      } else if (err?.code === 'auth/unauthorized-domain') {
        setError('This domain is not yet authorized in Firebase Console > Authentication > Settings > Authorized domains.');
      } else if (err?.code === 'auth/operation-not-allowed') {
        setError('Google Sign-In is not enabled in the Firebase Console for project radicubsscouting.');
      } else {
        setError(err?.message || 'Failed to sign in with Google. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F6F2] dark:bg-[#121715] flex flex-col justify-between text-[#1F2522] dark:text-[#E7ECE9] transition-colors">
      
      {/* Top Header */}
      <header className="w-full max-w-5xl mx-auto px-6 py-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] p-1 flex items-center justify-center">
            <img 
              src="/Radicubs%20Robotics.png" 
              alt="Radicubs 7503" 
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-[#174A3A] dark:text-[#A8C7B8] uppercase tracking-wider font-mono">
                Radicubs
              </span>
              <span className="font-mono text-xs text-[#68736D] dark:text-[#8B9892]">
                #7503
              </span>
            </div>
            <span className="text-xs text-[#68736D] dark:text-[#8B9892]">
              Scouting & Strategy Console
            </span>
          </div>
        </div>

        <span className="px-2.5 py-1 rounded-md bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] text-[11px] font-mono text-[#68736D] dark:text-[#8B9892]">
          TEAM 7503
        </span>
      </header>

      {/* Center Main Card */}
      <main className="max-w-md w-full mx-auto px-4 py-6">
        <div 
          id="login-card"
          className="rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] p-7 sm:p-8 space-y-6"
        >
          {/* Logo & Headline */}
          <div className="text-center space-y-2">
            <div className="w-12 h-12 mx-auto rounded-xl bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] p-2 flex items-center justify-center">
              <img 
                src="/Radicubs%20Robotics.png" 
                alt="Radicubs Logo" 
                className="w-full h-full object-contain"
              />
            </div>
            <h1 className="text-xl font-semibold text-[#1F2522] dark:text-[#E7ECE9] tracking-tight">
              Sign In to Radicubs
            </h1>
            <p className="text-xs text-[#68736D] dark:text-[#8B9892] max-w-xs mx-auto">
              Sign in with your Google account to access your match scouting and team strategy dashboard.
            </p>
          </div>

          {/* Error Message if any */}
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-800 dark:text-rose-300 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {/* Google Sign-in Button */}
          <button
            id="google-signin-btn"
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="w-full flex items-center justify-center gap-3 py-2.5 px-4 rounded-lg bg-white dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] hover:bg-[#F2F1EC] dark:hover:bg-[#252C29] text-[#1F2522] dark:text-[#E7ECE9] font-medium text-xs transition-colors disabled:opacity-60 cursor-pointer group"
          >
            {loading ? (
              <div className="flex items-center gap-2">
                <div className="w-3.5 h-3.5 border-2 border-[#174A3A] border-t-transparent rounded-full animate-spin" />
                <span>Connecting...</span>
              </div>
            ) : (
              <>
                <div className="w-4 h-4 flex items-center justify-center shrink-0">
                  <svg className="w-4 h-4" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                    />
                  </svg>
                </div>
                <span>Sign in with Google</span>
                <ChevronRight className="w-3.5 h-3.5 ml-auto text-[#68736D]" />
              </>
            )}
          </button>

          {/* If inside iframe and user has popup or cookie restrictions */}
          {isFramed && (
            <div className="text-center pt-0.5">
              <a
                href={typeof window !== 'undefined' ? window.location.href : '#'}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[11px] text-[#174A3A] dark:text-[#A8C7B8] hover:underline font-medium"
              >
                <span>Trouble signing in inside preview? Open in new tab</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}

          {/* Station Missions */}
          <div className="pt-3 border-t border-[#E3E4DF] dark:border-[#29312E] space-y-2">
            <span className="text-[11px] font-mono text-[#68736D] uppercase tracking-wider block">
              Workstation Access
            </span>
            <div className="grid grid-cols-1 gap-1.5">
              <div className="flex items-center gap-2.5 p-2.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-xs">
                <div className="p-1.5 rounded-md bg-[#E7F0EA] dark:bg-[#1A2E26] text-[#174A3A] dark:text-[#A8C7B8] shrink-0">
                  <Users className="w-3.5 h-3.5" />
                </div>
                <div className="flex-1 min-w-0">
                  <strong className="text-[#1F2522] dark:text-[#E7ECE9] block font-medium">Scouter</strong>
                  <span className="text-[#68736D] text-[11px] block truncate">
                    Autonomous, teleop and driver ratings
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2.5 p-2.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-xs">
                <div className="p-1.5 rounded-md bg-[#E7F0EA] dark:bg-[#1A2E26] text-[#174A3A] dark:text-[#A8C7B8] shrink-0">
                  <Tv className="w-3.5 h-3.5" />
                </div>
                <div className="flex-1 min-w-0">
                  <strong className="text-[#1F2522] dark:text-[#E7ECE9] block font-medium">Pit Monitor</strong>
                  <span className="text-[#68736D] text-[11px] block truncate">
                    Live match stream & pit standings
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2.5 p-2.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-xs">
                <div className="p-1.5 rounded-md bg-[#E7F0EA] dark:bg-[#1A2E26] text-[#174A3A] dark:text-[#A8C7B8] shrink-0">
                  <BarChart3 className="w-3.5 h-3.5" />
                </div>
                <div className="flex-1 min-w-0">
                  <strong className="text-[#1F2522] dark:text-[#E7ECE9] block font-medium">Strategy & Picklists</strong>
                  <span className="text-[#68736D] text-[11px] block truncate">
                    Team calculations, alliance draft board, CSV export
                  </span>
                </div>
              </div>
            </div>
          </div>

        </div>
      </main>

      {/* Footer */}
      <footer className="w-full text-center py-6 text-xs text-[#68736D] font-mono">
        Team 7503 Radicubs
      </footer>
    </div>
  );
};
