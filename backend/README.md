# backend

APIs **simuladas** que la demo consume por HTTP, para que el frontend trabaje igual que
contra sistemas reales:

- **API de planilla** (trabajadores y catálogos: centros de costo, lotes, labores…), con
  campos "ajenos" a propósito para mostrar el mapeador, latencia, estados y errores.
- **API del ERP** (recepción de paquetes de cosecha), con acuse, rechazos por validación y
  caídas temporales para mostrar reintentos e idempotencia.

Se construye en la Fase 2 (planilla) y la Fase 8b (ERP). Ver `../docs/PLAN.md`.
Aquí no hay base de datos: los datos son sintéticos y se generan con semilla fija.
