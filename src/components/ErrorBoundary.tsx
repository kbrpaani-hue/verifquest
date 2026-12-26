import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

/**
 * Catches unexpected render errors so a bug on one screen never leaves a blank page.
 * Progress lives in localStorage / data/progress.json, so a reload is always safe.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[VerifQuest] Render error:', error, info.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div className="error-screen" role="alert">
        <div className="error-panel">
          <span className="error-kicker">
            <AlertTriangle size={15} aria-hidden="true" /> BENCH FAULT
          </span>
          <h1>Something glitched on the bench.</h1>
          <p>
            Your progress is saved. Reload the app to get back to work — if this keeps happening, the
            message below is the clue to what went wrong.
          </p>
          <pre className="error-detail">{error.message || String(error)}</pre>
          <div className="error-actions">
            <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
              <RotateCcw size={16} aria-hidden="true" /> Reload app
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                window.location.hash = '#/';
                window.location.reload();
              }}
            >
              Back to dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }
}
