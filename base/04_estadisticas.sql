-- Estadística y sus cuentas por cobrar: administrador y supervisor. Se cambia en Configuración.
update tutto.roles set base = base || '{"estadisticas":true,"cuentas":true}' where id = 'supervisor';
