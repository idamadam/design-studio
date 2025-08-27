# Default Design System

The default design system uses shadcn/ui components with neutral colors and modern typography for clean, professional interfaces.

## Colors

```css
/* Primary colors */
--color-primary: #18181b;      /* Neutral 900 */
--color-primary-foreground: #fafafa;  /* Neutral 50 */

/* Secondary colors */
--color-secondary: #f4f4f5;    /* Neutral 100 */
--color-secondary-foreground: #18181b; /* Neutral 900 */

/* Accent colors */
--color-accent: #f4f4f5;       /* Neutral 100 */
--color-accent-foreground: #18181b; /* Neutral 900 */

/* Status colors */
--color-destructive: #ef4444;  /* Red 500 */
--color-destructive-foreground: #fafafa; /* Neutral 50 */

/* UI colors */
--color-background: #ffffff;
--color-foreground: #0a0a0a;
--color-card: #ffffff;
--color-card-foreground: #0a0a0a;
--color-popover: #ffffff;
--color-popover-foreground: #0a0a0a;
--color-muted: #f4f4f5;
--color-muted-foreground: #71717a;
--color-border: #e4e4e7;
--color-input: #e4e4e7;
--color-ring: #71717a;
```

## Typography

- **Primary Font**: Inter (system fallbacks: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif)
- **Font Sizes**: Standard scale (text-sm: 14px, text-base: 16px, text-lg: 18px, etc.)
- **Font Weights**: 400 (normal), 500 (medium), 600 (semibold), 700 (bold)

## Spacing

Uses Tailwind's default spacing scale: 4px base unit (1 = 4px, 2 = 8px, 4 = 16px, 6 = 24px, 8 = 32px, etc.)

## Components

### Buttons

```jsx
// Primary button
<Button className="bg-primary text-primary-foreground hover:bg-primary/90">
  Primary Action
</Button>

// Secondary button  
<Button variant="outline">
  Secondary Action
</Button>
```

### Cards

```jsx
<Card className="bg-card text-card-foreground shadow-sm">
  <CardHeader>
    <CardTitle>Card Title</CardTitle>
  </CardHeader>
  <CardContent>
    Card content goes here
  </CardContent>
</Card>
```

### Form Elements

```jsx
<Input 
  className="border-input bg-background text-foreground" 
  placeholder="Enter text..."
/>

<Textarea 
  className="border-input bg-background text-foreground min-h-[100px]"
  placeholder="Enter description..."
/>
```

## Design Principles

- Clean, minimal aesthetic
- High contrast for accessibility
- Consistent spacing and typography
- Modern, professional appearance
- Mobile-first responsive design

## Usage Guidelines

- Always use semantic color tokens (primary, secondary, etc.) rather than specific color values
- Maintain consistent spacing using Tailwind classes
- Use shadcn/ui components as the foundation
- Ensure proper contrast ratios for accessibility
- Keep layouts clean and uncluttered