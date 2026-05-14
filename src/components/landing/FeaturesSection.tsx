import { Target, Zap, AlignLeft, ShieldCheck, Lock, FileText } from "lucide-react";

const features = [
  {
    icon: Target,
    title: "High Accuracy",
    description: "Trained on millions of academic texts for unmatched precision.",
  },
  {
    icon: Zap,
    title: "Instant Results",
    description: "Analysis in under 90 seconds, even for lengthy documents.",
  },
  {
    icon: AlignLeft,
    title: "Sentence-Level Detail",
    description: "See exactly which parts are flagged as AI-generated.",
  },
  {
    icon: ShieldCheck,
    title: "Authenticity Certificate",
    description: "Downloadable proof of originality for your submission.",
  },
  {
    icon: Lock,
    title: "Privacy First",
    description: "Documents are encrypted and deleted after analysis.",
  },
  {
    icon: FileText,
    title: "All Major Formats",
    description: "Supports .docx and .doc files out of the box.",
  },
];

const FeaturesSection = () => {
  return (
    <section id="features" className="py-24">
      <div className="container mx-auto px-4">
        <div className="text-center mb-16">
          <h2 className="font-display text-3xl md:text-4xl font-bold text-foreground mb-4">
            Built for Academic Excellence
          </h2>
          <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
            Everything you need to submit with confidence
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl mx-auto">
          {features.map((feature) => (
            <div
              key={feature.title}
              className="bg-card rounded-2xl p-7 border border-border hover:border-primary/20 hover:shadow-lg transition-all duration-300 group"
            >
              <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center mb-5 group-hover:bg-gradient-primary group-hover:text-primary-foreground transition-all">
                <feature.icon className="h-6 w-6 text-primary group-hover:text-primary-foreground" />
              </div>
              <h3 className="font-display text-lg font-semibold text-foreground mb-2">
                {feature.title}
              </h3>
              <p className="text-muted-foreground text-sm leading-relaxed">
                {feature.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default FeaturesSection;
