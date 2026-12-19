import React from "react";
import { Button } from "@/components/ui/button";

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: any) {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="container mx-auto px-4 py-8 text-center">
          <h2 className="text-2xl font-bold">Something went wrong.</h2>
          <p className="mt-2 text-muted-foreground">
            There was an error loading this collection.
          </p>
          <Button
            onClick={() => {
              this.setState({ hasError: false });
              window.location.href = "/collections";
            }}
            className="mt-4"
          >
            Return to Collections
          </Button>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
