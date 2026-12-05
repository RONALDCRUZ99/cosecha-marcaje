# Propuesta: página de producto para la demo de cosecha

> **Punto aparte**, para llevar a otro proyecto (p. ej. el portafolio rcruzh.com).
> Anotado el 2026-12-05. No se construye dentro de este repo.

## Idea
Al hacer clic en **"Ver demo"**, en lugar de caer directo en la app, se llega a una página que
**explica el problema y vende la solución**, con el botón para entrar a la demo (web admin) y
para descargar el APK de campo. La demo pasa de ser "un proyecto de portafolio" a verse como
**un producto** que se puede ofrecer a agroindustrias.

## Para quién
- Gerencia de operaciones agrícolas y de campo.
- Jefaturas de planillas / RR.HH. de agroindustrias con personal a destajo.
- Áreas de TI que deben integrar el registro de campo con su ERP.

## Estructura propuesta de la página
1. **Encabezado**: una frase con el resultado ("Cada jaba cosechada llega a la planilla, sin
   digitar dos veces") + botones *Ver demo* y *Descargar APK*.
2. **El problema** (cómo se hace hoy, sin cifras inventadas):
   - Conteo de jabas en papel o planillas sueltas que luego se vuelven a digitar.
   - Diferencias entre lo que reporta el encargado y lo que realmente se cosechó.
   - Pagos a destajo difíciles de verificar; reclamos de trabajadores.
   - Sistemas de tareo que obligan a cambiar el ERP o a programar cada integración.
3. **La solución**, en 3 pasos con capturas:
   - *En campo*: el APK escanea el fotocheck y las jabas (cámara, PDA o escáner).
   - *En oficina*: el panel concilia contra el parte diario y arma la pre-planilla.
   - *Hacia el ERP*: se envía en el formato que el ERP ya espera.
4. **El diferencial**: *"Nos adaptamos a tus APIs, no al revés"*. Mostrar el mapeador visual
   (estilo Power BI) uniendo `codigo → IdCodigoTrabajador`, validando tipos de dato. Se
   configura una vez, sin programar.
5. **Funciona con lo que ya tienes**: celulares Android, PDAs con escáner integrado de
   distintas marcas, escáneres Bluetooth/USB, y trabajo sin conexión en el campo.
6. **Cómo escala**: otras labores (poda, raleo…), otros ERPs, más fundos.
7. **Llamado final**: *Ver demo* / *Descargar APK* / contacto.
8. **Aviso**: demo con datos sintéticos; pre-planilla referencial, sin reglas legales.

## Recursos que este repo debe dejar listos para esa página
- Capturas de ambas interfaces (APK y admin) y un video corto del flujo completo.
- Enlaces estables: demo web, Release del APK, repo.
- Credenciales demo (ver `../CREDENCIALES-DEMO.md`).

## Herramienta de diseño sugerida para esa página
**Taste Skill** (`Leonxlnx/taste-skill`, MIT): está hecho para sitios y landings (dirección
de arte, portadas con foto, paleta y tipografías por rubro, revisión en navegador). Para la
app (panel admin y campo) se usa Impeccable, instalado en este repo.

```
npx skills add https://github.com/Leonxlnx/taste-skill --skill "design-taste-frontend"
```
