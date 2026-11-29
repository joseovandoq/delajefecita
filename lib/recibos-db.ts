import "server-only";
import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { clientes, lotes, productos, ventas } from "@/lib/db/schema";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type Recibo = {
  id: string;
  fecha: string;
  metodoPago: string | null;
  cliente: string | null;
  partidas: { producto: string; cantidad: number; precioUnitario: number; subtotal: number }[];
  total: number;
};

/**
 * Datos del recibo de una venta. Una venta rápida puede quedar repartida
 * en varias filas de `ventas` (una por lote); todas se insertan en la
 * misma transacción y por eso comparten `created_at` exacto, así que el
 * recibo junta todas las filas con el mismo `created_at` y responsable.
 * Las partidas del mismo producto y precio se juntan en una sola línea.
 */
export async function obtenerRecibo(id: string): Promise<Recibo | null> {
  if (!UUID_RE.test(id)) return null;

  const filas = await db
    .select({
      fecha: ventas.fecha,
      metodoPago: ventas.metodoPago,
      cantidad: ventas.cantidad,
      precioUnitario: ventas.precioUnitario,
      producto: productos.nombre,
      cliente: clientes.nombre,
    })
    .from(ventas)
    .leftJoin(lotes, eq(ventas.loteId, lotes.id))
    .leftJoin(productos, eq(lotes.productoId, productos.id))
    .leftJoin(clientes, eq(ventas.clienteId, clientes.id))
    // Se compara en SQL: created_at trae microsegundos y un Date de JS no.
    .where(
      sql`exists (
        select 1 from ventas v
        where v.id = ${id}
          and v.created_at = ${ventas.createdAt}
          and v.responsable_id is not distinct from ${ventas.responsableId}
      )`
    );
  if (filas.length === 0) return null;

  const porLinea = new Map<string, Recibo["partidas"][number]>();
  for (const f of filas) {
    const producto = f.producto ?? "Salsa";
    const precioUnitario = Number(f.precioUnitario);
    const clave = `${producto}|${precioUnitario}`;
    const linea = porLinea.get(clave) ?? { producto, cantidad: 0, precioUnitario, subtotal: 0 };
    linea.cantidad += Number(f.cantidad);
    linea.subtotal = Math.round(linea.cantidad * precioUnitario * 100) / 100;
    porLinea.set(clave, linea);
  }
  const partidas = [...porLinea.values()];

  return {
    id,
    fecha: filas[0].fecha,
    metodoPago: filas[0].metodoPago,
    cliente: filas.find((f) => f.cliente)?.cliente ?? null,
    partidas,
    total: Math.round(partidas.reduce((a, p) => a + p.subtotal, 0) * 100) / 100,
  };
}
