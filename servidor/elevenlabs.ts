// Cliente de ElevenLabs para programas de Node. La clave está en `.env`: no importar este archivo desde `src`, que llega al navegador.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const env = fileURLToPath(new URL('../.env', import.meta.url));
if (existsSync(env)) process.loadEnvFile(env);
if (!process.env.ELEVENLABS_API_KEY) throw new Error('Falta ELEVENLABS_API_KEY en .env');

// Se importa aquí, y no arriba, para que la clave ya esté cargada.
const { ElevenLabsClient } = await import('@elevenlabs/elevenlabs-js');
export const elevenlabs = new ElevenLabsClient();
