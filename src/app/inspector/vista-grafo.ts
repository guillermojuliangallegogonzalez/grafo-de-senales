import { afterNextRender, ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject, input, signal } from '@angular/core';
import { colocar, type Puesto } from './colocar';
import type { Grafo, Suceso } from './inspector';

const TEXTO: Record<Suceso, string> = {
  quieta: 'sin cambios',
  escrita: 'valor nuevo',
  cambia: 'recalculada',
  igual: 'recalculada, da lo mismo',
  librada: 'se libra',
  pendiente: 'pendiente, nadie la lee',
};
/** Por debajo de este ancho, el grafo va de arriba abajo. */
const ANCHO_HORIZONTAL = 680;

@Component({
  selector: 'gs-vista-grafo',
  templateUrl: './vista-grafo.html',
  styleUrl: './vista-grafo.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.vertical]': 'vertical()' },
})
export class VistaGrafo {
  readonly grafo = input.required<Grafo>();
  /** Cambia en cada paso; sirve para repetir la animación. */
  readonly paso = input.required<number>();

  protected readonly medida = signal({ ancho: 1000, alto: 440 });
  protected readonly vertical = computed(() => this.medida().ancho < ANCHO_HORIZONTAL);
  private readonly colocacion = computed(() => colocar(this.grafo().nodos.map((n) => n.id), this.grafo().aristas));

  protected readonly nodos = computed(() =>
    this.grafo().nodos.map((n) => {
      const puesto = this.colocacion().nodos.get(n.id)!;
      return { ...n, ...this.punto(puesto), ...puesto, estado: TEXTO[n.suceso], texto: n.tieneValor ? escribir(n.valor) : '–' };
    }),
  );

  protected readonly aristas = computed(() => {
    const sucesos = new Map(this.grafo().nodos.map((n) => [n.id, n.suceso]));
    return [...this.colocacion().rutas].map(([{ desde, hasta }, ruta]) => {
      const origen = sucesos.get(desde)!;
      const pendiente = sucesos.get(hasta) === 'pendiente';
      // Por la línea solo viaja un cambio si su origen ha cambiado de verdad
      const viaja = !pendiente && (origen === 'escrita' || origen === 'cambia');
      return { id: `${desde}-${hasta}`, trazo: this.trazar(ruta), viaja, pendiente, nivel: ruta[0]!.nivel, largo: ruta.length - 1 };
    });
  });

  /** Con el número de paso en el nombre, cada cambio dibuja líneas nuevas y la animación vuelve a empezar. */
  protected readonly viajes = computed(() => this.aristas().filter((a) => a.viaja).map((a) => ({ ...a, id: `${a.id}-${this.paso()}` })));

  constructor() {
    const anfitrion = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destruir = inject(DestroyRef);
    afterNextRender(() => {
      const vigia = new ResizeObserver(([caja]) => this.medida.set({ ancho: caja!.contentRect.width, alto: caja!.contentRect.height }));
      vigia.observe(anfitrion);
      destruir.onDestroy(() => vigia.disconnect());
    });
  }

  private punto({ nivel, centro }: Puesto): { x: number; y: number } {
    const { ancho, alto } = this.medida();
    const avance = (nivel + 0.5) / this.colocacion().niveles;
    return this.vertical() ? { x: centro * ancho, y: avance * alto } : { x: avance * ancho, y: centro * alto };
  }

  /** Una curva suave por todos los puntos de la ruta. */
  private trazar(ruta: readonly Puesto[]): string {
    const puntos = ruta.map((p) => this.punto(p));
    const tramos = puntos.slice(1).map((b, i) => {
      const a = puntos[i]!;
      const medio = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      return this.vertical() ? `C${a.x} ${medio.y} ${b.x} ${medio.y} ${b.x} ${b.y}` : `C${medio.x} ${a.y} ${medio.x} ${b.y} ${b.x} ${b.y}`;
    });
    return `M${puntos[0]!.x} ${puntos[0]!.y} ${tramos.join(' ')}`;
  }
}

function escribir(valor: unknown): string {
  if (typeof valor === 'number') return valor.toLocaleString('es-ES', { maximumFractionDigits: 2 });
  if (typeof valor === 'boolean') return valor ? 'verdadero' : 'falso';
  return String(valor);
}
