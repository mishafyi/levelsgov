import Link from "next/link";
import { Footer } from "@/components/footer";
import { Nav } from "@/components/nav";

// Unmatched URLs render in the root layout, outside (site), so this page brings the site's navigation itself.
export default function NotFound(): React.JSX.Element {
  return (
    <>
      <Nav />
      <main id="main" className="flex min-h-[calc(100vh-3.5rem)] flex-col items-center justify-center px-4 text-center">
        <h1 className="text-4xl font-bold tracking-tight">404</h1>
        <p className="mt-2 text-lg text-muted-foreground">Page not found</p>
        <Link
          href="/"
          className="mt-6 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          Go home
        </Link>
      </main>
      <Footer />
    </>
  );
}
