import { ThemeProvider } from 'oev-design-system/web';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import 'oev-design-system/web.css';

import { App } from './App';
import { DataProvider } from './data/store';
import { RouterProvider } from './router';
import './styles.css';
import { theme } from './theme';

theme.apply();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider store={theme}>
      <DataProvider>
        <RouterProvider>
          <App />
        </RouterProvider>
      </DataProvider>
    </ThemeProvider>
  </StrictMode>,
);
