import type { Signal } from '@angular/core';
import { SIGNAL, type ReactiveNode } from '@angular/core/primitives/signals';

/** Qué le ha pasado a un nodo en el último cambio. */
export type Suceso =
  /** Nadie la ha tocado. */
  | 'quieta'
  /** Se le ha dado un valor distinto. */
  | 'escrita'
  /** Se ha vuelto a calcular y el resultado es otro. */
  | 'cambia'
  /** Se ha vuelto a calcular, pero da lo mismo: el cambio no pasa de aquí. */
  | 'igual'
  /** Algo de lo que viene ha cambiado más atrás, pero no ha hecho falta recalcularla. */
  | 'librada'
  /** Su valor ya no vale, pero como nadie lo lee, nadie lo calcula. */
  | 'pendiente';

export type Nodo = {
  id: string;
  clase: 'señal' | 'calculada';
  suceso: Suceso;
  /** Último valor calculado, o undefined si todavía no tiene. */
  valor: unknown;
  tieneValor: boolean;
  /** Veces que se ha ejecutado su función desde que se observa. */
  calculos: number;
};

export type Arista = { desde: string; hasta: string };
export type Grafo = { nodos: Nodo[]; aristas: Arista[] };

type Observado = {
  id: string;
  nodo: NodoConValor;
  clase: Nodo['clase'];
  calculos: number;
  calculosAntes: number;
  versionAntes: number;
};
type NodoConValor = ReactiveNode & { value: unknown };

/**
 * Mira un conjunto de señales sin leerlas. Leer una señal calculada la obligaría a calcularse
 * y la foto saldría movida; por eso se consulta el nodo interno que Angular guarda en cada una.
 */
export class Inspector {
  private readonly observados: Observado[];
  private readonly porNodo: Map<ReactiveNode, Observado>;

  constructor(senales: Readonly<Record<string, Signal<unknown>>>) {
    this.observados = Object.entries(senales).map(([id, senal]) => {
      const nodo = senal[SIGNAL] as NodoConValor;
      const clase = nodo.kind === 'signal' ? 'señal' : 'calculada';
      return { id, nodo, clase, calculos: 0, calculosAntes: 0, versionAntes: nodo.version };
    });
    this.porNodo = new Map(this.observados.map((o) => [o.nodo, o]));
    for (const o of this.observados) if (o.clase === 'calculada') this.contarCalculos(o);
  }

  /** Devuelve el grafo con lo que ha pasado desde la foto anterior. */
  foto(): Grafo {
    const sucesos = new Map<Observado, Suceso>();
    const grafo: Grafo = {
      nodos: this.observados.map((o) => {
        const tieneValor = typeof o.nodo.value !== 'symbol';
        return {
          id: o.id,
          clase: o.clase,
          suceso: this.suceso(o, sucesos),
          valor: tieneValor ? o.nodo.value : undefined,
          tieneValor,
          calculos: o.calculos,
        };
      }),
      aristas: this.observados.flatMap((o) => this.fuentes(o).map((f) => ({ desde: f.observado.id, hasta: o.id }))),
    };
    for (const o of this.observados) {
      o.calculosAntes = o.calculos;
      o.versionAntes = o.nodo.version;
    }
    return grafo;
  }

  /** Envuelve la función interna de este nodo concreto; el resto de señales no se entera. */
  private contarCalculos(o: Observado): void {
    const original = o.nodo.producerRecomputeValue;
    o.nodo.producerRecomputeValue = (nodo) => {
      o.calculos++;
      original.call(o.nodo, nodo);
    };
  }

  /** De qué señales observadas depende ahora mismo, y si ha visto ya su última versión. */
  private fuentes(o: Observado): { observado: Observado; alDia: boolean }[] {
    const fuentes = new Map<Observado, boolean>();
    for (let enlace = o.nodo.producers; enlace; enlace = enlace.nextProducer) {
      const observado = this.porNodo.get(enlace.producer);
      if (observado) fuentes.set(observado, enlace.lastReadVersion === enlace.producer.version);
    }
    return [...fuentes].map(([observado, alDia]) => ({ observado, alDia }));
  }

  private suceso(o: Observado, sucesos: Map<Observado, Suceso>): Suceso {
    const sabido = sucesos.get(o);
    if (sabido) return sabido;
    const suceso = this.averiguar(o, sucesos);
    sucesos.set(o, suceso);
    return suceso;
  }

  private averiguar(o: Observado, sucesos: Map<Observado, Suceso>): Suceso {
    const haCambiado = o.nodo.version !== o.versionAntes;
    if (o.clase === 'señal') return haCambiado ? 'escrita' : 'quieta';

    const fuentes = this.fuentes(o).map((f) => ({ ...f, suceso: this.suceso(f.observado, sucesos) }));
    const sinCalcular = typeof o.nodo.value === 'symbol';
    if (sinCalcular || o.nodo.dirty || fuentes.some((f) => !f.alDia || f.suceso === 'pendiente')) return 'pendiente';
    if (o.calculos !== o.calculosAntes) return haCambiado ? 'cambia' : 'igual';
    // A una linkedSignal también se le puede dar un valor a mano
    if (haCambiado) return 'escrita';
    return fuentes.some((f) => f.suceso === 'igual' || f.suceso === 'librada') ? 'librada' : 'quieta';
  }
}
