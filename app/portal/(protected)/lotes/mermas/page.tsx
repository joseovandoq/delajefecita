import Link from "next/link";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { BorrarButton } from "@/components/borrar-button";
import { buttonVariants } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { MOTIVOS_MERMA } from "@/lib/constants";
import { requireSocio } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { listarExistenciaEnConsignacion, listarLotesConStock } from "../../ventas/queries";
import { borrarMerma } from "./actions";
import { MermaForm } from "./merma-form";
import { listarMermas } from "./queries";

const fmtFecha = (f: string) => format(new Date(f), "d MMM yyyy", { locale: es });

export default async function MermasPage() {
  await requireSocio();
  const [mermas, enBodega, enConsignacion] = await Promise.all([
    listarMermas(),
    listarLotesConStock(),
    listarExistenciaEnConsignacion(),
  ]);

  const origenes = [
    ...enBodega.map((l) => ({
      value: l.id,
      label: `${l.producto?.nombre ?? "—"} · ${fmtFecha(l.fechaProduccion)} · bodega (${Number(l.cantidadDisponible)})`,
    })),
    ...enConsignacion.map((f) => ({
      value: `${f.loteId}:${f.puntoVentaId}`,
      label: `${f.lote?.producto?.nombre ?? "—"} · ${f.lote ? fmtFecha(f.lote.fechaProduccion) : "—"} · ${f.puntoVentaNombre} (${f.disponible})`,
    })),
  ];
  const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Mermas y regalos</h1>
          <p className="text-muted-foreground">
            Frascos que salieron sin venderse. Bajan la existencia y su costo de insumos se resta de
            la utilidad.
          </p>
        </div>
        <Link href="/portal/lotes" className={cn(buttonVariants({ variant: "outline" }))}>
          Volver a lotes
        </Link>
      </div>

      <div className="max-w-2xl">
        {origenes.length === 0 ? (
          <p className="text-muted-foreground">No hay frascos en bodega ni en consignación.</p>
        ) : (
          <MermaForm origenes={origenes} hoy={hoy} />
        )}
      </div>

      {mermas.length === 0 ? (
        <p className="text-muted-foreground">Todavía no hay mermas registradas.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha</TableHead>
              <TableHead>Producto</TableHead>
              <TableHead>Lote</TableHead>
              <TableHead>Dónde</TableHead>
              <TableHead>Cantidad</TableHead>
              <TableHead>Qué pasó</TableHead>
              <TableHead>Notas</TableHead>
              <TableHead>Responsable</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {mermas.map((m) => (
              <TableRow key={m.id}>
                <TableCell>{fmtFecha(m.fecha)}</TableCell>
                <TableCell className="font-medium">{m.producto?.nombre ?? "—"}</TableCell>
                <TableCell>{fmtFecha(m.fechaProduccion)}</TableCell>
                <TableCell>{m.puntoVenta?.nombre ?? "Bodega"}</TableCell>
                <TableCell>{Number(m.cantidad)}</TableCell>
                <TableCell>
                  {MOTIVOS_MERMA.find((x) => x.value === m.motivo)?.label ?? m.motivo}
                </TableCell>
                <TableCell className="max-w-xs truncate">{m.notas ?? "—"}</TableCell>
                <TableCell>{m.responsable?.nombre ?? "—"}</TableCell>
                <TableCell className="text-right">
                  <BorrarButton
                    action={borrarMerma.bind(null, m.id)}
                    mensaje="¿Borrar esta merma? Los frascos vuelven a contar como existencia."
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
