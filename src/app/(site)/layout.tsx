import Script from "next/script";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { Footer } from "@/components/footer";
import { Nav } from "@/components/nav";

// The site's pages: navigation, footer and analytics. Embeds (/embed) render without them.
export default function SiteLayout({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        Skip to content
      </a>
      <Nav />
      <main id="main">
        {/* URL query state for the data browsers' filters, paging and sorting; updates re-render on the server. */}
        <NuqsAdapter defaultOptions={{ shallow: false, scroll: false }}>{children}</NuqsAdapter>
      </main>
      <Footer />
      <Script src="https://analytics.myclaudeapp.com/script.js" data-website-id="1d43e72b-cb87-4eb9-bb27-a57432c6b40d" strategy="afterInteractive" />
      <Script src="https://myclaudeapp.com/consent/consent.js" data-ga="G-SSLGF223V9" strategy="afterInteractive" />
    </>
  );
}
