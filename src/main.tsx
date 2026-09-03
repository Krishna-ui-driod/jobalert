
import React, { Component, ErrorInfo, ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import App from "./app/App.tsx";
import "./styles/index.css";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

class ErrorBoundary extends Component<Props, State> {
  public state: State = { hasError: false };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught application error:", error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", backgroundColor: "#F4F5F7", fontFamily: "Inter, sans-serif", padding: "20px" }}>
          <div style={{ maxWidth: "460px", width: "100%", backgroundColor: "#ffffff", borderRadius: "16px", padding: "32px", textAlign: "center", boxShadow: "0 4px 20px rgba(0,0,0,0.08)", border: "1px solid #E8EBF0" }}>
            <div style={{ width: "48px", height: "48px", borderRadius: "12px", backgroundColor: "#FFF3E8", color: "#FF7A00", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px auto", fontSize: "24px" }}>
              ⚠️
            </div>
            <h2 style={{ fontSize: "20px", fontWeight: "700", color: "#0F1C30", margin: "0 0 8px 0" }}>Something went wrong</h2>
            <p style={{ fontSize: "14px", color: "#5B6880", margin: "0 0 24px 0", lineHeight: "1.5" }}>
              An unexpected error occurred while loading this page. Click below to refresh.
            </p>
            <button
              onClick={() => window.location.reload()}
              style={{ backgroundColor: "#1A3C6E", color: "#ffffff", border: "none", borderRadius: "10px", padding: "12px 24px", fontSize: "14px", fontWeight: "600", cursor: "pointer", width: "100%" }}
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

createRoot(document.getElementById("root")!).render(
  <ErrorBoundary>
    <HelmetProvider>
      <App />
    </HelmetProvider>
  </ErrorBoundary>
);
  