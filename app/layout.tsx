import "@fontsource-variable/manrope";
import "@fontsource/dm-serif-display/400.css";
import "@fontsource/dm-serif-display/400-italic.css";
import "@fontsource-variable/noto-sans-devanagari";
import "@fontsource-variable/noto-sans-bengali";
import "maplibre-gl/dist/maplibre-gl.css";
import "./style.css";
export const metadata = {
  title: "AgriSpare • Irrigation parts near you",
  description: "Find the right part. Get back to farming.",
  manifest: "/manifest.webmanifest",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
