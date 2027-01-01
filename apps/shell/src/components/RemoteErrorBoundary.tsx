import { Component, type ErrorInfo, type ReactNode } from "react";
import { ESPACIO_THEME_TOKENS } from "@espacio/ui";
import { captureRemoteError } from "../observability/sentry";

interface RemoteErrorBoundaryProps {
  remoteName: string;
  children: ReactNode;
  fallback?: ReactNode;
  onRetry?: () => void;
}

interface RemoteErrorBoundaryState {
  hasError: boolean;
  message: string;
}

/**
 * Isolates federated remote load or render failures so the host shell stays operational.
 */
export class RemoteErrorBoundary extends Component<
  RemoteErrorBoundaryProps,
  RemoteErrorBoundaryState
> {
  state: RemoteErrorBoundaryState = {
    hasError: false,
    message: "",
  };

  static getDerivedStateFromError(error: Error): RemoteErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || "Failed to load remote module.",
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    captureRemoteError(error, info, this.props.remoteName);
  }

  private handleRetry = () => {
    this.setState({ hasError: false, message: "" });
    this.props.onRetry?.();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ display: "grid", gap: "1rem" }}>
          <div
            role="alert"
            data-testid="remote-error-alert"
            style={{
              padding: "1.25rem",
              borderRadius: "0.75rem",
              border: `1px solid ${ESPACIO_THEME_TOKENS.warning}`,
              backgroundColor: ESPACIO_THEME_TOKENS.warningSurface,
              color: ESPACIO_THEME_TOKENS.text,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "0.75rem",
              }}
            >
              <div>
                <h3 style={{ margin: "0 0 0.25rem 0" }}>
                  Remote unavailable: {this.props.remoteName}
                </h3>
                <p style={{ margin: 0 }}>{this.state.message}</p>
              </div>
              <button
                type="button"
                data-testid="remote-retry-button"
                onClick={this.handleRetry}
                style={{
                  backgroundColor: ESPACIO_THEME_TOKENS.primary,
                  color: ESPACIO_THEME_TOKENS.surface,
                  border: "none",
                  borderRadius: "0.45rem",
                  padding: "0.45rem 0.85rem",
                  cursor: "pointer",
                  fontWeight: 600,
                  fontSize: "0.85rem",
                }}
              >
                Retry remote
              </button>
            </div>
          </div>
          {this.props.fallback && (
            <div data-testid="remote-fallback-content">{this.props.fallback}</div>
          )}
        </div>
      );
    }

    return this.props.children;
  }
}
