import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BarraLateral } from "./components/BarraLateral";
import { Editor, type EditorRef } from "./components/Editor";
import { VistaCajas } from "./components/VistaCajas";
import {
  carpetaGuardada,
  crearAsignatura,
  crearEsquema,
  elegirCarpeta,
  guardar,
  leer,
  leerCarpeta,
  type Grupo,
} from "./lib/archivos";
import { parsear } from "./lib/parser";

const CLAVE_ULTIMO = "matrioska.ultimo";
const nombreDe = (ruta: string) => ruta.split("/").pop()!.replace(/\.md$/i, "");

export default function App() {
  const [raiz, setRaiz] = useState<string | null>(carpetaGuardada());
  const [grupos, setGrupos] = useState<Grupo[]>([]);
  const [activo, setActivo] = useState<string | null>(null);
  const [texto, setTexto] = useState("");
  const [estado, setEstado] = useState<"guardado" | "pendiente" | "error">("guardado");
  const [plegarDesde, setPlegarDesde] = useState<number | null>(null);
  const editor = useRef<EditorRef>(null);
  const pendiente = useRef<{ ruta: string; texto: string } | null>(null);
  const temporizador = useRef<number>();

  const esquema = useMemo(() => parsear(texto), [texto]);

  const refrescar = useCallback(async (carpeta: string) => {
    try {
      setGrupos(await leerCarpeta(carpeta));
    } catch (e) {
      console.error(e);
      setGrupos([]);
    }
  }, []);

  // Guarda en disco lo que haya pendiente (al cambiar de fichero o tras una pausa al escribir).
  const volcar = useCallback(async () => {
    window.clearTimeout(temporizador.current);
    const p = pendiente.current;
    if (!p) return;
    pendiente.current = null;
    try {
      await guardar(p.ruta, p.texto);
      setEstado("guardado");
    } catch (e) {
      console.error(e);
      setEstado("error");
    }
  }, []);

  const abrir = useCallback(
    async (ruta: string) => {
      await volcar();
      try {
        setTexto(await leer(ruta));
        setActivo(ruta);
        localStorage.setItem(CLAVE_ULTIMO, ruta);
      } catch (e) {
        console.error(e);
      }
    },
    [volcar],
  );

  useEffect(() => {
    if (!raiz) return;
    refrescar(raiz).then(() => {
      const ultimo = localStorage.getItem(CLAVE_ULTIMO);
      if (ultimo && ultimo.startsWith(raiz)) abrir(ultimo);
    });
  }, [raiz, refrescar, abrir]);

  const alCambiarTexto = (nuevo: string) => {
    setTexto(nuevo);
    if (!activo) return;
    pendiente.current = { ruta: activo, texto: nuevo };
    setEstado("pendiente");
    window.clearTimeout(temporizador.current);
    temporizador.current = window.setTimeout(volcar, 600);
  };

  const cambiarCarpeta = async () => {
    await volcar();
    const nueva = await elegirCarpeta();
    if (nueva) {
      setActivo(null);
      setTexto("");
      setRaiz(nueva);
    }
  };

  if (!raiz) {
    return (
      <div className="bienvenida">
        <img src="/icon.svg" alt="" width={120} height={120} />
        <h1>Matrioska</h1>
        <p>
          Elige la carpeta donde quieres guardar tus esquemas. Cada subcarpeta será una asignatura y cada
          fichero <code>.md</code>, un tema.
        </p>
        <button className="primario grande" onClick={cambiarCarpeta}>
          Elegir carpeta
        </button>
      </div>
    );
  }

  const niveles: { etiqueta: string; valor: number | null }[] = [
    { etiqueta: "1", valor: 1 },
    { etiqueta: "2", valor: 2 },
    { etiqueta: "3", valor: 3 },
    { etiqueta: "Todo", valor: null },
  ];
  const grupoActivo = grupos.find((g) => g.ficheros.some((f) => f.ruta === activo));

  return (
    <div className="app">
      <header className="barra">
        <div className="barra-izq">
          <img src="/icon.svg" alt="" width={26} height={26} />
          <span className="marca">Matrioska</span>
          {activo && (
            <span className="ruta">
              {grupoActivo && grupoActivo.nombre !== "Sueltos" ? `${grupoActivo.nombre} / ` : ""}
              {nombreDe(activo)}
            </span>
          )}
        </div>
        <div className="barra-der">
          <div className="plegado" role="group" aria-label="Plegar hasta nivel">
            <span>Plegar</span>
            {niveles.map((n) => (
              <button
                key={n.etiqueta}
                className={plegarDesde === n.valor ? "activo" : ""}
                onClick={() => setPlegarDesde(n.valor)}
              >
                {n.etiqueta}
              </button>
            ))}
          </div>
          <span className={`estado ${estado}`}>
            {estado === "guardado" ? "Guardado" : estado === "pendiente" ? "Guardando…" : "Error al guardar"}
          </span>
        </div>
      </header>

      <div className="cuerpo">
        <BarraLateral
          grupos={grupos}
          raiz={raiz}
          activo={activo}
          alAbrir={abrir}
          alCambiarCarpeta={cambiarCarpeta}
          alCrearEsquema={async (carpeta, nombre) => {
            const ruta = await crearEsquema(carpeta, nombre);
            await refrescar(raiz);
            abrir(ruta);
          }}
          alCrearAsignatura={async (nombre) => {
            await crearAsignatura(raiz, nombre);
            refrescar(raiz);
          }}
        />
        {activo ? (
          <>
            <Editor ref={editor} valor={texto} alCambiar={alCambiarTexto} nombre={nombreDe(activo)} />
            <section className="vista" aria-label="Vista de cajas">
              <VistaCajas esquema={esquema} plegarDesde={plegarDesde} alPulsar={(l) => editor.current?.irALinea(l)} />
            </section>
          </>
        ) : (
          <div className="sin-fichero">Elige un esquema a la izquierda o crea uno nuevo.</div>
        )}
      </div>
    </div>
  );
}
