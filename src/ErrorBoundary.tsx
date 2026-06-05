import { Component, type ErrorInfo, type ReactNode } from 'react'

type ErrorBoundaryProps = {
  children: ReactNode
}

type ErrorBoundaryState = {
  error?: Error
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {}

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application boundary caught an error', error, info)
  }

  render() {
    if (this.state.error) {
      return (
        <main className="fatal-shell">
          <section>
            <p className="eyebrow">Runtime protection</p>
            <h1>Something went wrong</h1>
            <p>
              The dashboard stopped before it could render safely. Refresh the
              page, then reload a dataset. The rest of the browser session is
              protected from a blank screen.
            </p>
            <button type="button" onClick={() => window.location.reload()}>
              Reload dashboard
            </button>
          </section>
        </main>
      )
    }

    return this.props.children
  }
}
