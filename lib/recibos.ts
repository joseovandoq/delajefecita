/**
 * Utilidades puras (sirven en cliente y servidor) para mandar el recibo
 * de una venta por WhatsApp con un link wa.me desde el número del negocio.
 */

/**
 * Convierte lo que haya en "contacto" (ej. "55 1234 5678", "+52 1 55...",
 * "33-1234-5678 / @insta") a un número para wa.me: solo dígitos, con lada
 * de país. Números de 10 dígitos se asumen de México (52).
 * Regresa null si no encuentra un teléfono.
 */
export function normalizarTelefono(texto: string | null | undefined): string | null {
  if (!texto) return null;
  const match = texto.match(/\+?\d[\d\s().-]{8,}\d/);
  if (!match) return null;
  const digitos = match[0].replace(/\D/g, "");

  if (digitos.length === 10) return `52${digitos}`;
  // Formato viejo de celulares de México: 52 1 + 10 dígitos.
  if (digitos.length === 13 && digitos.startsWith("521")) return `52${digitos.slice(3)}`;
  if (digitos.length === 12 && digitos.startsWith("52")) return digitos;
  // Otro país, ya con lada internacional.
  if (match[0].trim().startsWith("+") && digitos.length >= 11 && digitos.length <= 15) {
    return digitos;
  }
  return null;
}

export function urlRecibo(origen: string, ventaId: string) {
  return `${origen}/recibo/${ventaId}`;
}

export function urlImagenRecibo(origen: string, ventaId: string) {
  return `${origen}/recibo/${ventaId}/imagen`;
}

export function formatoMoneda(valor: number) {
  return valor.toLocaleString("es-MX", { style: "currency", currency: "MXN" });
}

export function mensajeRecibo({
  nombre,
  total,
  url,
}: {
  nombre?: string | null;
  total?: number | null;
  url: string;
}) {
  const primerNombre = nombre?.trim().split(/\s+/)[0];
  const lineas = [
    `¡Hola${primerNombre ? ` ${primerNombre}` : ""}! Gracias por tu compra en De La Jefecita 🌶️`,
  ];
  if (total) lineas.push(`Total: ${formatoMoneda(total)}`);
  lineas.push(`Aquí está tu recibo: ${url}`);
  return lineas.join("\n");
}

/** Link que abre WhatsApp con el chat del cliente y el mensaje ya escrito. */
export function linkWhatsApp(telefono: string | null, mensaje: string) {
  const texto = encodeURIComponent(mensaje);
  return telefono ? `https://wa.me/${telefono}?text=${texto}` : `https://wa.me/?text=${texto}`;
}

/** 525512345678 -> "55 1234 5678"; otros países -> "+<dígitos>". */
export function formatoTelefono(tel: string) {
  return tel.length === 12 && tel.startsWith("52")
    ? `${tel.slice(2, 4)} ${tel.slice(4, 8)} ${tel.slice(8)}`
    : `+${tel}`;
}
