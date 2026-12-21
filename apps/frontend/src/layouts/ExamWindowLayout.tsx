import { useEffect, type ReactNode } from 'react';

interface ExamWindowLayoutProps {
  children: ReactNode;
}

/**
 * Standalone distraction-free exam window layout:
 * - No sidebar or global navigation links
 * - Blocks mouse scrollwheel events so scrolling is only possible
 *   by clicking and dragging the scrollbar.
 */
export function ExamWindowLayout({ children }: ExamWindowLayoutProps) {
  useEffect(() => {
    const blockWheelScroll = (event: WheelEvent) => {
      event.preventDefault();
    };

    window.addEventListener('wheel', blockWheelScroll, { passive: false });
    return () => {
      window.removeEventListener('wheel', blockWheelScroll);
    };
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 overflow-y-scroll">
      {children}
    </div>
  );
}
