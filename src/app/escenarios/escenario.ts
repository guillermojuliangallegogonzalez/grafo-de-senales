import type { Signal, WritableSignal } from '@angular/core';

export type Control =
  | { tipo: 'cantidad'; etiqueta: string; senal: WritableSignal<number>; nombre: string; minimo: number; maximo: number; paso: number; unidad?: string }
  | { tipo: 'interruptor'; etiqueta: string; senal: WritableSignal<boolean>; nombre: string }
  | { tipo: 'opciones'; etiqueta: string; senal: WritableSignal<string>; nombre: string; opciones: readonly string[] };

/** Un conjunto de señales con el que jugar. */
export type Escenario = {
  id: string;
  titulo: string;
  idea: string;
  /** Qué tocar para ver lo interesante. */
  prueba: string;
  /** El código equivalente, tal como se escribiría en un componente. */
  codigo: string;
  senales: Readonly<Record<string, Signal<unknown>>>;
  controles: readonly Control[];
  /** Lo que se enseña en pantalla. Solo lo que se lee aquí obliga a calcular. */
  resultado: () => string;
};
