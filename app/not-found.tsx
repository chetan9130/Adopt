import Link from "next/link";
export default function NotFound() {
  return (
    <main className="wrap inside">
      <h1>Page not found</h1>
      <p>This page may have moved, or the pet may no longer be listed.</p>
      <div className="actions">
        <Link className="red" href="/pets">
          Browse adoptable pets
        </Link>
        <Link href="/">Back to home</Link>
      </div>
    </main>
  );
}
