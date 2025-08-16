"use client";

import React from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  Calculator,
  Check,
  ChevronRight,
  FileSpreadsheet,
  LineChart,
  MessageSquare,
  Rocket,
  TableProperties,
  Wand2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";

const section = "max-w-7xl mx-auto px-4 sm:px-6 lg:px-8";

const fade = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: "easeOut" } },
};

const stagger = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.08 } },
};

const Feature = ({
  icon: Icon,
  title,
  desc,
}: {
  icon: any;
  title: string;
  desc: string;
}) => (
  <motion.div
    variants={fade}
    className="group relative rounded-2xl border bg-card p-6 hover:shadow-lg transition-all"
  >
    <div className="flex items-center gap-3">
      <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary ring-1 ring-primary/20 flex items-center justify-center group-hover:scale-105 transition-transform">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="font-semibold text-lg tracking-tight">{title}</h3>
    </div>
    <p className="mt-3 text-muted-foreground">{desc}</p>
  </motion.div>
);

const Bento = () => (
  <motion.div
    variants={stagger}
    initial="hidden"
    whileInView="show"
    viewport={{ once: true, amount: 0.2 }}
    className="grid md:grid-cols-3 gap-4"
  >
    <Card className="col-span-2 md:row-span-2 overflow-hidden">
      <CardHeader className="pb-2">
        <Badge variant="secondary" className="w-fit">
          Built for Analysis
        </Badge>
        <CardTitle className="text-2xl mt-1">
          Ask in plain English. Get spreadsheet-ready answers.
        </CardTitle>
      </CardHeader>
      <CardContent className="relative">
        <div className="rounded-xl border bg-muted/50 p-4 h-[260px] grid grid-cols-2 gap-4">
          <div className="rounded-lg border bg-background p-3 text-sm">
            <div className="text-muted-foreground flex items-center gap-2">
              <MessageSquare className="h-4 w-4" />
              What’s Q1 run-rate vs last year?
            </div>
            <div className="mt-2 h-[170px] rounded-md border bg-background grid grid-cols-12 gap-1 p-2 text-[11px] text-muted-foreground">
              {Array.from({ length: 5 }).map((_, r) =>
                Array.from({ length: 12 }).map((__, c) => (
                  <div
                    key={`${r}-${c}`}
                    className="h-6 rounded border bg-card/50 flex items-center justify-center"
                  >
                    {r === 0 ? String.fromCharCode(65 + c) : ""}
                  </div>
                ))
              )}
            </div>
          </div>
          <div className="rounded-lg border bg-background p-3 text-sm">
            <div className="text-muted-foreground">CellSheet</div>
            <div className="mt-2 space-y-2">
              <div className="rounded-md bg-primary/10 text-primary p-2">
                Pulled ranges from Revenue_2023!B:D and Revenue_2024!B:D. YoY Q1
                run-rate is <span className="font-semibold">+14.2%</span>.
              </div>
              <div className="rounded-md bg-muted p-2">
                Added formula in E2:E:
                <span className="font-mono"> =IFERROR((D2-C2)/C2,"")</span>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>

    <Card>
      <CardHeader className="pb-2">
        <Badge variant="outline" className="w-fit">
          Cross-sheet
        </Badge>
        <CardTitle className="text-xl">Join & compare ranges</CardTitle>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">
        Pull only what you need across sheets for clean VLOOKUP/INDEX-MATCH
        workflows—no full-sheet dumps, no context bloat.
      </CardContent>
    </Card>

    <Card>
      <CardHeader className="pb-2">
        <Badge variant="outline" className="w-fit">
          Formula Help
        </Badge>
        <CardTitle className="text-xl">Exact, ready to paste</CardTitle>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">
        Suggestions include precise A1 references and fill-down logic tailored
        to your structure.
      </CardContent>
    </Card>
  </motion.div>
);

const PricingCard = ({
  name,
  price,
  popular,
  features,
}: {
  name: string;
  price: string;
  popular?: boolean;
  features: string[];
}) => (
  <Card className={`relative h-full ${popular ? "border-primary shadow" : ""}`}>
    {popular && (
      <Badge
        className="absolute -top-2 left-1/2 -translate-x-1/2"
        variant="default"
      >
        Most Picked
      </Badge>
    )}
    <CardHeader>
      <CardTitle className="flex items-center justify-between w-full">
        <span>{name}</span>
        <span className="text-2xl font-bold">{price}</span>
      </CardTitle>
    </CardHeader>
    <CardContent className="space-y-4">
      <ul className="space-y-2 text-sm">
        {features.map((f) => (
          <li key={f} className="flex items-center gap-2">
            <Check className="h-4 w-4 text-primary" />
            {f}
          </li>
        ))}
      </ul>
      <Button className="w-full" variant={popular ? "default" : "secondary"}>
        Get started
      </Button>
    </CardContent>
  </Card>
);

export default function CellSheetLanding() {
  return (
    <div className="relative min-h-screen bg-gradient-to-b from-background to-muted/30">
      {/* Navbar */}
      <header className="sticky top-0 z-40 border-b backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className={`${section} flex h-16 items-center justify-between`}>
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <Wand2 className="h-4 w-4" />
            </div>
            <span className="font-bold tracking-tight">CellSheet</span>
            <Badge variant="secondary" className="ml-2">
              For Analysts
            </Badge>
          </div>
          <nav className="hidden md:flex items-center gap-6 text-sm text-muted-foreground">
            <a href="#features" className="hover:text-foreground">
              Features
            </a>
            <a href="#how" className="hover:text-foreground">
              How it works
            </a>
            <a href="#pricing" className="hover:text-foreground">
              Pricing
            </a>
            <a href="#faq" className="hover:text-foreground">
              FAQ
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <Button variant="ghost" className="hidden sm:inline-flex">
              Log in
            </Button>
            <Button className="gap-1">
              Start free <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className={`${section} relative pt-16 pb-10`}>
        <motion.div
          variants={fade}
          initial="hidden"
          animate="show"
          className="grid lg:grid-cols-2 gap-10 items-center"
        >
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs text-muted-foreground">
              <LineChart className="h-3.5 w-3.5" /> Built for analysts, finance
              teams, and consultants
            </div>
            <h1 className="mt-4 text-4xl sm:text-5xl font-bold tracking-tight leading-tight">
              Turn spreadsheets{" "}
              <span className="text-primary">into answers</span>.
            </h1>
            <p className="mt-4 text-muted-foreground max-w-xl">
              Ask questions in plain English. CellSheet pulls just the ranges it
              needs—across sheets—then returns formulas, not fluff.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button className="gap-1">
                Try the demo <ChevronRight className="h-4 w-4" />
              </Button>
              <Button variant="outline" className="gap-1">
                90-second overview <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
            <div className="mt-6 flex items-center gap-6 text-xs text-muted-foreground">
              <div className="flex items-center gap-1">
                <Rocket className="h-3.5 w-3.5" /> Answers in seconds
              </div>
              <div className="flex items-center gap-1">
                <TableProperties className="h-3.5 w-3.5" /> Cross-sheet joins
              </div>
              <div className="flex items-center gap-1">
                <Calculator className="h-3.5 w-3.5" /> Formula assistant
              </div>
            </div>
          </div>

          <div className="relative">
            <div className="rounded-2xl border bg-card shadow-2xl overflow-hidden">
              <div className="bg-muted/60 px-4 py-2 flex items-center gap-2 text-xs text-muted-foreground">
                <div className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                <div className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                <div className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                <span className="ml-auto">Analyst workflow preview</span>
              </div>
              <div className="p-4 grid md:grid-cols-2 gap-4">
                <div className="rounded-xl border bg-background h-[260px] flex items-center justify-center text-muted-foreground text-sm">
                  <FileSpreadsheet className="h-5 w-5 mr-2" />
                  Spreadsheet
                </div>
                <div className="rounded-xl border bg-background h-[260px] p-4 text-sm text-muted-foreground">
                  <p className="font-medium text-foreground">Chat</p>
                  <div className="mt-2 space-y-2">
                    <div className="rounded-lg bg-muted p-2">
                      Compare CAC this quarter vs last quarter
                    </div>
                    <div className="rounded-lg bg-primary/10 text-primary p-2">
                      Pulled CAC sheet columns B:D. Added margin calc in F with
                      <span className="font-mono"> =C2/B2 </span> and filled
                      down.
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </section>

      {/* Features */}
      <section id="features" className={`${section} py-12`}>
        <div className="text-center max-w-2xl mx-auto">
          <Badge variant="secondary">Why CellSheet</Badge>
          <h2 className="text-3xl font-bold mt-2">
            Designed for speed-to-insight
          </h2>
          <p className="text-muted-foreground mt-2">
            Stop copy-pasting between tabs. Ask, fetch the right ranges, and act
            in place.
          </p>
        </div>

        <div className="mt-8 grid md:grid-cols-3 gap-4">
          <Feature
            icon={BarChart3}
            title="Range-aware analysis"
            desc="Overview → targeted pulls → results. The model only fetches what’s needed."
          />
          <Feature
            icon={TableProperties}
            title="Cross-sheet workflows"
            desc="Join keys, lookups, and comparisons without dumping entire workbooks."
          />
          <Feature
            icon={Calculator}
            title="Formula assistant"
            desc="Exact A1 formulas with fill-down logic for per-row metrics."
          />
        </div>

        <div className="mt-10">
          <Bento />
        </div>
      </section>

      {/* How it works */}
      <section id="how" className={`${section} py-12`}>
        <div className="text-center max-w-2xl mx-auto">
          <Badge variant="secondary">How it works</Badge>
          <h2 className="text-3xl font-bold mt-2">Three steps</h2>
        </div>
        <div className="mt-8 grid md:grid-cols-3 gap-6">
          {[
            {
              icon: Wand2,
              title: "Connect or paste",
              desc: "Bring in your sheet. We build a quick manifest of headers and shapes.",
            },
            {
              icon: MessageSquare,
              title: "Ask",
              desc: "Question in plain English. The model fetches specific ranges.",
            },
            {
              icon: BarChart3,
              title: "Act",
              desc: "Insert formulas or values in place—cited ranges, no manual plumbing.",
            },
          ].map((s, i) => (
            <Card key={i} className="border-dashed">
              <CardHeader className="flex-row items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                  <s.icon className="h-5 w-5" />
                </div>
                <CardTitle>{s.title}</CardTitle>
              </CardHeader>
              <CardContent className="text-muted-foreground">
                {s.desc}
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className={`${section} py-12`}>
        <div className="text-center max-w-2xl mx-auto">
          <Badge variant="secondary">Pricing</Badge>
          <h2 className="text-3xl font-bold mt-2">Simple, predictable</h2>
          <p className="text-muted-foreground mt-2">
            Start free. Upgrade when you need cross-sheet tools and team
            features.
          </p>
        </div>
        <div className="mt-8 grid md:grid-cols-3 gap-6">
          <PricingCard
            name="Starter"
            price="$0"
            features={["1 workspace", "Basic chat", "Email support"]}
          />
          <PricingCard
            name="Pro"
            price="$19/mo"
            popular
            features={[
              "Cross-sheet tools",
              "Formula assistant",
              "Faster responses",
            ]}
          />
          <PricingCard
            name="Team"
            price="$49/mo"
            features={[
              "Multi-user workspaces",
              "Review & approvals",
              "Audit logs",
            ]}
          />
        </div>
      </section>

      {/* CTA */}
      <section className={`${section} py-16`}>
        <div className="rounded-3xl border bg-gradient-to-br from-primary/10 via-background to-background p-8 md:p-12 text-center">
          <h3 className="text-3xl font-bold">
            Spend time on insight, not plumbing
          </h3>
          <p className="mt-2 text-muted-foreground max-w-2xl mx-auto">
            Ask a question, fetch the right ranges, and insert results—without
            leaving your sheet.
          </p>
          <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
            <div className="flex gap-2">
              <Input placeholder="Work email" className="w-64" />
              <Button className="gap-1">Request access</Button>
            </div>
            <Button variant="outline" className="gap-1">
              View docs
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t">
        <div className={`${section} py-8 grid md:grid-cols-4 gap-6 text-sm`}>
          <div>
            <div className="flex items-center gap-2 mb-2">
              <div className="h-7 w-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                <Wand2 className="h-4 w-4" />
              </div>
              <span className="font-semibold">CellSheet</span>
            </div>
            <p className="text-muted-foreground">
              Chat-native spreadsheet analysis built on Univer.
            </p>
          </div>
          <div>
            <div className="font-medium">Product</div>
            <ul className="mt-2 space-y-2 text-muted-foreground">
              <li>Features</li>
              <li>Pricing</li>
              <li>Changelog</li>
            </ul>
          </div>
          <div>
            <div className="font-medium">Use cases</div>
            <ul className="mt-2 space-y-2 text-muted-foreground">
              <li>Financial analysis</li>
              <li>Revenue ops</li>
              <li>Consulting decks</li>
            </ul>
          </div>
          <div>
            <div className="font-medium">Company</div>
            <ul className="mt-2 space-y-2 text-muted-foreground">
              <li>About</li>
              <li>Careers</li>
              <li>Contact</li>
            </ul>
          </div>
        </div>
        <Separator />
        <div
          className={`${section} py-6 text-xs text-muted-foreground flex items-center justify-between`}
        >
          <span>© {new Date().getFullYear()} CellSheet, Inc.</span>
          <div className="flex items-center gap-4">
            <span>Privacy</span>
            <span>Terms</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
