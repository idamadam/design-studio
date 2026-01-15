/**
 * TypeScript definitions for Parametric Prototype Controls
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

// Discrete options (dropdown/segmented)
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
  labels?: string[];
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
  presets?: string[];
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

// Runtime control values
export type ControlValues = Record<string, string | number | boolean>;
