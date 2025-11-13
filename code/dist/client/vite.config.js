import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
    plugins: [
        react(),
    ],
    build: {
        outDir: 'build', // CRA's default build output
        sourcemap: true,
    },
    server: {
        proxy: {
            '/server': {
                target: 'http://localhost:4242', // Proxy API requests to the backend
                rewrite: path => path.replace('/server', ''),
            },
        },
    }
});
