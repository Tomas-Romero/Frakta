<p align="center">
  <img src="public/logo.png" alt="Frakta" width="140" />
</p>

<h1 align="center">Frakta</h1>

<p align="center">
  <em>De "fractal": la idea de que organizando las cosas chicas —un gasto del día, una tarea, una celda del horario— se mantiene en orden el panorama gigante.</em>
</p>

<p align="center">
  <img alt="React" src="https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-6-3178c6?logo=typescript&logoColor=white">
  <img alt="Vite" src="https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white">
  <img alt="Dexie" src="https://img.shields.io/badge/Dexie.js-IndexedDB-4f7a62">
  <img alt="PWA" src="https://img.shields.io/badge/PWA-instalable-8fbfa0">
  <img alt="Backend" src="https://img.shields.io/badge/backend-ninguno-c7a24a">
  <img alt="Tests" src="https://img.shields.io/badge/tests-Vitest-6e9f18?logo=vitest&logoColor=white">
</p>

<p align="center">
  <a href="https://github.com/Tomas-Romero/Frakta/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/Tomas-Romero/Frakta/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://frakta.tarctech.com"><strong>▶ Probarlo en vivo: frakta.tarctech.com</strong></a>
</p>

---

## ¿Qué es esto?

Frakta es una SPA (single-page app) de organización académica y personal: horario, materias, tareas, finanzas y gastos compartidos con amigos, todo en un mismo lugar. Está pensada para estudiantes que además laburan, o para cualquiera que quiera dejar de repartir su vida entre cinco apps distintas (una para el calendario, otra para las cuentas, otra para el Excel de la facultad...).

La particularidad más grande no es una feature puntual, sino una decisión de arquitectura: **no hay backend**. No hay servidor, no hay cuenta de usuario, no hay login, no hay ninguna llamada de red para guardar tus datos. Todo lo que cargás vive en el propio navegador, en IndexedDB. El único mecanismo de respaldo es exportar/importar un archivo `.json` a mano — vos sos dueño del archivo, no un servidor de un tercero.

Eso trae ventajas reales (privacidad total, cero latencia de red, funciona sin conexión) y también una responsabilidad real: si borrás los datos del navegador sin haber exportado un backup, se pierden. La app te lo recuerda activamente en Ajustes.

## ¿Por qué local-first y sin backend?

No es una limitación del proyecto, es la decisión de diseño central. Los datos aparecen en el navegador y ahí se quedan: no hay servidor, base de datos remota, cuentas ni login.

**Por qué lo elegí así**

- **Son datos íntimos.** Notas, plata, rutina de entrenamiento, a qué hora estás en cada lugar. La forma más simple de que no se filtren es que nunca salgan del dispositivo: no hay un servidor que pueda ser vulnerado porque no existe.
- **Cero costo y cero mantenimiento.** Son archivos estáticos: se sirven desde cualquier hosting gratuito. No hay base que respaldar, ni sesiones, ni recuperación de contraseñas, ni nada que se caiga a las 3 AM.
- **Es instantánea y funciona sin conexión.** Cada lectura y escritura es local (IndexedDB vía Dexie), sin esperar a una red. Instalada como PWA sirve igual en el colectivo sin señal.
- **Vos sos dueño de los datos.** Exportás todo a un `.json` legible cuando quieras y lo importás en otro dispositivo; no hay un tercero que te los retenga.

**Qué se paga a cambio (y cómo lo encaré)**

| Costo | Cómo se resolvió |
|---|---|
| No hay sincronización automática entre dispositivos | Respaldo exportable/importable; y para lo que más lo necesita (gastos compartidos con amigos) un traspaso por **QR o archivo**, sin servidor. |
| Si el navegador borra los datos, se pierden | Se pide almacenamiento persistente, y la app recuerda activamente hacer un backup si pasaron más de 14 días. |
| No hay colaboración en tiempo real ni multiusuario | Fuera de alcance a propósito. Si el producto lo necesitara, ahí sí habría que sumar un backend. |
| Las migraciones de esquema corren en el dispositivo de cada usuario, sin red de seguridad | El esquema está versionado y hay dos caminos de migración (la de Dexie sobre datos vivos y la de los backups importados), ambos cubiertos por tests contra datos viejos reales. |

Dicho al revés: un backend se justifica cuando hay datos compartidos entre usuarios, notificaciones push garantizadas o sincronización transparente. Frakta no necesita nada de eso para cumplir su objetivo, así que agregarlo sería complejidad (y superficie de ataque) sin retorno.

## ¿Para qué sirve?

Frakta se organiza en un dashboard de entrada, siete módulos de contenido y una pantalla de ajustes, todo accesible desde la barra lateral. Esta es la lista completa y detallada de lo que hace cada uno:

### 📊 Dashboard

Pantalla de entrada, **de solo lectura** — ningún widget tiene un formulario propio, todos llevan a su módulo con un click:

- **Próxima clase**: calcula cuál es tu próximo bloque de horario desde el momento actual, recorriendo hasta 7 días hacia adelante ("Hoy 14:00", "Mañana 09:00", "Miércoles 09:00"...).
- **Tareas por vencer (48 h)**: cuántas tareas no completadas vencen en las próximas 48 horas y cuál es la más próxima.
- **Gasto del mes vs. presupuesto**: cuánto gastaste este mes contra el total presupuestado (si configuraste alguno).
- **Promedio académico**: tu promedio general actual, en la escala de notas que elegiste (1-10 o 0-100).
- **Débitos automáticos próximos**: qué suscripciones recurrentes vencen en los próximos 7 días.
- **Próxima fecha importante**: la fecha más cercana de tu Calendario (cumpleaños, examen, aniversario), sea cual sea su recurrencia.

### 🎓 Académico

- **CRUD de materias**: nombre, año de cursada, carga horaria (semanal y total), estado (`PorCursar` / `Cursando` / `Regular` / `Aprobado`), nota, correlativas (elegidas de las demás materias cargadas) y una lista dinámica de parciales (cada uno con su propio nombre, nota y peso).
- **Métricas en vivo**: promedio general, promedio *sin aplazos* (excluye las notas por debajo del umbral de aprobación de tu escala), porcentaje de avance de la carrera (aprobadas sobre el total) y horas totales completadas.
- **Calculadora "¿Qué necesito para aprobar?"**: le decís qué nota querés sacar en la materia y, con tus parciales ya cargados, te dice qué nota necesitás en el final. Si con el final no alcanza mecánicamente, revisa si tenés un parcial pendiente y te dice qué nota mínima ahí lo haría posible.
- **Import/export CSV** en formato argentino (`;` como separador, coma decimal) con un botón de ayuda visible que muestra el formato exacto de columnas esperado. Un archivo con una sola fila inválida se rechaza **entero** — nunca se carga una mezcla parcial.
- **Exportación a Excel estilizado** (colores de fondo por estado, columnas congeladas, autofiltro) usando ExcelJS.

### 🗓️ Horario

- Grilla semanal completa, de 07:00 a 23:00 en franjas de 30 minutos, construida con CSS Grid puro.
- **Fusión visual de bloques superpuestos** sin guardar ningún dato de "esto está fusionado": el layout (fila, carril, ancho, posición) se recalcula en cada render a partir únicamente de la hora de inicio y fin de cada bloque, con un algoritmo de barrido goloso (interval partitioning) — el mismo enfoque que usa Google Calendar para acomodar eventos que se pisan.
- Crear un bloque nuevo es un click directo sobre una celda vacía de la grilla (precarga el día y la hora); editar o borrar se hace clickeando el bloque existente.
- Color por bloque, con una paleta rápida de un click o un selector de color libre.

### ✅ Tareas

- **Vista Lista**: ordenada por fecha límite y prioridad, con un checkbox de un click para marcar como completada y las fechas vencidas resaltadas.
- **Vista Kanban**: tres columnas (Por hacer / En progreso / Completado) con arrastrar-y-soltar real (dnd-kit) para cambiar el estado.
- Tipo de tarea (académica / personal / proyecto / idea), prioridad (alta / media / baja), fecha límite opcional, y un vínculo opcional a una materia o a un proyecto.
- **Pomodoro**: un widget flotante y minimizable, anclado a la tarea que elijas ("enfocar"). Ciclo automático de 25 minutos de trabajo → 5 de descanso → vuelta a trabajo (en pausa, esperando que arranques la próxima), sumando el contador de pomodoros completados de esa tarea.

### 💰 Finanzas

- **Movimientos** (gasto o ingreso) con categoría libre — con autocompletado de las categorías que ya usaste antes —, fecha y descripción.
- **Suscripciones recurrentes**: nombre, monto, día del mes en que se debita (con recorte automático a fin de mes: una suscripción del "día 31" cae el 28/29 de febrero) y si está activa o no.
- **Calendario mensual de vencimientos**: navegable mes a mes, marca visualmente qué días tenés débitos programados.
- **Reportes** (Recharts): resumen de ingresos/gastos/balance del mes, gráfico de torta de gastos por categoría, y un gráfico de barras de presupuesto vs. gasto real por categoría — con un editor de presupuesto mensual integrado ahí mismo.
- **Exportación a Excel estilizado** de los movimientos, con colores por tipo (gasto/ingreso).

### 🤝 Gastos compartidos

- Creá un "evento" (un asado, un viaje, lo que sea) con una lista de participantes y una lista de gastos.
- Cada gasto tiene su propia lista de "quién pagó" y "quién participa" — **excluir a alguien de un gasto puntual es simplemente no tildarlo** ahí (si alguien no toma alcohol, no se lo incluye en la birra y listo, sin ninguna lógica especial de exclusión).
- **Liquidación mínima**: un algoritmo goloso (el mismo enfoque que usa Splitwise) reduce todas las deudas cruzadas a la menor cantidad de transferencias posible — como mucho *N-1* transferencias para *N* personas.
- Vista **"quién le debe a quién"**: el balance neto de cada participante y la lista concreta de transferencias sugeridas para saldar todo.
- **Compartir por QR, sin servidor**: generá un código QR de un evento (comprimido con `lz-string`) para que otra persona lo escanee desde su propio Frakta y lo importe como un evento nuevo — nunca se mezcla con uno existente, y ninguno de los dos dispositivos necesita estar conectado a nada más que a su propia cámara. Si el evento tiene demasiados gastos para entrar en un QR legible, se ofrece exportarlo/importarlo como archivo `.json` en su lugar.

### 🏋️ Hábitos y Entrenamiento

- **Rutina**: un plan de split (pensado para 5 días de entrenamiento) con los 7 días de la semana disponibles — a los que no entrenás les dejás el foco vacío o les escribís "Descanso". Cada día tiene su propia lista de ejercicios planificados (nombre, series y repeticiones objetivo, con ícono a elección). Solo una rutina puede estar "activa" a la vez.
- **Registro**: cargá una sesión real de tres tipos — **fuerza** (ejercicio + cada serie por separado, con su propio peso y repeticiones, porque en la práctica una serie real de fuerza no rinde lo mismo que la anterior), **triserie de core** (siempre 3 ejercicios encadenados) o **cardio** (duración y, opcionalmente, distancia, pensado para bici fija). El formulario cambia de campos según el tipo elegido, y cada registro puede llevar su propio ícono. La lista marca con un badge **"PR"** cuando una sesión iguala o supera tu récord histórico de peso en ese ejercicio.
- **Reportes**: progreso de peso máximo por ejercicio a lo largo del tiempo, tu récord personal con la fecha en que lo lograste, y un gráfico de constancia (sesiones por semana) de las últimas 8 semanas.
- **Nutrición**: un tracker diario rápido — gramos de proteína objetivo vs. consumidos y un check de "creatina tomada". El objetivo de proteína de un día nuevo hereda el del día anterior para no tener que re-tipearlo, y un historial de los últimos 14 días muestra el cumplimiento de un vistazo.

### 📅 Calendario

- Fechas importantes con 4 formas de repetirse: **una vez** (un examen puntual), **todos los años** (cumpleaños, aniversarios), **todos los meses** (algo que se repite mes a mes) o **solo algunos meses** que elijas (ej. los finales de cada cuatrimestre).
- Ícono a elección para cada fecha (torta de cumpleaños, birrete de graduación, trofeo, estrella y más), para reconocerlas de un vistazo.
- **Grilla mensual** navegable, igual de familiar que el calendario de vencimientos de Finanzas, más una **lista plana** ordenada por la próxima vez que ocurre cada una.
- Una fecha "única" que ya pasó no se borra ni se oculta — deja de aparecer como "próxima", pero se mantiene visible en su mes, como registro histórico.

### ⚙️ Ajustes

- **Apariencia**: tema claro, oscuro o automático (según el sistema operativo), sin parpadeo al cargar la página — combinado con una paleta de color independiente (Frakta, Océano, Lila, Minimalista) que tampoco parpadea al cargar. El logo y el gradiente de marca se mantienen iguales en las cuatro.
- **Backup**: exportar/importar un `.json` con *todos* los datos de la app. Las importaciones pasan por una migración de esquema versionada y una validación completa antes de tocar un solo dato — si algo no cierra, se rechaza el archivo entero.
- **Recordatorios**: nivel garantizado (mientras la app está abierta revisa tareas y suscripciones por vencer, al abrir, al volver a la pestaña y cada 15 minutos, y dispara notificaciones del navegador) + nivel de mejor esfuerzo (un intento de aviso en segundo plano vía Periodic Background Sync, solo si instalaste la PWA en Chrome/Android — sin prometer nada ahí donde el navegador no lo soporta).
- **Almacenamiento persistente**: le pide al navegador que no borre los datos guardados si el disco se queda sin espacio.

### Transversal a toda la app

- **100% local-first**: todo vive en IndexedDB vía Dexie.js. Cero llamadas de red para persistir nada.
- **Instalable como PWA**, con ícono, manifest y funcionamiento offline del propio código de la app.
- **Responsive de verdad**: sidebar colapsable en escritorio, barra de navegación inferior de 4 slots en mobile (los tres módulos de consulta diaria + un "Más" con el resto). Todos los botones, inputs y controles alcanzan el mínimo de 44×44px recomendado para touch en mobile, los formularios se abren como hojas deslizantes desde abajo en vez de modales centrados, y el layout respeta el "notch"/la barra de gestos de iOS y Android.
- Formato numérico y de fechas en español/Argentina en toda la app (coma decimal, `;` como separador de CSV).

## ¿Qué tecnologías usa?

| Capa | Tecnología | Por qué |
|---|---|---|
| Framework | **React 19 + TypeScript + Vite** | Tipado fuerte para los esquemas de datos, build instantáneo, ecosistema amplio. |
| Persistencia | **Dexie.js** sobre IndexedDB | API con promesas sobre el verboso IndexedDB nativo; `dexie-react-hooks` re-renderiza la UI sola cuando cambian los datos. |
| Estado de UI | **Zustand** | Solo para lo que no es dato persistente (pestaña activa, sidebar colapsada, timer del Pomodoro). Los datos de negocio nunca viven acá. |
| Estilos | **Tailwind CSS v4 + shadcn/ui** (Radix) | Componentes accesibles por defecto, modo oscuro vía clase, tema de marca por variables CSS. |
| Drag & drop | **dnd-kit** | Accesible por teclado, usado en el Kanban de Tareas. |
| Gráficos | **Recharts** | Torta y barras de Finanzas. |
| Excel | **ExcelJS** + file-saver | A diferencia de SheetJS, escribe estilos de celda (colores, rellenos) sin necesitar una licencia paga. |
| CSV | **PapaParse** | Detección robusta de delimitador y manejo de comillas/encoding. |
| Fechas | **date-fns** | Tree-shakeable — solo se empaqueta lo que se usa. |
| Validación | **Zod + React Hook Form** | El mismo esquema valida formularios *y* los archivos importados (JSON/CSV) antes de tocar la base local. |
| QR | **qrcode** + **qr-scanner** + **lz-string** | Generar y leer el código, comprimiendo el JSON del evento para que entre en un QR legible con cámara de celular. |
| Tests | **Vitest** + **fake-indexeddb** | Vitest reutiliza el pipeline de Vite (TypeScript, alias) sin config extra; `fake-indexeddb` permite probar la capa de Dexie (transacciones, migraciones) sin navegador. Ver [cómo está probado](#cómo-está-probado). |
| PWA | **vite-plugin-pwa** | Service worker propio (`injectManifest`) con precache del código y un handler de Periodic Background Sync. |

## ¿Cómo lo veo funcionando? (live demo)

**https://frakta.tarctech.com** — se puede usar directo, sin registrarse. Empieza vacía; para verla con datos cargados, bajá [`frakta-demo.json`](frakta-demo.json) de este repo e importalo desde **Ajustes → Importar backup**. Todo lo que cargues queda en tu propio navegador.

## ¿Cómo lo corro en mi máquina?

**Requisitos**: Node.js 22.12 o superior (para correr la app alcanza con 20.19+, pero Vitest pide 22.12+) y npm. Nada más — no hay backend que levantar, ni variables de entorno, ni base de datos que configurar.

```bash
git clone https://github.com/Tomas-Romero/Frakta.git
cd Frakta
npm install
npm run dev
```

Abrí `http://localhost:5173`. Los datos que cargues quedan en el IndexedDB de tu propio navegador — nada sale de tu máquina.

Otros comandos disponibles:

```bash
npm run build     # build de producción (tsc -b && vite build) en dist/
npm run preview   # sirve ese build localmente para probarlo
npm run lint      # oxlint
npm test          # corre la suite de tests una vez (Vitest)
npm run test:watch # tests en modo watch mientras desarrollás
```

## ¿Cómo está probado?

`npm test` corre **219 tests en 17 archivos** en unos 5 segundos, y el mismo comando corre en GitHub Actions en cada push junto con el lint y el build (ver [`.github/workflows/ci.yml`](.github/workflows/ci.yml)).

La idea fue probar **la lógica que puede romperse sin que nadie se dé cuenta**, no perseguir un porcentaje de cobertura:

| Área | Qué se prueba |
|---|---|
| **Liquidación de gastos compartidos** | El algoritmo goloso con casos borde (grupo vacío, un solo deudor, deudas que se cancelan entre sí o en cadena, montos iguales, redondeo de centavos), más una prueba de propiedades con 500 eventos aleatorios de semilla fija: la suma siempre cierra en cero, nadie se paga a sí mismo, nunca más de N-1 transferencias. Incluye el contraejemplo mínimo donde el goloso no es óptimo (ver abajo). |
| **Capa de Dexie** | Cascada al borrar una materia, "una sola rutina activa", limpieza de referencias al borrar un participante, remapeo de ids al importar un evento por QR, y las dos *race conditions* de lectura+escritura (`actualizarConfig`, nutrición) verificadas con escrituras concurrentes. |
| **Migraciones y backup** | La cadena v1→v4 sobre JSON, la migración `.upgrade()` de Dexie sobre una base v3 armada a mano, el "todo o nada" del import (un archivo con una fila mala no toca la base), el ida y vuelta exportar→borrar→importar, y que el propio `frakta-demo.json` (un backup v2 real) migre e importe. |
| **Reglas de dominio** | Recurrencia del calendario (fin de mes, 29 de febrero, cruce de año), nota necesaria para aprobar, métricas académicas/financieras/de entrenamiento, vencimientos de suscripciones, layout del horario, próxima clase. |
| **Entrada y salida de datos** | Import/export de CSV en formato argentino, formato numérico AR, payload comprimido del QR (ida y vuelta, rechazo de basura y de versiones ajenas). |

Algunas decisiones sobre cómo se probó:

- **Zona horaria fija en Argentina.** Los tests fijan `TZ=America/Argentina/Buenos_Aires` antes de arrancar: los bugs de fechas "corridas un día" solo aparecen al oeste de UTC y en CI (que corre en UTC) pasarían de largo. Así se encontró un bug real (abajo).
- **Se verificó que los tests puedan fallar.** Para las piezas críticas (redondeo de la liquidación, transacciones, cascada de borrado, migraciones, recorte de fin de mes) se rompió el código a propósito, una mutación a la vez, y se confirmó que la suite la detecta.
- **Sin dependencias pesadas.** Solo Vitest y `fake-indexeddb`, sin jsdom ni Playwright.

**Bugs que encontraron los propios tests** (corregidos): el reporte de constancia semanal de Hábitos mandaba a la semana anterior las sesiones del lunes (parseaba `'2026-09-14'` como UTC); y "próxima clase" devolvía `null` si tu única clase era hoy y ya había empezado, en lugar de mostrar la de la semana que viene.

**Limitaciones conocidas, documentadas en los propios tests:** el algoritmo goloso a veces hace una transferencia más que el óptimo (por ejemplo `{+7, +6, −6, −5, −2}` da 4 en vez de 3), porque minimizar de verdad es NP-difícil; `parseNumeroAr('1.5')` da 15 porque en formato argentino el punto es separador de miles; y un gasto cuyo único consumidor fue borrado queda "huérfano" y su pagador figura a favor de plata que nadie debe.

**Qué no está cubierto, a propósito:** los componentes de React y formularios (la lógica de dominio vive en funciones puras ya probadas, y probar el render exigiría sumar jsdom y Testing Library para poco retorno); la exportación a Excel (ExcelJS, donde probar estilos de celda sería frágil); la cámara del escáner QR, las notificaciones, el service worker y los hooks de tema/paleta (dependen de APIs del navegador real, no de lógica propia). Cubrir el flujo de punta a punta sería trabajo de un test E2E (Playwright), que queda como siguiente paso.

## ¿Qué partes interesantes tiene?

- **El horario no guarda su propio layout.** La fusión visual de bloques que se pisan en el tiempo (dos comisiones superpuestas, por ejemplo) no es un dato — es el resultado de un algoritmo de barrido goloso (interval partitioning) que corre en cada render a partir de `horaInicioMin`/`horaFinMin`. Nunca hay un flag de "celda fusionada" que se pueda desincronizar del dato real. Ver [`layoutSemana.ts`](src/features/horario/layoutSemana.ts).
- **La liquidación de gastos compartidos** reduce un problema que en su forma exacta es NP-difícil (partición de subconjuntos) a un algoritmo goloso de `O(N log N)` que empareja en cada paso al mayor acreedor con el mayor deudor — el mismo truco que usa Splitwise. Da como mucho *N-1* transferencias y en la práctica coincide con el óptimo casi siempre. Ver [`liquidar.ts`](src/features/gastos-compartidos/liquidar.ts).
- **Todo import es todo-o-nada.** JSON, CSV o Excel: el archivo entero se valida contra un esquema Zod *antes* de que se escriba la primera fila en Dexie. Una fila inválida en medio de 200 rechaza las 200, nunca deja una carga a medias.
- **La app ya tiene una migración de esquema real en producción propia.** Cuando se agregó la entidad `Presupuesto` (necesaria para el reporte de presupuesto vs. real), el número de versión de Dexie subió de 1 a 2 y se escribió la primera migración de verdad en `migrarBackup()` — probada de punta a punta contra un backup viejo sintético para asegurarse de que nadie pierde datos por actualizar la app.
- **Y ahora también migra datos ya guardados, no solo backups.** Convertir el registro de fuerza de "una serie promedio" a "cada set real por separado" significaba transformar filas que ya existían en el IndexedDB de cada usuario, no solo agregar una tabla vacía — la primera vez que el proyecto usa `.upgrade()` de Dexie. Se probó forzando a mano una base vieja con el formato anterior y confirmando que cada fila migra sin perder un solo dato.
- **Sin flash de tema oscuro/claro (ni de paleta).** Como la preferencia real vive en Dexie (que carga async), un script mínimo e inline en `index.html` lee un caché en `localStorage` y aplica la clase `dark` y el atributo de paleta *antes* de que React monte nada — evita el parpadeo típico de las apps que resuelven el tema después del primer render.
- **La paleta de color es un eje aparte del modo claro/oscuro, no un tercer valor mezclado con los otros dos.** Elegir "Océano" no te saca de "Automático" — cada paleta define su propio par claro/oscuro con los mismos nombres de variable que ya existían, así que ningún componente cambia una sola línea al elegir una. El logo y el gradiente de marca quedan fijos en las cuatro paletas a propósito: son identidad, no acento de UI.
- **Recordatorios honestos sobre sus propios límites.** Sin backend no existe push garantizado con la app cerrada en todos los navegadores. Por eso hay dos niveles bien separados: uno garantizado (mientras la pestaña está abierta) y uno de mejor esfuerzo (Periodic Background Sync desde un service worker propio, que solo funciona en Chrome/Android con la PWA instalada) — y la interfaz nunca promete el segundo nivel como si fuera el primero.
- **ExcelJS en vez de SheetJS.** La edición gratuita de SheetJS no puede escribir estilos de celda (colores, rellenos) sin la versión paga; ExcelJS sí, de forma nativa — por eso las exportaciones de Materias y Finanzas se ven como una planilla real y no como texto plano con extensión `.xlsx`.
- **`Dialog` y `Sheet` son el mismo primitivo de Radix por dentro.** Eso permitió armar un `ResponsiveDialog` que elige centrado (desktop) o deslizante desde abajo (mobile) según el viewport, y migrar los ~15 formularios existentes con un cambio de una sola línea por archivo (un alias en el import), sin tocar el JSX de ninguno.
- **Compartir sin servidor, con la misma filosofía "todo o nada" del backup.** Escanear un QR (o importar el archivo de fallback) nunca sobrescribe ni mergea un evento existente — siempre crea uno nuevo, remapeando los ids de participantes (y las referencias que los usan en cada gasto) a valores locales nuevos. Es el mismo principio del import de backup completo, aplicado a un solo evento en vez de a toda la base.
- **Un patrón de transacción resuelto una vez, reusado dos veces.** El fix de una race condition real en `actualizarConfig()` (dos toggles de Ajustes tocados casi al mismo tiempo podían pisarse entre sí) se convirtió en el molde para `actualizarRegistroNutricion()` en Hábitos: mismo problema (lectura + escritura no atómica sobre un registro editado en partes independientes), misma solución (envolver ambas operaciones en una única `db.transaction('rw', ...)`).
- **Los módulos pesados no viajan en el bundle inicial.** ExcelJS y Recharts se cargan con `import()` dinámico recién cuando el usuario aprieta "Exportar Excel" o abre la pestaña de Reportes — el bundle principal quedó en ~230 KB gzip en vez de cargar de entrada las ~370 KB extra que pesan esas dos librerías juntas.
