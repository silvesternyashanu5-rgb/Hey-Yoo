import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F9F7F1] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-3xl bg-white border border-[#E5E0D5] p-8 shadow-sm text-center">
            <h2 className="font-display text-2xl font-bold text-[#17211E]">
              Something went wrong
            </h2>
            <p className="mt-3 text-sm text-[#5A6560] break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 w-full min-h-[44px] rounded-2xl hey-gradient text-white font-semibold text-sm px-6 py-3 transition-opacity hover:opacity-95"
            >
              Reload Hey Yoo
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
