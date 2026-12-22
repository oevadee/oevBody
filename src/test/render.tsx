import { render } from '@testing-library/react-native';
import { ThemeProvider } from 'oev-design-system';
import type { ReactElement } from 'react';

/** Renders a screen inside the design system's provider: Ultraviolet, dark. */
export function renderThemed(element: ReactElement) {
  return render(element, { wrapper: ThemeProvider });
}
