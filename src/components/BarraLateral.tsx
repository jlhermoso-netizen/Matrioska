// Explorador de carpetas tipo VS Code: árbol plegable, arrastrar y soltar para mover.
import { useEffect, useState } from "react";
import { padreDe, type Entrada } from "../lib/archivos";

interface Props {
  arbol: Entrada[];
  raiz: string;
  activo: string | null;
  alAbrir: (ruta: string) => void;
  alCrearEsquema: (carpeta: string, nombre: string) => void;
  alCrearCarpeta: (carpeta: string, nombre: string) => void;
  alMover: (origen: string, carpetaDestino: string) => void;
  alCambiarCarpeta: () => void;
}

const CLAVE_ABIERTAS = "matrioska.abiertas";
const TIPO_ARRASTRE = "application/x-matrioska-ruta";

function leerAbiertas(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(CLAVE_ABIERTAS) ?? "[]"));
  } catch {
    return new Set();
  }
}

export function BarraLateral(props: Props) {
  const { arbol, raiz, activo, alCrearEsquema, alCrearCarpeta, alMover, alCambiarCarpeta } = props;
  const [abiertas, setAbiertas] = useState<Set<string>>(leerAbiertas);
  const [seleccionada, setSeleccionada] = useState<string | null>(null);
  const [sobre, setSobre] = useState<string | null>(null); // carpeta sobre la que se arrastra
  const [creando, setCreando] = useState<null | "esquema" | "carpeta">(null);
  const [nombre, setNombre] = useState("");

  useEffect(() => {
    try {
      localStorage.setItem(CLAVE_ABIERTAS, JSON.stringify([...abiertas]));
    } catch {
      /* sin almacenamiento: no pasa nada */
    }
  }, [abiertas]);

  // Al abrir un fichero, despliega las carpetas que lo contienen.
  useEffect(() => {
    if (!activo) return;
    setAbiertas((prev) => {
      const nuevo = new Set(prev);
      let p = padreDe(activo);
      while (p.length > raiz.length && p.startsWith(raiz)) {
        nuevo.add(p);
        p = padreDe(p);
      }
      return nuevo;
    });
  }, [activo, raiz]);

  const alternar = (ruta: string) =>
    setAbiertas((prev) => {
      const nuevo = new Set(prev);
      nuevo.has(ruta) ? nuevo.delete(ruta) : nuevo.add(ruta);
      return nuevo;
    });

  // Dónde se crean las cosas nuevas: carpeta seleccionada, si no la del fichero abierto, si no la raíz.
  const destino = seleccionada ?? (activo ? padreDe(activo) : raiz);
  const destinoNombre = destino === raiz ? "la carpeta principal" : destino.split("/").pop();

  const confirmar = () => {
    if (nombre.trim()) {
      if (creando === "esquema") alCrearEsquema(destino, nombre);
      else alCrearCarpeta(destino, nombre);
      if (creando === "carpeta") setAbiertas((p) => new Set(p).add(destino));
    }
    setCreando(null);
  };

  const soltarEn = (carpeta: string) => (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setSobre(null);
    const origen = e.dataTransfer.getData(TIPO_ARRASTRE);
    if (origen) {
      alMover(origen, carpeta);
      setAbiertas((p) => new Set(p).add(carpeta));
    }
  };

  const zonaSoltar = (carpeta: string) => ({
    onDragOver: (e: React.DragEvent) => {
      if (!e.dataTransfer.types.includes(TIPO_ARRASTRE)) return;
      e.preventDefault();
      e.stopPropagation();
      e.dataTransfer.dropEffect = "move";
      setSobre(carpeta);
    },
    onDrop: soltarEn(carpeta),
  });

  const pintar = (entradas: Entrada[], nivel: number): React.ReactNode =>
    entradas.map((en) => {
      const sangria = { paddingLeft: 8 + nivel * 14 };
      const arrastrable = {
        draggable: true,
        onDragStart: (e: React.DragEvent) => {
          e.dataTransfer.setData(TIPO_ARRASTRE, en.ruta);
          e.dataTransfer.effectAllowed = "move";
        },
        onDragEnd: () => setSobre(null),
      };

      if (!en.esCarpeta) {
        return (
          <button
            key={en.ruta}
            className={`fila fichero${en.ruta === activo ? " activo" : ""}`}
            style={sangria}
            onClick={() => {
              setSeleccionada(null);
              props.alAbrir(en.ruta);
            }}
            {...arrastrable}
          >
            <IconoFichero />
            <span>{en.nombre}</span>
          </button>
        );
      }

      const abierta = abiertas.has(en.ruta);
      return (
        <div key={en.ruta} className={`carpeta${sobre === en.ruta ? " sobre" : ""}`} {...zonaSoltar(en.ruta)}>
          <button
            className={`fila${seleccionada === en.ruta ? " seleccionada" : ""}`}
            style={sangria}
            onClick={() => {
              alternar(en.ruta);
              setSeleccionada(en.ruta);
            }}
            aria-expanded={abierta}
            {...arrastrable}
          >
            <svg className={`flecha${abierta ? " abierta" : ""}`} width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="9 6 15 12 9 18" />
            </svg>
            <IconoCarpeta abierta={abierta} />
            <span>{en.nombre}</span>
          </button>
          {abierta && (
            <div className="hijos-carpeta">
              {en.hijos.length ? pintar(en.hijos, nivel + 1) : (
                <span className="fila vacia" style={{ paddingLeft: 8 + (nivel + 1) * 14 + 26 }}>Vacía</span>
              )}
            </div>
          )}
        </div>
      );
    });

  return (
    <nav className="lateral" aria-label="Explorador de esquemas">
      <div className="lateral-cabecera">
        <span>Esquemas</span>
        <div className="lateral-iconos">
          <button aria-label={`Nuevo esquema en ${destinoNombre}`} title={`Nuevo esquema en ${destinoNombre}`} onClick={() => { setCreando("esquema"); setNombre(""); }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><polyline points="14 3 14 8 19 8" /><line x1="12" y1="12" x2="12" y2="17" /><line x1="9.5" y1="14.5" x2="14.5" y2="14.5" /></svg>
          </button>
          <button aria-label={`Nueva carpeta en ${destinoNombre}`} title={`Nueva carpeta en ${destinoNombre}`} onClick={() => { setCreando("carpeta"); setNombre(""); }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><line x1="12" y1="10" x2="12" y2="16" /><line x1="9" y1="13" x2="15" y2="13" /></svg>
          </button>
        </div>
      </div>

      {creando && (
        <form className="crear" onSubmit={(e) => { e.preventDefault(); confirmar(); }}>
          <label>
            {creando === "esquema" ? "Nuevo esquema" : "Nueva carpeta"} en {destinoNombre}
            <input
              autoFocus
              value={nombre}
              placeholder={creando === "esquema" ? "Tema 4 · Actitudes" : "Psicología Social"}
              onChange={(e) => setNombre(e.target.value)}
              onKeyDown={(e) => e.key === "Escape" && setCreando(null)}
            />
          </label>
          <span className="crear-pista">Intro para crear · Esc para cancelar</span>
        </form>
      )}

      <div
        className={`arbol${sobre === raiz ? " sobre" : ""}`}
        {...zonaSoltar(raiz)}
        onClick={(e) => e.target === e.currentTarget && setSeleccionada(null)}
      >
        {arbol.length ? pintar(arbol, 0) : <p className="lateral-vacio">Todavía no hay nada. Crea una carpeta o un esquema con los botones de arriba.</p>}
      </div>

      <div className="lateral-pie">
        <span title={raiz}>{raiz.split("/").pop()}</span>
        <button className="enlace" onClick={alCambiarCarpeta}>Cambiar</button>
      </div>
    </nav>
  );
}

function IconoFichero() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="icono">
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <polyline points="14 3 14 8 19 8" />
    </svg>
  );
}

function IconoCarpeta({ abierta }: { abierta: boolean }) {
  return abierta ? (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="icono carpeta-icono">
      <path d="M3 7a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v1H7.5a2 2 0 0 0-1.9 1.4L3 19z" />
      <path d="M5.6 11.4A2 2 0 0 1 7.5 10H21l-2.6 7.6A2 2 0 0 1 16.5 19H3z" />
    </svg>
  ) : (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="icono carpeta-icono">
      <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    </svg>
  );
}
