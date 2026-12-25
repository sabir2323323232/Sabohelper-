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
    return { hasError: true, message: error?.message || 'Unexpected application error.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FBF9F4] dark:bg-[#0D1713] p-6">
          <div className="max-w-md w-full rounded-2xl bg-white dark:bg-[#14211C] border border-[#18221E]/10 dark:border-[#E5EEEA]/10 p-6 text-center">
            <h1 className="text-xl font-semibold text-[#18221E] dark:text-[#E5EEEA]">
              Something went wrong
            </h1>
            <p className="text-sm text-[#18221E]/70 dark:text-[#E5EEEA]/70 mt-2">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 px-5 py-2.5 rounded-lg bg-[#0B6B53] text-white dark:bg-[#66DCB6] dark:text-[#0D1713] text-sm font-semibold"
            >
              Reload Sabo Helper
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
