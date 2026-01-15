import { createContext, useCallback, useEffect, useState, type ReactNode } from 'react';
import type { ControlSchema, ControlValues } from '../types/controls';

interface ControlsContextValue {
  schema: ControlSchema | null;
  values: ControlValues;
  setValue: (id: string, value: string | number | boolean) => void;
  applyPreset: (presetName: string) => void;
  resetToDefaults: () => void;
}

export const ControlsContext = createContext<ControlsContextValue | null>(null);

function getDefaultValues(schema: ControlSchema): ControlValues {
  return schema.controls.reduce((acc, control) => {
    acc[control.id] = control.default;
    return acc;
  }, {} as ControlValues);
}

const STORAGE_KEY = 'parametric-prototype-controls';

interface ControlsProviderProps {
  children: ReactNode;
}

export function ControlsProvider({ children }: ControlsProviderProps) {
  const [schema, setSchema] = useState<ControlSchema | null>(null);
  const [values, setValues] = useState<ControlValues>({});

  // Load schema from controls.json
  useEffect(() => {
    fetch('/controls.json')
      .then(res => res.json())
      .then((loadedSchema: ControlSchema) => {
        setSchema(loadedSchema);

        // Try to restore from localStorage, fall back to defaults
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
          try {
            const parsed = JSON.parse(stored);
            setValues(parsed);
          } catch {
            setValues(getDefaultValues(loadedSchema));
          }
        } else {
          setValues(getDefaultValues(loadedSchema));
        }
      })
      .catch(err => {
        console.warn('Failed to load controls.json:', err);
      });
  }, []);

  // Persist to localStorage on change
  useEffect(() => {
    if (Object.keys(values).length > 0) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(values));
    }
  }, [values]);

  const setValue = useCallback((id: string, value: string | number | boolean) => {
    setValues(prev => ({ ...prev, [id]: value }));
  }, []);

  const applyPreset = useCallback((presetName: string) => {
    if (!schema?.presets) return;
    const preset = schema.presets.find(p => p.name === presetName);
    if (preset) {
      setValues(prev => ({ ...prev, ...preset.values }));
    }
  }, [schema]);

  const resetToDefaults = useCallback(() => {
    if (schema) {
      setValues(getDefaultValues(schema));
    }
  }, [schema]);

  return (
    <ControlsContext.Provider value={{ schema, values, setValue, applyPreset, resetToDefaults }}>
      {children}
    </ControlsContext.Provider>
  );
}
