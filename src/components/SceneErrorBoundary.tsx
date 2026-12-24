import { Component, type ErrorInfo, type ReactNode } from 'react';

interface SceneErrorBoundaryProps {
  children: ReactNode;
  resetKey?: string;
}

interface SceneErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class SceneErrorBoundary extends Component<SceneErrorBoundaryProps, SceneErrorBoundaryState> {
  constructor(props: SceneErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): SceneErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred while rendering the 3D view.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[SceneErrorBoundary] Caught 3D render error:', error, info);
  }

  componentDidUpdate(prevProps: SceneErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, message: '' });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full flex items-center justify-center bg-[#E9ECEF] p-6 text-center">
          <div className="max-w-sm space-y-3 bg-white border border-[#DCE1E8] rounded-xl px-6 py-5 shadow-xs">
            <p className="text-sm font-semibold text-[#14181F]">3D view encountered an error</p>
            <p className="text-xs text-[#5A6475]">{this.state.message}</p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="px-3.5 py-1.5 text-xs font-medium rounded-lg bg-[#1D4ED8] text-white hover:bg-[#1E40AF] transition-colors cursor-pointer"
            >
              Reload 3D View
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
