import { forwardRef, useImperativeHandle, useRef } from "react";
import type { Insercion } from "./Guia";
import { moverLinea } from "../lib/moverLineas";

export interface EditorRef {
  irALinea: (linea: number) => void;
  insertar: (i: Insercion) => void;
}

interface Props {
  valor: string;
  alCambiar: (texto: string) => void;
  nombre: string;
}

// Editor de texto plano. Tab mete dos espacios (bajar de nivel) y Mayús+Tab los quita.
export const Editor = forwardRef<EditorRef, Props>(function Editor({ valor, alCambiar, nombre }, ref) {
  const area = useRef<HTMLTextAreaElement>(null);

  useImperativeHandle(ref, () => ({
    irALinea(linea) {
      const el = area.current;
      if (!el) return;
      const lineas = el.value.split("\n");
      const inicio = lineas.slice(0, linea).reduce((s, l) => s + l.length + 1, 0);
      const fin = inicio + (lineas[linea]?.length ?? 0);
      el.focus();
      el.setSelectionRange(inicio, fin);
      // Centra la línea en pantalla aproximando por la altura de línea.
      const alto = parseFloat(getComputedStyle(el).lineHeight) || 24;
      el.scrollTop = Math.max(0, linea * alto - el.clientHeight / 2);
    },
    insertar(ins) {
      const el = area.current;
      if (!el) return;
      const { selectionStart: ini, selectionEnd: fin, value } = el;
      let texto: string;
      let selIni: number;
      let selFin: number;
      if (ins.tipo === "envolver") {
        const elegido = value.slice(ini, fin) || ins.ejemplo;
        texto = value.slice(0, ini) + ins.marca + elegido + ins.marca + value.slice(fin);
        selIni = ini + ins.marca.length;
        selFin = selIni + elegido.length;
      } else {
        // Si la línea actual tiene texto, la nueva va debajo; si está vacía, se usa esa.
        const inicioLinea = value.lastIndexOf("\n", ini - 1) + 1;
        const finSalto = value.indexOf("\n", ini);
        const finLinea = finSalto === -1 ? value.length : finSalto;
        const vacia = !value.slice(inicioLinea, finLinea).trim();
        const pos = vacia ? inicioLinea : finLinea;
        const antes = vacia ? "" : "\n";
        const recorte = vacia ? finLinea : pos;
        texto = value.slice(0, pos) + antes + ins.prefijo + ins.ejemplo + value.slice(recorte);
        selIni = pos + antes.length + ins.prefijo.length;
        selFin = selIni + ins.ejemplo.length;
      }
      alCambiar(texto);
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(selIni, selFin);
      });
    },
  }));

  const alTeclear = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // ⌥↑ / ⌥↓: mueve la línea (con sus hijos) por encima o por debajo de su hermano.
    if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault();
      const el = e.currentTarget;
      const { selectionStart: ini, value } = el;
      const linea = value.slice(0, ini).split("\n").length - 1;
      const columna = ini - (value.lastIndexOf("\n", ini - 1) + 1);
      const r = moverLinea(value, linea, e.key === "ArrowUp" ? "arriba" : "abajo");
      if (!r) return;
      alCambiar(r.texto);
      requestAnimationFrame(() => {
        const lineas = r.texto.split("\n");
        const pos = lineas.slice(0, r.linea).reduce((s, l) => s + l.length + 1, 0) + Math.min(columna, lineas[r.linea].length);
        el.setSelectionRange(pos, pos);
      });
      return;
    }
    // Intro: la línea nueva mantiene la sangría y, si estabas en una lista, empieza con "- ".
    // En un punto vacío, Intro quita la viñeta (para salir de la lista). ⇧ Intro = salto normal.
    if (e.key === "Enter" && !e.shiftKey && !e.altKey && !e.metaKey && !e.ctrlKey && !e.nativeEvent.isComposing) {
      const el = e.currentTarget;
      const { selectionStart: ini, selectionEnd: fin, value } = el;
      const inicioLinea = value.lastIndexOf("\n", ini - 1) + 1;
      const linea = value.slice(inicioLinea, value.indexOf("\n", ini) === -1 ? value.length : value.indexOf("\n", ini));
      const m = linea.match(/^([ \t]*)([-*+]\s+)?/)!;
      const sangria = m[1];
      const vineta = m[2] ? m[2].trimEnd() + " " : "";
      const prefijo = sangria + vineta;
      if (!prefijo || ini < inicioLinea + m[0].length) return; // nada que copiar, o cursor dentro de la sangría
      e.preventDefault();
      if (vineta && !linea.slice(m[0].length).trim() && ini === fin) {
        // Punto vacío: se queda la sangría pero sin viñeta.
        const texto = value.slice(0, inicioLinea) + sangria + value.slice(inicioLinea + linea.length);
        alCambiar(texto);
        const pos = inicioLinea + sangria.length;
        requestAnimationFrame(() => el.setSelectionRange(pos, pos));
        return;
      }
      const texto = value.slice(0, ini) + "\n" + prefijo + value.slice(fin);
      alCambiar(texto);
      const pos = ini + 1 + prefijo.length;
      requestAnimationFrame(() => el.setSelectionRange(pos, pos));
      return;
    }

    // ⌘ ←: primero al principio del texto (tras la sangría y la viñeta); si ya estás ahí, al inicio de la línea
    // (y si vuelves a pulsar, otra vez al texto, como en VS Code). Con ⇧ selecciona.
    if (e.key === "ArrowLeft" && e.metaKey && !e.altKey && !e.ctrlKey) {
      e.preventDefault();
      const el = e.currentTarget;
      const { selectionStart: ini, selectionEnd: fin, selectionDirection, value } = el;
      const cursor = e.shiftKey && selectionDirection !== "backward" ? fin : ini;
      const inicioLinea = value.lastIndexOf("\n", cursor - 1) + 1;
      const finLinea = value.indexOf("\n", cursor) === -1 ? value.length : value.indexOf("\n", cursor);
      const linea = value.slice(inicioLinea, finLinea);
      const inicioTexto = inicioLinea + linea.match(/^[ \t]*([-*+]\s+|#{1,6}\s+|>\s?)?/)![0].length;
      const destino = cursor === inicioTexto ? inicioLinea : inicioTexto;
      if (e.shiftKey) {
        const ancla = selectionDirection === "backward" ? fin : ini;
        el.setSelectionRange(Math.min(ancla, destino), Math.max(ancla, destino), destino < ancla ? "backward" : "forward");
      } else {
        el.setSelectionRange(destino, destino);
      }
      return;
    }

    if (e.key !== "Tab") return;
    e.preventDefault();
    const el = e.currentTarget;
    const { selectionStart: ini, selectionEnd: fin, value } = el;
    const inicioLinea = value.lastIndexOf("\n", ini - 1) + 1;
    const finSel = value.indexOf("\n", fin);
    const finLinea = finSel === -1 ? value.length : finSel;
    const bloque = value.slice(inicioLinea, finLinea);
    const nuevo = e.shiftKey
      ? bloque.replace(/^( {1,2}|\t)/gm, "")
      : bloque.replace(/^/gm, "  ");
    const texto = value.slice(0, inicioLinea) + nuevo + value.slice(finLinea);
    alCambiar(texto);
    const delta = nuevo.length - bloque.length;
    requestAnimationFrame(() => {
      const primera = e.shiftKey ? Math.max(inicioLinea, ini - (bloque.match(/^( {1,2}|\t)/)?.[0].length ?? 0)) : ini + 2;
      el.setSelectionRange(ini === fin ? primera : inicioLinea, ini === fin ? primera : fin + delta);
    });
  };

  return (
    <section className="editor" aria-label="Editor de texto">
      <span className="etiqueta">Texto · {nombre}.md</span>
      <textarea
        ref={area}
        value={valor}
        onChange={(e) => alCambiar(e.target.value)}
        onKeyDown={alTeclear}
        spellCheck
        lang="es"
        placeholder={"# Título del tema\n\n## Primer bloque\n- Idea\n  - Detalle"}
      />
    </section>
  );
});
