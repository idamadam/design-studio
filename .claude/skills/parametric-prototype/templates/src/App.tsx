import { ControlPanel } from './components/ControlPanel';
import { useControls } from './hooks/useControls';

export function App() {
  const { values } = useControls();

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Your prototype components go here */}
      <main className="pr-80">
        <div className="max-w-4xl mx-auto p-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-4">
            Parametric Prototype
          </h1>
          <p className="text-gray-600 mb-8">
            Adjust the controls on the right to explore design variations.
          </p>

          {/* Debug: Show current control values */}
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wide mb-4">
              Current Values
            </h2>
            <pre className="text-sm text-gray-700 font-mono">
              {JSON.stringify(values, null, 2)}
            </pre>
          </div>
        </div>
      </main>

      {/* Control Panel */}
      <ControlPanel />
    </div>
  );
}
