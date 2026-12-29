import Link from "next/link";
import { notFound } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { requireSocio } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { CorreccionForm } from "../correccion-form";
import { actualizarVenta } from "../actions";
import { listarClientesActivos, obtenerVenta } from "../queries";

export default async function CorregirVentaPage({ params }: { params: Promise<{ id: string }> }) {
  await requireSocio();
  const { id } = await params;
  const [venta, clientes] = await Promise.all([obtenerVenta(id), listarClientesActivos()]);
  if (!venta) notFound();

  // Un cliente archivado no viene en la lista: se agrega para no perderlo al guardar.
  const { cliente } = venta;
  const opciones =
    cliente && !clientes.some((c) => c.id === cliente.id) ? [cliente, ...clientes] : clientes;

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Corregir venta</h1>
          <p className="text-muted-foreground">
            {venta.producto?.nombre ?? "—"} · {venta.puntoVenta?.nombre ?? "—"}
          </p>
        </div>
        <Link href="/portal/ventas" className={cn(buttonVariants({ variant: "outline" }))}>
          Volver a ventas
        </Link>
      </div>
      <CorreccionForm
        action={actualizarVenta.bind(null, id)}
        cantidad={Number(venta.cantidad)}
        fecha={venta.fecha}
        notas={venta.notas}
        venta={{
          precioUnitario: Number(venta.precioUnitario),
          metodoPago: venta.metodoPago,
          clienteId: cliente?.id ?? null,
          clientes: opciones,
        }}
      />
      <p className="text-sm text-muted-foreground">
        Si cambias la cantidad, la existencia se ajusta sola. Si la venta salió de varios lotes, la
        fecha, el pago y el cliente se corrigen en toda la compra. Si te equivocaste de salsa, lote o
        punto de venta, borra la venta y regístrala otra vez.
      </p>
    </div>
  );
}
