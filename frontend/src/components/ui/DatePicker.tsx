'use client';

import { forwardRef } from 'react';
import { Calendar } from 'lucide-react';
import { Input, type InputProps } from './Input';

export type DatePickerProps = Omit<InputProps, 'type' | 'leftIcon'>;

/**
 * Date field built on the native date control for full keyboard and
 * screen-reader support, styled to match the design system.
 */
export const DatePicker = forwardRef<HTMLInputElement, DatePickerProps>(function DatePicker(props, ref) {
  return <Input ref={ref} type="date" leftIcon={Calendar} {...props} />;
});
