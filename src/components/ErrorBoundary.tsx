import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Trash2 } from 'lucide-react';
import { CLIENT_MATCH13_KEY_STORAGE } from '../lib/match13Api';

export interface ErrorBoundaryProps {
  children: ReactNode;
}

export interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null
    };
  }

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error, errorInfo: null };
  }

  public override componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('Uncaught React Error caught by ErrorBoundary:', error, errorInfo);
    this.setState({ errorInfo });
  }

  private handleReload = (): void => {
    window.location.reload();
  };

  private handleResetKeys = (): void => {
    try {
      localStorage.removeItem(CLIENT_MATCH13_KEY_STORAGE);
      localStorage.removeItem('radicubs_client_tba_key');
      sessionStorage.clear();
      window.location.reload();
    } catch {
      window.location.reload();
    }
  };

  private handleTryAgain = (): void => {
    this.setState({ hasError: false, error: null, errorInfo: null });
  };

  public override render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F6F2] dark:bg-[#121615] text-[#1F2522] dark:text-[#E7ECE9] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white dark:bg-[#181D1B] border border-amber-300 dark:border-amber-800/80 rounded-2xl p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#1F2522] dark:text-[#E7ECE9]">
                  Application Encountered an Error
                </h2>
                <p className="text-xs text-[#68736D] dark:text-[#8B9892]">
                  The page recovered safely from an unexpected UI error.
                </p>
              </div>
            </div>

            {this.state.error && (
              <div className="p-3 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] font-mono text-[11px] text-rose-600 dark:text-rose-400 overflow-x-auto max-h-32">
                {this.state.error.toString()}
              </div>
            )}

            <div className="pt-2 flex flex-col gap-2">
              <button
                type="button"
                onClick={this.handleTryAgain}
                className="w-full py-2 px-4 rounded-lg bg-[#174A3A] hover:bg-[#133E31] text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Try Resuming View</span>
              </button>

              <button
                type="button"
                onClick={this.handleReload}
                className="w-full py-2 px-4 rounded-lg border border-[#E3E4DF] dark:border-[#29312E] bg-[#F7F6F2] dark:bg-[#1E2422] hover:bg-[#EBEAE5] text-xs font-medium text-[#1F2522] dark:text-[#E7ECE9] flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reload Application</span>
              </button>

              <button
                type="button"
                onClick={this.handleResetKeys}
                className="w-full py-2 px-4 rounded-lg border border-rose-200 dark:border-rose-900/40 bg-rose-50/50 dark:bg-rose-950/20 hover:bg-rose-100/50 text-xs font-medium text-rose-700 dark:text-rose-400 flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Reset Custom API Keys & Reload</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
