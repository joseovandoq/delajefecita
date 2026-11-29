import "server-only";
import { desc, eq, ilike, or, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { clientes, lotes, productos, ventas } from "@/lib/db/schema";

/**
 * Una "compra" es un grupo de filas de `ventas` registradas juntas (misma
 * transacción => mismo created_at y responsable): una venta rápida puede
 * quedar repartida en varios lotes, pero para el cliente es una compra.
 */
const claveCompra = sql`(${ventas.createdAt}, ${ventas.responsableId})`;
const importe = sql`${ventas.cantidad} * ${ventas.precioUnitario}`;

export async function listarClientesCrm(busqueda?: string) {
  const q = busqueda?.trim();
  const digitos = q?.replace(/\D/g, "");

  return db
    .select({
      id: clientes.id,
      nombre: clientes.nombre,
      telefono: clientes.telefono,
      contacto: clientes.contacto,
      notas: clientes.notas,
      activo: clientes.activo,
      createdAt: clientes.createdAt,
      compras: sql<number>`count(distinct ${claveCompra})::int`,
      frascos: sql<string>`coalesce(sum(${ventas.cantidad}), 0)`,
      totalGastado: sql<string>`coalesce(sum(${importe}), 0)`,
      ultimaCompra: sql<string | null>`max(${ventas.fecha})`,
    })
    .from(clientes)
    .leftJoin(ventas, eq(ventas.clienteId, clientes.id))
    .where(
      q
        ? or(
            ilike(clientes.nombre, `%${q}%`),
            ilike(clientes.contacto, `%${q}%`),
            ilike(clientes.notas, `%${q}%`),
            digitos && digitos.length >= 3 ? ilike(clientes.telefono, `%${digitos}%`) : undefined
          )
        : undefined
    )
    .groupBy(clientes.id)
    .orderBy(sql`max(${ventas.createdAt}) desc nulls last`, clientes.nombre);
}

export async function obtenerCliente(id: string) {
  const [cliente] = await db.select().from(clientes).where(eq(clientes.id, id)).limit(1);
  return cliente ?? null;
}

/** Compras del cliente, una fila por compra (no por lote). */
export async function listarComprasDeCliente(clienteId: string) {
  return db
    .select({
      // Cualquier id del grupo sirve para el recibo (agrupa por created_at).
      ventaId: sql<string>`(array_agg(${ventas.id}))[1]`,
      fecha: ventas.fecha,
      productos: sql<string>`string_agg(distinct ${productos.nombre}, ', ')`,
      frascos: sql<string>`sum(${ventas.cantidad})`,
      total: sql<string>`sum(${importe})`,
      metodoPago: sql<string | null>`max(${ventas.metodoPago})`,
    })
    .from(ventas)
    .leftJoin(lotes, eq(ventas.loteId, lotes.id))
    .leftJoin(productos, eq(lotes.productoId, productos.id))
    .where(eq(ventas.clienteId, clienteId))
    .groupBy(ventas.createdAt, ventas.responsableId, ventas.fecha)
    .orderBy(desc(ventas.fecha), desc(ventas.createdAt));
}
