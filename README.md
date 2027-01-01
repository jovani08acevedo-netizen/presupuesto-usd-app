# Vale & Isac

Aplicación estática de presupuesto personal en USD, compatible con GitHub Pages.
Los datos financieros permanecen en el navegador de cada dispositivo; no se sincronizan entre dispositivos.

El panorama muestra ingresos registrados menos gastos registrados, no el saldo de una cuenta bancaria.
Las metas se registran por separado y sus aportes no se descuentan automáticamente de ese balance.
Las vistas por semana, mes y año afectan al panorama en Análisis; los límites y análisis conservan el mes seleccionado.
La barra inferior reúne Inicio, Movimientos, Agregar, Presupuesto y Más. El botón Agregar abre
una página propia; desde Más se accede a metas, pagos, análisis, compras y ajustes.
El gráfico compara los seis meses que terminan en el mes seleccionado.

La frecuencia de cada ingreso es orientativa. Las proyecciones suponen que ese importe se repite
(52 semanas, 24 quincenas o 12 meses al año); no crean movimientos ni garantizan ingresos futuros.
Los avisos de presupuesto aparecen al 70 %, 90 % y 100 % del límite mensual.

Desde Ajustes se puede cambiar el modo claro/oscuro y descargar un respaldo JSON de los datos
financieros, Compras, recetas y apariencia guardados en el mismo navegador, además de un CSV de
movimientos. La restauración reemplaza los datos incluidos: descarga antes una copia actual y cierra
las otras pestañas de la aplicación. Los respaldos anteriores siguen siendo compatibles y no
reemplazan los datos de Compras o apariencia, que no estaban incluidos. Si nunca se guardaron datos
de Compras en el dispositivo de origen, restaurar ese respaldo tampoco reemplaza los existentes.
Conserva copias externas para protegerte de pérdida del navegador.

Al registrar un gasto se puede adjuntar una fotografía del recibo desde la cámara o la galería.
La imagen se reduce y se guarda con el movimiento; puede consultarse desde la lista y se incluye
en el respaldo JSON. Las fotos ocupan espacio del dispositivo y no se incluyen en el CSV.
También se pueden registrar transferencias entre cuentas y notas. Las transferencias y notas no
cuentan como ingresos ni gastos; las cuentas se guardan como texto, sin conexión bancaria.
La lista de movimientos permite buscar en todo el historial y filtrar por tipo, categoría y fechas.
Las nuevas aportaciones a metas guardan su fecha e importe; los totales anteriores se conservan,
pero sus aportaciones individuales no pueden reconstruirse si no se habían registrado.

El calendario contiene recordatorios manuales. Marcar un pago como pagado no crea un movimiento;
regístralo por separado una sola vez si quieres incluirlo en los totales históricos. El indicador
de gasto seguro resta del saldo que el usuario ingresó los pagos pendientes hasta la fecha de pago
y la reserva elegida. No consulta bancos ni cuenta ingresos futuros como dinero disponible hoy.
La proyección del próximo pago es orientativa y no contempla gastos futuros que no se hayan programado.

Al eliminar un movimiento se actualizan los totales, presupuestos y gráficos que dependen de él.
Los pagos programados son recordatorios independientes: eliminarlos no borra movimientos. Del
mismo modo, eliminar un pago recurrente conserva los movimientos ya registrados. Las categorías
en uso no se pueden eliminar. Compras y sus sobres son independientes de los movimientos financieros.

Las pestañas abiertas actualizan los datos de este navegador cuando detectan cambios. Si una copia
quedó desactualizada al guardar, la aplicación avisa y evita sobrescribir la información más reciente.
En navegadores sin Web Locks, dos guardados exactamente simultáneos aún pueden entrar en conflicto;
para evitarlo, usa una sola pestaña al hacer cambios.
