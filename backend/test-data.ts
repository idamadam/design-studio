// Test prototypes to identify rendering issues

export const testPrototypes = [
  {
    id: 'test-1-basic',
    title: 'Test 1: Basic HTML',
    description: 'Plain React component with no dependencies',
    component_code: `
export default function TestBasic() {
  return (
    <div style={{ padding: '20px' }}>
      <h1>Test 1: Basic Rendering</h1>
      <p>If you can see this, basic React rendering works!</p>
    </div>
  );
}`
  },
  {
    id: 'test-2-tailwind',
    title: 'Test 2: With Tailwind',
    description: 'Component using Tailwind classes',
    component_code: `
export default function TestTailwind() {
  return (
    <div className="p-8 bg-blue-50 rounded-lg">
      <h1 className="text-2xl font-bold text-blue-900 mb-4">
        Test 2: Tailwind CSS
      </h1>
      <p className="text-gray-700">
        This tests if Tailwind CSS classes are working properly.
      </p>
      <div className="mt-4 p-4 bg-white rounded shadow">
        <p className="text-sm text-gray-600">Nested styling test</p>
      </div>
    </div>
  );
}`
  },
  {
    id: 'test-3-shadcn-button',
    title: 'Test 3: Single shadcn Component',
    description: 'Using just Button from shadcn',
    component_code: `
import { Button } from '@/components/ui/button';

export default function TestButton() {
  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-4">Test 3: shadcn Button</h1>
      <Button>Click me</Button>
    </div>
  );
}`
  },
  {
    id: 'test-4-lucide',
    title: 'Test 4: Lucide Icon Only',
    description: 'Testing lucide-react icons',
    component_code: `
import { Sparkles } from 'lucide-react';

export default function TestLucide() {
  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-4">Test 4: Lucide Icons</h1>
      <Sparkles className="w-6 h-6 text-blue-600" />
    </div>
  );
}`
  },
  {
    id: 'test-5-state',
    title: 'Test 5: React State',
    description: 'Component with useState',
    component_code: `
import { useState } from 'react';

export default function TestState() {
  const [count, setCount] = useState(0);
  
  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-4">Test 5: React State</h1>
      <p className="mb-4">Count: {count}</p>
      <button 
        onClick={() => setCount(count + 1)}
        className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
      >
        Increment
      </button>
    </div>
  );
}`
  }
];