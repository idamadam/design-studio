import { useContext } from 'react';
import { ControlsContext } from '../context/ControlsContext';

/**
 * Hook to access and modify control values in your prototype.
 *
 * @example
 * ```tsx
 * function MyComponent() {
 *   const { values, setValue } = useControls();
 *
 *   return (
 *     <div className={values.color_scheme === 'dark' ? 'bg-gray-900' : 'bg-white'}>
 *       {values.show_header && <Header />}
 *       <Content density={values.density as number} />
 *     </div>
 *   );
 * }
 * ```
 */
export function useControls() {
  const context = useContext(ControlsContext);

  if (!context) {
    throw new Error('useControls must be used within a ControlsProvider');
  }

  return context;
}
