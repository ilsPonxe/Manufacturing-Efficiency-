# LineSim 3D — Simulación 3D de línea de producción

Mini-app **autónoma** (sin backend, sin base de datos) para modelar y simular
visualmente una línea de manufactura: estaciones, operadores animados en 3D,
takt time, acumulación de WIP y balanceo de línea con escenarios what-if.

## Uso

Es un sitio estático (HTML + CSS + JS + Three.js vendorizado). Puedes:

- Abrirlo sirviéndolo con cualquier servidor estático, por ejemplo:
  ```bash
  cd simulacion-3d
  python3 -m http.server 8080
  # abrir http://localhost:8080
  ```
- O acceder a través de la app principal en `/simulacion-3d/` (montado como
  estático en `server.js`).

Todo el motor de simulación corre en el navegador (JavaScript puro), no hay
llamadas a ningún servidor: funciona sin conexión una vez cargado gracias al
Service Worker (`sw.js`), que cachea el shell completo de la app.

## Instalar en iPad / iPhone como app

1. Abre la URL en Safari.
2. Toca el botón **Compartir**.
3. Selecciona **Agregar a pantalla de inicio**.

Queda instalada como app independiente (modo `standalone`, sin barra de
Safari), con su propio ícono, y sigue funcionando sin internet.

## Funcionalidades

- **Estaciones**: crear, eliminar, reordenar. Cada una define tiempo de
  ciclo (seg/ud), número de empleados y postura (parado / sentado).
- **Demanda diaria y Takt Time**: turnos, horas por turno, descansos →
  cálculo automático del takt time y comparación contra el tiempo de ciclo
  de cada estación (gráfica con cuello de botella resaltado).
- **Simulación 3D**: operadores animados (movimiento de manos/brazos según
  el ciclo de su estación), banda transportadora, y acumulación visual de
  WIP (piezas apiladas) cuando una estación es más lenta que la anterior.
  Control de cámara táctil (1 dedo rotar, 2 dedos pan/zoom) y controles de
  reproducción/velocidad (1×, 5×, 20×, 60×).
- **Modo What-If**: edita un escenario paralelo sin afectar la línea real;
  compara KPIs y aplica o descarta los cambios.
- **Balanceo de línea**: auto-balancea empleados por estación para cumplir
  el takt time, o distribuye un número fijo de operadores minimizando el
  cuello de botella.

## Estructura

```
simulacion-3d/
  index.html            shell de la app
  css/styles.css         sistema visual (oscuro, glassmorphism, responsive)
  js/
    vendor/three.min.js  Three.js vendorizado (offline, sin CDN)
    controls.js          cámara órbita táctil/mouse (propia, sin dependencias)
    humanoid.js           figura humana animada (low-poly, generada por código)
    scene.js              construcción y animación de la escena 3D
    simulation.js         motor: takt time, balanceo, ticks de WIP
    store.js               estado + persistencia (localStorage)
    ui.js                   paneles, formularios, gráficas
    app.js                  orquestador / loop de render
  manifest.webmanifest    PWA (instalable en iOS/iPadOS)
  sw.js                    Service Worker (cache offline)
  icons/                   íconos de la app
```
