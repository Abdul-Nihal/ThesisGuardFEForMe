import { Upload, ScanSearch, Award } from "lucide-react";

const steps = [
  {
    icon: Upload,
    title: "Upload Your Document",
    description: "Drag and drop your .docx thesis file",
    step: "01",
  },
  {
    icon: ScanSearch,
    title: "AI Analysis",
    description: "Our AI scans every sentence for machine-generated patterns",
    step: "02",
  },
  {
    icon: Award,
    title: "Get Results",
    description: "Receive detailed report with authenticity certificate",
    step: "03",
  },
];

const HowItWorks = () => {
  return (
    <section className="py-24 bg-muted/30">
      <div className="container mx-auto px-4">
        <div className="text-center mb-16">
          <h2 className="font-display text-3xl md:text-4xl font-bold text-foreground mb-4">
            How It Works
          </h2>
          <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
            Three simple steps to verify your thesis authenticity
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto">
          {steps.map((step, i) => (
            <div
              key={step.step}
              className="relative bg-card rounded-2xl p-8 border border-border hover:border-primary/30 hover:shadow-glow transition-all duration-300 group"
            >
              <span className="absolute top-6 right-6 text-5xl font-display font-bold text-muted/60">
                {step.step}
              </span>
              <div className="h-14 w-14 rounded-xl bg-gradient-primary flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                <step.icon className="h-7 w-7 text-primary-foreground" />
              </div>
              <h3 className="font-display text-xl font-semibold text-foreground mb-2">
                {step.title}
              </h3>
              <p className="text-muted-foreground leading-relaxed">
                {step.description}
              </p>
              {i < steps.length - 1 && (
                <div className="hidden md:block absolute top-1/2 -right-4 w-8 h-0.5 bg-border" />
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default HowItWorks;
