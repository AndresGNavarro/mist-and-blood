/** La página que ve quien todavía no tiene pase. Va completa en un solo texto, para no abrir ningún otro archivo del juego. `aviso` nunca lleva texto de fuera. */
export const entrada = (aviso = ''): string => `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Mist &amp; Blood</title>
<link rel="icon" href="/logo.svg">
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body { margin: 0; min-block-size: 100svh; display: grid; place-content: center; justify-items: center; gap: clamp(2rem, 7svh, 4rem); padding: 1.5rem; color: #efe6d4; background: linear-gradient(#071a21 0 30%, #0c2f38 62%, #04090d); font: 400 1.125rem/1.5 'Palatino Linotype', Palatino, 'Book Antiqua', Georgia, serif; }
  img { inline-size: min(30rem, 86vw, 70svh); block-size: auto; }
  h1 { margin: 0; line-height: 0; }
  form { display: grid; gap: 0.75rem; inline-size: min(24rem, 86vw); }
  label { font-size: 1.5rem; line-height: 1.2; }
  input { inline-size: 100%; min-block-size: 3.25rem; padding: 0.5rem 0.9rem; border: 1px solid #6d8a8f; border-radius: 3px; background: #04090d; color: #fffaf0; font: 1.25rem/1 Consolas, 'Courier New', monospace; letter-spacing: 0.08em; text-transform: uppercase; }
  input::placeholder { color: #7f979b; }
  button { min-block-size: 3.25rem; border: 0; border-radius: 3px; background: #c42c25; color: #fffaf0; font: inherit; font-size: 1.375rem; cursor: pointer; }
  button:hover { background: #a9231d; }
  :is(input, button):focus-visible { outline: 3px solid #fffaf0; outline-offset: 2px; }
  p { margin: 0; color: #ffb3a8; }
</style>
</head>
<body>
<h1><img src="/titulo.webp" alt="Mist &amp; Blood" width="1609" height="977"></h1>
<form method="post" action="/entrar">
  <label for="codigo">Código de invitación</label>
  <input id="codigo" name="codigo" required maxlength="40" placeholder="XXXX-XXXX-XXXX" autocomplete="off" autocapitalize="characters" spellcheck="false" autofocus${aviso ? ' aria-invalid="true" aria-describedby="aviso"' : ''}>
  ${aviso ? `<p id="aviso" role="alert">${aviso}</p>` : ''}
  <button>Entrar</button>
</form>
</body>
</html>`;
