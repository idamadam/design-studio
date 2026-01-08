/**
 * TypeScript definitions for Parametric Prototype Controls
 *
 * These types define the control schema that Claude generates
 * alongside each parametric prototype.
 */

// Base control properties shared by all control types
interface BaseControl {
  id: string;
  name: string;
  description?: string;
  affects: {
    routes?: string[];
    components?: string[];
    global?: boolean;
  };
}

// Discrete options (dropdown/radio)
export interface EnumControl extends BaseControl {
  type: 'enum';
  options: Array<{
    value: string;
    label: string;
    description?: string;
  }>;
  default: string;
}

// Numeric slider
export interface RangeControl extends BaseControl {
  type: 'range';
  min: number;
  max: number;
  step?: number;
  labels?: string[]; // Optional labels for each step
  default: number;
}

// Toggle switch
export interface BooleanControl extends BaseControl {
  type: 'boolean';
  default: boolean;
  labelTrue?: string;
  labelFalse?: string;
}

// Color picker
export interface ColorControl extends BaseControl {
  type: 'color';
  default: string;
  presets?: string[]; // Suggested colors
}

export type Control = EnumControl | RangeControl | BooleanControl | ColorControl;

// A preset is a named combination of control values
export interface Preset {
  name: string;
  description?: string;
  values: Record<string, string | number | boolean>;
}

// The complete control schema for a parametric prototype
export interface ControlSchema {
  name: string;
  description: string;
  version?: string;
  controls: Control[];
  presets?: Preset[];
}

// Runtime control values (what the UI tracks)
export type ControlValues = Record<string, string | number | boolean>;

// Control change event
export interface ControlChangeEvent {
  controlId: string;
  previousValue: string | number | boolean;
  newValue: string | number | boolean;
  affectedRoutes: string[];
  affectedComponents: string[];
}

/**
 * Helper to get affected targets when a control changes
 */
export function getAffectedTargets(
  schema: ControlSchema,
  controlId: string
): { routes: string[]; components: string[]; global: boolean } {
  const control = schema.controls.find(c => c.id === controlId);
  if (!control) {
    return { routes: [], components: [], global: false };
  }
  return {
    routes: control.affects.routes || [],
    components: control.affects.components || [],
    global: control.affects.global || false,
  };
}

/**
 * Get default values from a schema
 */
export function getDefaultValues(schema: ControlSchema): ControlValues {
  return schema.controls.reduce((acc, control) => {
    acc[control.id] = control.default;
    return acc;
  }, {} as ControlValues);
}

/**
 * Apply a preset to current values
 */
export function applyPreset(
  schema: ControlSchema,
  presetName: string,
  currentValues: ControlValues
): ControlValues {
  const preset = schema.presets?.find(p => p.name === presetName);
  if (!preset) {
    return currentValues;
  }
  return { ...currentValues, ...preset.values };
}

/**
 * Validate that values match the schema
 */
export function validateValues(
  schema: ControlSchema,
  values: ControlValues
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  for (const control of schema.controls) {
    const value = values[control.id];

    if (value === undefined) {
      errors.push(`Missing value for control: ${control.id}`);
      continue;
    }

    switch (control.type) {
      case 'enum': {
        const validOptions = control.options.map(o => o.value);
        if (!validOptions.includes(value as string)) {
          errors.push(`Invalid value "${value}" for enum control ${control.id}`);
        }
        break;
      }
      case 'range': {
        const num = value as number;
        if (num < control.min || num > control.max) {
          errors.push(`Value ${num} out of range [${control.min}, ${control.max}] for control ${control.id}`);
        }
        break;
      }
      case 'boolean': {
        if (typeof value !== 'boolean') {
          errors.push(`Expected boolean for control ${control.id}, got ${typeof value}`);
        }
        break;
      }
      case 'color': {
        if (typeof value !== 'string' || !value.match(/^#[0-9a-fA-F]{6}$/)) {
          errors.push(`Invalid color format for control ${control.id}`);
        }
        break;
      }
    }
  }

  return { valid: errors.length === 0, errors };
}
