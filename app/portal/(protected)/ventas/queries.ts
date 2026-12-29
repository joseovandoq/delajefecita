import "server-only";
import { asc, desc, eq, isNotNull, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  puntosVenta,
  entregasConsignacion,
  ventas,
  lotes,
  productos,
  socios,
  eventos,
  clientes,
  mermas,
} from "@/lib/db/schema";

export async function listarPuntosVenta() {
  return db.select().from(puntosVenta).orderBy(puntosVenta.nombre);
}

export async function listarPuntosVentaActivos() {
  return db
    .select()
    .from(puntosVenta)
    .where(eq(puntosVenta.activo, true))
    .orderBy(puntosVenta.nombre);
}

/**
 * Lotes con algo todavía en bodega, para elegir en los formularios de
 * venta/entrega.
 */
export async function listarLotesConStock() {
  return db
    .select({
      id: lotes.id,
      cantidadDisponible: lotes.cantidadDisponible,
      unidad: lotes.unidad,
      fechaProduccion: lotes.fechaProduccion,
      producto: { nombre: productos.nombre },
    })
    .from(lotes)
    .leftJoin(productos, eq(lotes.productoId, productos.id))
    .where(sql`${lotes.cantidadDisponible} > 0`)
    .orderBy(desc(lotes.fechaProduccion));
}

/**
 * Todos los lotes recientes (no solo los que tienen existencia en
 * bodega): una venta de un punto en consignación descuenta de lo ya
 * entregado alla, no de la existencia en bodega.
 */
export async function listarLotesParaVenta() {
  return db
    .select({
      id: lotes.id,
      cantidadDisponible: lotes.cantidadDisponible,
      unidad: lotes.unidad,
      fechaProduccion: lotes.fechaProduccion,
      producto: { nombre: productos.nombre },
    })
    .from(lotes)
    .leftJoin(productos, eq(lotes.productoId, productos.id))
    // Primero los que todavia tienen existencia, y de esos el que caduca antes.
    .orderBy(sql`(${lotes.cantidadDisponible} > 0) desc`, asc(lotes.fechaCaducidad))
    .limit(100);
}

export async function listarEventosParaSelect() {
  return db
    .select({ id: eventos.id, nombre: eventos.nombre, fecha: eventos.fecha })
    .from(eventos)
    .orderBy(desc(eventos.fecha))
    .limit(50);
}

export async function listarClientesActivos() {
  return db
    .select({ id: clientes.id, nombre: clientes.nombre })
    .from(clientes)
    .where(eq(clientes.activo, true))
    .orderBy(clientes.nombre);
}

export async function listarVentas() {
  return db
    .select({
      id: ventas.id,
      cantidad: ventas.cantidad,
      precioUnitario: ventas.precioUnitario,
      metodoPago: ventas.metodoPago,
      fecha: ventas.fecha,
      notas: ventas.notas,
      producto: { nombre: productos.nombre },
      puntoVenta: { nombre: puntosVenta.nombre, tipo: puntosVenta.tipo },
      cliente: { nombre: clientes.nombre, telefono: clientes.telefono, contacto: clientes.contacto },
      responsable: { nombre: socios.nombre },
    })
    .from(ventas)
    .leftJoin(lotes, eq(ventas.loteId, lotes.id))
    .leftJoin(productos, eq(lotes.productoId, productos.id))
    .leftJoin(puntosVenta, eq(ventas.puntoVentaId, puntosVenta.id))
    .leftJoin(clientes, eq(ventas.clienteId, clientes.id))
    .leftJoin(socios, eq(ventas.responsableId, socios.id))
    .orderBy(desc(ventas.fecha), desc(ventas.createdAt));
}

/**
 * Cuánto hay entregado (y no reportado como vendido o perdido todavía) por cada
 * punto de venta de consignación + lote. Es lo que hay que revisar
 * cuando vas a cobrar o a reponer.
 */
export async function listarExistenciaEnConsignacion() {
  const entregado = await db
    .select({
      puntoVentaId: entregasConsignacion.puntoVentaId,
      loteId: entregasConsignacion.loteId,
      total: sql<string>`sum(${entregasConsignacion.cantidad})`,
    })
    .from(entregasConsignacion)
    .groupBy(entregasConsignacion.puntoVentaId, entregasConsignacion.loteId);

  const vendido = await db
    .select({
      puntoVentaId: ventas.puntoVentaId,
      loteId: ventas.loteId,
      total: sql<string>`sum(${ventas.cantidad})`,
    })
    .from(ventas)
    .groupBy(ventas.puntoVentaId, ventas.loteId);

  const perdido = await db
    .select({
      puntoVentaId: mermas.puntoVentaId,
      loteId: mermas.loteId,
      total: sql<string>`sum(${mermas.cantidad})`,
    })
    .from(mermas)
    .where(isNotNull(mermas.puntoVentaId))
    .groupBy(mermas.puntoVentaId, mermas.loteId);

  const vendidoMap = new Map(
    vendido.map((v) => [`${v.puntoVentaId}:${v.loteId}`, Number(v.total)])
  );
  const perdidoMap = new Map(
    perdido.map((m) => [`${m.puntoVentaId}:${m.loteId}`, Number(m.total)])
  );

  const filas = entregado
    .map((e) => {
      const key = `${e.puntoVentaId}:${e.loteId}`;
      const disponible = 
        Number(e.total) - (vendidoMap.get(key) ?? 0) - (perdidoMap.get(key) ?? 0);
      return { puntoVentaId: e.puntoVentaId, loteId: e.loteId, disponible };
    })
    .filter((f) => f.disponible > 0);

  if (filas.length === 0) return [];

  const [puntos, lotesInfo] = await Promise.all([
    db.select({ id: puntosVenta.id, nombre: puntosVenta.nombre }).from(puntosVenta),
    db
      .select({
        id: lotes.id,
        unidad: lotes.unidad,
        fechaProduccion: lotes.fechaProduccion,
        producto: { nombre: productos.nombre },
      })
      .from(lotes)
      .leftJoin(productos, eq(lotes.productoId, productos.id)),
  ]);

  const puntoPorId = new Map(puntos.map((p) => [p.id, p.nombre]));
  const lotePorId = new Map(lotesInfo.map((l) => [l.id, l]));

  return filas.map((f) => ({
    puntoVentaId: f.puntoVentaId,
    loteId: f.loteId,
    puntoVentaNombre: puntoPorId.get(f.puntoVentaId) ?? "—",
    lote: lotePorId.get(f.loteId),
    disponible: f.disponible,
  }));
}

/** Historial de entregas, para poder corregirlas o borrarlas. */
export async function listarEntregas() {
  return db
    .select({
      id: entregasConsignacion.id,
      cantidad: entregasConsignacion.cantidad,
      fecha: entregasConsignacion.fecha,
      notas: entregasConsignacion.notas,
      fechaProduccion: lotes.fechaProduccion,
      producto: { nombre: productos.nombre },
      puntoVenta: { nombre: puntosVenta.nombre },
    })
    .from(entregasConsignacion)
    .innerJoin(lotes, eq(entregasConsignacion.loteId, lotes.id))
    .leftJoin(productos, eq(lotes.productoId, productos.id))
    .leftJoin(puntosVenta, eq(entregasConsignacion.puntoVentaId, puntosVenta.id))
    .orderBy(desc(entregasConsignacion.fecha), desc(entregasConsignacion.createdAt));
}

const esUuid = (id: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

export async function obtenerVenta(id: string) {
  if (!esUuid(id)) return undefined;
  const [venta] = await db
    .select({
      cantidad: ventas.cantidad,
      precioUnitario: ventas.precioUnitario,
      metodoPago: ventas.metodoPago,
      fecha: ventas.fecha,
      notas: ventas.notas,
      producto: { nombre: productos.nombre },
      puntoVenta: { nombre: puntosVenta.nombre },
      cliente: { id: clientes.id, nombre: clientes.nombre },
    })
    .from(ventas)
    .leftJoin(lotes, eq(ventas.loteId, lotes.id))
    .leftJoin(productos, eq(lotes.productoId, productos.id))
    .leftJoin(puntosVenta, eq(ventas.puntoVentaId, puntosVenta.id))
    .leftJoin(clientes, eq(ventas.clienteId, clientes.id))
    .where(eq(ventas.id, id))
    .limit(1);
  return venta;
}

export async function obtenerEntrega(id: string) {
  if (!esUuid(id)) return undefined;
  const [entrega] = await db
    .select({
      cantidad: entregasConsignacion.cantidad,
      fecha: entregasConsignacion.fecha,
      notas: entregasConsignacion.notas,
      producto: { nombre: productos.nombre },
      puntoVenta: { nombre: puntosVenta.nombre },
    })
    .from(entregasConsignacion)
    .leftJoin(lotes, eq(entregasConsignacion.loteId, lotes.id))
    .leftJoin(productos, eq(lotes.productoId, productos.id))
    .leftJoin(puntosVenta, eq(entregasConsignacion.puntoVentaId, puntosVenta.id))
    .where(eq(entregasConsignacion.id, id))
    .limit(1);
  return entrega;
}
