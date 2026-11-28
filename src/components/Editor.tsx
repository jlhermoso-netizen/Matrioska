// Editor del esquema sobre CodeMirror 6.
// Atajos propios: Tab/⇧Tab (nivel), Intro (mantiene sangría y viñeta), ⇧Intro (salto normal),
// ⌘← (inicio del texto / inicio de la línea), ⌥↑/⌥↓ (mover línea con sus hijos).
// Las líneas largas, al partirse, quedan alineadas con su texto (sangría colgante).
import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { EditorSelection, EditorState, RangeSetBuilder, type Line } from "@codemirror/state";
import {
  Decoration,
  EditorView,
  ViewPlugin,
  keymap,
  placeholder,
  type DecorationSet,
  type ViewUpdate,
} from "@codemirror/view";
import { defaultKeymap, history, historyKeymap, insertNewline } from "@codemirror/commands";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { tags } from "@lezer/highlight";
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
  oculto?: boolean;
}

const RE_PREFIJO = /^([ \t]*)([-*+]\s+|#{1,6}\s+|>\s?)?/;
const ancho = (s: string) => s.replace(/\t/g, "  ").length;

// ---------- Sangría colgante: cada línea partida continúa a la altura de su texto ----------
const sangriaColgante = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) {
      this.decorations = this.construir(view);
    }
    update(u: ViewUpdate) {
      if (u.docChanged || u.viewportChanged) this.decorations = this.construir(u.view);
    }
    construir(view: EditorView) {
      const b = new RangeSetBuilder<Decoration>();
      for (const { from, to } of view.visibleRanges) {
        for (let pos = from; pos <= to; ) {
          const linea = view.state.doc.lineAt(pos);
          const n = ancho(linea.text.match(RE_PREFIJO)![0]);
          if (n > 0) {
            b.add(linea.from, linea.from, Decoration.line({
              attributes: { style: `padding-left: calc(${n}ch + 6px); text-indent: -${n}ch` },
            }));
          }
          pos = linea.to + 1;
        }
      }
      return b.finish();
    }
  },
  { decorations: (v) => v.decorations },
);

// ---------- Comandos ----------
const lineasSeleccionadas = (state: EditorState): Line[] => {
  const vistas = new Set<number>();
  const res: Line[] = [];
  for (const r of state.selection.ranges) {
    for (let n = state.doc.lineAt(r.from).number; n <= state.doc.lineAt(r.to).number; n++) {
      if (!vistas.has(n)) {
        vistas.add(n);
        res.push(state.doc.line(n));
      }
    }
  }
  return res;
};

const subirNivel = (view: EditorView) => {
  const changes = lineasSeleccionadas(view.state).map((l) => ({ from: l.from, insert: "  " }));
  view.dispatch(view.state.update({ changes, scrollIntoView: true, userEvent: "input.indent" }));
  return true;
};

const bajarNivel = (view: EditorView) => {
  const changes = lineasSeleccionadas(view.state).flatMap((l) => {
    const m = l.text.match(/^( {1,2}|\t)/);
    return m ? [{ from: l.from, to: l.from + m[0].length }] : [];
  });
  if (changes.length) view.dispatch(view.state.update({ changes, userEvent: "delete.dedent" }));
  return true;
};

const intro = (view: EditorView) => {
  const { state } = view;
  const r = state.selection.main;
  const linea = state.doc.lineAt(r.from);
  const m = linea.text.match(/^([ \t]*)([-*+]\s+)?/)!;
  const sangria = m[1];
  const vineta = m[2] ? m[2].trimEnd() + " " : "";
  if (!sangria && !vineta) return false; // salto normal
  if (r.from < linea.from + m[0].length) return false; // cursor dentro de la sangría
  if (vineta && r.empty && !linea.text.slice(m[0].length).trim()) {
    // Punto vacío: quita la viñeta y deja la sangría.
    view.dispatch({
      changes: { from: linea.from, to: linea.to, insert: sangria },
      selection: { anchor: linea.from + sangria.length },
      userEvent: "delete",
    });
    return true;
  }
  const insertar = "\n" + sangria + vineta;
  view.dispatch(state.update(state.replaceSelection(insertar), { scrollIntoView: true, userEvent: "input" }));
  return true;
};

const inicioInteligente = (extender: boolean) => (view: EditorView) => {
  const { state } = view;
  const sel = state.selection.ranges.map((r) => {
    const linea = state.doc.lineAt(r.head);
    const inicioTexto = linea.from + linea.text.match(RE_PREFIJO)![0].length;
    const destino = r.head === inicioTexto ? linea.from : inicioTexto;
    return extender ? EditorSelection.range(r.anchor, destino) : EditorSelection.cursor(destino);
  });
  view.dispatch({ selection: EditorSelection.create(sel, state.selection.mainIndex), scrollIntoView: true });
  return true;
};

const mover = (direccion: "arriba" | "abajo") => (view: EditorView) => {
  const { state } = view;
  const cabeza = state.selection.main.head;
  const linea = state.doc.lineAt(cabeza);
  const columna = cabeza - linea.from;
  const r = moverLinea(state.doc.toString(), linea.number - 1, direccion);
  if (!r) return true;
  const lineas = r.texto.split("\n");
  const pos = lineas.slice(0, r.linea).reduce((s, l) => s + l.length + 1, 0) + Math.min(columna, lineas[r.linea].length);
  view.dispatch({
    changes: { from: 0, to: state.doc.length, insert: r.texto },
    selection: { anchor: pos },
    scrollIntoView: true,
    userEvent: "move.line",
  });
  return true;
};

// ⌘B / ⌘I / ⌘⇧X: pone o quita **negrita**, *cursiva* o ~~tachado~~ en la selección.
// Sin selección, mete las marcas y deja el cursor en medio para escribir.
const alternarMarca = (marca: string) => (view: EditorView) => {
  const { state } = view;
  const tr = state.changeByRange((r) => {
    const n = marca.length;
    const antes = state.sliceDoc(r.from - n, r.from);
    const despues = state.sliceDoc(r.to, r.to + n);
    // Para la cursiva, que "**" de una negrita no cuente como marca de cursiva.
    const esMarca = (lado: string, vecino: string) =>
      lado === marca && (marca !== "*" || vecino !== "*" || state.sliceDoc(r.from - 3, r.from) === "***");
    if (esMarca(antes, state.sliceDoc(r.from - n - 1, r.from - n)) && esMarca(despues, state.sliceDoc(r.to + n, r.to + n + 1))) {
      // Marcas alrededor de la selección: se quitan.
      return {
        changes: [{ from: r.from - n, to: r.from }, { from: r.to, to: r.to + n }],
        range: EditorSelection.range(r.from - n, r.to - n),
      };
    }
    const sel = state.sliceDoc(r.from, r.to);
    if (sel.length >= 2 * n && sel.startsWith(marca) && sel.endsWith(marca) && (marca !== "*" || !sel.startsWith("**") || sel.startsWith("***"))) {
      // La selección incluye las marcas: se quitan.
      return {
        changes: { from: r.from, to: r.to, insert: sel.slice(n, -n) },
        range: EditorSelection.range(r.from, r.to - 2 * n),
      };
    }
    return {
      changes: [{ from: r.from, insert: marca }, { from: r.to, insert: marca }],
      range: EditorSelection.range(r.from + n, r.to + n),
    };
  });
  view.dispatch(state.update(tr, { scrollIntoView: true, userEvent: "input.format" }));
  return true;
};

const atajos = keymap.of([
  { key: "Mod-b", run: alternarMarca("**") },
  { key: "Mod-i", run: alternarMarca("*") },
  { key: "Mod-Shift-x", run: alternarMarca("~~") },
  { key: "Tab", run: subirNivel, shift: bajarNivel },
  { key: "Enter", run: intro },
  { key: "Shift-Enter", run: insertNewline },
  { key: "Mod-ArrowLeft", run: inicioInteligente(false), shift: inicioInteligente(true) },
  { key: "Alt-ArrowUp", run: mover("arriba") },
  { key: "Alt-ArrowDown", run: mover("abajo") },
]);

// ⌘/ lo usa la app para la guía: lo quitamos del keymap por defecto (allí es "comentar").
const teclasBase = defaultKeymap.filter((k) => k.key !== "Mod-/");

// ---------- Aspecto ----------
const resaltado = HighlightStyle.define([
  { tag: [tags.heading1, tags.heading2, tags.heading3, tags.heading4, tags.heading5, tags.heading6], color: "var(--acento)", fontWeight: "600" },
  { tag: tags.strong, fontWeight: "700", color: "var(--texto)" },
  { tag: tags.emphasis, fontStyle: "italic" },
  { tag: tags.strikethrough, textDecoration: "line-through" },
  { tag: tags.quote, color: "var(--texto-3)" },
  { tag: tags.processingInstruction, color: "var(--texto-4)" },
]);

const tema = EditorView.theme({
  "&": { height: "100%", fontSize: "14px", backgroundColor: "transparent", color: "var(--texto-2)" },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": { fontFamily: '"JetBrains Mono", "SF Mono", Menlo, monospace', lineHeight: "1.75" },
  ".cm-content": { padding: "0 0 40vh", caretColor: "var(--acento)" },
  ".cm-line": { padding: "0 6px 0 6px" },
  ".cm-cursor": { borderLeftColor: "var(--acento)", borderLeftWidth: "2px" },
  "&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection": { backgroundColor: "var(--seleccion) !important" },
  ".cm-placeholder": { color: "var(--texto-4)" },
});

export const Editor = forwardRef<EditorRef, Props>(function Editor({ valor, alCambiar, nombre, oculto = false }, ref) {
  const contenedor = useRef<HTMLDivElement>(null);
  const vista = useRef<EditorView | null>(null);
  const alCambiarRef = useRef(alCambiar);
  alCambiarRef.current = alCambiar;

  useEffect(() => {
    const view = new EditorView({
      parent: contenedor.current!,
      state: EditorState.create({
        doc: valor,
        extensions: [
          history(),
          atajos,
          keymap.of([...teclasBase, ...historyKeymap]),
          markdown({ base: markdownLanguage }),
          syntaxHighlighting(resaltado),
          EditorView.lineWrapping,
          sangriaColgante,
          tema,
          placeholder("# Título del tema\n\n## Primer bloque\n- Idea\n  - Detalle"),
          EditorView.contentAttributes.of({ spellcheck: "true", lang: "es", "aria-label": "Editor de texto" }),
          EditorView.updateListener.of((u) => {
            if (u.docChanged) alCambiarRef.current(u.state.doc.toString());
          }),
        ],
      }),
    });
    vista.current = view;
    view.focus();
    return () => view.destroy();
    // El editor se crea una vez por fichero (la app le pone key={ruta}).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Si el texto cambia desde fuera (no desde el propio editor), lo sincronizamos.
  useEffect(() => {
    const view = vista.current;
    if (view && view.state.doc.toString() !== valor) {
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: valor } });
    }
  }, [valor]);

  // Al volver a mostrarse, CodeMirror tiene que recalcular medidas.
  useEffect(() => {
    if (!oculto) vista.current?.requestMeasure();
  }, [oculto]);

  useImperativeHandle(ref, () => ({
    irALinea(n) {
      const view = vista.current;
      if (!view) return;
      const linea = view.state.doc.line(Math.min(n + 1, view.state.doc.lines));
      view.dispatch({
        selection: { anchor: linea.from, head: linea.to },
        effects: EditorView.scrollIntoView(linea.from, { y: "center" }),
      });
      view.focus();
    },
    insertar(ins) {
      const view = vista.current;
      if (!view) return;
      const { state } = view;
      const r = state.selection.main;
      if (ins.tipo === "envolver") {
        const elegido = state.sliceDoc(r.from, r.to) || ins.ejemplo;
        const desde = r.from + ins.marca.length;
        view.dispatch({
          changes: { from: r.from, to: r.to, insert: ins.marca + elegido + ins.marca },
          selection: { anchor: desde, head: desde + elegido.length },
        });
      } else {
        // Si la línea actual tiene texto, la nueva va debajo; si está vacía, se usa esa.
        const linea = state.doc.lineAt(r.head);
        const vacia = !linea.text.trim();
        const insertar = (vacia ? "" : "\n") + ins.prefijo + ins.ejemplo;
        const desde = vacia ? linea.from : linea.to;
        const inicioEjemplo = desde + insertar.length - ins.ejemplo.length;
        view.dispatch({
          changes: { from: desde, to: linea.to, insert: insertar },
          selection: { anchor: inicioEjemplo, head: inicioEjemplo + ins.ejemplo.length },
          scrollIntoView: true,
        });
      }
      view.focus();
    },
  }));

  return (
    <section className={`editor${oculto ? " oculto" : ""}`} aria-label="Editor de texto" aria-hidden={oculto}>
      <span className="etiqueta">Texto · {nombre}.md</span>
      <div className="editor-cm" ref={contenedor} />
    </section>
  );
});
