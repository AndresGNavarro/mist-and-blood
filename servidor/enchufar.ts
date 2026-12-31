import type { Plugin } from 'vite';

/** Enciende las salas junto con `npm run dev`, en el mismo motor que usa Cloudflare y sin salir de este equipo. Lo guardado queda en `.wrangler/salas`. */
export function salasLocales(): Plugin {
  let cerrar = async () => {};
  return {
    name: 'salas-locales', apply: 'serve',
    async config(_, { isPreview }) {
      if (isPreview || process.env.VITEST) return;
      try {
        const { unstable_startWorker } = await import('wrangler');
        const salas = await unstable_startWorker({ config: 'servidor/local.jsonc', dev: { remote: false, persist: '.wrangler/salas', server: { hostname: '127.0.0.1', port: 0 }, inspector: false, watch: true, logLevel: 'warn' } });
        cerrar = () => salas.dispose();
        return { server: { proxy: { '/sala': { target: (await salas.url).origin, ws: true } } } };
      } catch (error) { console.error('No se pudieron encender las salas en línea. Lo demás funciona.', error); }
    },
    configureServer(servidor) { servidor.httpServer?.on('close', () => void cerrar()); },
  };
}
