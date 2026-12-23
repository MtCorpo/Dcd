import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let readable = error.message || 'Wystąpił nieoczekiwany błąd aplikacji.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string; path?: string };
      if (parsed && parsed.error) {
        readable = `Błąd bazy danych (${parsed.operationType || 'operacja'} · ${parsed.path || 'kolekcja'}): ${parsed.error}`;
      }
    } catch {
      // Plain error message
    }
    return { hasError: true, message: readable };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0B0A07] text-[#F5EFE0] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#15120C] border border-[#332C1D] rounded-xl p-8 space-y-5">
            <div className="flex items-center gap-3 text-amber-400">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h2 className="text-xl font-semibold text-[#F5EFE0]">Wystąpił problem z widokiem</h2>
            </div>
            <p className="text-sm text-[#B4AA8C] leading-relaxed break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Odśwież aplikację
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
