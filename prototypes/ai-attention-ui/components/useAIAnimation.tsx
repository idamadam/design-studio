'use client';

import { useState, useCallback } from 'react';
import { useAIFocus } from './AIFocusProvider';
import { ChatMessage, MessageRole } from './ChatSidebar';

interface AnimationStep {
  role: MessageRole;
  content: string;
  focusStatus: 'modifying' | 'done';
  focusMessage: string;
  delay: number;
}

export function useAIAnimation() {
  const { setFocus } = useAIFocus();
  const [isAnimating, setIsAnimating] = useState(false);

  const animationSequence: AnimationStep[] = [
    {
      role: 'plan',
      content: 'Planning: Analyze UI structure',
      focusStatus: 'modifying',
      focusMessage: 'Analyzing UI components...',
      delay: 2500
    },
    {
      role: 'tool',
      content: 'Tool Call: Applying modern design patterns...',
      focusStatus: 'modifying',
      focusMessage: 'Applying modern styling...',
      delay: 4500
    },
    {
      role: 'plan',
      content: 'Plan Complete: UI updated successfully',
      focusStatus: 'done',
      focusMessage: 'Transformation complete!',
      delay: 1500
    }
  ];

  const triggerAnimation = useCallback((
    onMessage: (message: ChatMessage) => void
  ) => {
    if (isAnimating) return;

    setIsAnimating(true);

    // Start the sequence
    let currentDelay = 1200;

    animationSequence.forEach((step, index) => {
      setTimeout(() => {
        // Update AI focus state
        setFocus('LoginForm', {
          status: step.focusStatus,
          message: step.focusMessage
        });

        // Add chat message
        onMessage({
          id: `anim-${Date.now()}-${index}`,
          role: step.role,
          content: step.content,
          timestamp: new Date()
        });

        // Mark animation as complete after last step
        if (index === animationSequence.length - 1) {
          setTimeout(() => {
            setIsAnimating(false);
          }, 500);
        }
      }, currentDelay);

      currentDelay += step.delay;
    });
  }, [isAnimating, setFocus]);

  return {
    triggerAnimation,
    isAnimating
  };
}