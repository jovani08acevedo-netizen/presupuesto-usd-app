# Vale & Isac

Aplicación estática de presupuesto personal en USD, compatible con GitHub Pages.
Los datos financieros permanecen en el navegador de cada dispositivo; no se sincronizan entre dispositivos.

El panorama muestra ingresos registrados menos gastos registrados, no el saldo de una cuenta bancaria.
Las metas se registran por separado y sus aportes no se descuentan automáticamente de ese balance.
Las vistas por semana, mes y año afectan al panorama; los movimientos, límites y análisis conservan el mes seleccionado.
El gráfico compara los seis meses que terminan en el mes seleccionado.

La frecuencia de cada ingreso es orientativa. Las proyecciones suponen que ese importe se repite
(52 semanas, 24 quincenas o 12 meses al año); no crean movimientos ni garantizan ingresos futuros.
Los avisos de presupuesto aparecen al 70 %, 90 % y 100 % del límite mensual.

Desde Ajustes se puede cambiar el modo claro/oscuro y descargar un respaldo JSON de movimientos,
categorías, metas, pagos recurrentes, pagos programados y el plan de efectivo, además de un CSV de movimientos. La restauración reemplaza
esos datos: descarga antes una copia actual. Los datos de la página Compras y recetas son independientes
y no están incluidos en ese respaldo. Conservar copias externas para protegerse de pérdida del navegador.

El calendario contiene recordatorios manuales. Marcar un pago como pagado no crea un movimiento;
regístralo por separado una sola vez si quieres incluirlo en los totales históricos. El indicador
de gasto seguro resta del saldo que el usuario ingresó los pagos pendientes hasta la fecha de pago
y la reserva elegida. No consulta bancos ni cuenta ingresos futuros como dinero disponible hoy.
La proyección del próximo pago es orientativa y no contempla gastos futuros que no se hayan programado.
