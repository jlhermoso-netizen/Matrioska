// Vista de mapa mental: el esquema se abre de izquierda a derecha, con ramas.
// Mismo árbol y mismo plegado que la vista de cajas.
//
// Teclado (con el mapa enfocado):
//   → entra en la rama (la despliega si estaba plegada)   ← vuelve al padre
//   ↑ ↓ cambia de caja al mismo nivel                      Espacio pliega / despliega
//   Intro va a esa línea del texto                         Esc quita la selección
import { useEffect, useMemo, useRef, useState } from "react";
import { contarPalabras, LIMITE_PALABRAS, type Esquema, type Nodo } from "../lib/parser";
import { TextoEnLinea } from "./TextoEnLinea";

interface Props {
  esquema: Esquema;
  plegarDesde: number | null;
  alPulsar: (linea: number) => void;
  estilo?: string;
}

const ZOOMS = [0.5, 0.65, 0.8, 1, 1.2, 1.4];
const RAIZ = "raiz";

interface Info {
  nodo: Nodo | null; // null = la raíz (título)
  padre: string | null;
  profundidad: number;
}

export function VistaMapa({ esquema, plegarDesde, alPulsar, estilo = "clasico" }: Props) {
  const [zoom, setZoom] = useState(3);
  const [abiertas, setAbiertas] = useState<Record<string, boolean>>({});
  const [sel, setSel] = useState<string | null>(null);
  const lienzo = useRef<HTMLDivElement>(null);

  // El plegado por nivel de la barra de arriba anula los plegados a mano.
  useEffect(() => setAbiertas({}), [plegarDesde]);

  // Índice de todos los nodos: padre y profundidad de cada uno.
  const indice = useMemo(() => {
    const m = new Map<string, Info>();
    m.set(RAIZ, { nodo: null, padre: null, profundidad: 0 });
    const recorrer = (nodos: Nodo[], padre: string, prof: number) => {
      for (const n of nodos) {
        m.set(n.id, { nodo: n, padre, profundidad: prof });
        recorrer(n.hijos, n.id, prof + 1);
      }
    };
    recorrer(esquema.raiz, RAIZ, 1);
    return m;
  }, [esquema]);

  // Si el nodo seleccionado desaparece al editar, quitamos la selección.
  useEffect(() => {
    if (sel && !indice.has(sel)) setSel(null);
  }, [indice, sel]);

  const estaAbierta = (n: Nodo) => abiertas[n.id] ?? (plegarDesde === null || n.nivel < plegarDesde);
  const hijosDe = (id: string): Nodo[] => {
    if (id === RAIZ) return esquema.raiz;
    const n = indice.get(id)?.nodo;
    return n && estaAbierta(n) ? n.hijos : [];
  };

  // Nodos visibles en orden de lectura, para saltar entre primos con ↑ ↓.
  const visibles = (): string[] => {
    const res: string[] = [RAIZ];
    const recorrer = (nodos: Nodo[]) => {
      for (const n of nodos) {
        res.push(n.id);
        if (estaAbierta(n)) recorrer(n.hijos);
      }
    };
    recorrer(esquema.raiz);
    return res;
  };

  // Lleva la caja seleccionada a la vista.
  useEffect(() => {
    if (!sel) return;
    const el = lienzo.current?.querySelector(`[data-id="${sel}"]`);
    el?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
  }, [sel]);

  // Al entrar en el mapa, se enfoca para poder usar el teclado directamente.
  useEffect(() => {
    lienzo.current?.focus({ preventScroll: true });
  }, []);

  const alternar = (n: Nodo) => setAbiertas((a) => ({ ...a, [n.id]: !estaAbierta(n) }));

  const alTeclear = (e: React.KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const actual = sel ?? RAIZ;
    const info = indice.get(actual);
    if (!info) return;
    const mover = (id: string | null | undefined) => {
      e.preventDefault();
      if (id) setSel(id);
    };

    switch (e.key) {
      case "ArrowRight": {
        if (!sel) return mover(RAIZ);
        const n = info.nodo;
        if (n && n.hijos.length && !estaAbierta(n)) {
          e.preventDefault();
          setAbiertas((a) => ({ ...a, [n.id]: true }));
          setSel(n.hijos[0].id);
          return;
        }
        return mover(hijosDe(actual)[0]?.id);
      }
      case "ArrowLeft":
        return mover(sel ? info.padre : RAIZ);
      case "ArrowUp":
      case "ArrowDown": {
        if (!sel) return mover(RAIZ);
        const delta = e.key === "ArrowUp" ? -1 : 1;
        const hermanos = info.padre ? hijosDe(info.padre).map((h) => h.id) : [RAIZ];
        const i = hermanos.indexOf(actual);
        if (hermanos[i + delta]) return mover(hermanos[i + delta]);
        // En el borde del grupo: salta a la caja visible más cercana del mismo nivel.
        const mismoNivel = visibles().filter((id) => indice.get(id)?.profundidad === info.profundidad);
        return mover(mismoNivel[mismoNivel.indexOf(actual) + delta]);
      }
      case " ":
        if (info.nodo?.hijos.length) {
          e.preventDefault();
          alternar(info.nodo);
        }
        return;
      case "Enter":
        if (info.nodo) {
          e.preventDefault();
          alPulsar(info.nodo.linea);
        }
        return;
      case "Escape":
        if (sel) {
          e.preventDefault();
          setSel(null);
        }
        return;
    }
  };

  if (!esquema.raiz.length && !esquema.titulo) {
    return <div className="vacio">Empieza a escribir y aquí aparecerá el mapa.</div>;
  }

  const rama = (nodo: Nodo, indiceBloque?: number): React.ReactNode => {
    const abierta = estaAbierta(nodo);
    const tieneHijos = nodo.hijos.length > 0;
    const cargada = contarPalabras(nodo.texto) > LIMITE_PALABRAS;
    return (
      <div className={`mapa-rama${indiceBloque !== undefined ? ` bloque-${indiceBloque % 6}` : ""}`} key={nodo.id}>
        <div className="mapa-nodo">
          <div
            data-id={nodo.id}
            className={`mapa-etiqueta nivel-${Math.min(nodo.nivel, 4)}${cargada ? " cargada" : ""}${sel === nodo.id ? " seleccionada" : ""}`}
          >
            <button
              className="mapa-texto"
              tabIndex={-1}
              onClick={() => setSel(nodo.id)}
              onDoubleClick={() => alPulsar(nodo.linea)}
              title={cargada ? "Mucho texto: ¿lo puedes resumir? · Doble clic: ir al texto" : "Doble clic: ir al texto"}
            >
              <TextoEnLinea texto={nodo.texto} />
            </button>
            {nodo.notas.length > 0 && (
              <span className="mapa-nota" title={nodo.notas.join("\n")} aria-label={`Nota: ${nodo.notas.join(". ")}`}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>
              </span>
            )}
          </div>
          {tieneHijos && (
            <button
              className={`mapa-plegar${abierta ? "" : " plegada"}`}
              tabIndex={-1}
              onClick={() => alternar(nodo)}
              aria-label={abierta ? "Plegar rama" : `Desplegar ${nodo.hijos.length} ramas`}
            >
              {abierta ? "−" : nodo.hijos.length}
            </button>
          )}
          {tieneHijos && abierta && <div className="mapa-hijos">{nodo.hijos.map((h) => rama(h))}</div>}
        </div>
      </div>
    );
  };

  return (
    <div className="mapa-marco">
      <div className="mapa-zoom" role="group" aria-label="Zoom">
        <button aria-label="Alejar" disabled={zoom === 0} onClick={() => setZoom((z) => Math.max(0, z - 1))}>−</button>
        <button className="mapa-zoom-valor" onClick={() => setZoom(3)} title="Tamaño normal">
          {Math.round(ZOOMS[zoom] * 100)} %
        </button>
        <button aria-label="Acercar" disabled={zoom === ZOOMS.length - 1} onClick={() => setZoom((z) => Math.min(ZOOMS.length - 1, z + 1))}>+</button>
      </div>
      <div
        className="mapa-lienzo"
        ref={lienzo}
        tabIndex={0}
        onKeyDown={alTeclear}
        aria-label="Mapa mental. Flechas para moverte, Intro para ir al texto"
        onMouseDown={(e) => e.target === e.currentTarget && setSel(null)}
      >
        <div className="mapa" data-estilo={estilo} style={{ zoom: ZOOMS[zoom] } as React.CSSProperties}>
          <div className="mapa-nodo">
            <div
              data-id={RAIZ}
              className={`mapa-etiqueta raiz${sel === RAIZ ? " seleccionada" : ""}`}
              onClick={() => setSel(RAIZ)}
            >
              {esquema.titulo || "Esquema"}
            </div>
            {esquema.raiz.length > 0 && <div className="mapa-hijos">{esquema.raiz.map((n, i) => rama(n, i))}</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
