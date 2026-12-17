import { computed, linkedSignal, signal } from '@angular/core';
import { colocar } from './colocar';
import { Inspector, type Grafo } from './inspector';

const sucesos = (grafo: Grafo) => Object.fromEntries(grafo.nodos.map((n) => [n.id, n.suceso]));
const calculos = (grafo: Grafo) => Object.fromEntries(grafo.nodos.map((n) => [n.id, n.calculos]));
const aristas = (grafo: Grafo) => grafo.aristas.map((a) => `${a.desde}>${a.hasta}`).sort();

describe('Inspector', () => {
  it('mirar no calcula nada', () => {
    let veces = 0;
    const a = signal(1);
    const b = computed(() => (veces++, a() * 2));
    const grafo = new Inspector({ a, b }).foto();
    expect(veces).toBe(0);
    expect(sucesos(grafo)).toEqual({ a: 'quieta', b: 'pendiente' });
    expect(grafo.nodos[1]).toMatchObject({ tieneValor: false, valor: undefined });
  });

  it('cuenta un solo cálculo cuando el cambio llega por dos caminos', () => {
    const a = signal(1);
    const b = computed(() => a() + 1);
    const c = computed(() => a() * 2);
    const d = computed(() => b() + c());
    const inspector = new Inspector({ a, b, c, d });
    d();
    inspector.foto();
    a.set(2);
    d();
    const grafo = inspector.foto();
    expect(calculos(grafo)).toEqual({ a: 0, b: 2, c: 2, d: 2 });
    expect(sucesos(grafo)).toEqual({ a: 'escrita', b: 'cambia', c: 'cambia', d: 'cambia' });
    expect(aristas(grafo)).toEqual(['a>b', 'a>c', 'b>d', 'c>d']);
  });

  it('distingue la que da lo mismo de las que se libran gracias a ella', () => {
    const n = signal(60);
    const grande = computed(() => n() > 50);
    const envio = computed(() => (grande() ? 0 : 5));
    const texto = computed(() => `${envio()} €`);
    const inspector = new Inspector({ n, grande, envio, texto });
    texto();
    inspector.foto();
    n.set(70);
    texto();
    expect(sucesos(inspector.foto())).toEqual({ n: 'escrita', grande: 'igual', envio: 'librada', texto: 'librada' });
  });

  it('marca como pendiente lo que nadie ha vuelto a leer', () => {
    const a = signal(1);
    const b = computed(() => a() * 2);
    const c = computed(() => b() * 2);
    const inspector = new Inspector({ a, b, c });
    c();
    inspector.foto();
    a.set(5);
    a.set(6);
    expect(sucesos(inspector.foto())).toEqual({ a: 'escrita', b: 'pendiente', c: 'pendiente' });
    c();
    const despues = inspector.foto();
    expect(sucesos(despues)).toEqual({ a: 'quieta', b: 'cambia', c: 'cambia' });
    expect(calculos(despues)).toEqual({ a: 0, b: 2, c: 2 });
  });

  it('sigue las dependencias que cambian', () => {
    const si = signal(true);
    const x = signal('x');
    const y = signal('y');
    const z = computed(() => (si() ? x() : y()));
    const inspector = new Inspector({ si, x, y, z });
    z();
    expect(aristas(inspector.foto())).toEqual(['si>z', 'x>z']);
    si.set(false);
    z();
    expect(aristas(inspector.foto())).toEqual(['si>z', 'y>z']);
    x.set('otra');
    z();
    expect(sucesos(inspector.foto())).toEqual({ si: 'quieta', x: 'escrita', y: 'quieta', z: 'quieta' });
  });

  it('escribir el mismo valor no es un cambio', () => {
    const a = signal(1);
    const inspector = new Inspector({ a });
    a.set(1);
    expect(sucesos(inspector.foto())).toEqual({ a: 'quieta' });
  });

  it('cuenta los cálculos que acaban en error', () => {
    const a = signal(0);
    const b = computed(() => {
      if (a() === 0) throw new Error('entre cero');
      return 1 / a();
    });
    const inspector = new Inspector({ a, b });
    expect(b).toThrow('entre cero');
    expect(inspector.foto().nodos[1]).toMatchObject({ calculos: 1, tieneValor: false });
  });

  it('entiende linkedSignal', () => {
    const opciones = signal(['a', 'b']);
    const elegida = linkedSignal(() => opciones()[0]);
    const inspector = new Inspector({ opciones, elegida });
    elegida();
    expect(aristas(inspector.foto())).toEqual(['opciones>elegida']);
    elegida.set('b');
    expect(sucesos(inspector.foto())).toEqual({ opciones: 'quieta', elegida: 'escrita' });
  });
});

describe('colocar', () => {
  it('con grafos al azar, nada se pisa y cada arista avanza de nivel en nivel', () => {
    let semilla = 5;
    const azar = (tope: number) => (semilla = (semilla * 48271) % 2147483647) % tope;
    for (let n = 0; n < 300; n++) {
      const ids = Array.from({ length: 1 + azar(14) }, (_, i) => `n${i}`);
      const aristas = ids.flatMap((hasta, i) => ids.slice(0, i).filter(() => azar(4) === 0).map((desde) => ({ desde, hasta })));
      const { niveles, nodos, rutas } = colocar(ids, aristas);
      expect([...nodos.keys()]).toEqual(ids);

      for (const [arista, ruta] of rutas) {
        expect(ruta[0]).toBe(nodos.get(arista.desde));
        expect(ruta.at(-1)).toBe(nodos.get(arista.hasta));
        ruta.slice(1).forEach((p, i) => expect(p.nivel).toBe(ruta[i]!.nivel + 1));
      }
      const puestos = new Set([...nodos.values(), ...[...rutas.values()].flat()]);
      for (let nivel = 0; nivel < niveles; nivel++) {
        const fila = [...puestos].filter((p) => p.nivel === nivel).sort((a, b) => a.centro - b.centro);
        fila.slice(1).forEach((p, i) => expect(p.centro - p.hueco / 2).toBeCloseTo(fila[i]!.centro + fila[i]!.hueco / 2));
      }
    }
  });
});

it('el ejemplo del README hace lo que dice', () => {
  const precio = signal(18);
  const unidades = signal(2);
  const subtotal = computed(() => precio() * unidades());
  const inspector = new Inspector({ precio, unidades, subtotal });
  subtotal();
  inspector.foto();
  unidades.set(3);
  subtotal();
  const grafo = inspector.foto();
  expect(sucesos(grafo)).toEqual({ precio: 'quieta', unidades: 'escrita', subtotal: 'cambia' });
  expect(calculos(grafo)).toMatchObject({ subtotal: 2 });
});
