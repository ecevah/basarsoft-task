import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { ModalsProvider } from '@mantine/modals';
import { Notifications } from '@mantine/notifications';
import 'ol/ol.css';
import '@mantine/core/styles.css';
import '@mantine/notifications/styles.css';
import './app.css';
import App from './App';
import { MapProvider } from './map/MapContext';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MantineProvider>
      <ModalsProvider>
        <Notifications position="top-right" />
        <MapProvider>
          <App />
        </MapProvider>
      </ModalsProvider>
    </MantineProvider>
  </StrictMode>,
);
