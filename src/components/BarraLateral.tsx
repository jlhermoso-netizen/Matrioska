import { useState } from "react";
import type { Grupo } from "../lib/archivos";

interface Props {
  grupos: Grupo[];
  raiz: string;
  activo: string | null;
  alAbrir: (ruta: string) => void;
  alCrearEsquema: (carpeta: string, nombre: string) => void;
  alCrearAsignatura: (nombre: string) => void;
  alCambiarCarpeta: () => void;
}

export function BarraLateral({ grupos, raiz, activo, alAbrir, alCrearEsquema, alCrearAsignatura, alCambiarCarpeta }: Props) {
  const [creando, setCreando] = useState<null | "esquema" | "asignatura">(null);
  const [nombre, setNombre] = useState("");
  const grupoActivo = grupos.find((g) => g.ficheros.some((f) => f.ruta === activo));
  const [destino, setDestino] = useState<string>("");

  const empezar = (tipo: "esquema" | "asignatura") => {
    setCreando(tipo);
    setNombre("");
    setDestino(grupoActivo?.ruta ?? grupos[0]?.ruta ?? raiz);
  };

  const confirmar = () => {
    if (!nombre.trim()) return setCreando(null);
    if (creando === "esquema") alCrearEsquema(destino || raiz, nombre);
    else alCrearAsignatura(nombre);
    setCreando(null);
  };

  return (
    <nav className="lateral" aria-label="Esquemas">
      <div className="lateral-lista">
        {grupos.length === 0 && <p className="lateral-vacio">Todavía no hay esquemas. Crea el primero abajo.</p>}
        {grupos.map((g) => (
          <div key={g.ruta} className="grupo">
            <span className="grupo-nombre">{g.nombre}</span>
            {g.ficheros.map((f) => (
              <button key={f.ruta} className={`fichero${f.ruta === activo ? " activo" : ""}`} onClick={() => alAbrir(f.ruta)}>
                {f.nombre}
              </button>
            ))}
          </div>
        ))}
      </div>

      {creando ? (
        <form
          className="crear"
          onSubmit={(e) => {
            e.preventDefault();
            confirmar();
          }}
        >
          <label>
            {creando === "esquema" ? "Nombre del esquema" : "Nombre de la asignatura"}
            <input autoFocus value={nombre} onChange={(e) => setNombre(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setCreando(null)} />
          </label>
          {creando === "esquema" && grupos.length > 0 && (
            <label>
              Dónde
              <select value={destino} onChange={(e) => setDestino(e.target.value)}>
                {grupos.map((g) => (
                  <option key={g.ruta} value={g.ruta}>
                    {g.nombre}
                  </option>
                ))}
                {!grupos.some((g) => g.ruta === raiz) && <option value={raiz}>Sueltos</option>}
              </select>
            </label>
          )}
          <div className="crear-botones">
            <button type="button" onClick={() => setCreando(null)}>Cancelar</button>
            <button type="submit" className="primario">Crear</button>
          </div>
        </form>
      ) : (
        <div className="lateral-acciones">
          <button className="nuevo" onClick={() => empezar("esquema")}>+ Nuevo esquema</button>
          <button className="secundario" onClick={() => empezar("asignatura")}>+ Asignatura</button>
          <button className="enlace" onClick={alCambiarCarpeta}>Cambiar carpeta</button>
        </div>
      )}
    </nav>
  );
}
