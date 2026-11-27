// Acceso a la carpeta de esquemas: todo son ficheros .md normales y corrientes.
import { open } from "@tauri-apps/plugin-dialog";
import { exists, mkdir, readDir, readTextFile, rename, writeTextFile } from "@tauri-apps/plugin-fs";

export interface Entrada {
  nombre: string; // sin .md en los ficheros
  ruta: string;
  esCarpeta: boolean;
  hijos: Entrada[]; // vacío en los ficheros
}

const CLAVE_CARPETA = "matrioska.carpeta";

export function carpetaGuardada(): string | null {
  return localStorage.getItem(CLAVE_CARPETA);
}

export async function elegirCarpeta(): Promise<string | null> {
  const elegida = await open({ directory: true, multiple: false, title: "Elige tu carpeta de esquemas" });
  if (typeof elegida === "string") {
    localStorage.setItem(CLAVE_CARPETA, elegida);
    return elegida;
  }
  return null;
}

export const unir = (a: string, b: string) => `${a.replace(/\/$/, "")}/${b}`;
export const padreDe = (ruta: string) => ruta.replace(/\/[^/]+\/?$/, "");
export const nombreBase = (ruta: string) => ruta.replace(/\/$/, "").split("/").pop() ?? ruta;
const esMd = (n: string) => n.toLowerCase().endsWith(".md");
const sinMd = (n: string) => n.replace(/\.md$/i, "");
const ordenar = (a: Entrada, b: Entrada) =>
  a.esCarpeta !== b.esCarpeta ? (a.esCarpeta ? -1 : 1) : a.nombre.localeCompare(b.nombre, "es", { numeric: true });

// Lee la carpeta entera como árbol: carpetas primero y solo ficheros .md.
export async function leerArbol(carpeta: string, profundidad = 0): Promise<Entrada[]> {
  if (profundidad > 8) return [];
  const entradas = await readDir(carpeta);
  const resultado: Entrada[] = [];
  for (const e of entradas) {
    if (e.name.startsWith(".")) continue;
    const ruta = unir(carpeta, e.name);
    if (e.isDirectory) {
      resultado.push({ nombre: e.name, ruta, esCarpeta: true, hijos: await leerArbol(ruta, profundidad + 1) });
    } else if (e.isFile && esMd(e.name)) {
      resultado.push({ nombre: sinMd(e.name), ruta, esCarpeta: false, hijos: [] });
    }
  }
  return resultado.sort(ordenar);
}

export const leer = (ruta: string) => readTextFile(ruta);
export const guardar = (ruta: string, texto: string) => writeTextFile(ruta, texto);

const limpiar = (nombre: string) => nombre.trim().replace(/[/\\:]/g, "-");

// Busca un nombre libre en la carpeta destino: "Tema 1.md", "Tema 1 (2).md"...
async function rutaLibre(carpeta: string, base: string, extension = ""): Promise<string> {
  let ruta = unir(carpeta, `${base}${extension}`);
  let n = 2;
  while (await exists(ruta)) ruta = unir(carpeta, `${base} (${n++})${extension}`);
  return ruta;
}

// Crea un esquema nuevo con una plantilla mínima. Devuelve su ruta.
export async function crearEsquema(carpeta: string, nombre: string): Promise<string> {
  if (!(await exists(carpeta))) await mkdir(carpeta, { recursive: true });
  const ruta = await rutaLibre(carpeta, limpiar(nombre), ".md");
  await writeTextFile(ruta, `# ${nombre.trim()}\n\n## Primer bloque\n- Primera idea\n`);
  return ruta;
}

export async function crearCarpeta(dentroDe: string, nombre: string): Promise<string> {
  const ruta = await rutaLibre(dentroDe, limpiar(nombre));
  await mkdir(ruta, { recursive: true });
  return ruta;
}

// Mueve un fichero o carpeta a otra carpeta. Devuelve la ruta nueva (o la misma si no hay que moverlo).
export async function mover(origen: string, carpetaDestino: string): Promise<string> {
  if (padreDe(origen) === carpetaDestino) return origen;
  if (carpetaDestino === origen || carpetaDestino.startsWith(origen + "/")) {
    throw new Error("No se puede mover una carpeta dentro de sí misma");
  }
  const nombre = nombreBase(origen);
  const esFichero = esMd(nombre);
  const destino = await rutaLibre(carpetaDestino, esFichero ? sinMd(nombre) : nombre, esFichero ? ".md" : "");
  await rename(origen, destino);
  return destino;
}
