import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// The frontend runs on http://localhost:5173 (the backend's FRONTEND_ORIGIN).
// It talks to the Express API directly (VITE_API_BASE_URL); it never talks
// to the database or the SOAP service.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, strictPort: true },
  preview: { port: 5173, strictPort: true },
});
