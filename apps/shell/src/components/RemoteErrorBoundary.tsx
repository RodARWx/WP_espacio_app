import { Component, type ErrorInfo, type ReactNode } from "react";
import { ESPACIO_THEME_TOKENS } from "@espacio/ui";

interface RemoteErrorBoundaryProps {
  remoteName: string;
  children: ReactNode;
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

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Sentry instrumentation hooks in here in production.
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          style={{
            padding: "1.25rem",
            borderRadius: "0.75rem",
            border: `1px solid ${ESPACIO_THEME_TOKENS.warning}`,
            backgroundColor: ESPACIO_THEME_TOKENS.warningSurface,
            color: ESPACIO_THEME_TOKENS.text,
          }}
        >
          <h3>Remote unavailable: {this.props.remoteName}</h3>
          <p>{this.state.message}</p>
        </div>
      );
    }

    return this.props.children;
  }
}
