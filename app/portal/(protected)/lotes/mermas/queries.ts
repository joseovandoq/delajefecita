import "server-only";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { lotes, mermas, productos, puntosVenta, socios } from "@/lib/db/schema";

export async function listarMermas() {
  return db
    .select({
      id: mermas.id,
      cantidad: mermas.cantidad,
      motivo: mermas.motivo,
      fecha: mermas.fecha,
      notas: mermas.notas,
      fechaProduccion: lotes.fechaProduccion,
      producto: { nombre: productos.nombre },
      puntoVenta: { nombre: puntosVenta.nombre },
      responsable: { nombre: socios.nombre },
    })
    .from(mermas)
    .innerJoin(lotes, eq(mermas.loteId, lotes.id))
    .leftJoin(productos, eq(lotes.productoId, productos.id))
    .leftJoin(puntosVenta, eq(mermas.puntoVentaId, puntosVenta.id))
    .leftJoin(socios, eq(mermas.responsableId, socios.id))
    .orderBy(desc(mermas.fecha), desc(mermas.createdAt));
}
