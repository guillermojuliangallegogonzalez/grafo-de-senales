# Grafo de señales de Angular

Dibuja en vivo qué señales se recalculan con cada cambio, cuáles se libran y cuáles esperan a que alguien las lea. [Pruébalo en el navegador](https://guillermojuliangallegogonzalez.github.io/grafo-de-senales/).

[![Un carrito con ocho señales: al añadir una unidad, «envioGratis» da lo mismo y «envio» se libra](docs/grafo.webp)](https://guillermojuliangallegogonzalez.github.io/grafo-de-senales/)

No es una animación preparada. La página lee el grafo interno que Angular mantiene para sus propias señales y lo enseña mientras las usas.

## Qué se puede ver

| Escenario | Qué enseña |
| --- | --- |
| Un cambio que se queda corto | Si una señal calculada da el mismo resultado, lo que cuelga de ella no se toca |
| Dos caminos, un solo cálculo | Una señal que depende de otra por dos vías se calcula una vez por cambio |
| Lo que nadie mira no se calcula | Con el informe cerrado, cambiar las ventas no cuesta ningún cálculo |
| Dependencias que aparecen y desaparecen | Un `if` que deja de leer una señal deja de depender de ella |

## Usar el inspector con tus señales

El inspector es una clase sin dependencias de la interfaz: [`src/app/inspector/inspector.ts`](src/app/inspector/inspector.ts).

```ts
const precio = signal(18);
const unidades = signal(2);
const subtotal = computed(() => precio() * unidades());

const inspector = new Inspector({ precio, unidades, subtotal });
subtotal();
inspector.foto();

unidades.set(3);
subtotal();
inspector.foto().nodos;
// precio: quieta · unidades: escrita · subtotal: cambia, 2 cálculos
```

| Suceso | Significa |
| --- | --- |
| `escrita` | Le han dado un valor distinto |
| `cambia` | Se ha recalculado y el resultado es otro |
| `igual` | Se ha recalculado y da lo mismo: el cambio se para aquí |
| `librada` | Algo cambió más atrás, pero no ha hecho falta recalcularla |
| `pendiente` | Su valor ya no vale y nadie lo ha pedido todavía |
| `quieta` | No le ha pasado nada |

## Cómo está hecho

**Mira sin tocar.** Leer una señal calculada la obliga a calcularse, así que un inspector que las leyera cambiaría lo que quiere medir. Este consulta el nodo interno de cada señal (`SIGNAL`, de `@angular/core/primitives/signals`): su versión, sus fuentes y la versión de cada fuente que vio por última vez. Una prueba comprueba que mirar no provoca ningún cálculo.

**La foto llega después de pintar.** Es la plantilla quien lee las señales, así que se espera a `afterNextRender`.

**El dibujo se coloca solo.** [`colocar.ts`](src/app/inspector/colocar.ts) ordena el grafo por niveles y reserva sitio a las líneas largas para que rodeen las fichas. Se prueba con 300 grafos al azar. En pantallas estrechas, el grafo va de arriba abajo.

La aplicación no usa zone.js ni librerías de dibujo.

## Arrancar

Hace falta Node 22 o posterior.

```bash
npm install
npm start        # http://localhost:4200
npm test
```

## Límites

- Los nodos internos no son parte de la API estable de Angular. Está hecho con la versión 22 y otra puede romperlo: sirve para entender, no para producción.
- Solo ve las señales que se le pasan. Si hay una por medio que no conoce, esa dependencia no sale en el dibujo.
- No dibuja efectos.

Hecho por [Guillermo Gallego](https://www.guillermogallego.dev).
