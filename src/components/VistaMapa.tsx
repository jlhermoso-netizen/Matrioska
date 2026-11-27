// Vista de mapa mental: el esquema se abre de izquierda a derecha, con ramas.
// Mismo árbol y mismo plegado que la vista de cajas.
import { useState } from "react";
import { contarPalabras, LIMITE_PALABRAS, type Esquema, type Nodo } from "../lib/parser";
import { TextoEnLinea } from "./TextoEnLinea";

interface Props {
  esquema: Esquema;
  plegarDesde: number | null;
  alPulsar: (linea: number) => void;
}

const ZOOMS = [0.5, 0.65, 0.8, 1, 1.2, 1.4];

export function VistaMapa({ esquema, plegarDesde, alPulsar }: Props) {
  const [zoom, setZoom] = useState(3);

  if (!esquema.raiz.length && !esquema.titulo) {
    return <div className="vacio">Empieza a escribir y aquí aparecerá el mapa.</div>;
  }

  return (
    <div className="mapa-marco">
      <div className="mapa-zoom" role="group" aria-label="Zoom">
        <button aria-label="Alejar" disabled={zoom === 0} onClick={() => setZoom((z) => Math.max(0, z - 1))}>−</button>
        <button className="mapa-zoom-valor" onClick={() => setZoom(3)} title="Tamaño normal">
          {Math.round(ZOOMS[zoom] * 100)} %
        </button>
        <button aria-label="Acercar" disabled={zoom === ZOOMS.length - 1} onClick={() => setZoom((z) => Math.min(ZOOMS.length - 1, z + 1))}>+</button>
      </div>
      <div className="mapa-lienzo">
        <div className="mapa" style={{ zoom: ZOOMS[zoom] } as React.CSSProperties}>
          <div className="mapa-nodo">
            <div className="mapa-etiqueta raiz">{esquema.titulo || "Esquema"}</div>
            {esquema.raiz.length > 0 && (
              <div className="mapa-hijos">
                {esquema.raiz.map((n) => (
                  <Rama key={n.id} nodo={n} plegarDesde={plegarDesde} alPulsar={alPulsar} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Rama({ nodo, plegarDesde, alPulsar }: { nodo: Nodo } & Omit<Props, "esquema">) {
  const [abiertaManual, setAbiertaManual] = useState<boolean | null>(null);
  const [ultimoPlegado, setUltimoPlegado] = useState(plegarDesde);
  if (ultimoPlegado !== plegarDesde) {
    setUltimoPlegado(plegarDesde);
    setAbiertaManual(null);
  }
  const abierta = abiertaManual ?? (plegarDesde === null || nodo.nivel < plegarDesde);
  const tieneHijos = nodo.hijos.length > 0;
  const cargada = contarPalabras(nodo.texto) > LIMITE_PALABRAS;

  return (
    <div className="mapa-rama">
      <div className="mapa-nodo">
        <div className={`mapa-etiqueta nivel-${Math.min(nodo.nivel, 4)}${cargada ? " cargada" : ""}`}>
          <button className="mapa-texto" onClick={() => alPulsar(nodo.linea)} title={cargada ? "Mucho texto: ¿lo puedes resumir?" : "Ir al texto"}>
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
            onClick={() => setAbiertaManual(!abierta)}
            aria-label={abierta ? "Plegar rama" : `Desplegar ${nodo.hijos.length} ramas`}
          >
            {abierta ? "−" : nodo.hijos.length}
          </button>
        )}
        {tieneHijos && abierta && (
          <div className="mapa-hijos">
            {nodo.hijos.map((h) => (
              <Rama key={h.id} nodo={h} plegarDesde={plegarDesde} alPulsar={alPulsar} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
