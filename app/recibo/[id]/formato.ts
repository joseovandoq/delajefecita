import { format } from "date-fns";
import { es } from "date-fns/locale";

/** "2026-11-29" -> "29 de noviembre de 2026" (sin desfase de zona horaria). */
export function fechaLarga(fecha: string) {
  const [y, m, d] = fecha.split("-").map(Number);
  return format(new Date(y, m - 1, d), "d 'de' MMMM 'de' yyyy", { locale: es });
}

const METODOS: Record<string, string> = {
  efectivo: "Efectivo",
  transferencia: "Transferencia",
  terminal: "Tarjeta",
};

export function nombreMetodoPago(metodo: string) {
  return METODOS[metodo] ?? metodo;
}
