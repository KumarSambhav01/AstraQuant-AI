"use client";

import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RotateCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface SectionBoundaryProps {
  children: ReactNode;
  /** Names the part that failed, e.g. "Allocation chart". */
  label?: string;
}

interface SectionBoundaryState {
  error: Error | null;
}

/**
 * Error boundary for one card or section: if it crashes while rendering, only
 * that part shows "Try again" and the rest of the page keeps working.
 */
export class SectionBoundary extends Component<SectionBoundaryProps, SectionBoundaryState> {
  state: SectionBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): SectionBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(`${this.props.label ?? "Section"} crashed`, error, info.componentStack);
  }

  private reset = () => this.setState({ error: null });

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <Card role="alert">
        <CardContent className="flex flex-col items-center gap-3 py-8 text-center">
          <AlertTriangle className="size-5 text-destructive" aria-hidden />
          <p className="text-sm text-muted-foreground">
            {this.props.label ? `${this.props.label} couldn't be shown.` : "This section couldn't be shown."}
          </p>
          <Button variant="outline" size="sm" onClick={this.reset}>
            <RotateCw />
            Try again
          </Button>
        </CardContent>
      </Card>
    );
  }
}
