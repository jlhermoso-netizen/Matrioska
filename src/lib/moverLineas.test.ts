import { describe, expect, it } from "vitest";
import { moverLinea } from "./moverLineas";

const md = ["## A", "- uno", "  - uno.a", "- dos", "## B", "- tres"].join("\n");

describe("moverLinea", () => {
  it("sube un punto con sus hijos por encima de su hermano", () => {
    const r = moverLinea(md, 3, "arriba")!;
    expect(r.texto.split("\n")).toEqual(["## A", "- dos", "- uno", "  - uno.a", "## B", "- tres"]);
    expect(r.linea).toBe(1);
  });

  it("baja un punto con sus hijos por debajo de su hermano", () => {
    const r = moverLinea(md, 1, "abajo")!;
    expect(r.texto.split("\n")).toEqual(["## A", "- dos", "- uno", "  - uno.a", "## B", "- tres"]);
    expect(r.linea).toBe(2);
  });

  it("mueve bloques de título enteros", () => {
    const r = moverLinea(md, 4, "arriba")!;
    expect(r.texto.split("\n")).toEqual(["## B", "- tres", "## A", "- uno", "  - uno.a", "- dos"]);
  });

  it("no saca un punto fuera de su padre", () => {
    expect(moverLinea(md, 1, "arriba")).toBeNull();
    expect(moverLinea(md, 5, "abajo")).toBeNull();
  });
});
