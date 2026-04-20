"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { motion, AnimatePresence } from "framer-motion"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { loginToPortal } from "@/app/actions/portal-actions"
import { Shield, KeyRound, ArrowRight, Loader2 } from "lucide-react"
import Link from "next/link"
import Image from "next/image"

export default function PortalLoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [isLoading, setIsLoading] = useState(false)

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim() || !password.trim()) return

    setIsLoading(true)
    setError("")

    const result = await loginToPortal(email.trim().toLowerCase(), password.trim())

    if (result.success) {
      router.push("/portal/content")
    } else {
      setError(result.error || "Login failed")
    }
    setIsLoading(false)
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Simple Nav */}
      <nav className="border-b border-border bg-background/80 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            <Link href="/" className="relative h-12 w-12">
              <Image
                src="/images/yg-logo.png"
                alt="Yasir Gangat Logo"
                fill
                className="object-contain"
              />
            </Link>
            <Link href="/" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
              ← Back to site
            </Link>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          {/* Branding */}
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center mb-8"
          >
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary/10 mb-4">
              <Shield className="h-8 w-8 text-primary" />
            </div>
            <h1 className="text-3xl font-serif font-bold text-foreground">Client Portal</h1>
            <p className="mt-2 text-muted-foreground">
              Access your personalized recordings and coaching resources.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.3 }}
          >
            <Card className="border-border shadow-xl shadow-black/10">
              <form onSubmit={handleLogin}>
                <CardHeader className="text-center pb-4">
                  <div className="flex items-center justify-center gap-2 mb-2">
                    <KeyRound className="h-5 w-5 text-primary" />
                    <CardTitle className="text-lg">Portal Login</CardTitle>
                  </div>
                  <CardDescription>
                    Enter your email and the client access password.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="portal-email">Email Address</Label>
                    <Input
                      id="portal-email"
                      type="email"
                      placeholder="your@email.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      autoFocus
                      className={error ? "border-destructive" : ""}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="portal-password">Access Password</Label>
                    <Input
                      id="portal-password"
                      type="password"
                      placeholder="Password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      className={error ? "border-destructive" : ""}
                    />
                    {error && (
                      <p className="text-sm text-destructive mt-1">{error}</p>
                    )}
                  </div>
                  <Button type="submit" className="w-full gap-2 mt-4" disabled={isLoading}>
                    {isLoading ? (
                      <><Loader2 className="h-4 w-4 animate-spin" /> Authenticating...</>
                    ) : (
                      <>Access Portal <ArrowRight className="h-4 w-4" /></>
                    )}
                  </Button>
                </CardContent>
              </form>
            </Card>
          </motion.div>

          {/* Footer hint */}
          <div className="text-center space-y-3 mt-6">
            <p className="text-sm">
              Don't have an account yet? <Link href="/portal/signup" className="text-primary font-medium hover:underline">Sign up here</Link>
            </p>
            <p className="text-xs text-muted-foreground">
              Only clients with existing bookings can access the portal.<br />
              <Link href="/booking" className="text-primary hover:underline">Book a session</Link> to get started.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

