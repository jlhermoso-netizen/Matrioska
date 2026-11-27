// Acceso a la carpeta de esquemas: todo son ficheros .md normales y corrientes.
import { open } from "@tauri-apps/plugin-dialog";
import { exists, mkdir, readDir, readTextFile, writeTextFile } from "@tauri-apps/plugin-fs";

export interface Fichero {
  nombre: string; // sin .md
  ruta: string;
}

export interface Grupo {
  nombre: string; // asignatura (subcarpeta) o "Sueltos"
  ruta: string;
  ficheros: Fichero[];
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

const unir = (a: string, b: string) => `${a.replace(/\/$/, "")}/${b}`;
const esMd = (n: string) => n.toLowerCase().endsWith(".md");
const sinMd = (n: string) => n.replace(/\.md$/i, "");
const porNombre = (a: { nombre: string }, b: { nombre: string }) =>
  a.nombre.localeCompare(b.nombre, "es", { numeric: true });

// Lee la carpeta: cada subcarpeta es una asignatura; los .md de la raíz van a "Sueltos".
export async function leerCarpeta(raiz: string): Promise<Grupo[]> {
  const entradas = await readDir(raiz);
  const sueltos: Fichero[] = [];
  const grupos: Grupo[] = [];

  for (const e of entradas) {
    if (e.name.startsWith(".")) continue;
    if (e.isFile && esMd(e.name)) {
      sueltos.push({ nombre: sinMd(e.name), ruta: unir(raiz, e.name) });
    } else if (e.isDirectory) {
      const ruta = unir(raiz, e.name);
      const hijos = await readDir(ruta);
      const ficheros = hijos
        .filter((h) => h.isFile && esMd(h.name))
        .map((h) => ({ nombre: sinMd(h.name), ruta: unir(ruta, h.name) }))
        .sort(porNombre);
      grupos.push({ nombre: e.name, ruta, ficheros });
    }
  }

  grupos.sort(porNombre);
  if (sueltos.length) grupos.push({ nombre: "Sueltos", ruta: raiz, ficheros: sueltos.sort(porNombre) });
  return grupos;
}

export const leer = (ruta: string) => readTextFile(ruta);
export const guardar = (ruta: string, texto: string) => writeTextFile(ruta, texto);

// Crea un esquema nuevo con una plantilla mínima. Devuelve su ruta.
export async function crearEsquema(carpeta: string, nombre: string): Promise<string> {
  if (!(await exists(carpeta))) await mkdir(carpeta, { recursive: true });
  const limpio = nombre.trim().replace(/[/\\:]/g, "-");
  let ruta = unir(carpeta, `${limpio}.md`);
  let n = 2;
  while (await exists(ruta)) ruta = unir(carpeta, `${limpio} (${n++}).md`);
  await writeTextFile(ruta, `# ${nombre.trim()}\n\n## Primer bloque\n- Primera idea\n`);
  return ruta;
}

export async function crearAsignatura(raiz: string, nombre: string): Promise<string> {
  const ruta = unir(raiz, nombre.trim().replace(/[/\\:]/g, "-"));
  await mkdir(ruta, { recursive: true });
  return ruta;
}
