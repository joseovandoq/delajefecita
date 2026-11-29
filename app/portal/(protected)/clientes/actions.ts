"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { requireSocio } from "@/lib/auth";
import { db } from "@/lib/db";
import { clientes, ventas } from "@/lib/db/schema";
import { normalizarTelefono } from "@/lib/recibos";

type ActionResult = { error?: string } | undefined;

const clienteSchema = z.object({
  nombre: z.string().trim().min(1, "Falta el nombre"),
  telefono: z.string().trim().optional(),
  contacto: z.string().trim().optional(),
  notas: z.string().trim().optional(),
});

function leerCliente(formData: FormData) {
  const parsed = clienteSchema.safeParse({
    nombre: formData.get("nombre"),
    telefono: formData.get("telefono") || "",
    contacto: formData.get("contacto") || "",
    notas: formData.get("notas") || "",
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" } as const;
  }
  const { nombre, telefono, contacto, notas } = parsed.data;
  const tel = telefono ? normalizarTelefono(telefono) : null;
  if (telefono && !tel) {
    return { error: "El WhatsApp no parece válido (usa 10 dígitos, ej. 55 1234 5678)" } as const;
  }
  return { data: { nombre, telefono: tel, contacto: contacto || null, notas: notas || null } } as const;
}

async function telefonoOcupado(telefono: string | null, exceptoId?: string) {
  if (!telefono) return null;
  const [otro] = await db
    .select({ id: clientes.id, nombre: clientes.nombre })
    .from(clientes)
    .where(eq(clientes.telefono, telefono))
    .limit(1);
  return otro && otro.id !== exceptoId ? otro : null;
}

export async function crearCliente(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireSocio();
  const leido = leerCliente(formData);
  if ("error" in leido) return { error: leido.error };

  const otro = await telefonoOcupado(leido.data.telefono);
  if (otro) return { error: `Ese WhatsApp ya es de ${otro.nombre}` };

  const [nuevo] = await db.insert(clientes).values(leido.data).returning({ id: clientes.id });

  revalidatePath("/portal/clientes");
  revalidatePath("/portal/ventas");
  redirect(`/portal/clientes/${nuevo.id}`);
}

export async function actualizarCliente(
  id: string,
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  await requireSocio();
  const leido = leerCliente(formData);
  if ("error" in leido) return { error: leido.error };

  const otro = await telefonoOcupado(leido.data.telefono, id);
  if (otro) return { error: `Ese WhatsApp ya es de ${otro.nombre}` };

  await db.update(clientes).set(leido.data).where(eq(clientes.id, id));

  revalidatePath("/portal/clientes");
  revalidatePath(`/portal/clientes/${id}`);
  revalidatePath("/portal/ventas");
  redirect("/portal/clientes");
}

/**
 * Si el cliente ya tiene compras no se puede borrar (las ventas lo
 * referencian): se archiva (activo = false) para no perder el historial.
 */
export async function borrarCliente(id: string) {
  await requireSocio();
  const [conVentas] = await db
    .select({ id: ventas.id })
    .from(ventas)
    .where(eq(ventas.clienteId, id))
    .limit(1);

  if (conVentas) {
    await db.update(clientes).set({ activo: false }).where(eq(clientes.id, id));
  } else {
    await db.delete(clientes).where(eq(clientes.id, id));
  }

  revalidatePath("/portal/clientes");
  revalidatePath("/portal/ventas");
  redirect("/portal/clientes");
}

export async function reactivarCliente(id: string) {
  await requireSocio();
  await db.update(clientes).set({ activo: true }).where(eq(clientes.id, id));
  revalidatePath("/portal/clientes");
  revalidatePath(`/portal/clientes/${id}`);
}

const deVentaSchema = z.object({
  ventaId: z.string().uuid(),
  nombre: z.string().trim().optional(),
  telefono: z.string().trim().min(1),
});

export type GuardarClienteResult = { error?: string; cliente?: { id: string; nombre: string } };

/**
 * Desde el panel de "Enviar recibo": guarda el WhatsApp en Clientes (o
 * encuentra al cliente que ya lo tenía) y le asigna la venta, para que
 * su compra quede en su historial. Solo asigna filas sin cliente.
 */
export async function guardarClienteDeVenta(input: {
  ventaId: string;
  nombre?: string;
  telefono: string;
}): Promise<GuardarClienteResult> {
  await requireSocio();
  const parsed = deVentaSchema.safeParse(input);
  if (!parsed.success) return { error: "Datos inválidos" };
  const { ventaId, nombre } = parsed.data;

  const telefono = normalizarTelefono(parsed.data.telefono);
  if (!telefono) return { error: "El WhatsApp no parece válido" };

  const cliente = await db.transaction(async (tx) => {
    // Venta que ya tiene cliente (se eligió en el formulario): si a ese
    // cliente le falta el WhatsApp, se le pone; no se crea otro cliente.
    const [asignado] = await tx
      .select({ id: clientes.id, nombre: clientes.nombre, telefono: clientes.telefono })
      .from(ventas)
      .innerJoin(clientes, eq(ventas.clienteId, clientes.id))
      .where(eq(ventas.id, ventaId))
      .limit(1);
    if (asignado) {
      if (!asignado.telefono) {
        const [ocupado] = await tx
          .select({ id: clientes.id })
          .from(clientes)
          .where(eq(clientes.telefono, telefono))
          .limit(1);
        if (!ocupado) {
          await tx.update(clientes).set({ telefono }).where(eq(clientes.id, asignado.id));
        }
      }
      return { id: asignado.id, nombre: asignado.nombre };
    }

    await tx
      .insert(clientes)
      .values({ nombre: nombre || `Cliente ${telefono.slice(-4)}`, telefono })
      .onConflictDoNothing();

    const [encontrado] = await tx
      .select({ id: clientes.id, nombre: clientes.nombre })
      .from(clientes)
      .where(eq(clientes.telefono, telefono))
      .limit(1);

    // Si existía con un nombre automático y ahora sí nos dieron nombre.
    if (nombre && encontrado.nombre.startsWith("Cliente ") && encontrado.nombre !== nombre) {
      await tx.update(clientes).set({ nombre, activo: true }).where(eq(clientes.id, encontrado.id));
      encontrado.nombre = nombre;
    }

    await tx
      .update(ventas)
      .set({ clienteId: encontrado.id })
      .where(
        and(
          isNull(ventas.clienteId),
          sql`exists (
            select 1 from ventas v
            where v.id = ${ventaId}
              and v.created_at = ${ventas.createdAt}
              and v.responsable_id is not distinct from ${ventas.responsableId}
          )`
        )
      );

    return encontrado;
  });

  revalidatePath("/portal/clientes");
  revalidatePath("/portal/ventas");
  return { cliente };
}
