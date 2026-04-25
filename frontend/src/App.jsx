import { useState } from 'react'
import './App.css'

const API_BASE_URL = ''

function App() {
  const [response, setResponse] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const generateCorrelationId = () => {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
  }

  const callHello = async () => {
    setLoading(true)
    setError(null)
    setResponse(null)

    const correlationId = generateCorrelationId()

    try {
      console.log(`[${new Date().toISOString()}] Calling /api/hello`, { correlationId })

      const res = await fetch(`${API_BASE_URL}/api/hello`, {
        headers: {
          'X-Correlation-Id': correlationId,
          'Content-Type': 'application/json'
        }
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || `HTTP error! status: ${res.status}`)
      }

      console.log(`[${new Date().toISOString()}] /api/hello success`, {
        correlationId,
        response: data
      })

      setResponse({
        type: 'success',
        endpoint: '/api/hello',
        data,
        correlationId
      })
    } catch (err) {
      console.error(`[${new Date().toISOString()}] /api/hello failed`, {
        correlationId,
        error: err.message,
        stack: err.stack
      })

      setError({
        message: err.message,
        correlationId
      })
    } finally {
      setLoading(false)
    }
  }

  const callError = async () => {
    setLoading(true)
    setError(null)
    setResponse(null)

    const correlationId = generateCorrelationId()

    try {
      console.log(`[${new Date().toISOString()}] Calling /api/error`, { correlationId })

      const res = await fetch(`${API_BASE_URL}/api/error`, {
        headers: {
          'X-Correlation-Id': correlationId,
          'Content-Type': 'application/json'
        }
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || `HTTP error! status: ${res.status}`)
      }

      setResponse({
        type: 'success',
        endpoint: '/api/error',
        data,
        correlationId
      })
    } catch (err) {
      console.error(`[${new Date().toISOString()}] /api/error failed`, {
        correlationId,
        error: err.message,
        stack: err.stack
      })

      setError({
        message: err.message,
        correlationId,
        endpoint: '/api/error'
      })
    } finally {
      setLoading(false)
    }
  }

  const clearResults = () => {
    setResponse(null)
    setError(null)
    console.clear()
    console.log('Console cleared')
  }

  return (
    <div className="container">
      <header className="header">
        <h1>Centralized Logging System</h1>
        <p>Test the logging infrastructure with the buttons below</p>
      </header>

      <main className="main">
        <div className="button-group">
          <button
            onClick={callHello}
            disabled={loading}
            className="btn btn-success"
          >
            {loading ? 'Loading...' : 'Call /api/hello'}
          </button>

          <button
            onClick={callError}
            disabled={loading}
            className="btn btn-danger"
          >
            {loading ? 'Loading...' : 'Call /api/error'}
          </button>

          <button
            onClick={clearResults}
            className="btn btn-secondary"
          >
            Clear Results
          </button>
        </div>

        {response && (
          <div className="card card-success">
            <h2>Success Response</h2>
            <div className="info-row">
              <strong>Endpoint:</strong> {response.endpoint}
            </div>
            <div className="info-row">
              <strong>Correlation ID:</strong>
              <code>{response.correlationId}</code>
            </div>
            <pre className="json-response">
              {JSON.stringify(response.data, null, 2)}
            </pre>
          </div>
        )}

        {error && (
          <div className="card card-error">
            <h2>Error Response</h2>
            <div className="info-row">
              <strong>Endpoint:</strong> {error.endpoint || 'N/A'}
            </div>
            <div className="info-row">
              <strong>Correlation ID:</strong>
              <code>{error.correlationId}</code>
            </div>
            <div className="error-message">
              {error.message}
            </div>
            <p className="hint">
              Check the browser console and Kibana dashboard to see the logged error details.
            </p>
          </div>
        )}

        <div className="instructions">
          <h3>How to use:</h3>
          <ol>
            <li>Click <strong>"Call /api/hello"</strong> to generate a successful request log</li>
            <li>Click <strong>"Call /api/error"</strong> to generate an error log</li>
            <li>Open browser console (F12) to see client-side logs</li>
            <li>Open Kibana at <a href="http://localhost:5601" target="_blank" rel="noopener noreferrer">http://localhost:5601</a> to view aggregated logs</li>
          </ol>
        </div>
      </main>

      <footer className="footer">
        <p>
          Backend: <a href="http://localhost:5000/health" target="_blank" rel="noopener noreferrer">Health Check</a>
          {' | '}
          Kibana: <a href="http://localhost:5601" target="_blank" rel="noopener noreferrer">Dashboard</a>
        </p>
      </footer>
    </div>
  )
}

export default App
