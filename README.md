# TuttoOS

Plataforma interna de gestión de Tuttovinilos.

**Estado:** en prueba, con base de datos propia. Comanda sigue siendo el sistema en uso.

- `recursos/`: base común de todas las páginas (barra, estilos, roles)
- `base/`: reglas de la base de datos y función de acceso
- `app/pedidos/`: muestra de Pedidos
- `app/proyectos/`: muestra de Proyecto
- `app/clientes/`: muestra de Clientes, unida a Pedidos
- `app/compras/`: Compras, proveedores, materiales y gastos fijos
- `app/estadisticas/`: Estadística, por pedido o proyecto
- `app/configuracion/`: muestra de Configuración, solo para el Administrador
- `docs/DECISIONES.md`: reglas acordadas
- `docs/FINANZAS.md`: propuesta anterior de finanzas, como referencia
- `CNAME` y `.nojekyll`: mantienen publicado el dominio. No borrar.

La demostración anterior está en la rama `respaldo/antes-de-empezar-20261228`.

Este repositorio es público: no se guardan aquí claves, clientes, montos ni datos del equipo.
