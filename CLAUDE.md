# Design Studio

## Project Overview

Design Studio is a modern prototyping environment built for product designers to create, organize, and iterate on interactive UI experiments. This tool enables rapid prototyping with LLM-assisted code generation, making it easy to explore design concepts and user interactions.

## Core Features

- **Prototype Gallery**: Clean homepage showcasing all prototype experiments in a grid layout
- **Dynamic Routing**: Each prototype lives at `/prototype/[id]` for easy navigation and sharing
- **LLM-Ready Structure**: Organized folder structure optimized for AI-assisted code generation
- **Modern Design System**: Inspired by Linear, Figma, and Airbnb's minimal aesthetic
- **Top Toolbar Navigation**: Clean SaaS-style navigation for prototype switching

## Technical Stack

- **Framework**: Next.js 15 with App Router
- **Styling**: Tailwind CSS v4 + shadcn/ui components
- **Language**: TypeScript
- **Design System**: Neutral color palette, Inter typography, subtle shadows

## Project Structure

```
design-studio/
├── src/app/
│   ├── page.tsx                    # Homepage with prototype gallery
│   ├── prototype/[id]/page.tsx     # Dynamic prototype viewer
│   └── components/
│       ├── Toolbar.tsx             # Top navigation
│       ├── PrototypeCard.tsx       # Gallery cards
│       └── ui/                     # shadcn components
├── lib/
│   └── prototypes.ts               # Prototype registry
├── prototypes/
│   ├── starter-form/               # Example: Simple form prototype
│   │   ├── index.tsx              # Main prototype component
│   │   ├── metadata.ts            # Prototype metadata
│   │   └── components/            # Prototype-specific components
│   └── [future-experiments]/       # LLM-generated prototypes
│       └── components/            # Each prototype has its own components
└── public/thumbnails/              # Prototype preview images
```

## Getting Started

1. Run `npm install` to install dependencies
2. Run `npm run dev` to start the development server
3. Visit `http://localhost:3000` to see the prototype gallery
4. Navigate to `/prototype/starter-form` to see the example prototype

## Adding New Prototypes

1. Create a new folder in `/prototypes/` with your prototype name
2. Add your prototype React component as `index.tsx`
3. Add metadata in `metadata.ts`
4. Create a `components/` folder for prototype-specific components
5. Register in `/lib/prototypes.ts`
6. Add thumbnail to `/public/thumbnails/`

## Design Principles

- **Minimal**: Clean, uncluttered interface focusing on the prototypes
- **Fast**: Optimized for rapid iteration and LLM code generation
- **Organized**: Clear structure for managing multiple experiments
- **Professional**: Modern SaaS aesthetic suitable for client presentations

## Usage with LLMs

This project is structured to work seamlessly with AI assistants for:
- Generating new prototype ideas
- Creating interactive components
- Exploring design patterns
- Rapid iteration on concepts

The consistent folder structure and naming conventions make it easy for LLMs to understand and extend the codebase.