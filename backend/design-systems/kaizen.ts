export const kaizenDesignSystem = `## Design System Specification

When creating UI, you must adhere to this design system to match the style of the Kaizen design system.

### Colors

\`\`\`css
--color-purple-500: #844587;  /* Primary */
--color-purple-600: #5F3361;  /* Header Background */
--color-blue-400: #008BD6;    /* Secondary/Interactive */
--color-yellow-500: #FFB600;  /* Accent */

/* Status Colors */
--color-green-100: #E8F8F4;
--color-green-700: #22594A;
--color-red-100: #FDEAEE;
--color-red-700: #6C1E20;

/* Neutral Colors */
--color-gray-100: #F9F9F9;
--color-gray-500: #878792;
--color-gray-600: #524E56;
--color-black: #000000;
\`\`\`

### Typography

\`\`\`css
/* Font Families */
--font-primary: "Inter", "Noto Sans", Helvetica, Arial, sans-serif;
--font-secondary: "Tiempos Headline", Georgia, serif;

/* Font Sizes */
--font-h1: 2.125rem;
--font-h2: 1.75rem;
--font-h3: 1.375rem;
--font-body: 1rem;
--font-small: 0.875rem;

/* Font Weights */
--font-weight-normal: 400;
--font-weight-medium: 500;
--font-weight-semibold: 600;
\`\`\`

### Spacing

\`\`\`css
--spacing-xs: 0.375rem;  /* 6px */
--spacing-sm: 0.75rem;   /* 12px */
--spacing-md: 1.5rem;    /* 24px */
--spacing-lg: 2.25rem;   /* 36px */
--spacing-xl: 3rem;      /* 48px */
\`\`\`

## Component Implementation Guidelines

### Page Header

\`\`\`jsx
<header style={{ backgroundColor: '#5F3361' }} className="w-full text-white p-6">
  <div className="max-w-7xl mx-auto">
    <nav className="flex items-center justify-between">
      <div className="text-sm">
        {/* Breadcrumbs */}
      </div>
      <div className="flex items-center gap-4">
        {/* User Profile */}
      </div>
    </nav>
    <h1 className="text-[2.125rem] font-medium mt-6">
      {/* Page Title */}
    </h1>
  </div>
</header>
\`\`\`

### Cards

\`\`\`jsx
<Card className="bg-white shadow-sm rounded-lg">
  <CardHeader>
    <h2 className="text-[1.75rem] font-semibold text-gray-900">
      {/* Card Title */}
    </h2>
  </CardHeader>
  <CardContent>
    {/* Card Content */}
  </CardContent>
  <CardFooter>
    {/* Card Actions */}
  </CardFooter>
</Card>
\`\`\`

### Form Elements

#### Labels

\`\`\`jsx
<Label
  htmlFor="field-id"
  className="text-sm text-gray-600"
>
  Label Text
</Label>
\`\`\`

#### Input Fields

\`\`\`jsx
<Input
  id="field-id"
  className="w-full border border-[#CDCDD0] rounded-[7px] px-3 py-2"
/>
\`\`\`

#### Textareas

\`\`\`jsx
<Textarea
  id="field-id"
  className="w-full min-h-[120px] border border-[#CDCDD0] rounded-[7px] px-3 py-2"
/>
\`\`\`

### Buttons

#### Primary Button

\`\`\`jsx
<Button
  className="text-white rounded" 
  style={{ backgroundColor: '#0168B3' }}
>
  Primary Button
</Button>
\`\`\`

#### Secondary Button

\`\`\`jsx
<Button
  variant="outline" 
  style={{ 
    color: '#2F2438', 
    border: '1px solid #8F8F99', 
    backgroundColor: '#FFFFFF', 
    borderRadius: '7px' 
  }}
>
  Secondary button
</Button>
\`\`\`

#### Tertiary Button

\`\`\`jsx
<Button
  variant="tertiary" 
  style={{ 
    color: '#2F2438', 
    backgroundColor: 'transparent', 
    border: 'none' 
  }}
>
  Tertiary button
</Button>
\`\`\`

### Status Indicators

\`\`\`jsx
// Success/Live Status
<div className="px-3 py-2 inline-block rounded-md bg-[#E8F8F4] text-[#22594A]">
  Live
</div>

// Error/Closed Status
<div className="px-3 py-2 inline-block rounded-md bg-[#FDEAEE] text-[#6C1E20]">
  Closed
</div>
\`\`\`

## Layout Templates

### Form Layout

\`\`\`jsx
const FormLayout = () => (
  <div className="min-h-screen">
    {/* Header Component */}
    <Header />
    
    {/* Main Content */}
    <main className="max-w-7xl mx-auto py-6 px-4">
      {/* Form Cards */}
      <Card className="mb-6">
        {/* Form Sections */}
      </Card>
    </main>
  </div>
);
\`\`\`

### List Layout

\`\`\`jsx
const ListLayout = () => (
  <div className="min-h-screen">
    <Header />
    
    <main className="max-w-7xl mx-auto py-6 px-4">
      {/* Filters/Search */}
      <div className="mb-6">
        {/* Filter Components */}
      </div>
      
      {/* List Content */}
      <div className="space-y-4">
        {/* Cards or Table */}
      </div>
    </main>
  </div>
);
\`\`\`

## Common Patterns

### Grid Layout

\`\`\`jsx
<div className="grid grid-cols-2 gap-6">
  {/* Grid Items */}
</div>
\`\`\`

### Spacing

\`\`\`jsx
<div className="space-y-6">  {/* Vertical Stack */}
<div className="space-x-4">  {/* Horizontal Stack */}
\`\`\`

### Responsive Breakpoints

\`\`\`css
/* Mobile: 768px */
@media (min-width: 768px) {
  /* Medium styles */
}

/* Tablet: 1080px */
@media (min-width: 1080px) {
  /* Large styles */
}
\`\`\`

## LLM Assistance Guidelines

When using an LLM to help with this codebase:

1. **Always reference the design system** - Ensure all components adhere to the defined colors, typography, and spacing
2. **Use shadcn/ui components as a base** - Build on top of these and customize them according to the design system
4. **Focus on UI/UX** - Prioritize visual and interaction design over complex logic
5. **Include header components** - Each experiment should include a header to simulate a real page
6. **Add appropriate comments** - Explain where and how design system elements are being applied

## Usage Notes

- Always use the design system colors directly rather than the variables
- Maintain consistent spacing using the spacing scale
- Use the provided font stack and size scale
- Follow accessibility guidelines for contrast and interactive elements
- Implement responsive designs using the defined breakpoints
- Always use shadcn/ui components as base and style them according to the design system`;