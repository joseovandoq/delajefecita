import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { obtenerRecibo } from "@/lib/recibos-db";
import { formatoMoneda } from "@/lib/recibos";
import { fechaLarga, nombreMetodoPago } from "./formato";

export const dynamic = "force-dynamic";

type Props = { params: { id: string } };

function origen() {
  const h = headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

// La vista previa del link en WhatsApp sale de estas etiquetas og:image.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const recibo = await obtenerRecibo(params.id);
  if (!recibo) return { title: "Recibo no encontrado", robots: { index: false, follow: false } };

  const titulo = `Recibo De La Jefecita · ${formatoMoneda(recibo.total)}`;
  const descripcion = `${fechaLarga(recibo.fecha)} · ¡Gracias por tu compra!`;
  const imagen = `${origen()}/recibo/${recibo.id}/imagen?f=og`;

  return {
    title: titulo,
    description: descripcion,
    robots: { index: false, follow: false },
    openGraph: {
      title: titulo,
      description: descripcion,
      type: "website",
      images: [{ url: imagen, width: 1200, height: 630, alt: "Recibo de compra" }],
    },
  };
}

export default async function ReciboPage({ params }: Props) {
  const recibo = await obtenerRecibo(params.id);
  if (!recibo) notFound();

  return (
    <main className="flex min-h-screen items-start justify-center bg-muted/40 px-4 py-10">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border bg-background shadow-sm">
        <div className="h-2 bg-primary" />
        <div className="flex flex-col gap-6 p-6">
          <div className="flex items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="" className="size-16 object-contain" />
            <div>
              <h1 className="text-2xl font-bold">De La Jefecita</h1>
              <p className="text-sm text-muted-foreground">Salsas artesanales</p>
            </div>
          </div>

          <div>
            <h2 className="text-lg font-semibold">Recibo de compra</h2>
            <p className="text-sm text-muted-foreground">
              {recibo.cliente && <>{recibo.cliente} · </>}
              {fechaLarga(recibo.fecha)}
              {recibo.metodoPago && <> · {nombreMetodoPago(recibo.metodoPago)}</>}
            </p>
          </div>

          <ul className="flex flex-col gap-2 border-y py-4">
            {recibo.partidas.map((p, i) => (
              <li key={i} className="flex justify-between gap-4">
                <span>
                  {p.cantidad} × {p.producto}
                  <span className="block text-xs text-muted-foreground">
                    {formatoMoneda(p.precioUnitario)} c/u
                  </span>
                </span>
                <span className="font-medium">{formatoMoneda(p.subtotal)}</span>
              </li>
            ))}
          </ul>

          <div className="flex items-baseline justify-between">
            <span className="text-lg font-semibold">Total</span>
            <span className="text-3xl font-bold text-primary">{formatoMoneda(recibo.total)}</span>
          </div>

          <p className="text-center text-sm text-muted-foreground">¡Gracias por tu compra! 🌶️</p>
        </div>
      </div>
    </main>
  );
}
