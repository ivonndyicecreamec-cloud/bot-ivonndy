// =============================================
//   🍦 BOT IVONNDY — WhatsApp Business API
//   Helados Tradicionales de Salcedo, Ecuador
// =============================================

const express = require('express');
const axios   = require('axios');
const app     = express();
app.use(express.json());

// --- Credenciales (se leen desde variables de entorno en Railway) ---
const WHATSAPP_TOKEN  = process.env.WHATSAPP_TOKEN;
const VERIFY_TOKEN    = process.env.VERIFY_TOKEN;
const PHONE_NUMBER_ID = process.env.PHONE_NUMBER_ID;

// --- Menú de Helados Ivonndy ---
const MENU = {
  '1':  { nombre: 'Helado de Mora',           precio: 1.50, emoji: '🍇' },
  '2':  { nombre: 'Helado de Taxo',           precio: 1.50, emoji: '🍊' },
  '3':  { nombre: 'Helado de Naranjilla',     precio: 1.50, emoji: '🟡' },
  '4':  { nombre: 'Helado de Fresa',          precio: 1.50, emoji: '🍓' },
  '5':  { nombre: 'Helado de Chocolate',      precio: 1.75, emoji: '🍫' },
  '6':  { nombre: 'Helado de Vainilla',       precio: 1.50, emoji: '🤍' },
  '7':  { nombre: 'Helado Mixto (2 sabores)', precio: 2.00, emoji: '🌈' },
  '8':  { nombre: 'Paleta de Helado',         precio: 1.25, emoji: '🧊' },
  '9':  { nombre: 'Combo Familiar (6 helados)', precio: 8.00, emoji: '👨‍👩‍👧‍👦' },
  '10': { nombre: 'Combo Pareja (2 helados)',  precio: 2.75, emoji: '💑' },
};

// --- Estado de cada cliente (conversaciones activas) ---
const sesiones = {};

// -----------------------------------------------
//  FUNCIÓN: Enviar mensaje a WhatsApp
// -----------------------------------------------
async function enviar(telefono, texto) {
  try {
    await axios.post(
      `https://graph.facebook.com/v18.0/${PHONE_NUMBER_ID}/messages`,
      {
        messaging_product: 'whatsapp',
        to: telefono,
        type: 'text',
        text: { body: texto }
      },
      { headers: { Authorization: `Bearer ${WHATSAPP_TOKEN}` } }
    );
  } catch (err) {
    console.error('Error al enviar mensaje:', err.response?.data || err.message);
  }
}

// -----------------------------------------------
//  FUNCIÓN: Mostrar menú principal
// -----------------------------------------------
async function menuPrincipal(telefono) {
  const texto =
    '🍦 *¡Bienvenido a Helados Ivonndy!*\n' +
    'Los mejores helados tradicionales de Salcedo 🇪🇨\n\n' +
    '¿Qué deseas hacer?\n\n' +
    '1️⃣  Ver helados\n' +
    '2️⃣  Ver combos especiales\n' +
    '3️⃣  Ver mi pedido\n' +
    '4️⃣  Información del negocio\n\n' +
    '_Escribe el número de tu opción_ 👇';
  await enviar(telefono, texto);
  sesiones[telefono].paso = 'menu_principal';
}

// -----------------------------------------------
//  FUNCIÓN: Mostrar lista de helados
// -----------------------------------------------
async function mostrarHelados(telefono) {
  const items = Object.entries(MENU).filter(([k]) => parseInt(k) <= 8);
  const lista = items.map(([k, v]) => `${v.emoji} *${k}.* ${v.nombre} — $${v.precio.toFixed(2)}`).join('\n');
  await enviar(telefono,
    '🍦 *Nuestros Helados*\n_Hechos con frutas naturales de Salcedo_\n\n' +
    lista +
    '\n\n_Escribe el número del helado que deseas_ 👇\n_(Escribe *0* para volver al menú)_'
  );
  sesiones[telefono].paso = 'seleccionar_item';
}

// -----------------------------------------------
//  FUNCIÓN: Mostrar combos
// -----------------------------------------------
async function mostrarCombos(telefono) {
  const items = Object.entries(MENU).filter(([k]) => parseInt(k) >= 9);
  const lista = items.map(([k, v]) => `${v.emoji} *${k}.* ${v.nombre} — $${v.precio.toFixed(2)}`).join('\n');
  await enviar(telefono,
    '🎁 *Combos Especiales Ivonndy*\n\n' +
    lista +
    '\n\n_Escribe el número del combo que deseas_ 👇\n_(Escribe *0* para volver al menú)_'
  );
  sesiones[telefono].paso = 'seleccionar_item';
}

// -----------------------------------------------
//  FUNCIÓN: Mostrar resumen del pedido
// -----------------------------------------------
async function mostrarPedido(telefono) {
  const s = sesiones[telefono];
  if (s.pedido.length === 0) {
    await enviar(telefono, '⚠️ Tu pedido está vacío. Primero selecciona algunos helados 🍦');
    await menuPrincipal(telefono);
    return;
  }
  const lineas = s.pedido.map(p =>
    `${p.emoji} ${p.nombre} x${p.cantidad} — $${(p.precio * p.cantidad).toFixed(2)}`
  );
  const total = s.pedido.reduce((acc, p) => acc + p.precio * p.cantidad, 0);
  await enviar(telefono,
    '🛒 *Tu Pedido Actual:*\n\n' +
    lineas.join('\n') +
    `\n\n💰 *Total: $${total.toFixed(2)}*\n\n` +
    '¿Qué deseas hacer?\n\n' +
    '✅  Escribe *CONFIRMAR* para proceder\n' +
    '➕  Escribe *1* o *2* para agregar más\n' +
    '❌  Escribe *CANCELAR* para borrar el pedido'
  );
  s.paso = 'confirmar_pedido';
}

// -----------------------------------------------
//  LÓGICA PRINCIPAL: Procesar cada mensaje
// -----------------------------------------------
async function procesarMensaje(telefono, mensaje) {
  const msg = mensaje.trim();
  const msgLower = msg.toLowerCase();

  // Inicializar sesión si es nuevo cliente
  if (!sesiones[telefono]) {
    sesiones[telefono] = { paso: 'inicio', pedido: [], datos: {}, itemActual: null };
  }
  const s = sesiones[telefono];

  // Palabras clave para reiniciar siempre
  const saludos = ['hola', 'holi', 'buenas', 'buenos días', 'buenas tardes', 'buenas noches', 'inicio', 'menu', 'menú', 'start'];
  if (saludos.includes(msgLower) || s.paso === 'inicio') {
    s.pedido = [];
    s.datos = {};
    await menuPrincipal(telefono);
    return;
  }

  // ── MENÚ PRINCIPAL ──────────────────────────────
  if (s.paso === 'menu_principal') {
    if (msg === '1') { await mostrarHelados(telefono); return; }
    if (msg === '2') { await mostrarCombos(telefono); return; }
    if (msg === '3') { await mostrarPedido(telefono); return; }
    if (msg === '4') {
      await enviar(telefono,
        '📍 *Helados Ivonndy*\n\n' +
        '🏠 Salcedo, Cotopaxi — Ecuador\n' +
        '⏰ Horario: Lunes a Domingo, 8am – 7pm\n' +
        '🚚 Entrega a domicilio en Salcedo\n' +
        '💵 Aceptamos: Efectivo y transferencia\n\n' +
        '_Escribe *hola* para volver al menú_'
      );
      return;
    }
    await enviar(telefono, '⚠️ Por favor escribe *1*, *2*, *3* o *4* para elegir una opción.');
    return;
  }

  // ── SELECCIONAR ITEM ────────────────────────────
  if (s.paso === 'seleccionar_item') {
    if (msg === '0') { await menuPrincipal(telefono); return; }
    const item = MENU[msg];
    if (!item) {
      await enviar(telefono, '⚠️ Número no válido. Por favor escribe el número del helado (del 1 al 10), o *0* para volver.');
      return;
    }
    s.itemActual = { ...item, id: msg };
    await enviar(telefono,
      `${item.emoji} *${item.nombre}* — $${item.precio.toFixed(2)}\n\n` +
      '¿Cuántas unidades deseas? Escribe la cantidad 👇\n' +
      '_(Ej: 2, 3, 5...)_'
    );
    s.paso = 'ingresar_cantidad';
    return;
  }

  // ── INGRESAR CANTIDAD ───────────────────────────
  if (s.paso === 'ingresar_cantidad') {
    const cantidad = parseInt(msg);
    if (isNaN(cantidad) || cantidad < 1 || cantidad > 50) {
      await enviar(telefono, '⚠️ Por favor ingresa una cantidad válida entre 1 y 50.');
      return;
    }
    // Agregar o sumar al pedido
    const idx = s.pedido.findIndex(p => p.id === s.itemActual.id);
    if (idx >= 0) {
      s.pedido[idx].cantidad += cantidad;
    } else {
      s.pedido.push({ ...s.itemActual, cantidad });
    }
    const subtotal = s.itemActual.precio * cantidad;
    await enviar(telefono,
      `✅ *Agregado:* ${s.itemActual.emoji} ${s.itemActual.nombre} x${cantidad} — $${subtotal.toFixed(2)}\n\n` +
      '¿Deseas agregar algo más?\n\n' +
      '1️⃣  Agregar más helados\n' +
      '2️⃣  Agregar combos\n' +
      '3️⃣  Ver mi pedido y confirmar'
    );
    s.paso = 'menu_principal';
    return;
  }

  // ── CONFIRMAR PEDIDO ────────────────────────────
  if (s.paso === 'confirmar_pedido') {
    if (msgLower === 'confirmar') {
      await enviar(telefono, '¡Perfecto! 🎉 Vamos a completar tu pedido.\n\n¿Cuál es tu *nombre completo*? ✍️');
      s.paso = 'datos_nombre';
      return;
    }
    if (msgLower === 'cancelar') {
      s.pedido = [];
      await enviar(telefono, '❌ Pedido cancelado.\n\n_Escribe *hola* cuando quieras hacer un nuevo pedido_ 😊');
      s.paso = 'inicio';
      return;
    }
    if (msg === '1') { await mostrarHelados(telefono); return; }
    if (msg === '2') { await mostrarCombos(telefono); return; }
    await enviar(telefono, '⚠️ Escribe *CONFIRMAR*, *CANCELAR*, o *1*/*2* para agregar más.');
    return;
  }

  // ── DATOS DE ENTREGA ────────────────────────────
  if (s.paso === 'datos_nombre') {
    s.datos.nombre = msg;
    await enviar(telefono, `Encantado, *${msg}* 😊\n\n¿Cuál es tu *dirección de entrega*? 📍\n_(Ej: Barrio La Merced, calle Bolívar y Sucre)_`);
    s.paso = 'datos_direccion';
    return;
  }

  if (s.paso === 'datos_direccion') {
    s.datos.direccion = msg;
    await enviar(telefono, '¿Cuál es tu *número de teléfono*? 📞\n_(Para coordinar la entrega)_');
    s.paso = 'datos_telefono';
    return;
  }

  if (s.paso === 'datos_telefono') {
    s.datos.telefono = msg;
    const total = s.pedido.reduce((acc, p) => acc + p.precio * p.cantidad, 0);
    await enviar(telefono,
      `💰 *Total a pagar: $${total.toFixed(2)}*\n\n` +
      '¿Cómo prefieres pagar?\n\n' +
      '1️⃣  Efectivo (al momento de la entrega)\n' +
      '2️⃣  Transferencia bancaria'
    );
    s.paso = 'datos_pago';
    return;
  }

  // ── MÉTODO DE PAGO ──────────────────────────────
  if (s.paso === 'datos_pago') {
    let metodoPago = '';
    if (msg === '1') metodoPago = '💵 Efectivo';
    else if (msg === '2') metodoPago = '🏦 Transferencia';
    else {
      await enviar(telefono, '⚠️ Escribe *1* para Efectivo o *2* para Transferencia.');
      return;
    }

    const total = s.pedido.reduce((acc, p) => acc + p.precio * p.cantidad, 0);
    const resumen = s.pedido.map(p =>
      `  ${p.emoji} ${p.nombre} x${p.cantidad} — $${(p.precio * p.cantidad).toFixed(2)}`
    ).join('\n');

    // Confirmar pedido final
    await enviar(telefono,
      '✅ *¡PEDIDO CONFIRMADO!*\n\n' +
      '📋 *Resumen:*\n' + resumen + '\n\n' +
      `💰 *Total: $${total.toFixed(2)}*\n` +
      `💳 *Pago: ${metodoPago}*\n\n` +
      `👤 *Cliente:* ${s.datos.nombre}\n` +
      `📍 *Dirección:* ${s.datos.direccion}\n` +
      `📞 *Teléfono:* ${s.datos.telefono}\n\n` +
      '🕐 *Tiempo estimado: 20-30 minutos*\n\n' +
      '¡Gracias por preferir *Helados Ivonndy*! 🍦❤️\n' +
      '_Te avisamos cuando tu pedido esté en camino_'
    );

    // Si eligió transferencia, enviar datos bancarios
    if (msg === '2') {
      await enviar(telefono,
        '🏦 *Datos para transferencia:*\n\n' +
        'Banco: Pichincha\n' +
        'Tipo: Cuenta de Ahorros\n' +
        'Número: 2200123456\n' +
        'Titular: Ivonndy [Tu Apellido]\n' +
        `Monto: $${total.toFixed(2)}\n\n` +
        '📸 Envíanos el comprobante por este chat para confirmar tu pedido.'
      );
    }

    // Limpiar sesión para nuevo pedido
    s.pedido = [];
    s.datos  = {};
    s.paso   = 'inicio';
    return;
  }

  // ── FALLBACK: mensaje no reconocido ─────────────
  await enviar(telefono,
    '🤔 No entendí tu mensaje.\n\n_Escribe *hola* para ver el menú de Helados Ivonndy_ 🍦'
  );
}

// ===============================================
//  WEBHOOK — Recibe mensajes entrantes de Meta
// ===============================================
app.post('/webhook', async (req, res) => {
  try {
    const body = req.body;
    if (
      body.object === 'whatsapp_business_account' &&
      body.entry?.[0]?.changes?.[0]?.value?.messages?.[0]
    ) {
      const msg      = body.entry[0].changes[0].value.messages[0];
      const telefono = msg.from;
      const texto    = msg.text?.body || '';
      if (texto) {
        await procesarMensaje(telefono, texto);
      }
    }
  } catch (err) {
    console.error('Error en webhook:', err);
  }
  res.sendStatus(200);
});

// ===============================================
//  VERIFICACIÓN DEL WEBHOOK (requerida por Meta)
// ===============================================
app.get('/webhook', (req, res) => {
  const mode      = req.query['hub.mode'];
  const token     = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === VERIFY_TOKEN) {
    console.log('✅ Webhook verificado por Meta');
    res.status(200).send(challenge);
  } else {
    console.error('❌ Verificación fallida');
    res.sendStatus(403);
  }
});

// ===============================================
//  HEALTH CHECK — Para saber si el bot está vivo
// ===============================================
app.get('/', (req, res) => {
  res.send('🍦 Bot Ivonndy está corriendo correctamente!');
});

// ===============================================
//  INICIAR SERVIDOR
// ===============================================
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🍦 Bot Ivonndy iniciado en puerto ${PORT}`);
  console.log(`📱 Esperando mensajes de WhatsApp...`);
});
