import { useState } from "react";
import { contarPalabras, LIMITE_PALABRAS, type Esquema, type Nodo } from "../lib/parser";
import { TextoEnLinea } from "./TextoEnLinea";

interface Props {
  esquema: Esquema;
  plegarDesde: number | null; // null = todo abierto; 1 = solo cajas grandes...
  alPulsar: (linea: number) => void;
}

export function VistaCajas({ esquema, plegarDesde, alPulsar }: Props) {
  if (!esquema.raiz.length && !esquema.titulo) {
    return (
      <div className="vacio">
        Empieza a escribir a la izquierda. Pulsa <kbd>⌘ /</kbd> para ver la guía.
      </div>
    );
  }
  return (
    <div className="cajas">
      {esquema.titulo && <h1 className="cajas-titulo">{esquema.titulo}</h1>}
      {esquema.raiz.map((n, i) => (
        <Caja key={n.id} nodo={n} plegarDesde={plegarDesde} alPulsar={alPulsar} bloque={i} />
      ))}
    </div>
  );
}

function Caja({ nodo, plegarDesde, alPulsar, bloque }: { nodo: Nodo; bloque?: number } & Omit<Props, "esquema">) {
  // Plegado manual de cada caja; el botón de nivel global lo sobreescribe al cambiar.
  const [abiertaManual, setAbiertaManual] = useState<boolean | null>(null);
  const [ultimoPlegado, setUltimoPlegado] = useState(plegarDesde);
  if (ultimoPlegado !== plegarDesde) {
    setUltimoPlegado(plegarDesde);
    setAbiertaManual(null);
  }
  const abiertaPorNivel = plegarDesde === null || nodo.nivel < plegarDesde;
  const abierta = abiertaManual ?? abiertaPorNivel;
  const tieneHijos = nodo.hijos.length > 0 || nodo.notas.length > 0;
  const palabras = contarPalabras(nodo.texto);
  const cargada = palabras > LIMITE_PALABRAS;
  // Si todos los hijos son cortos y sin nietos, se colocan en rejilla, como en el boceto.
  const enRejilla =
    nodo.hijos.length >= 2 &&
    nodo.hijos.length <= 4 &&
    nodo.hijos.every((h) => !h.hijos.length && !h.notas.length && contarPalabras(h.texto) <= 6);

  return (
    <div className={`caja nivel-${Math.min(nodo.nivel, 4)}${cargada ? " cargada" : ""}${bloque !== undefined ? ` bloque-${bloque % 6}` : ""}`}>
      <div className="caja-cabecera">
        {tieneHijos ? (
          <button
            className={`plegar${abierta ? " abierta" : ""}`}
            aria-label={abierta ? "Plegar" : "Desplegar"}
            onClick={() => setAbiertaManual(!abierta)}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="9 6 15 12 9 18" />
            </svg>
          </button>
        ) : null}
        <button className="caja-texto" onClick={() => alPulsar(nodo.linea)} title="Ir al texto">
          <TextoEnLinea texto={nodo.texto} />
        </button>
        {!abierta && tieneHijos && <span className="contador">{nodo.hijos.length}</span>}
      </div>

      {cargada && (
        <div className="aviso">
          Mucho texto · {palabras} palabras. ¿Lo puedes resumir en una idea?
        </div>
      )}

      {abierta && tieneHijos && (
        <div className="caja-cuerpo">
          {nodo.notas.map((n, i) => (
            <div key={i} className="nota">
              <TextoEnLinea texto={n} />
            </div>
          ))}
          {nodo.hijos.length > 0 && (
            <div
              className={enRejilla ? "hijos rejilla" : "hijos"}
              style={enRejilla ? { gridTemplateColumns: `repeat(${nodo.hijos.length}, minmax(0, 1fr))` } : undefined}
            >
              {nodo.hijos.map((h) => (
                <Caja key={h.id} nodo={h} plegarDesde={plegarDesde} alPulsar={alPulsar} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
