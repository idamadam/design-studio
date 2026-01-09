import { useState } from 'react';
import { useControls } from '../hooks/useControls';
import type { Control } from '../types/controls';

export function ControlPanel() {
  const { schema, values, setValue, applyPreset, resetToDefaults } = useControls();
  const [isCollapsed, setIsCollapsed] = useState(false);

  if (!schema) {
    return null;
  }

  return (
    <div
      className={`fixed right-0 top-0 h-full bg-white border-l border-gray-200 shadow-lg transition-all duration-300 z-50 ${
        isCollapsed ? 'w-12' : 'w-80'
      }`}
    >
      {/* Collapse Toggle */}
      <button
        onClick={() => setIsCollapsed(!isCollapsed)}
        className="absolute -left-3 top-4 w-6 h-6 bg-white border border-gray-200 rounded-full shadow-sm flex items-center justify-center text-gray-500 hover:text-gray-700"
      >
        {isCollapsed ? '◀' : '▶'}
      </button>

      {isCollapsed ? (
        <div className="h-full flex items-center justify-center">
          <span className="text-gray-400 text-xs [writing-mode:vertical-lr] rotate-180">
            Controls
          </span>
        </div>
      ) : (
        <div className="h-full flex flex-col">
          {/* Header */}
          <div className="p-4 border-b border-gray-100">
            <h2 className="font-semibold text-gray-900">{schema.name}</h2>
            <p className="text-sm text-gray-500 mt-1">{schema.description}</p>
          </div>

          {/* Presets */}
          {schema.presets && schema.presets.length > 0 && (
            <div className="p-4 border-b border-gray-100">
              <label className="block text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">
                Presets
              </label>
              <div className="flex flex-wrap gap-2">
                {schema.presets.map(preset => (
                  <button
                    key={preset.name}
                    onClick={() => applyPreset(preset.name)}
                    className="px-3 py-1 text-sm bg-gray-100 hover:bg-gray-200 rounded-full text-gray-700"
                    title={preset.description}
                  >
                    {preset.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Controls */}
          <div className="flex-1 overflow-y-auto p-4 space-y-6">
            {schema.controls.map(control => (
              <ControlInput
                key={control.id}
                control={control}
                value={values[control.id]}
                onChange={(value) => setValue(control.id, value)}
              />
            ))}
          </div>

          {/* Footer */}
          <div className="p-4 border-t border-gray-100">
            <button
              onClick={resetToDefaults}
              className="w-full px-4 py-2 text-sm text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded"
            >
              Reset to Defaults
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

interface ControlInputProps {
  control: Control;
  value: string | number | boolean;
  onChange: (value: string | number | boolean) => void;
}

function ControlInput({ control, value, onChange }: ControlInputProps) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-2">
        {control.name}
        {control.description && (
          <span className="block text-xs text-gray-400 font-normal mt-0.5">
            {control.description}
          </span>
        )}
      </label>

      {control.type === 'enum' && (
        <select
          value={value as string}
          onChange={(e) => onChange(e.target.value)}
          className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        >
          {control.options.map(option => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )}

      {control.type === 'range' && (
        <div>
          <input
            type="range"
            min={control.min}
            max={control.max}
            step={control.step ?? 1}
            value={value as number}
            onChange={(e) => onChange(Number(e.target.value))}
            className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
          />
          <div className="flex justify-between mt-1">
            {control.labels ? (
              control.labels.map((label, i) => (
                <span
                  key={i}
                  className={`text-xs ${
                    i === (value as number) ? 'text-blue-600 font-medium' : 'text-gray-400'
                  }`}
                >
                  {label}
                </span>
              ))
            ) : (
              <>
                <span className="text-xs text-gray-400">{control.min}</span>
                <span className="text-xs text-blue-600 font-medium">{value}</span>
                <span className="text-xs text-gray-400">{control.max}</span>
              </>
            )}
          </div>
        </div>
      )}

      {control.type === 'boolean' && (
        <button
          onClick={() => onChange(!value)}
          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
            value ? 'bg-blue-600' : 'bg-gray-200'
          }`}
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
              value ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
          <span className="sr-only">
            {value ? control.labelTrue ?? 'On' : control.labelFalse ?? 'Off'}
          </span>
        </button>
      )}

      {control.type === 'color' && (
        <div className="flex items-center gap-3">
          <input
            type="color"
            value={value as string}
            onChange={(e) => onChange(e.target.value)}
            className="w-10 h-10 rounded cursor-pointer border border-gray-200"
          />
          <input
            type="text"
            value={value as string}
            onChange={(e) => onChange(e.target.value)}
            className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {control.presets && (
            <div className="flex gap-1">
              {control.presets.slice(0, 4).map(preset => (
                <button
                  key={preset}
                  onClick={() => onChange(preset)}
                  className="w-6 h-6 rounded border border-gray-200"
                  style={{ backgroundColor: preset }}
                  title={preset}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
