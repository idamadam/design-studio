import { useMemo } from 'react';

type ViewportSize = 'mobile' | 'desktop' | 'large';

interface ViewportAwareReturn {
  isMobile: boolean;
  isDesktop: boolean;
  isLarge: boolean;
  viewport: ViewportSize;
  viewportWidth: number;
  viewportHeight: number;
}

/**
 * Hook for viewport-aware prototype development
 * Use this instead of CSS media queries for responsive behavior within prototypes
 * 
 * @param viewport - Current viewport size from props
 * @returns Object with viewport state and helpers
 */
export function useViewportAware(viewport: ViewportSize = 'desktop'): ViewportAwareReturn {
  const viewportData = useMemo(() => {
    const sizes = {
      mobile: { width: 375, height: 667 },
      desktop: { width: 1024, height: 768 },
      large: { width: 2560, height: 1080 }
    };

    return {
      isMobile: viewport === 'mobile',
      isDesktop: viewport === 'desktop',
      isLarge: viewport === 'large',
      viewport,
      viewportWidth: sizes[viewport].width,
      viewportHeight: sizes[viewport].height
    };
  }, [viewport]);

  return viewportData;
}

/**
 * Hook to get responsive classes based on viewport
 * 
 * @param viewport - Current viewport size
 * @param classes - Object with mobile, desktop, and large classes
 * @returns Appropriate class string for current viewport
 */
export function useViewportClasses(
  viewport: ViewportSize = 'desktop',
  classes: {
    mobile?: string;
    desktop?: string;
    large?: string;
  }
): string {
  return useMemo(() => {
    switch (viewport) {
      case 'mobile':
        return classes.mobile || classes.desktop || '';
      case 'desktop':
        return classes.desktop || '';
      case 'large':
        return classes.large || classes.desktop || '';
      default:
        return classes.desktop || '';
    }
  }, [viewport, classes]);
}