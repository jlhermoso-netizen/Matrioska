// Convierte el texto Markdown de un esquema en un árbol de cajas.
//
// Reglas (las mismas que enseñará la guía de Cmd + /):
//   # Título        → título del esquema (no es una caja)
//   ## Bloque       → caja de nivel 1
//   ### Sub-bloque  → caja de nivel 2 (y así sucesivamente)
//   - Punto         → caja dentro del último título
//     - Subpunto    → cada 2 espacios (o un tabulador) bajan un nivel
//   > Nota          → nota destacada dentro de la caja anterior
//   Texto suelto    → se añade como texto de la caja anterior

export interface Nodo {
  id: string;
  texto: string;
  nivel: number; // 1 = caja grande
  hijos: Nodo[];
  notas: string[];
  linea: number; // línea del .md donde empieza, para saltar al texto
}

export interface Esquema {
  titulo: string;
  raiz: Nodo[];
}

const RE_TITULO = /^(#{1,6})\s+(.*)$/;
const RE_LISTA = /^([ \t]*)[-*+]\s+(.*)$/;
const RE_NOTA = /^\s*>\s?(.*)$/;

function sangria(espacios: string): number {
  let n = 0;
  for (const c of espacios) n += c === "\t" ? 2 : 1;
  return Math.floor(n / 2);
}

export function parsear(md: string): Esquema {
  const lineas = md.split(/\r?\n/);
  let titulo = "";
  const raiz: Nodo[] = [];
  // Pila de ancestros abiertos: cada entrada es un nodo con su nivel.
  const pila: Nodo[] = [];
  // Nivel del último título, para colgar las listas debajo.
  let nivelTitulo = 0;
  let ultimo: Nodo | null = null;

  const colgar = (nodo: Nodo) => {
    while (pila.length && pila[pila.length - 1].nivel >= nodo.nivel) pila.pop();
    const padre = pila[pila.length - 1];
    if (padre) {
      // Si hay un salto de nivel (p. ej. de 1 a 3) lo ajustamos para no dejar huecos.
      nodo.nivel = padre.nivel + 1;
      padre.hijos.push(nodo);
    } else {
      nodo.nivel = 1;
      raiz.push(nodo);
    }
    pila.push(nodo);
    ultimo = nodo;
  };

  lineas.forEach((linea, i) => {
    if (!linea.trim()) return;

    const t = linea.match(RE_TITULO);
    if (t) {
      const hashes = t[1].length;
      if (hashes === 1) {
        titulo = t[2].trim();
        pila.length = 0;
        nivelTitulo = 0;
        ultimo = null;
        return;
      }
      const nodo: Nodo = { id: `n${i}`, texto: t[2].trim(), nivel: hashes - 1, hijos: [], notas: [], linea: i };
      colgar(nodo);
      nivelTitulo = nodo.nivel;
      return;
    }

    const l = linea.match(RE_LISTA);
    if (l) {
      const nivel = nivelTitulo + 1 + sangria(l[1]);
      colgar({ id: `n${i}`, texto: l[2].trim(), nivel, hijos: [], notas: [], linea: i });
      return;
    }

    const n = linea.match(RE_NOTA);
    if (n) {
      if (ultimo) (ultimo as Nodo).notas.push(n[1].trim());
      return;
    }

    // Texto suelto: lo añadimos al último nodo (o lo convertimos en caja si no hay ninguno).
    if (ultimo) {
      (ultimo as Nodo).texto += " " + linea.trim();
    } else {
      colgar({ id: `n${i}`, texto: linea.trim(), nivel: 1, hijos: [], notas: [], linea: i });
    }
  });

  return { titulo, raiz };
}

export function contarPalabras(texto: string): number {
  return texto.split(/\s+/).filter(Boolean).length;
}

// Umbral a partir del cual una caja "va cargada" y la app sugiere resumir.
export const LIMITE_PALABRAS = 20;

// Nivel más profundo del esquema (0 si está vacío). Sirve para los botones de plegar.
export function profundidad(nodos: Nodo[]): number {
  let max = 0;
  for (const n of nodos) max = Math.max(max, n.nivel, profundidad(n.hijos));
  return max;
}
