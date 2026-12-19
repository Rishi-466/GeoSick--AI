import React from 'react';
import { HazardIcon } from './icons';

/** Every error shows a warning icon with its words, never colour alone. */
export const ErrorText: React.FC<{ title?: string; className?: string; children: React.ReactNode }> = ({ title, className = '', children }) => (
  <div role="alert" className={`flex items-start gap-2 text-red-700 ${className}`}>
    <HazardIcon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
    <div>
      {title && <p className="font-bold">{title}</p>}
      <div>{children}</div>
    </div>
  </div>
);
