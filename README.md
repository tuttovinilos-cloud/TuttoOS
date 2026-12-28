# TuttoOS

Plataforma interna de gestión de Tuttovinilos.

**Estado:** muestra de Pedidos, Proyecto, Clientes y Configuración con datos inventados. No escribe en Supabase; puede leer los datos de Comanda con usuario y PIN (`recursos/real.js`). Comanda sigue siendo el sistema en uso.

- `recursos/`: base común de todas las páginas (barra, estilos, roles)
- `app/pedidos/`: muestra de Pedidos
- `app/proyectos/`: muestra de Proyecto
- `app/clientes/`: muestra de Clientes, unida a Pedidos
- `app/configuracion/`: muestra de Configuración, solo para el Administrador
- `docs/DECISIONES.md`: reglas acordadas
- `docs/FINANZAS.md`: propuesta anterior de finanzas, como referencia
- `CNAME` y `.nojekyll`: mantienen publicado el dominio. No borrar.

La demostración anterior está en la rama `respaldo/antes-de-empezar-20261228`.

Este repositorio es público: no se guardan aquí claves, clientes, montos ni datos del equipo.
