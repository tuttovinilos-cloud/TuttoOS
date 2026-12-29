# Decisiones de TuttoOS

Actualizado: 28/12/2026. Si algo contradice a `FINANZAS.md`, vale este documento.

## Reglas generales

1. **Simple.** Si el sistema puede saberlo solo, no se lo pregunta a nadie. Montar un pedido común debe tomar menos de 20 segundos.
2. **Responsive.** Todo se puede hacer desde teléfono, tablet y PC. Solo hay dos vistas: tabla en PC y lista de una columna en teléfono. Nunca dos columnas de pedidos.
3. **Nada se borra.** Se anula, se cancela o se desactiva.
4. **Los permisos son datos**, no código, y los hace cumplir la base. Una página nueva nace cerrada para todos menos el administrador.
5. **El historial se guarda solo**: quién, cuándo, antes y después.
6. **Las listas se configuran**: monedas, métodos de pago, bancos, materiales, impresiones y tipos de entrega.

## Base común

- `recursos/comun.css` y `recursos/comun.js` tienen los estilos, los roles y la barra general. `recursos/datos.js` tiene los datos y las reglas de dinero. Toda página los usa; no se copian.
- Para sumar una página al menú se agrega en `PAGINAS`, dentro de `comun.js`.

## Roles

Administrador, Supervisor, Contador, Ventas, Diseñador, Marketing, Operador y Empleado. Cada persona tiene un rol, con excepciones si hace falta. Ninguna acción depende del nombre de la persona.

- **Las páginas se autorizan persona por persona.** Nadie nace con ninguna. Sin permiso la página no se abre, y la base tampoco manda sus datos.
- Lo que cada quien puede hacer viene de su rol y se cambia en **Configuración**. Una persona puede tener excepciones; al cambiarle el rol se borran, pero conserva sus páginas.
- Solo hay un Administrador. Solo él entra a Configuración, y ese rol no se puede dar a otro. En la versión real lo hace cumplir la base.
- Una persona se desactiva, no se borra: su historial conserva el nombre.
- La llegada se da por puntual a las 9:00 a. m.; solo se anota la tardanza.
- Los nombres reales no van en este repositorio. Se cargan con un enlace privado y quedan en el equipo de quien lo abre.

## Pedidos

- Cada trabajo distinto es un pedido aparte.
- Para montarlo bastan cliente, trabajo, material e impresión. Metros y precio pueden venir después.
- Quien lo montó puede corregirlo durante 5 minutos. Después, solo supervisor o administrador.
- Los 5 minutos no bloquean lo que falta por llenar ni el estado.
- El operador pone y corrige los metros de cualquier pedido, pero no el precio.
- Si cambian los metros de un pedido con pagos, el monto no cambia hasta que se apruebe.
- El monto se propone con metros, material e impresión, y quien maneja precios puede escribirlo a mano. También se puede poner sin metros.
- Material e impresión llevan color, el mismo de Comanda, para reconocerlos rápido.
- En PC el pedido se monta en una fila, sin abrir ventanas. Metros, entrega y estatus se cambian en la misma tabla. En el teléfono se usa la ventana.
- Hay que avisar si otra persona cambió el pedido mientras se editaba.

## Tabla de pedidos en PC

Se siguen las medidas de Comanda: filas de 47 px y todos los controles de 32 px, alineados.

Misma organización de Comanda: #, Fecha, Operador, Cliente, Descripción, Cantidad, Material, Impresión, Entrega, Estatus, Fecha entrega y Pago.

Pago es una sola columna: un botón con el color y el saldo que abre todo el dinero del pedido.

## Pagos

| Color | Significa |
|---|---|
| Gris | Sin monto |
| Rojo | Debe todo |
| Amarillo | Abonó una parte |
| Verde | Solvente |
| Azul | Saldo a favor |

- Un pago descuenta la deuda de una vez y queda "por confirmar".
- El saldo a favor no se usa solo: el sistema avisa y se aplica con un toque.
- Todos pueden registrar pagos. Nadie los modifica: se anulan con motivo.
- Pago móvil y transferencia piden banco y referencia. Zelle y Binance piden referencia.
- Una referencia no se puede repetir.
- Todo pago lleva fecha, método y referencia a la vista. En efectivo la referencia es opcional.
- Divisa acepta efectivo, Zelle, Binance y transferencia. BCV acepta pago móvil y transferencia.
- Los montos se escriben como 2.000,25.
- Cada cambio guardado se confirma dentro de la misma ventana.
- Las cuentas en $ y en $ BCV son independientes. Cada pago guarda su tasa.
- Una sola pantalla muestra quién tiene efectivo y cuánto.

## Clientes

- El cliente nuevo se crea con solo el nombre, al guardar el pedido.
- Espacios, mayúsculas, acentos y puntos no crean otro cliente.
- El pedido guarda el número del cliente, no su nombre: si cambia, cambia en todas partes.
- Un cliente no se borra: se desactiva. Al montarle un pedido se reactiva solo.
- Fusionar une el repetido al que se está viendo. Escribir el nombre viejo lleva al que quedó.
- El abono general se reparte del pedido más viejo al más nuevo. Lo que sobra queda a favor.
- Nadie confirma un pago que recibió él mismo.
- El buscador también añade: si nadie se llama así, ofrece crearlo.
- Un cliente puede tener sucursales, cada una con su razón social, RIF y persona de contacto. El pedido se monta a la sucursal; la cuenta es una sola y muestra cuánto debe cada una.
- Un cliente suelto se puede convertir en sucursal de otro, y deshacerlo.
- Solo el administrador fusiona. Cada fusión se puede deshacer, de la más reciente a la más antigua, sin límite de veces.
- La ficha reúne pedidos, pagos y saldo. Los demás datos son opcionales.

## Proyecto

- Hay dos formas: **Rápido**, un servicio corto como un corte láser, y **Proyecto**, con uno o varios trabajos dentro. Un rápido que crece pasa a proyecto sin volver a escribirlo.
- Un proyecto mezcla letreros y servicios rápidos. Cada trabajo tiene su tipo, su ficha y sus etapas.
- El seguimiento sale solo, sin formularios. Cada tipo trae entre una y siete etapas (Impresión, Corte, Banda, Armado, Luz, Fijación, Instalación…) y se marcan con un toque, incluso desde la lista. Los pasos finos solo se leen: dicen qué incluye la etapa.
- Lo que hace un proveedor lleva dos toques: enviado y volvió. Se cuentan los días afuera.
- Al marcar la última etapa, el proyecto queda Listo si la persona puede cambiar el estatus. Si no, sale en Revisar.
- **Revisar** junta lo atrasado, lo que se entrega hoy, lo que toca revisar, lo que lleva 3 días afuera y lo que lleva 3 días sin movimiento. Una fecha de revisión futura calla el aviso hasta ese día.
- Cada letrero tiene una **variante**, el dato que decide cómo se fabrica, y se elige primero: canto (PVC laminado, Caja de luz), acabado (Acrílico, PVC + acrílico), pintura (Automotriz), iluminación (Front Lit), construcción (Acero) y base (Neón). La ficha muestra al momento las etapas que saldrán y arma la lista de materiales, sin cantidades. Un letrero agregado desde la fila rápida avisa que falta la variante hasta que se guarde su ficha.
- Los pasos salen del tipo y de lo elegido (`recursos/tipos.js`). Solo se ofrece lo compatible: sin luz no hay pasos eléctricos, y sin instalación no hay pasos en sitio, pero la fijación se prepara igual.
- Lo que falta definir se avisa, no se inventa. "Caja de luz" lleva etapas generales, por confirmar en el taller. "Otro letrero" trae solo Fabricación y se le agregan etapas a mano.
- Se cobra el proyecto completo. Si los trabajos tienen monto, el total es la suma; si no, se pone uno global.
- Solo si algo está trancado se anota qué se espera, quién lo resuelve y cuándo volver a revisar (si no se pone fecha, en 2 días). Al avanzar una etapa, la espera se quita sola. La fecha de seguimiento es distinta de la de entrega.
- Pedidos y proyectos comparten la cuenta del cliente. Al abonar se elige qué se paga primero; lo que sobra pasa al otro grupo y lo último queda a favor. Dentro de cada grupo, primero lo más viejo.
- Un pago mayor que la deuda pide confirmación.

## Compras

- Lo mismo que en Comanda: General, Facturas y notas, Materiales, Proveedores, Gastos fijos y Estadísticas.
- Una compra se guarda completa o no se guarda. No se borra: se anula con motivo.
- El último precio de un material sale de sus compras; no se escribe a mano. Al registrar se ve el precio anterior y se avisa si cambió 40 % o más.
- Factura pide número y RIF. Un documento no se puede repetir con el mismo proveedor.
- Unir repetidos es solo del administrador y se puede deshacer: el repetido apunta al que queda y las compras no se tocan.
- La existencia se cuenta a mano. Las compras no la suman, porque todavía no se registra lo que se gasta.
- Un gasto fijo tiene sus días de corte. Cada corte se agrega al mes con un toque, o todos los que faltan juntos.

## Estadística

- Orden de Comanda: resumen, cuentas por cobrar, vendido y cobrado, clientes, metros por mes y por año. Al final, material y quienes dejaron de venir.
- Gráficas de columnas hechas aquí, sin librerías. Arriba se lee el período; al pasar el mouse o tocar un mes, ese mes. Cada columna dice sus valores a los lectores de pantalla.
- El dinero muestra doce meses seguidos hasta el que se mira, desde que hay montos. Divisa y BCV van en gráficas aparte y nunca se suman.
- Metros por mes sigue al año de arriba y lo compara con el anterior. Colores: azul lo principal, naranja lo cobrado, gris el año anterior (comprobados para daltonismo).
- Las listas muestran cinco y el resto a un toque.

- Muestra lo mismo que Comanda: metros, trabajos tomados, pendientes, clientes nuevos, clientes por cantidad y recurrentes, y metros por mes y por año. Abre en el mes actual.
- Todo se puede ver junto, solo pedidos o solo proyectos. Los pedidos se miden en metros; los proyectos, por sus trabajos.
- "Cuentas por cobrar" tiene un permiso aparte: administrador y supervisor.
- El saldo a favor se descuenta en su misma cuenta: primero de los pedidos y luego de los proyectos.
- Vendido va por la fecha del trabajo y cobrado por la del pago. Se comparan con el mes o el año anterior, y se avisa cuántos trabajos no tienen monto.
- La deuda se separa en hasta 30 días, de 31 a 60 y más de 60.
- "Dejaron de venir": 5 pedidos o más y más de 60 días sin pedir. También se avisa si un solo cliente hace el 40 % o más del período.
- No se muestra ganancia mientras no se registren los costos de cada trabajo.

## Base de datos y acceso

- TuttoOS tiene su propia base, separada de Comanda. Todo lo que se cambia en la página se guarda ahí (`recursos/nube.js`). Las reglas están en `base/`.
- Las tablas están cerradas. La página solo llama funciones que revisan permisos, firman quién y cuándo, y rechazan lo que no corresponde. La pantalla no decide nada.
- La base hace cumplir: los 5 minutos, quién pone metros y montos, que los pagos se anulan y no se borran, que nadie confirma un pago que recibió, y que una referencia no se repite.
- Cada cambio queda en `tutto.auditoria` con su antes y su después.
- Cada equipo guarda una copia para abrir al instante (`tuttoos_copia_v1`) y después trae solo lo nuevo. Se borra al salir, al vencer la sesión o si desactivan a la persona, y no se usa con más de 7 días.
- Si dos personas cambian lo mismo a la vez, vale el primero y se avisa al segundo. Sin internet, el cambio espera y se manda al volver.
- Entrada: se elige el nombre en la lista y se usa Face ID o huella, o una clave de al menos 10 caracteres. Quien no tiene clave la crea ahí mismo. El administrador da un código de un solo uso a cada persona. El dominio de las huellas es `tuttovinilos.com`; no se debe cambiar.
- Face ID o huella se ofrece una vez por equipo y se maneja en Mi cuenta, donde también se quita un equipo perdido. Se enciende en Supabase, Authentication, Passkeys: ID `tuttovinilos.com` y origen `https://www.tuttovinilos.com`. El ID no se cambia nunca: si cambia, todos tendrían que activarlo otra vez.
- Las claves están cifradas y nadie las puede leer. El administrador puede ponerle una nueva a cualquiera, y también entrar como otra persona desde Configuración: ve lo que ella ve, y lo que haga queda a nombre del administrador.
- Crear una clave nueva con un código cierra las sesiones abiertas de esa persona y anula sus Face ID.
- Las páginas solo cargan código propio (`Content-Security-Policy`).
- Etapa de prueba: el administrador puede volver a traer los datos de Comanda, que reemplazan todo. Al empezar a usar TuttoOS se cambia `tutto.estado.etapa` y eso queda bloqueado.
- De Comanda solo se lee (`recursos/comanda.js`). El total pagado es el de Comanda; un pedido pagado sin monto cuenta como pagado. Los proyectos viejos no se traen.

## Entrega

- La unidad es el rollo. Cada rollo lleva una etiqueta con cliente, pedido, "1 de 2", metros y QR.
- Al marcar Listo se proponen los rollos, de hasta 10 m, y se imprimen las etiquetas.
- Se escanea cada rollo que sale. Las entregas parciales se cuentan solas.
- La pantalla del punto de entrega dice si se puede entregar. Si el cliente debe, un supervisor lo autoriza. No hay marca de "cliente de confianza".
- Si el lector falla, se marca a mano.

## Orden

1. Pedidos y pagos
2. Clientes
3. Proyecto
4. Configuración
5. Base de datos e inicio de sesión (en prueba)
6. Estadística
7. Compras
8. Etiquetas y entrega
9. Cotizador y contabilidad

## Por decidir

- Si se puede entregar un pedido que todavía no tiene precio.
- Quién recibe el efectivo del día.
- Pasos de la caja de luz.
- Dónde se registra el costo de los trabajos externos.

## Descartado por complicado

Datos obligatorios del cliente, firma y fotos en la entrega, límite de deuda por cliente, solicitudes de cambio con varios pasos e inventario automático.

## Carga y movimiento

- Las letras (Inter y Montserrat, licencia OFL) están en `recursos/letras`, recortadas al español. No se pide nada a Google.
- Los programas van con `defer blocking="render"`: la página se pinta una sola vez, ya con sus datos, y no salta.
- Entre páginas el contenido se funde y la pastilla del menú viaja (View Transitions). La ficha crece desde la fila tocada. En navegadores viejos simplemente no se mueve.
- El menú crece bajo el cursor solo en PC con mouse. En el teléfono el dedo taparía lo que crece.
- Desenfoque solo detrás de las ventanas y en el menú de abajo del teléfono: en más sitios haría lento el desplazamiento.
- Los colores de la marca y de estado están en OKLCH en `:root`, con los mismos valores de antes.
- Quien tiene activado "reducir movimiento" no ve ninguna animación.

## Ícono de la app

- El isologo está en `recursos/icono/tutto.svg`, y de ahí salen los tamaños para iPhone, Android y computadora. `recursos/app.webmanifest` hace que TuttoOS se instale como app, con ese nombre, y abra en Pedidos.
