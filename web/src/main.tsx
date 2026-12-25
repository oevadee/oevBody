import { LinkProvider, ThemeProvider } from 'oev-design-system/web';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import 'oev-design-system/web.css';

import { App } from './App';
import { Link, RouterProvider } from './router';
import './styles.css';
import { theme } from './theme';

theme.apply();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider store={theme}>
      <RouterProvider>
        <LinkProvider link={Link}>
          <App />
        </LinkProvider>
      </RouterProvider>
    </ThemeProvider>
  </StrictMode>,
);
