import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    chunkSizeWarningLimit: 650,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three/')) {
            return 'three-core';
          }
          if (id.includes('@react-three') || id.includes('three-stdlib')) {
            return 'r3f-drei';
          }
          if (id.includes('node_modules/xlsx')) {
            return 'excel-vendor';
          }
          if (id.includes('node_modules/lucide-react')) {
            return 'icons-vendor';
          }
          if (id.includes('node_modules/react') || id.includes('node_modules/zustand')) {
            return 'react-vendor';
          }
          if (
            id.includes('/src/components/OutdoorScenery') ||
            id.includes('/src/components/OutdoorLivingWorld') ||
            id.includes('/src/components/OutdoorHighTech') ||
            id.includes('/src/components/LandscapeUpgrades') ||
            id.includes('/src/components/RealWorldCitizens')
          ) {
            return 'scene-outdoor';
          }
          if (id.includes('/src/components/MultiFloorTower')) {
            return 'scene-tower';
          }
          if (id.includes('/src/store/businessStore') || id.includes('/src/engine/AutonomousEngine')) {
            return 'business-engine';
          }
        },
      },
    },
  },
  server: {
    port: 5173,
    allowedHosts: true,
    watch: {
      ignored: [
        '**/server/**',
        '**/dist/**',
        '**/.agent/**',
        '**/zalo_*.json',
        '**/daily_report_cache.json',
      ],
    },
    proxy: {
      '/ws': {
        target: 'ws://localhost:3001',
        ws: true,
      },
      '/api': {
        target: 'http://localhost:3001',
      },
    },
  },
  preview: {
    port: 5173,
    allowedHosts: true,
    proxy: {
      '/ws': {
        target: 'ws://localhost:3001',
        ws: true,
      },
      '/api': {
        target: 'http://localhost:3001',
      },
    },
  },
});
