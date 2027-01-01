"use client";
import { useEffect, useRef } from "react";
import { Shop, sb } from "@/lib/client";
export function MapView({ shops }: { shops: Shop[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let done = false,
      clean = () => {};
    import("maplibre-gl").then((m) => {
      const valid = shops.filter((s) => s.lat != null && s.lng != null);
      if (done || !ref.current || !valid.length) return;
      const map = new m.Map({
        container: ref.current,
        style: {
          version: 8,
          sources: {
            osm: {
              type: "raster",
              tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
              tileSize: 256,
              attribution:
                '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
            },
          },
          layers: [{ id: "base", type: "raster", source: "osm" }],
        },
        center: [valid[0].lng, valid[0].lat],
        zoom: 12,
      });
      const bounds = new m.LngLatBounds();
      valid.forEach((s) => {
        bounds.extend([s.lng, s.lat]);
        new m.Marker({ color: "#b55529" })
          .setLngLat([s.lng, s.lat])
          .setPopup(new m.Popup().setText(s.shop + " · " + s.village))
          .addTo(map);
      });
      map.fitBounds(bounds, { padding: 64, maxZoom: 14 });
      clean = () => map.remove();
    });
    return () => {
      done = true;
      clean();
    };
  }, [shops]);
  return (
    <div ref={ref} className="h-80 rounded-xl bg-stone-100">
      {!shops.some((x) => x.lat != null) && "No mapped locations"}
    </div>
  );
}
export function Attachment({ file }: { file: string }) {
  async function open() {
    if (sb) {
      const { data } = await sb.storage
        .from("agri-files")
        .createSignedUrl(file, 120);
      if (data) location.assign(data.signedUrl);
      else alert("Access denied");
    } else window.open("/api/file?key=" + file, "_blank", "noopener");
  }
  return file ? <button onClick={open}>View attachment ↗</button> : null;
}
export function Barcode({ found }: { found: (q: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    let disposed = false,
      stop = () => {};
    import("@zxing/browser")
      .then(async ({ BrowserMultiFormatReader }) => {
        if (!video.current || disposed) return;
        const c = await new BrowserMultiFormatReader().decodeFromVideoDevice(
          undefined,
          video.current,
          (r) => {
            if (r && !disposed) found(r.getText());
          },
        );
        stop = () => c.stop();
        if (disposed) stop();
      })
      .catch(() => alert("Camera unavailable. Enter the code manually."));
    return () => {
      disposed = true;
      stop();
    };
  }, [found]);
  return <video ref={video} className="w-full" muted playsInline />;
}
