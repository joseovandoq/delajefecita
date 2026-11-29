import { ImageResponse } from "next/og";
import { obtenerRecibo } from "@/lib/recibos-db";
import { formatoMoneda } from "@/lib/recibos";
import { fechaLarga, nombreMetodoPago } from "../formato";

export const dynamic = "force-dynamic";

const ROJO = "#D9433B";
const TINTA = "#1f1a17";
const GRIS = "#6b625c";

async function logoDataUrl(request: Request) {
  try {
    const res = await fetch(new URL("/logo.png", request.url));
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    return `data:image/png;base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

/**
 * Imagen PNG del recibo. `?f=og` da la versión horizontal (1200x630) que
 * WhatsApp usa como vista previa del link; sin parámetro, la vertical
 * (1080x1350) para compartir como foto.
 */
export async function GET(request: Request, { params }: { params: { id: string } }) {
  const recibo = await obtenerRecibo(params.id);
  if (!recibo) return new Response("Recibo no encontrado", { status: 404 });

  const og = new URL(request.url).searchParams.get("f") === "og";
  const logo = await logoDataUrl(request);
  const partidas = recibo.partidas.slice(0, og ? 3 : 6);
  const masPartidas = recibo.partidas.length - partidas.length;

  const encabezado = (
    <div style={{ display: "flex", alignItems: "center", gap: og ? 20 : 28 }}>
      {logo && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logo} width={og ? 96 : 140} height={og ? 96 : 140} alt="" style={{ objectFit: "contain" }} />
      )}
      <div style={{ display: "flex", flexDirection: "column" }}>
        <span style={{ fontSize: og ? 44 : 60, fontWeight: 700, color: TINTA }}>De La Jefecita</span>
        <span style={{ fontSize: og ? 24 : 30, color: GRIS }}>Salsas artesanales</span>
      </div>
    </div>
  );

  const lista = (
    <div style={{ display: "flex", flexDirection: "column", gap: og ? 10 : 18, width: "100%" }}>
      {partidas.map((p, i) => (
        <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: og ? 28 : 38, color: TINTA }}>
          <span>{`${p.cantidad} × ${p.producto}`}</span>
          <span>{formatoMoneda(p.subtotal)}</span>
        </div>
      ))}
      {masPartidas > 0 && (
        <span style={{ fontSize: og ? 24 : 32, color: GRIS }}>
          {`y ${masPartidas} producto${masPartidas === 1 ? "" : "s"} más`}
        </span>
      )}
    </div>
  );

  const total = (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", width: "100%" }}>
      <span style={{ fontSize: og ? 32 : 44, color: TINTA, fontWeight: 700 }}>Total</span>
      <span style={{ fontSize: og ? 56 : 76, color: ROJO, fontWeight: 700 }}>{formatoMoneda(recibo.total)}</span>
    </div>
  );

  const detalles = [
    fechaLarga(recibo.fecha),
    recibo.metodoPago ? nombreMetodoPago(recibo.metodoPago) : null,
  ]
    .filter(Boolean)
    .join(" · ");

  if (og) {
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            background: "#fffaf5",
            borderTop: `16px solid ${ROJO}`,
            padding: "48px 64px",
            fontFamily: "sans-serif",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            {encabezado}
            <span style={{ fontSize: 30, color: GRIS }}>Recibo de compra</span>
          </div>
          {lista}
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", height: 2, background: "#e8ddd4" }} />
            {total}
            <span style={{ fontSize: 24, color: GRIS }}>{detalles}</span>
          </div>
        </div>
      ),
      { width: 1200, height: 630 }
    );
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#fffaf5",
          borderTop: `24px solid ${ROJO}`,
          padding: "72px 80px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 48 }}>
          {encabezado}
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <span style={{ fontSize: 48, fontWeight: 700, color: TINTA }}>Recibo de compra</span>
            <span style={{ fontSize: 32, color: GRIS }}>
              {`${recibo.cliente ? `${recibo.cliente} · ` : ""}${detalles}`}
            </span>
          </div>
          <div style={{ display: "flex", height: 2, background: "#e8ddd4" }} />
          {lista}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 40 }}>
          <div style={{ display: "flex", height: 2, background: "#e8ddd4" }} />
          {total}
          <span style={{ fontSize: 36, color: GRIS, textAlign: "center", justifyContent: "center", display: "flex" }}>
            ¡Gracias por tu compra!
          </span>
        </div>
      </div>
    ),
    { width: 1080, height: 1350 }
  );
}
