// Pinta **negrita**, *cursiva* y ~~tachado~~ dentro del texto de una caja, sin HTML peligroso.
import { Fragment } from "react";

export function TextoEnLinea({ texto }: { texto: string }) {
  const trozos = texto.split(/(\*\*[^*]+\*\*|~~[^~]+~~|\*[^*]+\*)/g).filter(Boolean);
  return (
    <>
      {trozos.map((t, i) => {
        if (t.startsWith("**") && t.endsWith("**") && t.length > 4) return <strong key={i}>{t.slice(2, -2)}</strong>;
        if (t.startsWith("~~") && t.endsWith("~~") && t.length > 4) return <s key={i}>{t.slice(2, -2)}</s>;
        if (t.startsWith("*") && t.endsWith("*") && t.length > 2) return <em key={i}>{t.slice(1, -1)}</em>;
        return <Fragment key={i}>{t}</Fragment>;
      })}
    </>
  );
}
