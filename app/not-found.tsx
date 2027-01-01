import Link from "next/link";
export default function Missing() {
  return (
    <section className="wrap blockSec">
      <h2>Page not found</h2>
      <Link href="/">Back to AgriSpare</Link>
    </section>
  );
}
