import Link from "next/link";
import { notFound } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { requireSocio } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { CorreccionForm } from "../../correccion-form";
import { actualizarEntrega } from "../../actions";
import { obtenerEntrega } from "../../queries";

export default async function CorregirEntregaPage({ params }: { params: Promise<{ id: string }> }) {
  await requireSocio();
  const { id } = await params;
  const entrega = await obtenerEntrega(id);
  if (!entrega) notFound();

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Corregir entrega</h1>
          <p className="text-muted-foreground">
            {entrega.producto?.nombre ?? "—"} · {entrega.puntoVenta?.nombre ?? "—"}
          </p>
        </div>
        <Link href="/portal/ventas" className={cn(buttonVariants({ variant: "outline" }))}>
          Volver a ventas
        </Link>
      </div>
      <CorreccionForm
        action={actualizarEntrega.bind(null, id)}
        cantidad={Number(entrega.cantidad)}
        fecha={entrega.fecha}
        notas={entrega.notas}
      />
      <p className="text-sm text-muted-foreground">
        Si bajas la cantidad, la diferencia regresa a bodega. Sirve también cuando te devuelven
        frascos sin vender.
      </p>
    </div>
  );
}
