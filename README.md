# 🍦 Bot Ivonndy — WhatsApp Business

Bot de ventas automático para Helados Ivonndy, Salcedo - Ecuador.

## Variables de entorno requeridas en Railway

| Variable | Descripción |
|---|---|
| `WHATSAPP_TOKEN` | Token de acceso de Meta for Developers |
| `PHONE_NUMBER_ID` | ID del número de teléfono de WhatsApp |
| `VERIFY_TOKEN` | Palabra secreta para verificar el webhook (ej: ivonndy2024) |

## Cómo desplegar en Railway

1. Sube esta carpeta a un repositorio de GitHub
2. En Railway: New Project → Deploy from GitHub
3. Agrega las 3 variables de entorno
4. Railway te dará una URL pública
5. Usa esa URL en Meta: `https://TU-URL.railway.app/webhook`

## Flujo del bot

```
Cliente escribe "hola"
  → Menú principal (helados / combos / pedido / info)
  → Selecciona helado por número
  → Ingresa cantidad
  → Ver pedido y confirmar
  → Datos: nombre, dirección, teléfono
  → Método de pago
  → ¡Pedido confirmado! 🎉
```
