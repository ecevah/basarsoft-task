import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { ModalsProvider } from '@mantine/modals';
import { Notifications } from '@mantine/notifications';
import '@fontsource-variable/inter';
import 'ol/ol.css';
import '@mantine/core/styles.css';
import '@mantine/notifications/styles.css';
import './app.css';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MapProvider } from './map/MapContext';
import { theme } from './theme';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MantineProvider theme={theme}>
      <ModalsProvider>
        <Notifications position="top-right" />
        <ErrorBoundary>
          <MapProvider>
            <App />
          </MapProvider>
        </ErrorBoundary>
      </ModalsProvider>
    </MantineProvider>
  </StrictMode>,
);
