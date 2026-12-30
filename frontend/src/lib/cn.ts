import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Compose class names with conflict resolution. `cn('p-2', condition && 'p-4')`
 * yields the last-wins Tailwind class. Used by every design-system component.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
