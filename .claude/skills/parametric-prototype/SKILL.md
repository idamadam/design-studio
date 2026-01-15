---
name: parametric-prototype
description: Creates interactive prototypes with built-in control parameters. Use when user wants a prototype with adjustable controls, says /prototype, or asks to "create a prototype". Enables design exploration through parameter sliders rather than re-prompting.
user-invocable: true
---

# Parametric Prototype Skill

## Overview

This skill teaches you to create prototypes with **built-in control surfaces** - parameters that map to states, routes, or component variations. Instead of generating a single fixed prototype, you generate a **design space** that users can explore by adjusting controls.

## Local Development Setup

When creating a new prototype, scaffold a complete Vite + React + Tailwind project.

### Project Structure

Use the templates from this skill's `templates/` directory:

```
{prototype-name}/
├── package.json              # Vite + React + TypeScript + Tailwind
├── vite.config.ts
├── tsconfig.json
├── tsconfig.node.json
├── tailwind.config.js
├── postcss.config.js
├── index.html
├── .gitignore
├── README.md                 # Document the prototype's purpose
├── controls.json             # Control schema
└── src/
    ├── main.tsx
    ├── App.tsx               # Wraps prototype in ControlsProvider
    ├── index.css             # Tailwind imports
    ├── components/
    │   ├── ControlPanel.tsx  # Renders controls as interactive UI
    │   └── [prototype components]
    ├── context/
    │   └── ControlsContext.tsx
    ├── hooks/
    │   └── useControls.ts
    └── types/
        └── controls.ts
```

### Scaffolding Workflow

1. **Create directory** with prototype name (kebab-case)
2. **Copy template files** from `templates/` directory
3. **Generate controls.json** based on suggested controls
4. **Generate prototype components** that consume controls via `useControls()` hook
5. **Tell user to start dev server**:

```
Your prototype is ready!

cd {prototype-name}
npm install
npm run dev

Open http://localhost:5173 to preview with the control panel.
```

### The Control Panel

The included `ControlPanel.tsx` component:

1. Reads `controls.json` at startup
2. Renders appropriate input for each control type
3. Updates React context when controls change
4. **Triggers instant re-render** - no Claude call needed

Users can explore design variations by adjusting sliders and toggles directly.

## When This Skill Applies

Activate this skill when:
- User requests a new prototype (not modifications to existing)
- The prototype type has natural variation axes (most do)
- User explicitly asks for "controls", "parameters", "variations", or "adjustable"

## Output Structure

Every parametric prototype produces TWO artifacts:

### 1. The Prototype Code
Standard React/TypeScript components with:
- Multiple **states** representing control positions
- **Routes** for distinct variations (e.g., `/checkout/single-page` vs `/checkout/wizard`)
- **Conditional rendering** based on active control values

### 2. The Control Schema
A `controls.json` file declaring adjustable parameters:

```json
{
  "name": "Checkout Flow",
  "description": "E-commerce checkout experience",
  "controls": [
    {
      "id": "flow_type",
      "name": "Flow Type",
      "type": "enum",
      "options": [
        { "value": "single_page", "label": "Single Page" },
        { "value": "two_step", "label": "Two Step" },
        { "value": "wizard", "label": "Multi-Step Wizard" }
      ],
      "default": "single_page",
      "affects": {
        "routes": ["/checkout"],
        "components": ["CheckoutFlow", "ProgressIndicator"]
      }
    },
    {
      "id": "trust_signals",
      "name": "Trust Signals",
      "type": "range",
      "min": 0,
      "max": 3,
      "step": 1,
      "labels": ["None", "Minimal", "Standard", "Maximum"],
      "default": 2,
      "affects": {
        "components": ["TrustBadges", "SecurityCopy", "GuaranteeSection"]
      }
    },
    {
      "id": "color_scheme",
      "name": "Color Scheme",
      "type": "enum",
      "options": [
        { "value": "light", "label": "Light" },
        { "value": "dark", "label": "Dark" },
        { "value": "brand", "label": "Brand Colors" }
      ],
      "default": "light",
      "affects": {
        "global": true
      }
    }
  ],
  "presets": [
    {
      "name": "Conservative",
      "values": { "flow_type": "wizard", "trust_signals": 3, "color_scheme": "light" }
    },
    {
      "name": "Streamlined",
      "values": { "flow_type": "single_page", "trust_signals": 1, "color_scheme": "brand" }
    }
  ]
}
```

## Control Types

### `enum` - Discrete options
```json
{
  "type": "enum",
  "options": [
    { "value": "minimal", "label": "Minimal" },
    { "value": "detailed", "label": "Detailed" }
  ]
}
```
Use for: Layout variants, style modes, navigation patterns

### `range` - Numeric slider
```json
{
  "type": "range",
  "min": 0,
  "max": 5,
  "step": 1,
  "labels": ["None", "Subtle", "Light", "Medium", "Strong", "Maximum"]
}
```
Use for: Intensity levels, density, spacing scales, feature prominence

### `boolean` - Toggle
```json
{
  "type": "boolean",
  "default": true
}
```
Use for: Feature flags, optional sections, show/hide elements

### `color` - Color picker
```json
{
  "type": "color",
  "default": "#3b82f6"
}
```
Use for: Accent colors, theme customization

## How to Generate Parametric Prototypes

### Step 1: Analyze the Request
Identify the prototype type and natural variation axes. Ask yourself:
- What are the common design decisions for this type of UI?
- What do stakeholders typically want to adjust?
- What variations would help explore the design space?

### Step 2: Suggest Controls
Propose 3-6 controls based on the prototype type. Common patterns:

**For checkout/forms:**
- Flow type (single page, multi-step, wizard)
- Validation style (inline, on-submit, progressive)
- Trust signals intensity
- Field density

**For dashboards:**
- Data density (sparse, comfortable, dense)
- Navigation style (sidebar, top, minimal)
- Widget layout (grid, list, cards)
- Color scheme

**For landing pages:**
- Hero style (image, video, minimal)
- CTA prominence
- Social proof intensity
- Content density

**For settings/admin:**
- Organization (tabs, accordion, single page)
- Label style (inline, stacked)
- Save behavior (auto, explicit)

### Step 3: Generate with States
Create the prototype with all control variations built in:

```tsx
// The prototype reads control values from props or context
interface PrototypeProps {
  controls: {
    flow_type: 'single_page' | 'two_step' | 'wizard';
    trust_signals: number;
    color_scheme: 'light' | 'dark' | 'brand';
  };
}

export function CheckoutPrototype({ controls }: PrototypeProps) {
  return (
    <div className={getThemeClasses(controls.color_scheme)}>
      {controls.flow_type === 'wizard' && <ProgressIndicator />}

      <CheckoutForm variant={controls.flow_type} />

      {controls.trust_signals >= 1 && <TrustBadges level={controls.trust_signals} />}
      {controls.trust_signals >= 2 && <SecurityCopy />}
      {controls.trust_signals >= 3 && <GuaranteeSection />}
    </div>
  );
}
```

### Step 4: Define Presets
Create 2-4 named presets that represent common configurations:
- Help users quickly jump to meaningful combinations
- Name them by intent ("Conservative", "Bold") not by settings

## Handling Control Adjustments

When a user adjusts a control after initial generation:

1. **DO NOT regenerate the entire prototype**
2. **Identify affected components** from the `affects` field
3. **Modify only those components/routes** to reflect the new value
4. **Preserve all other code unchanged**

Example modification request:
> "Set trust_signals to 3"

You should:
1. Find components in `affects.components`: `["TrustBadges", "SecurityCopy", "GuaranteeSection"]`
2. Ensure all three are rendered (add if missing at level 3)
3. Update any intensity props
4. Leave everything else untouched

## File Structure

Parametric prototypes should output:

```
prototype/
├── controls.json          # Control schema (required)
├── App.tsx               # Main component with control consumption
├── components/
│   ├── [Variant components]
│   └── ...
└── states/               # Optional: pre-rendered state snapshots
    ├── conservative.tsx
    └── streamlined.tsx
```

## Example Interaction

**User:** Create a pricing page for a SaaS product

**You (with this skill):**

I'll create a parametric pricing page. Here are the controls I suggest:

| Control | Type | Options | Rationale |
|---------|------|---------|-----------|
| `tier_count` | enum | 2, 3, 4 | Number of pricing tiers |
| `highlight_style` | enum | badge, glow, scale | How to emphasize recommended tier |
| `feature_display` | enum | checklist, comparison, minimal | How features are shown |
| `annual_toggle` | boolean | true/false | Show monthly/annual switch |
| `social_proof` | range | 0-3 | Customer logos, testimonials, stats |

Should I proceed with these controls, or would you like to adjust them?

**User:** Add a control for CTA style, otherwise good

**You:** Added. Generating the parametric prototype...

[Generate prototype with controls.json and all variation support built in]

## Important Notes

- **Always confirm controls before generating** - ask the user if your suggested controls make sense
- **Controls should be meaningful** - don't add controls for trivial variations
- **Presets are important** - they help users understand the design space quickly
- **The `affects` field is critical** - it enables targeted modifications later
- **Keep control count reasonable** - 3-6 controls is ideal, more than 8 becomes unwieldy
