import type { Arista } from './inspector';

/** Dónde va algo: a cuántos pasos de las fuentes y, dentro de ese nivel, su centro y su hueco (de 0 a 1). */
export type Puesto = { nivel: number; centro: number; hueco: number };
export type Colocacion = {
  niveles: number;
  nodos: Map<string, Puesto>;
  /** Por dónde pasa cada arista, de principio a fin. Las largas rodean los nodos que hay en medio. */
  rutas: Map<Arista, Puesto[]>;
};

/** Lo que ocupa el paso de una línea, comparado con un nodo. */
const ANCHO_DE_PASO = 0.3;
const VUELTAS = 8;

type Pieza = { id: string; nivel: number; peso: number; antes: Pieza[]; despues: Pieza[]; centro: number; hueco: number };

/**
 * Coloca un grafo sin ciclos por niveles: cada nodo queda después de todo lo que necesita. Si una
 * arista se salta niveles, se le reserva un paso en cada uno. Después se ordena cada nivel según
 * la media de sus vecinos, varias veces en los dos sentidos, para que se crucen menos líneas.
 */
export function colocar(ids: readonly string[], aristas: readonly Arista[]): Colocacion {
  const niveles = calcularNiveles(ids, aristas);
  const total = Math.max(0, ...niveles.values()) + 1;
  const filas: Pieza[][] = Array.from({ length: total }, () => []);
  const crear = (id: string, nivel: number, peso: number): Pieza => {
    const pieza: Pieza = { id, nivel, peso, antes: [], despues: [], centro: 0, hueco: 0 };
    filas[nivel]!.push(pieza);
    return pieza;
  };

  const nodos = new Map(ids.map((id) => [id, crear(id, niveles.get(id)!, 1)]));
  const rutas = new Map(
    aristas.map((arista) => {
      const origen = nodos.get(arista.desde)!;
      const destino = nodos.get(arista.hasta)!;
      const ruta = [origen];
      for (let n = origen.nivel + 1; n < destino.nivel; n++) ruta.push(crear('', n, ANCHO_DE_PASO));
      ruta.push(destino);
      for (let i = 1; i < ruta.length; i++) {
        ruta[i]!.antes.push(ruta[i - 1]!);
        ruta[i - 1]!.despues.push(ruta[i]!);
      }
      return [arista, ruta] as const;
    }),
  );

  filas.forEach(repartir);
  for (let vuelta = 0; vuelta < VUELTAS; vuelta++) {
    const lado = vuelta % 2 === 0 ? 'antes' : 'despues';
    for (const fila of lado === 'antes' ? filas : filas.toReversed()) {
      const medias = new Map(fila.map((p) => [p, media(p[lado].map((v) => v.centro)) ?? p.centro]));
      fila.sort((a, b) => medias.get(a)! - medias.get(b)!);
      repartir(fila);
    }
  }
  return { niveles: total, nodos, rutas };
}

function calcularNiveles(ids: readonly string[], aristas: readonly Arista[]): Map<string, number> {
  const niveles = new Map<string, number>();
  const nivelDe = (id: string): number => {
    const sabido = niveles.get(id);
    if (sabido !== undefined) return sabido;
    const nivel = Math.max(0, ...aristas.filter((a) => a.hasta === id).map((a) => nivelDe(a.desde) + 1));
    niveles.set(id, nivel);
    return nivel;
  };
  ids.forEach(nivelDe);
  // Una fuente se acerca a quien la usa: si no, su línea cruzaría todo el dibujo
  for (const id of ids) {
    const usos = aristas.filter((a) => a.desde === id).map((a) => niveles.get(a.hasta)!);
    if (usos.length > 0 && !aristas.some((a) => a.hasta === id)) niveles.set(id, Math.min(...usos) - 1);
  }
  return niveles;
}

/** Reparte el espacio de un nivel según lo que ocupa cada pieza. */
function repartir(fila: Pieza[]): void {
  const total = fila.reduce((suma, p) => suma + p.peso, 0);
  let usado = 0;
  for (const pieza of fila) {
    pieza.hueco = pieza.peso / total;
    pieza.centro = (usado + pieza.peso / 2) / total;
    usado += pieza.peso;
  }
}

const media = (valores: number[]): number | undefined => (valores.length ? valores.reduce((a, b) => a + b, 0) / valores.length : undefined);
