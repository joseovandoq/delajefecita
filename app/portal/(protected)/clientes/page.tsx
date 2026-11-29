import Link from "next/link";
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
import { buttonVariants } from "@/components/ui/button";
import { formatoMoneda, formatoTelefono } from "@/lib/recibos";
import { listarClientesCrm } from "./queries";

export const dynamic = "force-dynamic";

function fechaCorta(fecha: string) {
  const [y, m, d] = fecha.split("-").map(Number);
  return format(new Date(y, m - 1, d), "d MMM yyyy", { locale: es });
}

export default async function ClientesPage({
  searchParams,
}: {
  searchParams: { q?: string; archivados?: string };
}) {
  const q = searchParams.q ?? "";
  const verArchivados = searchParams.archivados === "1";
  const todos = await listarClientesCrm(q);
  const lista = todos.filter((c) => c.activo !== verArchivados);
  const activos = todos.filter((c) => c.activo);
  const archivados = todos.length - activos.length;

  const conWhatsApp = activos.filter((c) => c.telefono).length;
  const recurrentes = activos.filter((c) => c.compras >= 2).length;
  const totalClientes = activos.reduce((a, c) => a + Number(c.totalGastado), 0);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Clientes</h1>
          <p className="text-muted-foreground">
            Quién te compra, cuánto y cada cuándo. Los WhatsApp se guardan solos al mandar un
            recibo.
          </p>
        </div>
        <Link href="/portal/clientes/nuevo" className={buttonVariants()}>
          Nuevo cliente
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Dato titulo="Clientes" valor={String(activos.length)} />
        <Dato titulo="Con WhatsApp" valor={String(conWhatsApp)} />
        <Dato titulo="Recurrentes (2+ compras)" valor={String(recurrentes)} />
        <Dato titulo="Vendido a clientes" valor={formatoMoneda(totalClientes)} />
      </div>

      <form className="flex flex-wrap gap-2" action="/portal/clientes">
        <input
          name="q"
          defaultValue={q}
          placeholder="Buscar por nombre, teléfono o notas"
          className="h-9 min-w-0 flex-1 rounded-md border bg-background px-3 text-sm sm:max-w-sm"
        />
        {verArchivados && <input type="hidden" name="archivados" value="1" />}
        <button type="submit" className={buttonVariants({ variant: "outline" })}>
          Buscar
        </button>
        {q && (
          <Link
            href={verArchivados ? "/portal/clientes?archivados=1" : "/portal/clientes"}
            className={buttonVariants({ variant: "ghost" })}
          >
            Limpiar
          </Link>
        )}
      </form>

      {lista.length === 0 ? (
        <p className="text-muted-foreground">
          {q
            ? "Nadie coincide con esa búsqueda."
            : verArchivados
              ? "No hay clientes archivados."
              : "Todavía no hay clientes. Se agregan solos cuando mandas un recibo por WhatsApp, o con “Nuevo cliente”."}
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nombre</TableHead>
              <TableHead>WhatsApp</TableHead>
              <TableHead className="text-right">Compras</TableHead>
              <TableHead className="text-right">Frascos</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead>Última compra</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {lista.map((c) => (
              <TableRow key={c.id}>
                <TableCell className="font-medium">
                  <Link href={`/portal/clientes/${c.id}`} className="hover:underline">
                    {c.nombre}
                  </Link>
                  {c.compras >= 2 && (
                    <Badge variant="secondary" className="ml-2">
                      Recurrente
                    </Badge>
                  )}
                  {c.notas && (
                    <span className="block max-w-xs truncate text-xs text-muted-foreground">
                      {c.notas}
                    </span>
                  )}
                </TableCell>
                <TableCell>
                  {c.telefono ? (
                    <a
                      href={`https://wa.me/${c.telefono}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-green-700 hover:underline dark:text-green-500"
                    >
                      <MessageCircle className="size-4" />
                      {formatoTelefono(c.telefono)}
                    </a>
                  ) : (
                    <span className="text-muted-foreground">{c.contacto ?? "—"}</span>
                  )}
                </TableCell>
                <TableCell className="text-right">{c.compras}</TableCell>
                <TableCell className="text-right">{Number(c.frascos)}</TableCell>
                <TableCell className="text-right">{formatoMoneda(Number(c.totalGastado))}</TableCell>
                <TableCell>{c.ultimaCompra ? fechaCorta(c.ultimaCompra) : "—"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      {(archivados > 0 || verArchivados) && (
        <Link
          href={verArchivados ? "/portal/clientes" : "/portal/clientes?archivados=1"}
          className="self-start text-sm text-muted-foreground hover:underline"
        >
          {verArchivados ? "← Ver clientes activos" : `Ver archivados (${archivados})`}
        </Link>
      )}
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
