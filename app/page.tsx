"use client"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { motion } from "framer-motion"
import { ArrowRight, ShoppingCart, User, Instagram, Facebook } from "lucide-react"
import Link from "next/link"
import Image from "next/image"

const fadeInUp = {
  initial: { opacity: 0, y: 20 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true },
  transition: { duration: 0.6, ease: "easeOut" },
}

const PRODUCTS = [
  {
    name: "Imperium Ashwagandha",
    desc: "Stress Relief • High Potency",
    price: "$36.00",
    image: "/images/ashwaganda-imperium.PNG",
  },
  {
    name: "Hulk Energy Pre-Workout",
    desc: "Explosive Energy • Focus",
    price: "$42.00",
    image: "/images/hulk-energy-imperium.PNG",
  },
  {
    name: "Soma Root Extract",
    desc: "Adaptogenic • Vitality",
    price: "$48.00",
    image: "/images/rooted-earth-soma.PNG",
  },
  {
    name: "Wildcrafted Sea Moss Gel",
    desc: "Mineral Rich • Organic",
    price: "$32.00",
    image: "/images/seamoss-gel.PNG",
  },
  {
    name: "Spirulina Matcha Blend",
    desc: "Detoxify • Antioxidant Rich",
    price: "$28.00",
    image: "/images/spirulina-powder-matcha-barley.PNG",
  }
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary selection:text-primary-foreground font-sans">
      {/* Sticky Header with Backdrop Blur */}
      <nav className="fixed top-0 left-0 right-0 z-50 border-b border-border/50 bg-background/70 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            {/* Branding with tracking */}
            <Link href="/" className="flex items-center">
              <span className="font-serif text-xl sm:text-2xl tracking-[0.2em] font-medium uppercase text-foreground">
                Imperium <span className="text-primary/80">Wellness</span>
              </span>
            </Link>

            <div className="hidden md:flex items-center gap-8">
              <Link href="#store" className="text-sm font-medium hover:text-primary/80 transition-colors tracking-wide text-muted-foreground hover:text-foreground">
                Store
              </Link>
              <Link href="#about" className="text-sm font-medium hover:text-primary/80 transition-colors tracking-wide text-muted-foreground hover:text-foreground">
                Our Story
              </Link>
            </div>

            <div className="flex items-center gap-5">
              <Link href="/login" className="text-foreground hover:text-primary/80 transition-colors">
                <User className="h-5 w-5" />
              </Link>
              <Link href="/cart" className="text-foreground hover:text-primary/80 transition-colors relative">
                <ShoppingCart className="h-5 w-5" />
                <span className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] text-primary-foreground font-bold">
                  0
                </span>
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Edge-to-Edge Hero Section */}
      <section className="relative h-screen w-full overflow-hidden">
        <div className="absolute inset-0 z-0">
          <Image
            src="/images/hero_lifestyle.png"
            alt="Premium Wellness Space"
            fill
            className="object-cover object-center"
            priority
          />
          {/* Subtle gradient overlay to ensure text readability */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/60" />
        </div>

        <div className="relative z-10 flex h-full items-center justify-center text-center px-4">
          <motion.div {...fadeInUp} className="max-w-3xl">
            <h1 className="font-serif text-4xl font-bold leading-tight sm:text-6xl md:text-7xl text-white tracking-widest uppercase">
              Command Your <br />
              <span className="text-primary/90 italic tracking-normal">Vitality.</span>
            </h1>
            <p className="mt-8 text-lg sm:text-xl text-white/80 leading-relaxed font-light tracking-wide">
              Elevate your physical and mental foundation with our premium wellness collections.
            </p>
            <div className="mt-10 flex flex-col sm:flex-row gap-6 justify-center">
              <Button asChild size="lg" className="rounded-none bg-white text-black hover:bg-white/90 text-sm h-14 px-10 tracking-[0.15em] uppercase font-semibold transition-transform hover:scale-105">
                <Link href="#store">
                  Shop Collection
                </Link>
              </Button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Editorial Product Gallery */}
      <section id="store" className="py-32 px-4 bg-background">
        <div className="mx-auto max-w-7xl">
          <motion.div {...fadeInUp} className="mb-20 flex flex-col md:flex-row justify-between items-end border-b border-border/40 pb-6">
            <div>
              <h2 className="font-serif text-3xl sm:text-4xl tracking-wider uppercase text-foreground">The Essentials</h2>
              <p className="mt-4 text-sm text-muted-foreground font-light tracking-wide">Uncompromising quality for your routine.</p>
            </div>
            <Link href="/products" className="hidden md:flex items-center text-sm font-medium hover:text-primary transition-colors tracking-widest uppercase mt-6 md:mt-0">
              View All <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </motion.div>

          {/* Product Grid - Editorial Style */}
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-y-16 gap-x-8">
            {PRODUCTS.map((prod, idx) => (
              <motion.div key={idx} {...fadeInUp} transition={{ delay: 0.1 * (idx + 1) }} className="group">
                <div className="relative aspect-[4/5] overflow-hidden bg-muted/20 mb-6">
                  <Image
                    src={prod.image}
                    alt={prod.name}
                    fill
                    className="object-cover object-center transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors duration-500" />
                  <div className="absolute bottom-4 right-4 translate-y-4 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300">
                    <Button size="icon" className="rounded-full bg-white text-black hover:bg-gray-200 shadow-xl h-12 w-12">
                      <ShoppingCart className="h-5 w-5" />
                    </Button>
                  </div>
                </div>
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="text-lg font-serif tracking-wide uppercase text-foreground group-hover:text-primary/70 transition-colors">{prod.name}</h3>
                    <p className="text-sm text-muted-foreground font-light mt-1">{prod.desc}</p>
                  </div>
                  <span className="text-lg tracking-wide text-foreground">{prod.price}</span>
                </div>
              </motion.div>
            ))}
          </div>
          
          <div className="mt-16 text-center md:hidden">
            <Button variant="outline" className="rounded-none tracking-widest uppercase text-xs px-8">
              View All Products
            </Button>
          </div>
        </div>
      </section>

      {/* Brand Ethos Section */}
      <section id="about" className="py-32 bg-card/10 px-4 border-t border-b border-border/30">
        <div className="mx-auto max-w-4xl text-center">
          <motion.div {...fadeInUp} className="space-y-8">
            <h2 className="font-serif text-3xl font-light tracking-widest uppercase sm:text-4xl text-foreground">The Standard</h2>
            <div className="w-12 h-[1px] bg-primary/50 mx-auto"></div>
            <p className="text-xl sm:text-2xl text-muted-foreground leading-relaxed font-light max-w-2xl mx-auto">
              Our formulation represents the pinnacle of sports science. Every compound, every fiber, curated specifically to catalyze <span className="text-foreground font-medium">unrestricted performance</span> and enduring wellness.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-16 bg-background px-4">
        <div className="mx-auto max-w-7xl flex flex-col md:flex-row justify-between items-center gap-10">
          <div className="text-center md:text-left">
            <div className="font-serif text-xl tracking-[0.2em] uppercase text-foreground">Imperium <span className="text-muted-foreground">Wellness</span></div>
            <p className="text-xs text-muted-foreground mt-4 tracking-wider uppercase font-light">© {new Date().getFullYear()} Imperium Corporation. All rights reserved.</p>
          </div>
          <div className="flex gap-8 items-center">
            <Link href="https://www.instagram.com/imperium.seamoss/" className="group p-2 rounded-full border border-border/40 hover:border-foreground transition-colors">
              <Instagram className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors" />
              <span className="sr-only">Instagram</span>
            </Link>
            <Link href="https://facebook.com" className="group p-2 rounded-full border border-border/40 hover:border-foreground transition-colors">
              <Facebook className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors" />
              <span className="sr-only">Facebook</span>
            </Link>
            <Link href="https://tiktok.com" className="group p-2 rounded-full border border-border/40 hover:border-foreground transition-colors">
              {/* Custom SVG for TikTok since it might not be in the Lucide icon set */}
              <svg 
                className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors" 
                viewBox="0 0 24 24" 
                fill="currentColor" 
                xmlns="http://www.w3.org/2000/svg"
              >
                <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.95v7.4c-.01 1.96-.81 3.84-2.25 5.2-1.39 1.34-3.32 2.1-5.26 2.15-1.99.04-4-.56-5.5-1.89-1.48-1.32-2.39-3.23-2.52-5.2-.14-1.95.53-3.95 1.83-5.41 1.3-1.46 3.19-2.31 5.17-2.38v4.06c-1.12.03-2.22.56-2.9 1.43-.69.86-1 2-1 3.1 0 1.12.44 2.21 1.25 2.97.81.76 1.93 1.19 3.06 1.19 1.49 0 2.87-.84 3.53-2.19.4-.82.61-1.74.6-2.67V0h3.81v.02z"/>
              </svg>
              <span className="sr-only">TikTok</span>
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
