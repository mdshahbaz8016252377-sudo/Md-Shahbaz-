import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

interface ErrorBoundaryProps {
  children: ReactNode;
  fallbackTitle?: string;
  fallbackMessage?: string;
  resetKey?: string | number;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || "Unexpected rendering error.",
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("ErrorBoundary caught an error:", error, info.componentStack);
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMessage: "" });
    }
  }

  private handleRetry = () => {
    this.setState({ hasError: false, errorMessage: "" });
    this.props.onReset?.();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[360px] w-full flex-col items-center justify-center rounded-xl border border-rose-500/30 bg-[#0C0E18] p-8 text-center text-[#F4F6FB]">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-rose-500/40 bg-rose-500/15 text-rose-300">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h2 className="font-display mt-4 text-lg font-bold">
            {this.props.fallbackTitle || "Unable to display this view"}
          </h2>
          <p className="mt-2 max-w-md text-xs leading-relaxed text-[#98A0B8]">
            {this.props.fallbackMessage ||
              "A temporary error interrupted rendering. Click retry to reload this preview safely."}
          </p>
          {this.state.errorMessage && (
            <p className="mt-2 max-w-md break-words rounded-lg border border-white/10 bg-[#05050A] px-3 py-1.5 font-mono text-[11px] text-rose-200/90">
              {this.state.errorMessage}
            </p>
          )}
          <button
            type="button"
            onClick={this.handleRetry}
            className="mt-5 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#05050A] hover:opacity-90"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
