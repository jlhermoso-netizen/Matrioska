import { describe, expect, it } from "vitest";
import { parsear, profundidad } from "./parser";

const ejemplo = `# Tema 3 · La atribución

## Heider
- Atribución interna
- Atribución externa

## Kelley
- Consenso
  - Si todos lo hacen
- Distintividad
> Ojo: sale mucho en examen
`;

describe("parsear", () => {
  it("lee el título y las cajas de nivel 1", () => {
    const e = parsear(ejemplo);
    expect(e.titulo).toBe("Tema 3 · La atribución");
    expect(e.raiz.map((n) => n.texto)).toEqual(["Heider", "Kelley"]);
  });

  it("cuelga las listas debajo de su título, respetando la sangría", () => {
    const kelley = parsear(ejemplo).raiz[1];
    expect(kelley.hijos.map((n) => n.texto)).toEqual(["Consenso", "Distintividad"]);
    expect(kelley.hijos[0].hijos[0].texto).toBe("Si todos lo hacen");
    expect(kelley.hijos[0].hijos[0].nivel).toBe(3);
  });

  it("asigna las notas a la caja anterior", () => {
    const kelley = parsear(ejemplo).raiz[1];
    expect(kelley.hijos[1].notas).toEqual(["Ojo: sale mucho en examen"]);
  });

  it("no deja huecos si se salta un nivel", () => {
    const e = parsear("## A\n#### C");
    expect(e.raiz[0].hijos[0].nivel).toBe(2);
  });
});

describe("hermanos con sangría", () => {
  it("no anida dos puntos que tienen la misma sangría", () => {
    const md = [
      "## Introducción",
      "  - Estereotipo",
      "    - Estructuras",
      "    - Lippmann (1922)",
      "      - Imágenes en la mente",
      "    - Bar-Tal",
      "  - Estereotipia",
    ].join("\n");
    const intro = parsear(md).raiz[0];
    expect(intro.hijos.map((n) => n.texto)).toEqual(["Estereotipo", "Estereotipia"]);
    const est = intro.hijos[0];
    expect(est.hijos.map((n) => n.texto)).toEqual(["Estructuras", "Lippmann (1922)", "Bar-Tal"]);
    expect(est.hijos[1].hijos[0].texto).toBe("Imágenes en la mente");
    expect(est.hijos[1].nivel).toBe(3);
  });
});

describe("profundidad", () => {
  it("devuelve el nivel más profundo", () => {
    expect(profundidad(parsear(ejemplo).raiz)).toBe(3);
    expect(profundidad(parsear("# Solo título").raiz)).toBe(0);
  });
});
