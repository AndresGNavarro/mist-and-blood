"""Exportar las posturas de la taberna a una carpeta de trabajo aislada."""
import sys
from pathlib import Path

raiz = Path.cwd()
sys.path.insert(0, str(raiz / 'arte3d'))
import taller, apertura, sentados  # noqa: E402

heroe = sys.argv[sys.argv.index('--') + 1]
destino = Path(__file__).resolve().parent
(destino / 'public' / 'heroes').mkdir(parents=True, exist_ok=True)
(destino / 'arte3d').mkdir(exist_ok=True)
taller.AQUI = str(destino / 'arte3d')
apertura.PIEZAS = {heroe: apertura.PIEZAS[heroe]}
sentados.exportar()
apertura.exportar()
