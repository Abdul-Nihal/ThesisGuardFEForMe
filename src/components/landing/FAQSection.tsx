import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const faqs = [
  {
    q: "How accurate is the AI detection?",
    a: "ThesisGuard achieves 99% accuracy by leveraging models trained on millions of academic texts, peer-reviewed papers, and known AI-generated outputs. Our system is continuously updated to keep up with the latest AI writing models.",
  },
  {
    q: "What file formats are supported?",
    a: "We currently support .docx and .doc file formats, which cover the vast majority of academic submissions. PDF support is coming soon.",
  },
  {
    q: "Is my document kept private?",
    a: "Absolutely. Your document is encrypted during upload, analyzed in a secure environment, and permanently deleted within 1 hour of analysis. We never store, share, or use your content for training.",
  },
  {
    q: "Can I get a certificate for my university?",
    a: "Yes! Student and Semester Pass subscribers receive a downloadable Authenticity Certificate with a unique verification code that your university can independently verify.",
  },
  {
    q: "What if I disagree with the results?",
    a: "You can request a manual review through our support team. We'll have a human expert re-analyze the flagged sections and provide a detailed explanation within 48 hours.",
  },
];

const FAQSection = () => {
  return (
    <section id="faq" className="py-24">
      <div className="container mx-auto px-4">
        <div className="text-center mb-16">
          <h2 className="font-display text-3xl md:text-4xl font-bold text-foreground mb-4">
            Frequently Asked Questions
          </h2>
          <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
            Got questions? We've got answers.
          </p>
        </div>

        <div className="max-w-3xl mx-auto">
          <Accordion type="single" collapsible className="space-y-3">
            {faqs.map((faq, i) => (
              <AccordionItem
                key={i}
                value={`item-${i}`}
                className="bg-card border border-border rounded-xl px-6 data-[state=open]:border-primary/30 data-[state=open]:shadow-glow transition-all"
              >
                <AccordionTrigger className="text-left font-display font-semibold text-foreground hover:no-underline py-5">
                  {faq.q}
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground leading-relaxed pb-5">
                  {faq.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </div>
    </section>
  );
};

export default FAQSection;
