'use client';

import { PrototypeState } from '@/lib/prototypes';
import { Circle, Dot } from 'lucide-react';

interface StatesViewProps {
  states: PrototypeState[] | undefined;
  activeState: string | null;
  onStateChange: (stateId: string | null) => void;
}

export default function StatesView({ states, activeState, onStateChange }: StatesViewProps) {
  if (!states || states.length === 0) {
    return (
      <div className="p-4 text-center text-neutral-500">
        <Circle className="h-8 w-8 mx-auto mb-2 text-neutral-300" />
        <p className="text-sm">No states defined</p>
        <p className="text-xs text-neutral-400 mt-1">
          States help you navigate different scenarios in your prototype
        </p>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-2">
      {/* Default state (no state active) */}
      <button
        onClick={() => onStateChange(null)}
        className={`
          w-full text-left p-3 rounded-lg border transition-all duration-200
          ${activeState === null 
            ? 'bg-neutral-900 text-white border-neutral-900 shadow-sm' 
            : 'bg-white border-neutral-200 hover:border-neutral-300 hover:bg-neutral-50'
          }
        `}
      >
        <div className="flex items-center gap-2">
          <Dot 
            className={`h-4 w-4 ${activeState === null ? 'text-white' : 'text-neutral-400'}`} 
          />
          <div>
            <div className={`font-medium text-sm ${activeState === null ? 'text-white' : 'text-neutral-900'}`}>
              Default
            </div>
            <div className={`text-xs ${activeState === null ? 'text-neutral-200' : 'text-neutral-500'}`}>
              Normal prototype behavior
            </div>
          </div>
        </div>
      </button>

      {/* State options */}
      {states.map((state) => (
        <button
          key={state.id}
          onClick={() => onStateChange(state.id)}
          className={`
            w-full text-left p-3 rounded-lg border transition-all duration-200
            ${activeState === state.id 
              ? 'bg-neutral-900 text-white border-neutral-900 shadow-sm' 
              : 'bg-white border-neutral-200 hover:border-neutral-300 hover:bg-neutral-50'
            }
          `}
        >
          <div className="flex items-center gap-2">
            <Dot 
              className={`h-4 w-4 ${activeState === state.id ? 'text-white' : 'text-neutral-400'}`} 
            />
            <div>
              <div className={`font-medium text-sm ${activeState === state.id ? 'text-white' : 'text-neutral-900'}`}>
                {state.name}
              </div>
              <div className={`text-xs ${activeState === state.id ? 'text-neutral-200' : 'text-neutral-500'}`}>
                {state.description}
              </div>
            </div>
          </div>
        </button>
      ))}
    </div>
  );
}