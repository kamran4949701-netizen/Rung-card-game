import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught UI error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0D1311] text-[#F4F1EA] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#151E1B] border border-[#2A3B34] rounded-xl p-8 space-y-4">
            <h1 className="text-2xl font-display font-semibold text-[#FAF8F2]">
              Something went wrong
            </h1>
            <p className="text-sm text-[#B8C2BD] leading-relaxed">
              The application encountered an error while syncing your session. Reload to reconnect cleanly.
            </p>
            <div className="bg-[#0D1311] border border-[#24322C] rounded-lg p-3 text-xs font-mono-num text-[#E5B756] break-words max-h-36 overflow-auto">
              {this.state.message}
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-lg bg-[#D4A338] text-[#0D1311] text-sm font-semibold hover:bg-[#E0B148] transition-colors whitespace-nowrap"
            >
              Reload Table
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
