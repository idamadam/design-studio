import { useState, useCallback, useMemo } from 'react';
import { 
  COFFEE_SHOP_TIMELINE, 
  TimelineMoment, 
  SCENARIOS, 
  Scenario 
} from '@/components/prototype-page/timeline/TimelineMoments';

export function useTimeline() {
  const [currentMomentIndex, setCurrentMomentIndex] = useState(0);
  const [currentScenario, setCurrentScenario] = useState<Scenario>(SCENARIOS[0]);

  // Get moments based on current scenario
  const moments = useMemo(() => {
    return currentScenario.momentIds
      .map(id => COFFEE_SHOP_TIMELINE.find(moment => moment.id === id))
      .filter((moment): moment is TimelineMoment => moment !== undefined);
  }, [currentScenario]);

  const currentMoment = moments[currentMomentIndex] || moments[0];

  const goToMoment = useCallback((index: number) => {
    if (index >= 0 && index < moments.length) {
      setCurrentMomentIndex(index);
    }
  }, [moments.length]);

  const goToMomentById = useCallback((momentId: string) => {
    const index = moments.findIndex(moment => moment.id === momentId);
    if (index !== -1) {
      goToMoment(index);
    }
  }, [moments, goToMoment]);

  const nextMoment = useCallback(() => {
    if (currentMomentIndex < moments.length - 1) {
      setCurrentMomentIndex(prev => prev + 1);
    }
  }, [currentMomentIndex, moments.length]);

  const prevMoment = useCallback(() => {
    if (currentMomentIndex > 0) {
      setCurrentMomentIndex(prev => prev - 1);
    }
  }, [currentMomentIndex]);

  const changeScenario = useCallback((scenario: Scenario) => {
    setCurrentScenario(scenario);
    setCurrentMomentIndex(0); // Reset to first moment of new scenario
  }, []);

  return {
    // State
    moments,
    currentMoment,
    currentMomentIndex,
    currentScenario,
    
    // Navigation
    goToMoment,
    goToMomentById,
    nextMoment,
    prevMoment,
    
    // Scenarios
    changeScenario,
  };
}