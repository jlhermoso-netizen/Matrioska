<p align="center"><img src="assets/icon.svg" width="140" alt="Icono de Matrioska"></p>

# Matrioska

App de escritorio para macOS para hacer esquemas de estudio en Markdown. Escribes en texto a la izquierda y la app lo pinta como **cajas anidadas** a la derecha. Todo es local y gratis, y tus ficheros `.md` siguen siendo tuyos: si un día dejas la app, no pierdes nada.

## Cómo se escribe un esquema

```markdown
# Tema 3 · La atribución        ← título del esquema

## Kelley: covariación          ← caja grande (nivel 1)
- Consenso                      ← caja dentro
- Distintividad
  - Detalle                     ← Tab (2 espacios) baja un nivel
> Ojo: sale mucho en examen     ← nota dentro de la caja anterior

**negrita** (⌘B), *cursiva* (⌘I) y ~~tachado~~ (⌘⇧X) también funcionan.
```

## Organización de los ficheros

Al abrirla por primera vez eliges una carpeta (por ejemplo, dentro de tu carpeta de la UNED en iCloud). Cada **subcarpeta** es una asignatura y cada **fichero `.md`**, un tema. Los cambios se guardan solos.

## Qué hace ya (v0.1)

- Barra lateral con asignaturas y temas; crear esquemas y asignaturas nuevas.
- Editor de texto con Tab / Mayús+Tab para subir y bajar de nivel, ⌥↑ / ⌥↓ para mover una línea con sus hijos, Intro que mantiene el nivel y ⌘← que va primero al principio del texto.
- Vista de cajas anidadas en tiempo real; cada caja se pliega y despliega.
- Botones para plegar todo hasta el nivel 1, 2 o 3.
- Aviso cuando una caja tiene demasiado texto (más de 20 palabras), para empujar a sintetizar.
- Clic en una caja → salta a esa línea del texto.
- Vista de mapa mental (⌘2) además de la de cajas (⌘1), con zoom y navegación con flechas (→ entra, ← vuelve, ↑↓ cambia de caja, Intro va al texto).
- Ocultar el texto para ver solo el esquema (⌘E).
- Apariencia: 6 gamas de colores (incluida una oscura), 4 estilos de mapa y opción de un color por bloque.
- Guía de sintaxis y atajos con ⌘ /.
- Guardado automático.

## Próximos pasos

- Más opciones de estilo en el editor.

## Instalar y ejecutar

Hace falta, una sola vez:

```bash
xcode-select --install                                           # herramientas de Apple
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh    # Rust
node -v                                                          # Node 18 o superior
```

Después, desde la carpeta del proyecto:

```bash
npm install
npm run tauri dev       # abre la app en modo desarrollo
npm run tauri build     # genera Matrioska.app en src-tauri/target/release/bundle/macos
```

La primera compilación tarda unos minutos (Rust descarga y compila sus dependencias); las siguientes son rápidas. Para tenerla como una app más, arrastra `Matrioska.app` a la carpeta Aplicaciones.

## Tecnología

[Tauri 2](https://tauri.app) + React + TypeScript. La lógica vive en `src/` (el parser del Markdown está en `src/lib/parser.ts`, con tests: `npm test`); `src-tauri/` solo arranca la ventana y da acceso a los ficheros.
