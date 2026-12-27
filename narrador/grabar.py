"""Graba al narrador con Qwen3-TTS, en esta computadora y sin internet.

Uso: npm run narrador                       graba en public/voces los textos que aún no tienen voz
     npm run narrador -- otra "parte del texto"   repite una frase, si no convence cómo quedó
     npm run narrador -- muestras          tres voces para comparar, en output/narrador
"""
import json
import os
import re
import sys
import time

os.environ.update(HF_HUB_OFFLINE='1', TRANSFORMERS_OFFLINE='1', HF_HUB_DISABLE_TELEMETRY='1')
import numpy as np  # noqa: E402
import soundfile as sf  # noqa: E402
import torch  # noqa: E402

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
MODELOS = os.path.join(os.path.dirname(RAIZ), 'lengua-arcana-voz')
VOCES_JUEGO, INDICE = os.path.join(RAIZ, 'public', 'voces'), os.path.join(RAIZ, 'src', 'datos', 'voces.json')
# La voz elegida: todo se graba copiándola. Es el final de su muestra, porque ahí habla más lento y las frases copian también las pausas.
NARRADOR = os.path.join(AQUI, 'anciano.flac')
NARRADOR_DICE = 'El aire frío apagó las velas. Después, debajo de cuatro capas, empezó a brillar una luz dorada.'

COMUN = ' Native Latin American Spanish speaker with a neutral Mexican accent. Studio narration, clean and close to the microphone, unhurried, with natural pauses between sentences. Never theatrical, never shouting.'
VOCES = {
    'anciano': 'An old man, about seventy, telling a dark story by the fire. Very deep, gravelly, warm voice, low volume, slow and intimate, with a hint of mystery.',
    'cronista': 'A Mexican man in his late forties, from Mexico City, narrating a dark medieval fantasy. Deep, smooth, solemn baritone, restrained and steady, with quiet tension.',
    'anciana': 'An old woman, about sixty five, telling a dark legend. Low, slightly husky, calm voice, wise and a little ominous, speaking slowly and softly.',
}
RITMO, PARECIDO = (8, 14.6), .983  # letras por segundo que se aceptan, y cuánto debe parecerse cada frase al narrador (otra persona da .98 o menos)
SEMILLAS = {'anciano': 11, 'cronista': 27, 'anciana': 13}
MUESTRA = ('La taberna de La Junquera es una barcaza amarrada al muelle. El letrero dice que una vez al año se hace a la mar. Nunca ha salido del lago. '
           'En la capilla sonó un golpe de metal. Luego otro. '
           'El aire frío apagó las velas. Después, debajo de cuatro capas, empezó a brillar una luz dorada.')


def cargar(cual):
    """`modelo` inventa una voz a partir de su descripción; `copia` habla con la voz de una grabación."""
    from qwen_tts import Qwen3TTSModel
    return Qwen3TTSModel.from_pretrained(os.path.join(MODELOS, cual), device_map='cuda:0', dtype=torch.bfloat16, attn_implementation='sdpa')


def sesear(texto):
    """El modelo a veces pronuncia la «z» como en España. Se le escribe como suena en Latinoamérica; el subtítulo no cambia."""
    s = re.sub(r's?c(?=[eiéí])', 's', re.sub(r'S?C(?=[eiéí])', 'S', texto))
    return s.replace('z', 's').replace('Z', 'S')


def acabar(y, sr, fuerza=-23.0):
    """Quita el silencio de las orillas y deja todas las grabaciones al mismo volumen."""
    n = sr // 40
    db = 10 * np.log10(np.maximum((y[:len(y) // n * n].reshape(-1, n) ** 2).mean(1), 1e-12))
    suena = np.flatnonzero(db > db.max() - 40)
    y = y[max(0, suena[0] * n - sr // 8):(suena[-1] + 1) * n + sr // 5]
    y = y * 10 ** ((fuerza - np.median(db[suena])) / 20)
    return y * min(1, .95 / np.abs(y).max())


def decir(modelo, texto, voz, semilla):
    torch.manual_seed(semilla)
    ondas, sr = modelo.generate_voice_design(text=sesear(texto), language='Spanish', instruct=VOCES[voz] + COMUN, max_new_tokens=1200)
    return acabar(np.asarray(ondas[0], dtype=np.float32), sr), sr


def firma(modelo, y, sr):
    """Un resumen de quién habla, para saber si dos grabaciones parecen de la misma persona."""
    e = modelo.model.extract_speaker_embedding(audio=y, sr=sr).float()
    return e / e.norm()


class Copia:
    """Habla con la voz de NARRADOR."""
    def __init__(self):
        self.modelo = cargar('copia')
        self.molde = self.modelo.create_voice_clone_prompt(ref_audio=NARRADOR, ref_text=sesear(NARRADOR_DICE))
        e = self.molde[0].ref_spk_embedding.float()
        self.firma = e / e.norm()

    def toma(self, texto, semilla):
        torch.manual_seed(semilla)
        ondas, sr = self.modelo.generate_voice_clone(text=sesear(texto), language='Spanish', voice_clone_prompt=self.molde, max_new_tokens=400)
        y = acabar(np.asarray(ondas[0], dtype=np.float32), sr)
        return y, sr, float(self.firma @ firma(self.modelo, y, sr))

    def decir(self, texto, semilla=1):
        """Repite, hasta cuatro veces, si salió demasiado rápida, demasiado lenta o con una voz poco parecida."""
        mejor = None
        for i in range(4):
            y, sr, parecido = self.toma(texto, semilla + i)
            ritmo = len(texto) / (len(y) / sr)
            nota = parecido - max(0, RITMO[0] - ritmo, ritmo - RITMO[1]) / 10
            if mejor is None or nota > mejor[0]:
                mejor = (nota, y, sr, parecido, ritmo, i + 1)
            if nota >= PARECIDO:
                break
        return mejor[1:]


def grabar(textos, otra=None):
    os.makedirs(VOCES_JUEGO, exist_ok=True)
    with open(INDICE, encoding='utf-8') as f:
        indice = json.load(f)
    archivo = lambda clave: os.path.join(VOCES_JUEGO, clave + '.mp3')
    if otra:
        faltan = [t for t in textos if otra.lower() in t['texto'].lower()]
    else:
        faltan = [t for t in textos if t['clave'] not in indice or not os.path.exists(archivo(t['clave']))]
    if faltan:
        copia = Copia()
        for t in faltan:
            inicio = time.time()
            y, sr, parecido, ritmo, tomas = copia.decir(t['texto'], int(inicio) if otra else 1)
            sf.write(archivo(t['clave']), y, sr)
            indice[t['clave']] = round(len(y) / sr, 2)
            print(f"{t['clave']}  {len(y) / sr:4.1f} s  voz {parecido:.2f}  {ritmo:4.1f} letras/s  tomas {tomas}  en {time.time() - inicio:.0f} s  {t['texto'][:60]}", flush=True)
            guardar(textos, indice)
    else:
        print('Ningún texto del narrador contiene eso.' if otra else 'Todos los textos del narrador ya tienen voz.')
    guardar(textos, indice)
    for f in os.listdir(VOCES_JUEGO):  # las grabaciones de textos que ya cambiaron
        if re.fullmatch(r'[0-9a-f]{8}\.mp3', f) and f[:8] not in {t['clave'] for t in textos}:
            os.remove(os.path.join(VOCES_JUEGO, f))


def guardar(textos, indice):
    with open(INDICE, 'w', encoding='utf-8', newline='\n') as f:
        json.dump({t['clave']: indice[t['clave']] for t in textos if t['clave'] in indice}, f, indent=2)
        f.write('\n')


def muestras(voces):
    carpeta = os.path.join(RAIZ, 'output', 'narrador')
    os.makedirs(carpeta, exist_ok=True)
    modelo = cargar('modelo')
    for voz in voces or VOCES:
        t = time.time()
        y, sr = decir(modelo, MUESTRA, voz, SEMILLAS[voz])
        sf.write(os.path.join(carpeta, f'voz_{voz}.mp3'), y, sr)
        print(voz, round(len(y) / sr, 1), 's de voz, hechos en', round(time.time() - t), 's', flush=True)


if __name__ == '__main__':
    que, resto = (sys.argv[1] if len(sys.argv) > 1 else 'todo'), sys.argv[2:]
    if que == 'muestras':
        muestras(resto)
    elif que == 'todo' or (que == 'otra' and resto):
        grabar(json.loads(sys.stdin.buffer.read()), ' '.join(resto) if que == 'otra' else None)
    else:
        sys.exit(__doc__)
