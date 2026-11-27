import { forwardRef, useImperativeHandle, useRef } from "react";

export interface EditorRef {
  irALinea: (linea: number) => void;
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
  }));

  const alTeclear = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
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
