# Plan: Prototype Playground - Core Experience First

## Goal
Build the core parametric prototype experience in a new `playground/` folder in the monorepo. Get the UX right first, then extract to a Claude skill later.

## Approach
**Experience first, packaging later.** Build a working prototype playground that demonstrates:
1. Creating prototypes with Claude
2. Rendering them with a ControlPanel
3. Adjusting controls for instant design exploration
4. Iterating on the prototype

Once the experience feels right, extract the patterns into a distributable skill.

---

## What Exists Today

**In design-studio:**
- `ui/` - Next.js frontend with prototype viewer
- `backend/` - Express + Claude SDK for generation
- `ui/src/components/PrototypeIframe.tsx` - iframe rendering with ESM modules
- `ui/src/lib/esm-transform.ts` - Module system for prototype rendering

**In .claude/skills/parametric-prototype/:**
- `control-schema.ts` - TypeScript types for controls
- `templates/` - Vite + React templates with ControlPanel (already built)

---

## Implementation Plan

### Phase 1: Create Playground Folder

Create `playground/` as a new package in the monorepo - a standalone Vite + React app for experimenting with the prototype experience.

```
design-studio/
├── ui/
├── backend/
└── playground/          # NEW
    ├── package.json
    ├── vite.config.ts
    ├── src/
    │   ├── App.tsx
    │   ├── components/
    │   │   ├── ControlPanel.tsx
    │   │   ├── PrototypeRenderer.tsx
    │   │   └── PrototypeEditor.tsx
    │   ├── context/
    │   │   └── ControlsContext.tsx
    │   └── hooks/
    │       └── useControls.ts
    └── examples/        # Sample prototypes to test with
        └── checkout/
            ├── App.tsx
            └── controls.json
```

### Phase 2: Build Core Components

**ControlPanel.tsx** - Already have a good version in templates, refine it:
- Collapsible sidebar
- All control types: enum, range, boolean, color
- Presets
- Reset to defaults
- Visual polish

**PrototypeRenderer.tsx** - Render prototype code in an iframe:
- Take compiled JS/CSS or source code
- Inject ControlPanel into the prototype
- Handle hot reload when controls change

**PrototypeEditor.tsx** - Simple code editor (optional):
- View/edit prototype source
- See controls.json
- Trigger re-render

### Phase 3: Wire Up the Experience

1. Load example prototype from `examples/`
2. Render in iframe with ControlPanel
3. Adjust controls → instant re-render
4. (Optional) Connect to backend for Claude-powered modifications

### Phase 4: Polish & Iterate

- Get the ControlPanel feel right
- Test different control configurations
- Try different prototype types
- Refine the workflow

### Phase 5: Extract to Skill (Later)

Once the experience is solid:
- Copy refined components to skill templates
- Update SKILL.md with learnings
- Package for distribution

---

## Files to Create

| File | Purpose |
|------|---------|
| `playground/package.json` | Vite + React + Tailwind deps |
| `playground/vite.config.ts` | Vite config |
| `playground/src/App.tsx` | Main app shell |
| `playground/src/components/ControlPanel.tsx` | Refined control surface |
| `playground/src/components/PrototypeRenderer.tsx` | iframe-based renderer |
| `playground/src/context/ControlsContext.tsx` | Control state management |
| `playground/src/hooks/useControls.ts` | Control consumption hook |
| `playground/examples/checkout/` | Sample prototype to test with |

---

## Starting Point

We already have working templates in `.claude/skills/parametric-prototype/templates/`:
- `ControlPanel.tsx` - Full control surface UI
- `ControlsContext.tsx` - React context provider
- `useControls.ts` - Hook for consuming controls
- `controls.ts` - Type definitions

Copy these as a starting point and refine from there.

---

## Verification

1. `cd playground && npm install && npm run dev`
2. See example prototype render with ControlPanel
3. Adjust controls → prototype updates instantly
4. Try different control types (slider, toggle, dropdown, color)
5. Apply presets, reset to defaults

---

## Out of Scope (For Now)

- Claude integration (can add later)
- Git-based versioning (separate skill)
- Production deployment
- Database storage
