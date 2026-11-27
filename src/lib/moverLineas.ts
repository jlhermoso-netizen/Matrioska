// Mover una línea del esquema arriba o abajo (⌥↑ / ⌥↓) llevándose sus hijos.
// La línea intercambia su sitio con el hermano de al lado (misma sangría o mismo tipo de título),
// así nunca se rompe la estructura: un punto no se cuela dentro de otro por accidente.

const RE_TITULO = /^(#{1,6})\s/;
const RE_LISTA = /^([ \t]*)[-*+]\s/;

// Rango jerárquico de una línea: cuanto menor, más "arriba" en el árbol. null = vacía.
function rango(linea: string): number | null {
  if (!linea.trim()) return null;
  const t = linea.match(RE_TITULO);
  if (t) return t[1].length;
  const l = linea.match(RE_LISTA);
  if (l) return 10 + l[1].replace(/\t/g, "  ").length;
  return 1000; // texto suelto o nota: va pegado a lo anterior
}

// Última línea del bloque que empieza en i (la línea y todo lo que cuelga de ella).
function finBloque(lineas: string[], i: number): number {
  const r = rango(lineas[i]) ?? 1000;
  let fin = i;
  for (let j = i + 1; j < lineas.length; j++) {
    const rj = rango(lineas[j]);
    if (rj === null) continue;
    if (rj <= r) break;
    fin = j;
  }
  return fin;
}

export interface ResultadoMover {
  texto: string;
  linea: number; // nueva posición de la línea movida
}

export function moverLinea(texto: string, linea: number, direccion: "arriba" | "abajo"): ResultadoMover | null {
  const lineas = texto.split("\n");
  const r = rango(lineas[linea] ?? "");
  if (r === null) return null;
  const fin = finBloque(lineas, linea);

  if (direccion === "arriba") {
    // Busca hacia arriba el hermano anterior; si antes aparece el padre, no hay hueco.
    let p = linea - 1;
    while (p >= 0) {
      const rp = rango(lineas[p]);
      if (rp !== null && rp <= r) break;
      p--;
    }
    if (p < 0 || rango(lineas[p]) !== r) return null;
    const anterior = lineas.slice(p, linea);
    const bloque = lineas.slice(linea, fin + 1);
    const nuevas = [...lineas.slice(0, p), ...bloque, ...anterior, ...lineas.slice(fin + 1)];
    return { texto: nuevas.join("\n"), linea: p };
  }

  // Abajo: el siguiente hermano empieza justo tras el bloque (saltando líneas vacías).
  let k = fin + 1;
  while (k < lineas.length && rango(lineas[k]) === null) k++;
  if (k >= lineas.length || rango(lineas[k]) !== r) return null;
  const finSiguiente = finBloque(lineas, k);
  const bloque = lineas.slice(linea, k); // incluye las vacías que lo separan
  const siguiente = lineas.slice(k, finSiguiente + 1);
  const nuevas = [...lineas.slice(0, linea), ...siguiente, ...bloque, ...lineas.slice(finSiguiente + 1)];
  return { texto: nuevas.join("\n"), linea: linea + siguiente.length };
}
