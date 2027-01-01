"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section className="wrap blockSec">
      <h2>Unable to open this screen.</h2>
      <button onClick={reset}>Try again</button>
    </section>
  );
}
