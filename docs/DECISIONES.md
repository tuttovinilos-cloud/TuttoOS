# Decisiones de TuttoOS

Actualizado: 28/12/2026. Si algo contradice a `FINANZAS.md`, vale este documento.

## Reglas generales

1. **Simple.** Si el sistema puede saberlo solo, no se lo pregunta a nadie. Montar un pedido común debe tomar menos de 20 segundos.
2. **Responsive.** Todo se puede hacer desde teléfono, tablet y PC. Solo hay dos vistas: tabla en PC y lista de una columna en teléfono. Nunca dos columnas de pedidos.
3. **Nada se borra.** Se anula, se cancela o se desactiva.
4. **Los permisos son datos**, no código, y los hace cumplir la base. Una página nueva nace cerrada para todos menos el administrador.
5. **El historial se guarda solo**: quién, cuándo, antes y después.
6. **Las listas se configuran**: monedas, métodos de pago, bancos, materiales, impresiones y tipos de entrega.

## Roles

Administrador, Supervisor, Contador, Ventas, Diseñador, Marketing, Operador y Empleado. Cada persona tiene un rol, con excepciones si hace falta. Ninguna acción depende del nombre de la persona.

## Pedidos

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

- Todos pueden registrar pagos. Nadie los modifica: se anulan con motivo.
- Pago móvil y transferencia piden banco y referencia. Zelle y Binance piden referencia.
- Una referencia no se puede repetir.
- Las cuentas en $ y en $ BCV son independientes. Cada pago guarda su tasa.
- Una sola pantalla muestra quién tiene efectivo y cuánto.

## Clientes

- El cliente nuevo se crea con solo el nombre, al guardar el pedido.
- Espacios, mayúsculas, acentos y puntos no crean otro cliente.
- La ficha reúne pedidos, pagos y saldo. Los demás datos son opcionales.

## Entrega

- La unidad es el rollo. Cada rollo lleva una etiqueta con cliente, pedido, "1 de 2", metros y QR.
- Al marcar Listo se proponen los rollos, de hasta 10 m, y se imprimen las etiquetas.
- Se escanea cada rollo que sale. Las entregas parciales se cuentan solas.
- La pantalla del punto de entrega dice si se puede entregar. "De confianza: sí o no" se marca en la ficha.
- Si el lector falla, se marca a mano.

## Orden

1. Pedidos
2. Pagos
3. Etiquetas y entrega
4. Clientes
5. Cotizador, compras, contabilidad y estadísticas

## Por decidir

- Si se puede entregar un pedido que todavía no tiene precio.
- Si un pedido puede tener varios trabajos distintos.
- Quién recibe el efectivo del día.
- Si un pago descuenta la deuda antes de confirmarse.

## Descartado por complicado

Datos obligatorios del cliente, firma y fotos en la entrega, límite de deuda por cliente, solicitudes de cambio con varios pasos e inventario automático.
