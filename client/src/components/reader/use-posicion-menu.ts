"use client";

import { useLayoutEffect, useRef } from "react";

/** Aire entre el menú y la selección, y entre el menú y el borde de lo visible. */
const MARGEN = 8;

/**
 * Coloca un menú absoluto junto a la selección sin que se salga de lo visible.
 *
 * Va encima y centrado, que es donde no tapa lo que se está leyendo. Si no cabe
 * se desliza hacia dentro por los lados y pasa debajo de la selección. Se mide en
 * vez de fiarlo al CSS porque el límite no es la ventana sino la columna con
 * scroll, que recorta todo lo que asome.
 *
 * `x`, `y` y `alto` son relativos al contenedor posicionado del menú.
 */
export function usePosicionMenu(x: number, y: number, alto: number) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const menu = ref.current;
    const contenedor = menu?.offsetParent;
    if (!menu || !contenedor) return;

    const colocar = () => {
      const base = contenedor.getBoundingClientRect();
      const area = areaVisible(menu);
      const { width, height } = menu.getBoundingClientRect();

      const encima = base.top + y - MARGEN - height;
      const debajo = base.top + y + alto + MARGEN;
      const cabeEncima = encima >= area.top;
      const cabeDebajo = debajo + height <= area.bottom;

      const left = limitar(base.left + x - width / 2, area.left, area.right - width);
      const top = limitar(
        cabeEncima || !cabeDebajo ? encima : debajo,
        area.top,
        area.bottom - height,
      );
      menu.style.left = `${left - base.left}px`;
      menu.style.top = `${top - base.top}px`;
    };

    colocar();
    // Al buscar un término el menú crece con la respuesta, y puede dejar de caber.
    const observador = new ResizeObserver(colocar);
    observador.observe(menu);
    window.addEventListener("resize", colocar);
    return () => {
      observador.disconnect();
      window.removeEventListener("resize", colocar);
    };
  }, [x, y, alto]);

  return ref;
}

/** Lo que dejan ver la ventana y cada antepasado que recorta, menos el margen. */
function areaVisible(elemento: HTMLElement) {
  let left = 0;
  let top = 0;
  let right = document.documentElement.clientWidth;
  let bottom = document.documentElement.clientHeight;

  for (let p = elemento.parentElement; p && p !== document.body; p = p.parentElement) {
    if (getComputedStyle(p).overflow === "visible") continue;
    const caja = p.getBoundingClientRect();
    // clientWidth y clientHeight descuentan las barras de scroll.
    left = Math.max(left, caja.left + p.clientLeft);
    top = Math.max(top, caja.top + p.clientTop);
    right = Math.min(right, caja.left + p.clientLeft + p.clientWidth);
    bottom = Math.min(bottom, caja.top + p.clientTop + p.clientHeight);
  }

  return {
    left: left + MARGEN,
    top: top + MARGEN,
    right: right - MARGEN,
    bottom: bottom - MARGEN,
  };
}

/** Si no cabe entero, manda el mínimo: se ve el principio del menú. */
function limitar(valor: number, minimo: number, maximo: number) {
  return Math.max(minimo, Math.min(valor, maximo));
}
