"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSocio } from "@/lib/auth";
import { MOTIVO_MERMA_VALUES } from "@/lib/constants";
import { db } from "@/lib/db";
import { agregarMerma, eliminarMerma, ErrorExistencia } from "@/lib/existencias";

export type MermaResult = { error?: string; ok?: string } | undefined;

const mermaSchema = z.object({
  // "loteId" (bodega) o "loteId:puntoVentaId" (consignación)
  origen: z
    .string()
    .transform((v) => v.split(":"))
    .pipe(z.array(z.string().uuid("Elige de dónde salieron")).min(1).max(2)),
  cantidad: z.coerce.number().positive("La cantidad debe ser mayor a 0"),
  motivo: z.enum(MOTIVO_MERMA_VALUES, { message: "Elige qué pasó" }),
  fecha: z.string().min(1, "Falta la fecha"),
  notas: z.string().optional(),
});

function revalidar() {
  for (const ruta of ["lotes", "lotes/mermas", "ventas", "venta-rapida", "resumen", "utilidades"]) {
    revalidatePath(`/portal/${ruta}`);
  }
}

export async function registrarMerma(_prev: MermaResult, formData: FormData): Promise<MermaResult> {
  const socio = await requireSocio();
  const parsed = mermaSchema.safeParse({
    origen: formData.get("origen") ?? "",
    cantidad: formData.get("cantidad"),
    motivo: formData.get("motivo"),
    fecha: formData.get("fecha"),
    notas: formData.get("notas") || "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };

  const { origen, cantidad, motivo, fecha, notas } = parsed.data;
  try {
    await db.transaction((tx) =>
      agregarMerma(tx, {
        loteId: origen[0],
        puntoVentaId: origen[1] ?? null,
        cantidad,
        motivo,
        fecha,
        notas: notas || null,
        responsableId: socio.id,
      })
    );
  } catch (e) {
    if (e instanceof ErrorExistencia) return { error: e.message };
    throw e;
  }
  revalidar();
  return { ok: "Merma registrada ✓" };
}

export async function borrarMerma(id: string): Promise<MermaResult> {
  await requireSocio();
  await db.transaction((tx) => eliminarMerma(tx, id));
  revalidar();
  return undefined;
}
