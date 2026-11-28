import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Apariencia, ESTILOS_MAPA, TEMAS, type EstiloMapa, type Tema } from "./components/Apariencia";
import { BarraLateral } from "./components/BarraLateral";
import { Editor, type EditorRef } from "./components/Editor";
import { Guia } from "./components/Guia";
import { VistaCajas } from "./components/VistaCajas";
import { VistaMapa } from "./components/VistaMapa";
import {
  carpetaGuardada,
  crearCarpeta,
  crearEsquema,
  elegirCarpeta,
  guardar,
  leer,
  leerArbol,
  mover,
  type Entrada,
} from "./lib/archivos";
import { parsear, profundidad } from "./lib/parser";

const CLAVE_ULTIMO = "matrioska.ultimo";
const CLAVE_VISTA = "matrioska.vista";
const CLAVE_TEXTO = "matrioska.textoVisible";
const CLAVE_TEMA = "matrioska.tema";
const CLAVE_ESTILO = "matrioska.estiloMapa";
const CLAVE_BLOQUES = "matrioska.colorBloques";

const leerPref = (clave: string, defecto: string) => {
  try {
    return localStorage.getItem(clave) ?? defecto;
  } catch {
    return defecto;
  }
};
const guardarPref = (clave: string, valor: string) => {
  try {
    localStorage.setItem(clave, valor);
  } catch {
    /* sin almacenamiento */
  }
};
const nombreDe = (ruta: string) => ruta.split("/").pop()!.replace(/\.md$/i, "");

// ⌘ / abre la guía. En teclado español la "/" es ⇧7, así que aceptamos también ⌘⇧7.
const esAtajoGuia = (e: KeyboardEvent) =>
  (e.metaKey || e.ctrlKey) && (e.key === "/" || e.code === "Slash" || (e.shiftKey && e.code === "Digit7"));

export default function App() {
  const [raiz, setRaiz] = useState<string | null>(carpetaGuardada());
  const [arbol, setArbol] = useState<Entrada[]>([]);
  const [activo, setActivo] = useState<string | null>(null);
  const [texto, setTexto] = useState("");
  const [estado, setEstado] = useState<"guardado" | "pendiente" | "error">("guardado");
  const [plegarDesde, setPlegarDesde] = useState<number | null>(null);
  const [guiaAbierta, setGuiaAbierta] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [vistaModo, setVistaModo] = useState<"cajas" | "mapa">(() => (leerPref(CLAVE_VISTA, "cajas") === "mapa" ? "mapa" : "cajas"));
  const [textoVisible, setTextoVisible] = useState(() => leerPref(CLAVE_TEXTO, "1") === "1");

  const [tema, setTema] = useState<Tema>(() => {
    const t = leerPref(CLAVE_TEMA, "azul");
    return (TEMAS.some((x) => x.id === t) ? t : "azul") as Tema;
  });
  const [estiloMapa, setEstiloMapa] = useState<EstiloMapa>(() => {
    const e = leerPref(CLAVE_ESTILO, "clasico");
    return (ESTILOS_MAPA.some((x) => x.id === e) ? e : "clasico") as EstiloMapa;
  });
  const [colorBloques, setColorBloques] = useState(() => leerPref(CLAVE_BLOQUES, "0") === "1");
  const [aparienciaAbierta, setAparienciaAbierta] = useState(false);

  // El tema y el color por bloque se aplican en <html> para que lo vea toda la app.
  useEffect(() => {
    document.documentElement.dataset.tema = tema;
    guardarPref(CLAVE_TEMA, tema);
  }, [tema]);
  useEffect(() => {
    document.documentElement.dataset.bloques = colorBloques ? "1" : "0";
    guardarPref(CLAVE_BLOQUES, colorBloques ? "1" : "0");
  }, [colorBloques]);
  useEffect(() => guardarPref(CLAVE_ESTILO, estiloMapa), [estiloMapa]);

  useEffect(() => guardarPref(CLAVE_VISTA, vistaModo), [vistaModo]);
  useEffect(() => guardarPref(CLAVE_TEXTO, textoVisible ? "1" : "0"), [textoVisible]);
  const editor = useRef<EditorRef>(null);
  const pendiente = useRef<{ ruta: string; texto: string } | null>(null);
  const temporizador = useRef<number>();

  const esquema = useMemo(() => parsear(texto), [texto]);
  const maxNivel = useMemo(() => profundidad(esquema.raiz), [esquema]);

  // Si el esquema pierde niveles, el plegado elegido puede dejar de existir: volvemos a "Todo".
  useEffect(() => {
    if (plegarDesde !== null && plegarDesde >= maxNivel) setPlegarDesde(null);
  }, [maxNivel, plegarDesde]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (esAtajoGuia(e)) {
        e.preventDefault();
        setGuiaAbierta((a) => !a);
        return;
      }
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return;
      if (e.key.toLowerCase() === "e") {
        e.preventDefault();
        setTextoVisible((v) => !v);
      } else if (e.key === "1") {
        e.preventDefault();
        setVistaModo("cajas");
      } else if (e.key === "2") {
        e.preventDefault();
        setVistaModo("mapa");
      }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, []);

  useEffect(() => {
    if (!aviso) return;
    const t = window.setTimeout(() => setAviso(null), 4000);
    return () => window.clearTimeout(t);
  }, [aviso]);

  const refrescar = useCallback(async (carpeta: string) => {
    try {
      setArbol(await leerArbol(carpeta));
    } catch (e) {
      console.error(e);
      setArbol([]);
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

  const moverEntrada = async (origen: string, destino: string) => {
    if (!raiz) return;
    await volcar();
    try {
      const nueva = await mover(origen, destino);
      // Si lo movido es (o contiene) el fichero abierto, actualizamos su ruta.
      if (activo && nueva !== origen && (activo === origen || activo.startsWith(origen + "/"))) {
        const rutaActiva = nueva + activo.slice(origen.length);
        setActivo(rutaActiva);
        localStorage.setItem(CLAVE_ULTIMO, rutaActiva);
      }
      await refrescar(raiz);
    } catch (e) {
      console.error(e);
      setAviso(e instanceof Error ? e.message : "No se pudo mover");
    }
  };

  // Clic en una caja o rama: si el texto está oculto, se muestra y salta a la línea.
  const irAlTexto = (linea: number) => {
    if (!textoVisible) {
      setTextoVisible(true);
      requestAnimationFrame(() => requestAnimationFrame(() => editor.current?.irALinea(linea)));
    } else {
      editor.current?.irALinea(linea);
    }
  };

  if (!raiz) {
    return (
      <div className="bienvenida">
        <img src="/icon.svg" alt="" width={120} height={120} />
        <h1>Matrioska</h1>
        <p>
          Elige la carpeta donde quieres guardar tus esquemas. Dentro puedes organizarlos en carpetas como
          quieras: por asignatura, por tema… Cada fichero <code>.md</code> es un esquema.
        </p>
        <button className="primario grande" onClick={cambiarCarpeta}>
          Elegir carpeta
        </button>
      </div>
    );
  }

  // Un botón por cada nivel que tenga hijos debajo, más "Todo". Crecen y menguan con el esquema.
  const niveles: { etiqueta: string; valor: number | null }[] = [
    ...Array.from({ length: Math.max(0, maxNivel - 1) }, (_, i) => ({ etiqueta: String(i + 1), valor: i + 1 })),
    { etiqueta: "Todo", valor: null },
  ];
  const rutaRelativa = activo ? activo.slice(raiz.length + 1).replace(/\.md$/i, "").split("/").join(" / ") : "";

  return (
    <div className="app">
      <header className="barra">
        <div className="barra-izq">
          <img src="/icon.svg" alt="" width={26} height={26} />
          <span className="marca">Matrioska</span>
          {activo && <span className="ruta">{rutaRelativa}</span>}
        </div>
        <div className="barra-der">
          {activo && (
            <>
              <button
                className={`boton-texto${textoVisible ? "" : " apagado"}`}
                onClick={() => setTextoVisible((v) => !v)}
                aria-pressed={textoVisible}
                title={textoVisible ? "Ocultar el texto (⌘E)" : "Mostrar el texto (⌘E)"}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2" /><line x1="10" y1="4" x2="10" y2="20" /></svg>
                {textoVisible ? "Ocultar texto" : "Mostrar texto"}
              </button>
              <div className="selector-vista" role="group" aria-label="Vista">
                <button className={vistaModo === "cajas" ? "activo" : ""} onClick={() => setVistaModo("cajas")} title="Vista de cajas (⌘1)">Cajas</button>
                <button className={vistaModo === "mapa" ? "activo" : ""} onClick={() => setVistaModo("mapa")} title="Mapa mental (⌘2)">Mapa</button>
              </div>
            </>
          )}
          {activo && maxNivel > 1 && (
            <div className="plegado" role="group" aria-label="Plegar hasta nivel">
              <span>Plegar</span>
              {niveles.map((n) => (
                <button
                  key={n.etiqueta}
                  className={plegarDesde === n.valor ? "activo" : ""}
                  onClick={() => setPlegarDesde(n.valor)}
                  title={n.valor ? `Ver solo hasta el nivel ${n.valor}` : "Desplegar todo"}
                >
                  {n.etiqueta}
                </button>
              ))}
            </div>
          )}
          <div className="apariencia-ancla">
            <button
              className={`boton-apariencia${aparienciaAbierta ? " activo" : ""}`}
              onClick={() => setAparienciaAbierta((a) => !a)}
              aria-label="Apariencia"
              aria-expanded={aparienciaAbierta}
              title="Apariencia: colores y estilo del mapa"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.8-.8 1.8-1.8 0-.5-.2-.9-.5-1.3-.3-.3-.5-.8-.5-1.2 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4c0-4.4-4-7.9-9-7.9z" /><circle cx="7.5" cy="11.5" r="1.2" fill="currentColor" /><circle cx="10.5" cy="7.5" r="1.2" fill="currentColor" /><circle cx="15" cy="7.8" r="1.2" fill="currentColor" /></svg>
            </button>
            {aparienciaAbierta && (
              <Apariencia
                tema={tema}
                estiloMapa={estiloMapa}
                colorBloques={colorBloques}
                alCambiarTema={setTema}
                alCambiarEstilo={(e) => {
                  setEstiloMapa(e);
                  setVistaModo("mapa");
                }}
                alCambiarBloques={setColorBloques}
                alCerrar={() => setAparienciaAbierta(false)}
              />
            )}
          </div>
          <button className="boton-guia" onClick={() => setGuiaAbierta(true)}>
            Guía <kbd>⌘ /</kbd>
          </button>
          <span className={`estado ${estado}`}>
            {estado === "guardado" ? "Guardado" : estado === "pendiente" ? "Guardando…" : "Error al guardar"}
          </span>
        </div>
      </header>

      <div className="cuerpo">
        <BarraLateral
          arbol={arbol}
          raiz={raiz}
          activo={activo}
          alAbrir={abrir}
          alCambiarCarpeta={cambiarCarpeta}
          alMover={moverEntrada}
          alCrearEsquema={async (carpeta, nombre) => {
            const ruta = await crearEsquema(carpeta, nombre);
            await refrescar(raiz);
            abrir(ruta);
          }}
          alCrearCarpeta={async (carpeta, nombre) => {
            await crearCarpeta(carpeta, nombre);
            refrescar(raiz);
          }}
        />
        {activo ? (
          <>
            <Editor key={activo} ref={editor} valor={texto} alCambiar={alCambiarTexto} nombre={nombreDe(activo)} oculto={!textoVisible} />
            <section className={`vista${vistaModo === "mapa" ? " vista-mapa" : ""}`} aria-label={vistaModo === "mapa" ? "Mapa mental" : "Vista de cajas"}>
              {vistaModo === "mapa" ? (
                <VistaMapa esquema={esquema} plegarDesde={plegarDesde} alPulsar={irAlTexto} estilo={estiloMapa} />
              ) : (
                <VistaCajas esquema={esquema} plegarDesde={plegarDesde} alPulsar={irAlTexto} />
              )}
            </section>
          </>
        ) : (
          <div className="sin-fichero">Elige un esquema a la izquierda o crea uno nuevo.</div>
        )}
      </div>

      {guiaAbierta && (
        <Guia
          alCerrar={() => setGuiaAbierta(false)}
          alInsertar={(i) => (activo ? editor.current?.insertar(i) : setAviso("Abre un esquema para insertar"))}
        />
      )}
      {aviso && <div className="toast" role="status">{aviso}</div>}
    </div>
  );
}
