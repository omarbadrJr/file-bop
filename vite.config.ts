import UnoCSS from 'unocss/vite';
import { defineConfig, type Plugin } from 'vite';

function cleanToolRoutesPlugin(): Plugin {
  return {
    name: 'filebop-clean-tool-routes',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const request = req as { url?: string };
        if (request.url === '/compress-image' || request.url?.startsWith('/compress-image?')) {
          request.url = request.url.replace('/compress-image', '/compress-image.html');
        }
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [UnoCSS(), cleanToolRoutesPlugin()],
  build: {
    outDir: 'dist',
    rollupOptions: {
      input: {
        main: 'index.html',
        compressImage: 'compress-image.html',
      },
    },
  },
});
