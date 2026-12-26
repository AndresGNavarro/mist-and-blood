import simbolos from './datos/simbolos.json' with { type: 'json' };

export type Marca = keyof typeof simbolos;
/** La marca de un héroe, del color del texto que la rodea. El mismo trazo se borda en los modelos 3D. */
export const simbolo = (id: Marca) => `<svg class="simbolo" viewBox="0 0 100 100" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${simbolos[id]}"/></svg>`;
