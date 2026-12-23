import type { FAQPage } from "schema-dts";
import { JsonLd } from "@/components/json-ld";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

/** A page's questions and answers, with their FAQPage data. */
export function Questions({ items }: { items: { q: string; a: string }[] }): React.JSX.Element {
  return (
    <section className="mt-10">
      <JsonLd<FAQPage>
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: items.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })),
        }}
      />
      <h2 className="text-xl font-semibold">Questions</h2>
      <Accordion type="single" collapsible className="mt-2">
        {items.map((x) => (
          <AccordionItem key={x.q} value={x.q}>
            <AccordionTrigger>{x.q}</AccordionTrigger>
            <AccordionContent>{x.a}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  );
}
