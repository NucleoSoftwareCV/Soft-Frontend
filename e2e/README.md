# Pruebas de navegador

Recorren la web real en Edge contra un backend local. Solo aceptan `localhost`.

## Preparación

1. Levanta el backend en `http://localhost:8083` con PostgreSQL y el perfil `dev`. Con H2 no sirve: el directorio de profesionales usa SQL propio de PostgreSQL. Usa una base de datos temporal, porque cada ejecución crea cuentas, eventos y reservas, y no los borra.
2. Copia `e2e/.env.example` a `e2e/.env` y completa la cuenta de administración local.

## Uso

```
npm run e2e
npm run e2e -- reservas
npx playwright show-report
```

Si la web no está levantada en el puerto 4200, se inicia sola y se cierra al terminar. Para usar otro navegador instalado, define `E2E_BROWSER=chrome`.

## Qué cubren

- Registro, inicio y cierre de sesión.
- Reservar, aceptar, pagar y ver el enlace de la reunión.
- Pago rechazado con reintento, y cancelar antes de pagar.
- Reembolso pedido por la clienta y aprobado por administración.
- Crear y publicar un evento.
- Cita 1 a 1, de la solicitud a la videollamada.
- 19 páginas públicas en escritorio y celular: sin errores en la consola y sin desbordarse a lo ancho.

## Si algo falla

- **Límite de intentos:** el backend admite 30 inicios de sesión cada 15 minutos y cada ejecución usa 5. Reinícialo para continuar.
- **Resultados que no cuadran tras editar código:** reinicia la web; justo después de recompilar puede servir estilos anteriores.
- Las fotos, fuentes, mapas y el botón de Google se sustituyen por respuestas vacías, así que no se comprueban aquí.
