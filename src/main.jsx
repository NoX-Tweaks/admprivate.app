import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import logoBase from '../logobase.png';

const favicon = document.createElement('link');
favicon.rel = 'icon';
favicon.type = 'image/png';
favicon.href = logoBase;
favicon.sizes = '64x64';
document.head.append(favicon);

const faviconImage = new Image();
faviconImage.onload = () => {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext('2d');
  if (!context) return;
  context.drawImage(faviconImage, 155, 125, 150, 150, 0, 0, 64, 64);
  favicon.href = canvas.toDataURL('image/png');
};
faviconImage.src = logoBase;

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
