import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("AeroX ErrorBoundary:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh flex items-center justify-center bg-[#0B0D11] text-slate-100 p-6">
          <div className="max-w-md w-full rounded-2xl border border-slate-800 bg-[#12151C] p-6 text-center space-y-4">
            <h1 className="font-display text-xl font-semibold">
              Xatolik yuz berdi
            </h1>
            <p className="text-sm text-slate-400">
              Ilovani qayta yuklab ko'ring. Muammo davom etsa, akkauntdan chiqib
              qayta kiring.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center h-10 px-5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold cursor-pointer"
            >
              Qayta yuklash
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
