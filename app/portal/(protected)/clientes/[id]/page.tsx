import Link from "next/link";
import { notFound } from "next/navigation";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { MessageCircle } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { cn } from "cn";
import { buttonVariants } from "@/components/ui/button";
import { BotonReciboWhatsApp } from "@/components/enviar-recibo";
import { formatoMoneda, formatoTelefono } from "@/lib/recibos";
import { ClienteForm } from "../cliente-form";
import { actualizarCliente } from "../actions";
import { obtenerCliente, listarComprasDeCliente } from "../queries";
import { ArchivarClienteButton } from "./archivar-cliente-button";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function fechaCorta(fecha: string) {
  const [y, m, d] = fecha.split("-").map(Number);
  return format(new Date(y, m - 1, d), "d MMM yyyy", { locale: es });
}

export default async function ClientePage({ params }: { params: { id: string } }) {
  if (!UUID_RE.test(params.id)) notFound();
  const [cliente, compras] = await Promise.all([
    obtenerCliente(params.id),
    listarComprasDeCliente(params.id),
  ]);
  if (!cliente) notFound();

  const total = compras.reduce((a, c) => a + Number(c.total), 0);
  const frascos = compras.reduce((a, c) => a + Number(c.frascos), 0);
  const actionConId = actualizarCliente.bind(null, cliente.id);

  return (
    <div className="flex max-w-4xl flex-col gap-8">
      <div>
        <Link href="/portal/clientes" className="text-sm text-muted-foreground hover:underline">
          ← Clientes
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold">{cliente.nombre}</h1>
          {!cliente.activo && <Badge variant="outline">Archivado</Badge>}
          {compras.length >= 2 && <Badge variant="secondary">Recurrente</Badge>}
        </div>
        {cliente.telefono && (
          <a
            href={`https://wa.me/${cliente.telefono}`}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(buttonVariants({ size: "lg" }), "mt-3 bg-green-600 text-white hover:bg-green-700")}
          >
            <MessageCircle /> Escribirle · {formatoTelefono(cliente.telefono)}
          </a>
        )}
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Dato titulo="Compras" valor={String(compras.length)} />
        <Dato titulo="Frascos" valor={String(frascos)} />
        <Dato titulo="Total" valor={formatoMoneda(total)} />
      </div>

      <div>
        <h2 className="mb-4 text-xl font-semibold">Compras</h2>
        {compras.length === 0 ? (
          <p className="text-muted-foreground">Todavía no tiene compras registradas.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Productos</TableHead>
                <TableHead className="text-right">Frascos</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Pago</TableHead>
                <TableHead className="text-right">Recibo</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {compras.map((c) => (
                <TableRow key={c.ventaId}>
                  <TableCell>{fechaCorta(c.fecha)}</TableCell>
                  <TableCell>{c.productos ?? "—"}</TableCell>
                  <TableCell className="text-right">{Number(c.frascos)}</TableCell>
                  <TableCell className="text-right">{formatoMoneda(Number(c.total))}</TableCell>
                  <TableCell className="capitalize">{c.metodoPago ?? "—"}</TableCell>
                  <TableCell className="text-right">
                    <BotonReciboWhatsApp
                      ventaId={c.ventaId}
                      nombre={cliente.nombre}
                      contacto={cliente.telefono}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <div className="max-w-2xl">
        <h2 className="mb-4 text-xl font-semibold">Datos</h2>
        <ClienteForm
          action={actionConId}
          submitLabel="Guardar cambios"
          defaultValues={{
            nombre: cliente.nombre,
            telefono: cliente.telefono,
            contacto: cliente.contacto,
            notas: cliente.notas,
          }}
        />
        <div className="mt-4">
          <ArchivarClienteButton
            id={cliente.id}
            activo={cliente.activo}
            tieneCompras={compras.length > 0}
          />
        </div>
      </div>
    </div>
  );
}

function Dato({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <div className="rounded-lg border p-3">
      <p className="text-xs text-muted-foreground">{titulo}</p>
      <p className="text-xl font-semibold">{valor}</p>
    </div>
  );
}
