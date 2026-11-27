// Guía rápida de sintaxis (⌘ /). Clic en una fila → se inserta en el editor.
import { useEffect } from "react";

export type Insercion =
  | { tipo: "linea"; prefijo: string; ejemplo: string } // empieza una línea nueva
  | { tipo: "envolver"; marca: string; ejemplo: string }; // rodea la selección

interface Fila {
  sintaxis: string;
  que: string;
  insercion: Insercion;
}

const FILAS: Fila[] = [
  { sintaxis: "# Título", que: "Título del esquema", insercion: { tipo: "linea", prefijo: "# ", ejemplo: "Título" } },
  { sintaxis: "## Bloque", que: "Caja grande (nivel 1)", insercion: { tipo: "linea", prefijo: "## ", ejemplo: "Bloque" } },
  { sintaxis: "### Sub-bloque", que: "Caja de nivel 2 con título", insercion: { tipo: "linea", prefijo: "### ", ejemplo: "Sub-bloque" } },
  { sintaxis: "- Punto", que: "Caja dentro del bloque", insercion: { tipo: "linea", prefijo: "- ", ejemplo: "Punto" } },
  { sintaxis: "⇥ - Subpunto", que: "Un nivel más adentro (Tab)", insercion: { tipo: "linea", prefijo: "  - ", ejemplo: "Subpunto" } },
  { sintaxis: "**negrita**", que: "Concepto clave", insercion: { tipo: "envolver", marca: "**", ejemplo: "negrita" } },
  { sintaxis: "*cursiva*", que: "Autor o término en otro idioma", insercion: { tipo: "envolver", marca: "*", ejemplo: "cursiva" } },
  { sintaxis: "~~tachado~~", que: "Algo descartado o corregido", insercion: { tipo: "envolver", marca: "~~", ejemplo: "tachado" } },
  { sintaxis: "> Nota", que: "Ejemplo o aclaración", insercion: { tipo: "linea", prefijo: "> ", ejemplo: "Nota" } },
];

const ATAJOS = [
  ["⌘ B", "Negrita"],
  ["⌘ I", "Cursiva"],
  ["⌘ ⇧ X", "Tachado"],
  ["⌘ Z / ⌘ ⇧ Z", "Deshacer / rehacer"],
  ["Tab / ⇧ Tab", "Bajar o subir de nivel la línea"],
  ["⌥ ↑ / ⌥ ↓", "Mover la línea (con lo que cuelga de ella)"],
  ["Intro", "Nueva línea al mismo nivel (⇧ Intro: salto normal)"],
  ["⌘ ←", "Al principio del texto; otra vez, al inicio de la línea"],
  ["Clic en una caja", "Saltar a esa línea del texto"],
  ["⌘ E", "Ocultar o mostrar el texto"],
  ["⌘ 1 / ⌘ 2", "Vista de cajas / mapa mental"],
  ["Mapa: → / ←", "Entrar en la rama / volver al padre"],
  ["Mapa: ↑ / ↓", "Cambiar de caja al mismo nivel"],
  ["Mapa: Espacio / Intro", "Plegar o desplegar / ir al texto"],
  ["⌘ /", "Abrir o cerrar esta guía"],
];

interface Props {
  alCerrar: () => void;
  alInsertar: (i: Insercion) => void;
}

export function Guia({ alCerrar, alInsertar }: Props) {
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && alCerrar();
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [alCerrar]);

  return (
    <div className="guia-fondo" onMouseDown={(e) => e.target === e.currentTarget && alCerrar()}>
      <div className="guia" role="dialog" aria-modal="true" aria-label="Guía de sintaxis">
        <div className="guia-cabecera">
          <h2>Guía rápida</h2>
          <kbd>⌘ /</kbd>
        </div>
        <div className="guia-filas">
          {FILAS.map((f) => (
            <button
              key={f.sintaxis}
              className="guia-fila"
              onClick={() => {
                alInsertar(f.insercion);
                alCerrar();
              }}
            >
              <code>{f.sintaxis}</code>
              <span>{f.que}</span>
            </button>
          ))}
        </div>
        <div className="guia-atajos">
          {ATAJOS.map(([k, v]) => (
            <div key={k}>
              <kbd>{k}</kbd> <span>{v}</span>
            </div>
          ))}
        </div>
        <p className="guia-pie">Clic en una fila para insertarla donde está el cursor · Esc para cerrar</p>
      </div>
    </div>
  );
}
