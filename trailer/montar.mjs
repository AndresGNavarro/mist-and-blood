// Une los planos, la interfaz, los rótulos y la mezcla: output/Trailer/Mist-and-Blood-trailer.mp4. Con --borrador, a baja resolución y en tmp/trailer.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { FF } from './estudio.mjs';
const M = JSON.parse(readFileSync('trailer/montaje.json', 'utf8')), borrador = process.argv.includes('--borrador'), fps = borrador ? 30 : 60, [w, h] = borrador ? [960, 540] : [2560, 1440], b = borrador ? '_b' : '', dir = `tmp/trailer/${borrador ? 'borrador' : 'planos'}`, sale = borrador ? 'tmp/trailer/borrador.mp4' : 'output/Trailer/Mist-and-Blood-trailer.mp4';
if (!borrador) mkdirSync('output/Trailer', { recursive: true });
const entradas = [], filtros = [], cuadro = (t) => Math.round(t * fps); let n = 0;
M.planos.forEach((p, i) => {
  const c = cuadro(M.planos[i + 1]?.t ?? M.seg) - cuadro(p.t); // cuadros exactos, para que nada se corra
  if (p.id === 'negro') entradas.push('-f', 'lavfi', '-i', `color=black:s=${w}x${h}:r=${fps}:d=${(c + 2) / fps}`); else entradas.push('-i', `${dir}/${p.id}.mp4`);
  filtros.push(`[${n++}:v]${p.id === 'negro' ? '' : `trim=start_frame=${cuadro(p.de)},`}setpts=PTS-STARTPTS,trim=end_frame=${c},pad=${w}:${h}:0:(oh-ih)/2:black,setsar=1,format=yuv444p[v${i}]`);
});
filtros.push(M.planos.map((_, i) => `[v${i}]`).join('') + `concat=n=${M.planos.length}:v=1[base]`);
entradas.push('-i', `tmp/trailer/ui${b}.mov`, '-i', `tmp/trailer/rotulos${b}.mov`, '-i', 'tmp/trailer/mezcla.wav');
filtros.push(`[${n}:v]setpts=PTS-STARTPTS+${M.interfaz.t}/TB[ui]`, `[base][ui]overlay=eof_action=pass:enable='between(t,${M.interfaz.t},${M.interfaz.t + M.interfaz.seg})':format=yuv444[x]`, `[x][${n + 1}:v]overlay=eof_action=repeat:format=yuv444,scale=in_color_matrix=bt601:out_color_matrix=bt709:in_range=pc:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p[v]`);
const r = spawnSync(FF, ['-v', 'error', '-stats', '-y', ...entradas, '-filter_complex', filtros.join(';'), '-map', '[v]', '-map', `${n + 2}:a`, '-r', String(fps), '-t', String(M.seg), '-c:v', 'libx264', '-preset', borrador ? 'veryfast' : 'medium', '-crf', borrador ? '23' : '18', '-profile:v', 'high', '-color_range', 'tv', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-c:a', 'aac', '-b:a', '320k', '-movflags', '+faststart', sale], { encoding: 'utf8', maxBuffer: 1e8 });
if (r.status === 0 && !borrador) spawnSync(FF, ['-v', 'error', '-y', '-i', sale, '-vf', 'scale=1920:-2:flags=lanczos', '-c:v', 'libx264', '-preset', 'fast', '-crf', '21', '-maxrate', '18M', '-bufsize', '36M', '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-c:a', 'copy', '-movflags', '+faststart', sale.replace('.mp4', '-1080p.mp4')], { stdio: 'inherit' }); // copia ligera, para compartir
console.log(r.status === 0 ? 'listo ' + sale : 'FALLÓ\n' + r.stderr.slice(-2000));
