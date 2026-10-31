import React, { createContext, useContext, useMemo } from 'react';
import { ChatType } from '../types';
import { DomainThemeConfig, getDomainTheme } from './domainThemes';

interface DomainThemeContextValue {
  theme: DomainThemeConfig;
  isCalm: boolean;
}

const DomainThemeContext = createContext<DomainThemeContextValue>({
  theme: getDomainTheme('neutral'),
  isCalm: false,
});

export interface DomainThemeProps {
  domain?: ChatType | string | null;
  /** When true (e.g. predominantly low-tone/hard report), ambient & bursts stay calm. */
  calm?: boolean;
  children: React.ReactNode;
}

export const DomainTheme: React.FC<DomainThemeProps> = ({
  domain,
  calm = false,
  children,
}) => {
  const value = useMemo<DomainThemeContextValue>(
    () => ({
      theme: getDomainTheme(domain),
      isCalm: calm,
    }),
    [domain, calm]
  );

  return (
    <DomainThemeContext.Provider value={value}>
      {children}
    </DomainThemeContext.Provider>
  );
};

export function useDomainTheme(): DomainThemeContextValue {
  return useContext(DomainThemeContext);
}
