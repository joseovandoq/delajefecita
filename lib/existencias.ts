import { and, eq, sql } from "drizzle-orm";
import type { db } from "@/lib/db";
import { entregasConsignacion, lotes, mermas, puntosVenta, ventas } from "@/lib/db/schema";
import type { MotivoMerma } from "@/lib/constants";

/**
 * Correcciones de ventas y entregas, y mermas. Todo lo que mueve frascos
 * pasa por aquí dentro de una transacción y con el lote bloqueado, para
 * que la existencia y el registro cambien juntos o no cambie ninguno.
 */
export type Tx = Parameters<Parameters<(typeof db)["transaction"]>[0]>[0];

/** Error con un mensaje que sí se le puede enseñar al socio. */
export class ErrorExistencia extends Error {}

const redondear = (n: number) => Math.round(n * 100) / 100;

async function bloquearLote(tx: Tx, loteId: string) {
  const [lote] = await tx
    .select({ disponible: lotes.cantidadDisponible })
    .from(lotes)
    .where(eq(lotes.id, loteId))
    .for("update");
  if (!lote) throw new ErrorExistencia("Lote no encontrado");
  return Number(lote.disponible);
}

/** Saca frascos de bodega (o los regresa, si `cantidad` es negativa). */
async function sacarDeBodega(tx: Tx, loteId: string, cantidad: number) {
  const disponible = await bloquearLote(tx, loteId);
  if (cantidad > disponible) {
    throw new ErrorExistencia(`Solo hay ${disponible} en bodega de ese lote`);
  }
  await tx
    .update(lotes)
    .set({
      cantidadDisponible: sql`${lotes.cantidadDisponible} - ${cantidad.toString()}::numeric`,
      updatedAt: new Date(),
    })
    .where(eq(lotes.id, loteId));
}

/** Entregado menos vendido menos perdido, de un lote en un punto de venta. */
export async function disponibleEnConsignacion(
  tx: Tx | typeof db,
  loteId: string,
  puntoVentaId: string
) {
  const suma = async (t: typeof entregasConsignacion | typeof ventas | typeof mermas) => {
    const [fila] = await tx
      .select({ total: sql<string>`coalesce(sum(${t.cantidad}), 0)` })
      .from(t)
      .where(and(eq(t.loteId, loteId), eq(t.puntoVentaId, puntoVentaId)));
    return Number(fila.total);
  };
  const entregado = await suma(entregasConsignacion);
  const vendido = await suma(ventas);
  const perdido = await suma(mermas);
  return redondear(entregado - vendido - perdido);
}

async function sacarDeConsignacion(
  tx: Tx,
  loteId: string,
  puntoVentaId: string,
  cantidad: number
) {
  await bloquearLote(tx, loteId);
  if (cantidad <= 0) return;
  const disponible = await disponibleEnConsignacion(tx, loteId, puntoVentaId);
  if (cantidad > disponible) {
    throw new ErrorExistencia(`Solo quedan ${disponible} de ese lote en ese punto de venta`);
  }
}

async function buscarVenta(tx: Tx, id: string) {
  const [venta] = await tx
    .select({
      loteId: ventas.loteId,
      puntoVentaId: ventas.puntoVentaId,
      cantidad: ventas.cantidad,
      tipo: puntosVenta.tipo,
    })
    .from(ventas)
    .innerJoin(puntosVenta, eq(ventas.puntoVentaId, puntosVenta.id))
    .where(eq(ventas.id, id))
    .for("update", { of: ventas });
  return venta;
}

/**
 * Corrige una venta. Cantidad, precio y notas son de esta fila; fecha,
 * forma de pago y cliente se aplican a toda la compra, porque una venta
 * rápida puede estar repartida en varias filas (mismo created_at y
 * responsable) y el recibo y el CRM las tratan como una sola.
 */
export async function corregirVenta(
  tx: Tx,
  id: string,
  datos: {
    cantidad: number;
    precioUnitario: number;
    fecha: string;
    metodoPago: string | null;
    clienteId: string | null;
    notas: string | null;
  }
) {
  const venta = await buscarVenta(tx, id);
  if (!venta) throw new ErrorExistencia("Esa venta ya no existe");

  const diferencia = redondear(datos.cantidad - Number(venta.cantidad));
  if (diferencia !== 0) {
    if (venta.tipo === "directa") await sacarDeBodega(tx, venta.loteId, diferencia);
    else await sacarDeConsignacion(tx, venta.loteId, venta.puntoVentaId, diferencia);
  }

  await tx
    .update(ventas)
    .set({
      cantidad: datos.cantidad.toString(),
      precioUnitario: datos.precioUnitario.toString(),
      notas: datos.notas,
    })
    .where(eq(ventas.id, id));

  await tx
    .update(ventas)
    .set({ fecha: datos.fecha, metodoPago: datos.metodoPago, clienteId: datos.clienteId })
    // Se compara en SQL: created_at trae microsegundos y un Date de JS no.
    .where(
      sql`exists (
        select 1 from ventas v
        where v.id = ${id}
          and v.created_at = ${ventas.createdAt}
          and v.responsable_id is not distinct from ${ventas.responsableId}
      )`
    );
}

/** Borra una venta. Si fue directa, los frascos regresan a su lote. */
export async function eliminarVenta(tx: Tx, id: string) {
  const venta = await buscarVenta(tx, id);
  if (!venta) return; // ya la habían borrado: no regresar los frascos dos veces
  if (venta.tipo === "directa") await sacarDeBodega(tx, venta.loteId, -Number(venta.cantidad));
  await tx.delete(ventas).where(eq(ventas.id, id));
}

async function buscarEntrega(tx: Tx, id: string) {
  const [entrega] = await tx
    .select()
    .from(entregasConsignacion)
    .where(eq(entregasConsignacion.id, id))
    .for("update");
  return entrega;
}

/** Corrige una entrega. Si baja la cantidad, la diferencia vuelve a bodega. */
export async function corregirEntrega(
  tx: Tx,
  id: string,
  datos: { cantidad: number; fecha: string; notas: string | null }
) {
  const entrega = await buscarEntrega(tx, id);
  if (!entrega) throw new ErrorExistencia("Esa entrega ya no existe");

  const diferencia = redondear(datos.cantidad - Number(entrega.cantidad));
  if (diferencia !== 0) {
    await sacarDeConsignacion(tx, entrega.loteId, entrega.puntoVentaId, -diferencia);
    await sacarDeBodega(tx, entrega.loteId, diferencia);
  }
  await tx
    .update(entregasConsignacion)
    .set({ ...datos, cantidad: datos.cantidad.toString() })
    .where(eq(entregasConsignacion.id, id));
}

/** Borra una entrega y regresa sus frascos a bodega, si siguen sin venderse. */
export async function eliminarEntrega(tx: Tx, id: string) {
  const entrega = await buscarEntrega(tx, id);
  if (!entrega) return;
  const cantidad = Number(entrega.cantidad);
  await sacarDeConsignacion(tx, entrega.loteId, entrega.puntoVentaId, cantidad);
  await sacarDeBodega(tx, entrega.loteId, -cantidad);
  await tx.delete(entregasConsignacion).where(eq(entregasConsignacion.id, id));
}

export async function agregarMerma(
  tx: Tx,
  datos: {
    loteId: string;
    puntoVentaId: string | null;
    cantidad: number;
    motivo: MotivoMerma;
    fecha: string;
    notas: string | null;
    responsableId: string;
  }
) {
  if (datos.puntoVentaId) {
    await sacarDeConsignacion(tx, datos.loteId, datos.puntoVentaId, datos.cantidad);
  } else {
    await sacarDeBodega(tx, datos.loteId, datos.cantidad);
  }
  await tx.insert(mermas).values({ ...datos, cantidad: datos.cantidad.toString() });
}

/** Borra una merma mal capturada; si salió de bodega, los frascos regresan. */
export async function eliminarMerma(tx: Tx, id: string) {
  const [merma] = await tx.select().from(mermas).where(eq(mermas.id, id)).for("update");
  if (!merma) return;
  if (!merma.puntoVentaId) await sacarDeBodega(tx, merma.loteId, -Number(merma.cantidad));
  await tx.delete(mermas).where(eq(mermas.id, id));
}
