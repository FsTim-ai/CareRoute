import type { ElementType, ReactNode } from 'react';
import { useInView } from '../state/useInView';

/** Fades its children in the first time they scroll into view. The motion rule lives in motion.css. */
export function Reveal({ as: Tag = 'div', className = '', delay = 0, children }: {
  as?: ElementType;
  className?: string;
  delay?: number;
  children: ReactNode;
}) {
  const [ref, seen] = useInView();
  return (
    <Tag ref={ref} className={`reveal ${seen ? 'reveal-in' : ''} ${className}`.trim()} style={delay ? { transitionDelay: `${delay}ms` } : undefined}>
      {children}
    </Tag>
  );
}
