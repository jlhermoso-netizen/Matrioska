// Panel de apariencia: gama de colores, estilo del mapa y color por bloque.
import { useEffect, useRef } from "react";

export const TEMAS = [
  { id: "azul", nombre: "Azul", muestra: ["#1f4e79", "#e8f0f8"] },
  { id: "bosque", nombre: "Bosque", muestra: ["#2f6b4f", "#e7f2ec"] },
  { id: "terracota", nombre: "Terracota", muestra: ["#a4492a", "#fbeee8"] },
  { id: "lavanda", nombre: "Lavanda", muestra: ["#5b4b9a", "#efecf8"] },
  { id: "grafito", nombre: "Grafito", muestra: ["#3f4a55", "#eef0f2"] },
  { id: "noche", nombre: "Noche", muestra: ["#8db8e8", "#1f2226"] },
] as const;

export const ESTILOS_MAPA = [
  { id: "clasico", nombre: "Clásico", desc: "Cajas suaves por nivel" },
  { id: "tarjetas", nombre: "Tarjetas", desc: "Tarjetas con sombra" },
  { id: "burbujas", nombre: "Burbujas", desc: "Píldoras redondeadas" },
  { id: "minimal", nombre: "Minimal", desc: "Solo texto y líneas" },
] as const;

export type Tema = (typeof TEMAS)[number]["id"];
export type EstiloMapa = (typeof ESTILOS_MAPA)[number]["id"];

interface Props {
  tema: Tema;
  estiloMapa: EstiloMapa;
  colorBloques: boolean;
  alCambiarTema: (t: Tema) => void;
  alCambiarEstilo: (e: EstiloMapa) => void;
  alCambiarBloques: (b: boolean) => void;
  alCerrar: () => void;
}

export function Apariencia(p: Props) {
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fuera = (e: MouseEvent) => {
      if (panel.current && !panel.current.contains(e.target as Node) && !(e.target as Element).closest(".boton-apariencia")) p.alCerrar();
    };
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && p.alCerrar();
    window.addEventListener("mousedown", fuera);
    window.addEventListener("keydown", tecla);
    return () => {
      window.removeEventListener("mousedown", fuera);
      window.removeEventListener("keydown", tecla);
    };
  }, [p]);

  return (
    <div className="apariencia" ref={panel} role="dialog" aria-label="Apariencia">
      <div className="apariencia-seccion">
        <span className="apariencia-titulo">Gama de colores</span>
        <div className="temas">
          {TEMAS.map((t) => (
            <button key={t.id} className={`tema${p.tema === t.id ? " activo" : ""}`} onClick={() => p.alCambiarTema(t.id)} aria-pressed={p.tema === t.id}>
              <span className="tema-muestra" style={{ background: t.muestra[1] }} aria-hidden="true">
                <span style={{ background: t.muestra[0] }} />
              </span>
              {t.nombre}
            </button>
          ))}
        </div>
      </div>

      <div className="apariencia-seccion">
        <span className="apariencia-titulo">Estilo del mapa</span>
        <div className="estilos">
          {ESTILOS_MAPA.map((e) => (
            <button key={e.id} className={`estilo${p.estiloMapa === e.id ? " activo" : ""}`} onClick={() => p.alCambiarEstilo(e.id)} aria-pressed={p.estiloMapa === e.id}>
              <MiniMapa estilo={e.id} />
              <span className="estilo-nombre">{e.nombre}</span>
              <span className="estilo-desc">{e.desc}</span>
            </button>
          ))}
        </div>
      </div>

      <label className="apariencia-interruptor">
        <input type="checkbox" checked={p.colorBloques} onChange={(e) => p.alCambiarBloques(e.target.checked)} />
        <span>
          <strong>Un color por bloque</strong>
          <span>Cada caja grande y todo lo que cuelga de ella, de un color (cajas y mapa)</span>
        </span>
      </label>
    </div>
  );
}

// Dibujito de cada estilo para elegir de un vistazo.
function MiniMapa({ estilo }: { estilo: EstiloMapa }) {
  const r = estilo === "burbujas" ? 6 : estilo === "minimal" ? 0 : 3;
  const relleno = estilo === "minimal" ? "none" : estilo === "tarjetas" ? "var(--panel)" : "var(--acento-claro)";
  const borde = estilo === "minimal" ? "none" : estilo === "tarjetas" ? "var(--borde)" : "var(--acento-borde)";
  const grosor = estilo === "burbujas" ? 2 : estilo === "minimal" ? 1 : 1.5;
  const caja = (x: number, y: number, w: number) =>
    estilo === "minimal" ? (
      <rect x={x} y={y + 4} width={w} height={3} rx={1.5} fill="var(--texto-3)" />
    ) : (
      <rect x={x} y={y} width={w} height={11} rx={r} fill={relleno} stroke={borde} />
    );
  return (
    <svg width="88" height="52" viewBox="0 0 88 52" aria-hidden="true">
      <g stroke="var(--linea)" strokeWidth={grosor} fill="none">
        <path d="M24 26 H32 M32 12 V40 M32 12 H40 M32 40 H40 M32 26 H40" />
      </g>
      <rect x="2" y="20" width="22" height="12" rx={estilo === "burbujas" ? 6 : 3} fill={estilo === "minimal" ? "var(--texto)" : "var(--acento)"} />
      {caja(40, 6.5, 40)}
      {caja(40, 20.5, 32)}
      {caja(40, 34.5, 44)}
    </svg>
  );
}
