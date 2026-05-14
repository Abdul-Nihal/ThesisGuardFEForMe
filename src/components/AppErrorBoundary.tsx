import { Component, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

/** Catches render errors so the app never stays blank (e.g. in Cursor browser). */
export class AppErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("AppErrorBoundary:", error, errorInfo);
  }

  render() {
    if (this.state.hasError && this.state.error) {
      const e = this.state.error;
      const isDev = import.meta.env.DEV;
      return (
        <div
          style={{
            minHeight: "100vh",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: 24,
            fontFamily: "system-ui, sans-serif",
            background: "#fafafa",
            color: "#111",
          }}
        >
          <h1 style={{ fontSize: "1.25rem", marginBottom: 8 }}>
            Something went wrong
          </h1>
          <p style={{ marginBottom: 16, maxWidth: 480, textAlign: "center" }}>
            The app could not load. Make sure the dev server is running: run{" "}
            <code style={{ background: "#eee", padding: "2px 6px" }}>
              npm run dev
            </code>{" "}
            in the UAEU_Document_Validation folder, then open{" "}
            <strong>http://localhost:8080</strong> in your browser.
          </p>
          {isDev && (
            <pre
              style={{
                background: "#1e1e1e",
                color: "#eee",
                padding: 16,
                borderRadius: 8,
                maxWidth: "100%",
                overflow: "auto",
                fontSize: 12,
                textAlign: "left",
              }}
            >
              {e.message}
              {"\n\n"}
              {e.stack}
            </pre>
          )}
        </div>
      );
    }
    return this.props.children;
  }
}
