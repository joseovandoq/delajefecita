import Link from "next/link";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { BorrarButton } from "@/components/borrar-button";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { borrarEntrega, borrarVenta } from "./actions";
import { PuntoVentaForm } from "./punto-venta-form";
import { BorrarPuntoVentaButton } from "./borrar-punto-venta-button";
import { EntregaForm } from "./entrega-form";
import { VentaForm } from "./venta-form";
import { BotonReciboWhatsApp } from "@/components/enviar-recibo";
import {
  listarPuntosVenta,
  listarLotesConStock,
  listarLotesParaVenta,
  listarVentas,
  listarEntregas,
  listarExistenciaEnConsignacion,
  listarEventosParaSelect,
  listarClientesActivos,
} from "./queries";

function formatoMoneda(valor: number) {
  return valor.toLocaleString("es-MX", { style: "currency", currency: "MXN" });
}

export default async function VentasPage() {
  const [
    puntosVenta,
    lotesConStock,
    lotesParaVenta,
    ventas,
    existenciaConsignacion,
    eventos,
    clientesActivos,
  ] = await Promise.all([
    listarPuntosVenta(),
    listarLotesConStock(),
    listarLotesParaVenta(),
    listarVentas(),
    listarExistenciaEnConsignacion(),
    listarEventosParaSelect(),
    listarClientesActivos(),
  ]);
  // Aparte, para no pasar de las consultas simultáneas que aguanta el pooler.
  const entregas = await listarEntregas();

  const puntosVentaConsignacion = puntosVenta.filter(
    (p) => p.tipo === "consignacion" && p.activo
  );
  const totalVentas = ventas.reduce(
    (acc, v) => acc + Number(v.cantidad) * Number(v.precioUnitario),
    0
  );
  const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });
  const eventoHoy = eventos.find((e) => e.fecha === hoy)?.id;

  return (
    <div className="flex flex-col gap-10">
      <div>
        <h1 className="text-2xl font-semibold">Ventas y puntos de venta</h1>
        <p className="text-muted-foreground">
          A quién le vendes (directo o en consignación) y el registro de
          ventas.
        </p>
      </div>

      <div>
        <h2 className="mb-4 text-xl font-semibold">Puntos de venta</h2>
        <div className="mb-6 max-w-lg">
          <PuntoVentaForm />
        </div>
        {puntosVenta.length === 0 ? (
          <p className="text-muted-foreground">Todavía no hay puntos de venta.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nombre</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Notas</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {puntosVenta.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium">{p.nombre}</TableCell>
                  <TableCell>
                    {p.tipo === "directa" ? (
                      <Badge variant="secondary">Directa</Badge>
                    ) : (
                      <Badge variant="outline">Consignación</Badge>
                    )}
                  </TableCell>
                  <TableCell className="max-w-xs truncate">{p.notas ?? "—"}</TableCell>
                  <TableCell className="text-right">
                    <BorrarPuntoVentaButton id={p.id} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {puntosVentaConsignacion.length > 0 && (
        <div className="max-w-lg">
          <h2 className="mb-4 text-xl font-semibold">Entregar a consignación</h2>
          <EntregaForm
            lotes={lotesConStock}
            puntosVentaConsignacion={puntosVentaConsignacion}
            hoy={hoy}
          />
        </div>
      )}

      <p className="text-sm text-muted-foreground">
        Los clientes (personas a las que les vendes, con su WhatsApp) ahora
        están en{" "}
        <Link href="/portal/clientes" className="font-medium text-foreground underline">
          Clientes
        </Link>
        .
      </p>

      <div className="max-w-lg">
        <h2 className="mb-4 text-xl font-semibold">Registrar venta</h2>
        <VentaForm
          lotes={lotesParaVenta}
          puntosVenta={puntosVenta}
          eventos={eventos}
          clientes={clientesActivos}
          hoy={hoy}
          eventoHoy={eventoHoy}
        />
      </div>

      {existenciaConsignacion.length > 0 && (
        <div>
          <h2 className="mb-4 text-xl font-semibold">Existencia en consignación</h2>
          <p className="mb-4 text-sm text-muted-foreground">
            Lo que está entregado y todavía no se ha reportado como vendido.
          </p>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Punto de venta</TableHead>
                <TableHead>Producto</TableHead>
                <TableHead>Lote</TableHead>
                <TableHead>Disponible</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {existenciaConsignacion.map((fila, i) => (
                <TableRow key={i}>
                  <TableCell className="font-medium">{fila.puntoVentaNombre}</TableCell>
                  <TableCell>{fila.lote?.producto?.nombre ?? "—"}</TableCell>
                  <TableCell>
                    {fila.lote
                      ? format(new Date(fila.lote.fechaProduccion), "d MMM yyyy", {
                          locale: es,
                        })
                      : "—"}
                  </TableCell>
                  <TableCell>
                    {fila.disponible} {fila.lote?.unidad}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {entregas.length > 0 && (
        <div>
          <h2 className="mb-4 text-xl font-semibold">Historial de entregas</h2>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Punto de venta</TableHead>
                <TableHead>Producto</TableHead>
                <TableHead>Lote</TableHead>
                <TableHead>Cantidad</TableHead>
                <TableHead>Notas</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entregas.map((e) => (
                <TableRow key={e.id}>
                  <TableCell>{format(new Date(e.fecha), "d MMM yyyy", { locale: es })}</TableCell>
                  <TableCell className="font-medium">{e.puntoVenta?.nombre ?? "—"}</TableCell>
                  <TableCell>{e.producto?.nombre ?? "—"}</TableCell>
                  <TableCell>
                    {format(new Date(e.fechaProduccion), "d MMM yyyy", { locale: es })}
                  </TableCell>
                  <TableCell>{e.cantidad}</TableCell>
                  <TableCell className="max-w-xs truncate">{e.notas ?? "—"}</TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-2">
                      <Link
                        href={`/portal/ventas/entregas/${e.id}`}
                        className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                      >
                        Corregir
                      </Link>
                      <BorrarButton
                        action={borrarEntrega.bind(null, e.id)}
                        mensaje="¿Borrar esta entrega? Los frascos regresan a bodega."
                      />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <div>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-xl font-semibold">Historial de ventas</h2>
          <p className="text-sm text-muted-foreground">
            Total: <strong>{formatoMoneda(totalVentas)}</strong>
          </p>
        </div>
        {ventas.length === 0 ? (
          <p className="text-muted-foreground">Todavía no hay ventas registradas.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Producto</TableHead>
                <TableHead>Punto de venta</TableHead>
                <TableHead>Cliente</TableHead>
                <TableHead>Cantidad</TableHead>
                <TableHead>Precio unitario</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Pago</TableHead>
                <TableHead>Responsable</TableHead>
                <TableHead className="text-right">Recibo</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ventas.map((v) => (
                <TableRow key={v.id}>
                  <TableCell>
                    {format(new Date(v.fecha), "d MMM yyyy", { locale: es })}
                  </TableCell>
                  <TableCell className="font-medium">
                    {v.producto?.nombre ?? "—"}
                  </TableCell>
                  <TableCell>
                    {v.puntoVenta?.nombre ?? "—"}{" "}
                    {v.puntoVenta?.tipo === "consignacion" && (
                      <Badge variant="outline">Consignación</Badge>
                    )}
                  </TableCell>
                  <TableCell>{v.cliente?.nombre ?? "—"}</TableCell>
                  <TableCell>{v.cantidad}</TableCell>
                  <TableCell>{formatoMoneda(Number(v.precioUnitario))}</TableCell>
                  <TableCell>
                    {formatoMoneda(Number(v.cantidad) * Number(v.precioUnitario))}
                  </TableCell>
                  <TableCell className="capitalize">{v.metodoPago ?? "—"}</TableCell>
                  <TableCell>{v.responsable?.nombre ?? "—"}</TableCell>
                  <TableCell className="text-right">
                    <BotonReciboWhatsApp
                      ventaId={v.id}
                      nombre={v.cliente?.nombre}
                      contacto={v.cliente?.telefono ?? v.cliente?.contacto}
                    />
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-2">
                      <Link
                        href={`/portal/ventas/${v.id}`}
                        className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                      >
                        Corregir
                      </Link>
                      <BorrarButton
                        action={borrarVenta.bind(null, v.id)}
                        mensaje={
                          v.puntoVenta?.tipo === "consignacion"
                            ? "¿Borrar esta venta? Los frascos vuelven a contar como entregados sin vender."
                            : "¿Borrar esta venta? Los frascos regresan a bodega."
                        }
                      />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}
