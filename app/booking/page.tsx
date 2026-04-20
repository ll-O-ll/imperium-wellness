"use client"

import { Suspense, useState, useEffect } from "react"
import { useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { ArrowLeft, Check, Loader2, MapPin, Video, X } from "lucide-react"
import Link from "next/link"
import { motion, AnimatePresence } from "framer-motion"
import { loadStripe } from "@stripe/stripe-js"
import { Elements } from "@stripe/react-stripe-js"
import CheckoutForm from "@/components/CheckoutForm"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Calendar } from "@/components/ui/calendar"
import { getAvailableSlots, type TimeSlot, type BusySlot } from "@/lib/availability"
import { format } from "date-fns"
import { formatInTimeZone } from "date-fns-tz"
import { handleBookingSubmit } from "@/app/actions/booking-actions"
import { checkAvailability } from "@/app/actions/calendar-actions"

const TIMEZONE = "America/New_York"

const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!)

const TOTAL_STEPS = 6

function BookingContent() {
    const searchParams = useSearchParams()
    const initialType = searchParams.get("type") === "pack"
        ? "pack"
        : searchParams.get("type") === "warrior"
            ? "warrior"
            : "single"

    // Step 1: Session Preferences (location)
    const [sessionLocation, setSessionLocation] = useState("remote")
    const [requiresTravel, setRequiresTravel] = useState(false)
    const [address, setAddress] = useState("")

    // Step 2: Session Type
    const [sessionType, setSessionType] = useState("workout")

    // Step 3: User Details
    const [firstName, setFirstName] = useState("")
    const [lastName, setLastName] = useState("")
    const [email, setEmail] = useState("")
    const [phone, setPhone] = useState("")
    const [notes, setNotes] = useState("")
    const [detailsError, setDetailsError] = useState("")

    // Step 4: Package
    const [selectedService, setSelectedService] = useState(initialType)

    // Step 5: Schedule — supports multiple slots
    const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined)
    const [selectedSlots, setSelectedSlots] = useState<TimeSlot[]>([]) // confirmed slots
    const [availableSlots, setAvailableSlots] = useState<TimeSlot[]>([])
    const [isLoadingSlots, setIsLoadingSlots] = useState(false)

    // Step 6: Payment
    const [receiptType, setReceiptType] = useState("none")
    const [clientSecret, setClientSecret] = useState("")
    const [activePaymentTab, setActivePaymentTab] = useState("etransfer")

    // Navigation
    const [step, setStep] = useState(1)
    const [isLoading, setIsLoading] = useState(false)

    // How many sessions this package needs
    const sessionCount = selectedService === "warrior" ? 6 : selectedService === "pack" ? 4 : 1

    // Which slot index are we currently scheduling (0-indexed)
    const currentSessionIndex = selectedSlots.length

    // All sessions scheduled?
    const allSessionsScheduled = selectedSlots.length === sessionCount

    useEffect(() => {
        setSelectedService(initialType)
    }, [initialType])

    // Recalculate available slots when date changes
    useEffect(() => {
        if (selectedDate) {
            setIsLoadingSlots(true)
            checkAvailability(selectedDate.toISOString()).then(({ busySlots, rules }) => {
                const slots = getAvailableSlots(selectedDate, busySlots, rules)
                setAvailableSlots(slots)
                setIsLoadingSlots(false)
            }).catch((err) => {
                console.error("Failed to check availability", err)
                const slots = getAvailableSlots(selectedDate, [], [])
                setAvailableSlots(slots)
                setIsLoadingSlots(false)
            })
        }
    }, [selectedDate])

    // Helper: build booking data object from current form state
    const buildBookingData = (paymentMethod: string) => ({
        firstName,
        lastName,
        email,
        phone,
        notes,
        receiptType,
        sessionType,
        serviceType: selectedService,
        sessionLocation,
        requiresTravel,
        address,
        paymentMethod,
        slots: selectedSlots.map(s => ({
            startTime: s.startTime.toISOString(),
            endTime: s.endTime.toISOString(),
        })),
    })

    // Stash booking data in sessionStorage (for Stripe 3DS redirect case)
    const stashBookingData = () => {
        try {
            sessionStorage.setItem("pending_booking", JSON.stringify(buildBookingData("credit_card")))
        } catch (err) {
            console.error("Failed to stash booking data:", err)
        }
    }

    // Stripe redirect handler — submit stashed booking data after 3DS redirect
    useEffect(() => {
        const secret = new URLSearchParams(window.location.search).get("payment_intent_client_secret")
        if (secret) {
            stripePromise.then(async stripe => {
                if (!stripe) return
                const { paymentIntent } = await stripe.retrievePaymentIntent(secret)
                if (paymentIntent?.status === "succeeded") {
                    // Check if we have stashed booking data to submit
                    const stashed = sessionStorage.getItem("pending_booking")
                    if (stashed) {
                        sessionStorage.removeItem("pending_booking")
                        try {
                            await handleBookingSubmit(JSON.parse(stashed))
                        } catch (err) {
                            console.error("Failed to submit stashed booking after redirect:", err)
                        }
                    }
                    setStep(7)
                }
            })
        }
    }, [])

    // Package pricing
    const getPackagePrice = () => {
        if (selectedService === "pack") return 440
        if (selectedService === "warrior") return 600
        return 125
    }

    // Create PaymentIntent when entering payment step
    useEffect(() => {
        if (step === 6) {
            fetch("/api/create-payment-intent", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ amount: getPackagePrice(), currency: "cad" }),
            })
                .then(res => res.json())
                .then(data => setClientSecret(data.clientSecret))
        }
    }, [step, selectedService])

    const handleDetailsNext = () => {
        if (!firstName || !lastName || !email || !phone) {
            setDetailsError("Please fill in all required fields.")
            return
        }
        if (!/\S+@\S+\.\S+/.test(email)) {
            setDetailsError("Please enter a valid email address.")
            return
        }
        setDetailsError("")
        setStep(4)
    }

    // Add a slot to the confirmed list
    const confirmSlot = (slot: TimeSlot) => {
        setSelectedSlots(prev => [...prev, slot])
        setSelectedDate(undefined)
        setAvailableSlots([])
    }

    // Remove a confirmed slot by index
    const removeSlot = (index: number) => {
        setSelectedSlots(prev => prev.filter((_, i) => i !== index))
    }

    // Check if a slot time overlaps with any confirmed slot
    const isSlotConflict = (slot: TimeSlot) =>
        selectedSlots.some(s => s.startTime.getTime() === slot.startTime.getTime())

    const handleCompleteBooking = async () => {
        if (selectedSlots.length !== sessionCount) return
        setIsLoading(true)
        try {
            await handleBookingSubmit({
                firstName,
                lastName,
                email,
                phone,
                notes,
                receiptType,
                sessionType,
                serviceType: selectedService,
                sessionLocation,
                requiresTravel,
                address,
                paymentMethod: activePaymentTab === "card" ? "credit_card" : "e_transfer",
                slots: selectedSlots.map(s => ({
                    startTime: s.startTime.toISOString(),
                    endTime: s.endTime.toISOString(),
                })),
            })
        } catch (err) {
            console.error("Booking submission error:", err)
        } finally {
            setIsLoading(false)
            setStep(7)
        }
    }

    const getProgress = () => (step / TOTAL_STEPS) * 100

    const disabledDays = (date: Date) => {
        const today = new Date()
        today.setHours(0, 0, 0, 0)
        return date < today
    }

    return (
        <div className="min-h-screen bg-background p-4 sm:py-12">
            <div className="max-w-3xl mx-auto">
                <Button asChild variant="ghost" className="mb-8 pl-0 hover:bg-transparent hover:text-primary">
                    <Link href="/">
                        <ArrowLeft className="mr-2 h-4 w-4" />
                        Back to Home
                    </Link>
                </Button>

                <div className="mb-8">
                    <h1 className="text-3xl font-serif font-bold text-foreground">Complete Your Booking</h1>
                    {step <= TOTAL_STEPS && (
                        <>
                            <p className="text-muted-foreground mt-2">Step {step} of {TOTAL_STEPS}</p>
                            <div className="h-1 w-full bg-muted mt-4 rounded-full overflow-hidden">
                                <div className="h-full bg-primary transition-all duration-300 ease-out" style={{ width: `${getProgress()}%` }} />
                            </div>
                        </>
                    )}
                </div>

                <div className="grid gap-6">
                    <AnimatePresence mode="wait">

                        {/* ── STEP 1: Session Preferences ── */}
                        {step === 1 && (
                            <motion.div key="step1" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                                <Card>
                                    <CardHeader>
                                        <CardTitle>Session Preferences</CardTitle>
                                        <CardDescription>Where would you like to hold your session?</CardDescription>
                                    </CardHeader>
                                    <CardContent className="space-y-4">
                                        <RadioGroup value={sessionLocation} onValueChange={val => { setSessionLocation(val); setRequiresTravel(false); setAddress("") }} className="grid grid-cols-2 gap-3">
                                            <div className={`flex items-center gap-3 border p-4 rounded-lg cursor-pointer transition-colors ${sessionLocation === "remote" ? "border-primary bg-primary/5" : "border-border"}`}>
                                                <RadioGroupItem value="remote" id="remote" />
                                                <label htmlFor="remote" className="flex items-center gap-2 cursor-pointer font-semibold text-sm">
                                                    <Video className="h-4 w-4" /> Remote / Online
                                                </label>
                                            </div>
                                            <div className={`flex items-center gap-3 border p-4 rounded-lg cursor-pointer transition-colors ${sessionLocation === "onsite" ? "border-primary bg-primary/5" : "border-border"}`}>
                                                <RadioGroupItem value="onsite" id="onsite" />
                                                <label htmlFor="onsite" className="flex items-center gap-2 cursor-pointer font-semibold text-sm">
                                                    <MapPin className="h-4 w-4" /> In-Person
                                                </label>
                                            </div>
                                        </RadioGroup>

                                        {sessionLocation === "onsite" && (
                                            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="space-y-3 border border-dashed border-border rounded-lg p-4">
                                                <p className="text-sm font-medium">Do you need Yasir to come to you?</p>
                                                <RadioGroup value={requiresTravel ? "yes" : "no"} onValueChange={val => setRequiresTravel(val === "yes")} className="flex gap-4">
                                                    <div className={`flex items-center gap-2 border px-4 py-2 rounded-lg cursor-pointer transition-colors ${!requiresTravel ? "border-primary bg-primary/5" : "border-border"}`}>
                                                        <RadioGroupItem value="no" id="notravel" />
                                                        <label htmlFor="notravel" className="cursor-pointer text-sm font-medium">No, I'll come to Yasir</label>
                                                    </div>
                                                    <div className={`flex items-center gap-2 border px-4 py-2 rounded-lg cursor-pointer transition-colors ${requiresTravel ? "border-primary bg-primary/5" : "border-border"}`}>
                                                        <RadioGroupItem value="yes" id="yestravel" />
                                                        <label htmlFor="yestravel" className="cursor-pointer text-sm font-medium">Yes, visit my location</label>
                                                    </div>
                                                </RadioGroup>

                                                {requiresTravel && (
                                                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-1.5">
                                                        <Label htmlFor="address">Your Address <span className="text-destructive">*</span></Label>
                                                        <Input id="address" value={address} onChange={e => setAddress(e.target.value)} placeholder="123 Main St, Toronto, ON" />
                                                        <p className="text-xs text-muted-foreground">Yasir will confirm availability based on travel time (&lt;30 min).</p>
                                                    </motion.div>
                                                )}
                                            </motion.div>
                                        )}
                                    </CardContent>
                                    <CardFooter>
                                        <Button
                                            onClick={() => setStep(2)}
                                            disabled={sessionLocation === "onsite" && requiresTravel && !address}
                                            className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
                                        >
                                            Continue
                                        </Button>
                                    </CardFooter>
                                </Card>
                            </motion.div>
                        )}

                        {/* ── STEP 2: Session Type ── */}
                        {step === 2 && (
                            <motion.div key="step2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                                <Card>
                                    <CardHeader>
                                        <CardTitle>Session Type</CardTitle>
                                        <CardDescription>What kind of session are you looking for?</CardDescription>
                                    </CardHeader>
                                    <CardContent>
                                        <RadioGroup defaultValue={sessionType} onValueChange={val => setSessionType(val)} className="grid gap-4">
                                            {[
                                                { value: "workout", label: "Workout", desc: "Strength, mobility & corrective training." },
                                                { value: "therapy", label: "Therapy", desc: "Manual therapy & rehabilitation." },
                                                { value: "combo", label: "Workout / Therapy", desc: "A blend of training and hands-on care." },
                                            ].map(opt => (
                                                <div key={opt.value} className={`flex items-start space-x-4 border p-4 rounded-lg cursor-pointer transition-colors ${sessionType === opt.value ? "border-primary bg-primary/5" : "border-border"}`}>
                                                    <RadioGroupItem value={opt.value} id={opt.value} className="mt-1" />
                                                    <div className="flex-1">
                                                        <Label htmlFor={opt.value} className="font-semibold cursor-pointer">{opt.label}</Label>
                                                        <p className="text-sm text-muted-foreground mt-0.5">{opt.desc}</p>
                                                    </div>
                                                </div>
                                            ))}
                                        </RadioGroup>
                                    </CardContent>
                                    <CardFooter className="flex justify-between gap-4">
                                        <Button variant="outline" onClick={() => setStep(1)}>Back</Button>
                                        <Button onClick={() => setStep(3)} className="flex-1 bg-primary text-primary-foreground hover:bg-primary/90">Continue</Button>
                                    </CardFooter>
                                </Card>
                            </motion.div>
                        )}

                        {/* ── STEP 3: Your Details ── */}
                        {step === 3 && (
                            <motion.div key="step3" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                                <Card>
                                    <CardHeader>
                                        <CardTitle>Your Details</CardTitle>
                                        <CardDescription>We'll use this to send your calendar invite and confirmation.</CardDescription>
                                    </CardHeader>
                                    <CardContent className="space-y-4">
                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="space-y-1.5">
                                                <Label htmlFor="firstName">First Name <span className="text-destructive">*</span></Label>
                                                <Input id="firstName" value={firstName} onChange={e => setFirstName(e.target.value)} placeholder="Jane" />
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label htmlFor="lastName">Last Name <span className="text-destructive">*</span></Label>
                                                <Input id="lastName" value={lastName} onChange={e => setLastName(e.target.value)} placeholder="Doe" />
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div className="space-y-1.5">
                                                <Label htmlFor="email">Email <span className="text-destructive">*</span></Label>
                                                <Input id="email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="jane@example.com" />
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label htmlFor="phone">Phone <span className="text-destructive">*</span></Label>
                                                <Input id="phone" type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="+1 (416) 000-0000" />
                                            </div>
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label htmlFor="notes">Additional Notes</Label>
                                            <Textarea id="notes" value={notes} onChange={e => setNotes(e.target.value)} placeholder="Any injuries, goals, or preferences we should know about..." className="min-h-[80px]" />
                                        </div>
                                        {detailsError && <p className="text-sm text-destructive">{detailsError}</p>}
                                    </CardContent>
                                    <CardFooter className="flex justify-between gap-4">
                                        <Button variant="outline" onClick={() => setStep(2)}>Back</Button>
                                        <Button onClick={handleDetailsNext} className="flex-1 bg-primary text-primary-foreground hover:bg-primary/90">Continue</Button>
                                    </CardFooter>
                                </Card>
                            </motion.div>
                        )}

                        {/* ── STEP 4: Package ── */}
                        {step === 4 && (
                            <motion.div key="step4" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                                <Card>
                                    <CardHeader>
                                        <CardTitle>Select Package</CardTitle>
                                        <CardDescription>
                                            {requiresTravel
                                                ? "For sessions at your location, a single session is available."
                                                : "Choose the package that suits your goals."}
                                        </CardDescription>
                                    </CardHeader>
                                    <CardContent>
                                        <RadioGroup value={selectedService} onValueChange={val => { setSelectedService(val); setSelectedSlots([]) }} className="grid gap-4">
                                            {/* Single Session — always available */}
                                            <div className={`flex items-start space-x-4 border p-4 rounded-lg cursor-pointer transition-colors ${selectedService === "single" ? "border-primary bg-primary/5" : "border-border"}`}>
                                                <RadioGroupItem value="single" id="single" className="mt-1" />
                                                <div className="flex-1">
                                                    <Label htmlFor="single" className="text-base font-semibold cursor-pointer">Single Session</Label>
                                                    <p className="text-sm text-muted-foreground mt-1">Movement assessment & corrective exercises.</p>
                                                </div>
                                                <div className="text-right font-bold">$125</div>
                                            </div>

                                            {/* Pack options — only when no travel required */}
                                            {!requiresTravel && (
                                                <>
                                                    <div className={`flex items-start space-x-4 border p-4 rounded-lg cursor-pointer transition-colors ${selectedService === "pack" ? "border-primary bg-primary/5" : "border-border"}`}>
                                                        <RadioGroupItem value="pack" id="pack" className="mt-1" />
                                                        <div className="flex-1">
                                                            <Label htmlFor="pack" className="text-base font-semibold cursor-pointer">Transformation Pack</Label>
                                                            <p className="text-sm text-muted-foreground mt-1">4 Sessions — $110/session. Deep dive & progressive programming.</p>
                                                            <span className="inline-block mt-2 text-xs bg-emerald-500/10 text-emerald-500 px-2 py-0.5 rounded">Save $60 vs individual</span>
                                                        </div>
                                                        <div className="text-right">
                                                            <div className="font-bold">$440</div>
                                                            <div className="text-xs text-muted-foreground line-through">$500</div>
                                                        </div>
                                                    </div>
                                                    <div className={`flex items-start space-x-4 border p-4 rounded-lg cursor-pointer transition-colors ${selectedService === "warrior" ? "border-primary bg-primary/5" : "border-border"}`}>
                                                        <RadioGroupItem value="warrior" id="warrior" className="mt-1" />
                                                        <div className="flex-1">
                                                            <Label htmlFor="warrior" className="text-base font-semibold cursor-pointer">Warrior Package</Label>
                                                            <p className="text-sm text-muted-foreground mt-1">6 Sessions — $100/session. Maximum commitment & results.</p>
                                                            <span className="inline-block mt-2 text-xs bg-emerald-500/10 text-emerald-500 px-2 py-0.5 rounded">Best value — Save $150</span>
                                                        </div>
                                                        <div className="text-right">
                                                            <div className="font-bold">$600</div>
                                                            <div className="text-xs text-muted-foreground line-through">$750</div>
                                                        </div>
                                                    </div>
                                                </>
                                            )}
                                        </RadioGroup>
                                    </CardContent>
                                    <CardFooter className="flex justify-between gap-4">
                                        <Button variant="outline" onClick={() => setStep(3)}>Back</Button>
                                        <Button onClick={() => setStep(5)} className="flex-1 bg-primary text-primary-foreground hover:bg-primary/90">Continue to Schedule</Button>
                                    </CardFooter>
                                </Card>
                            </motion.div>
                        )}

                        {/* ── STEP 5: Schedule ── */}
                        {step === 5 && (
                            <motion.div key="step5" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                                <Card>
                                    <CardHeader>
                                        <CardTitle>
                                            {sessionCount === 1
                                                ? "Schedule Session"
                                                : allSessionsScheduled
                                                    ? "All Sessions Scheduled ✓"
                                                    : `Schedule Session ${currentSessionIndex + 1} of ${sessionCount}`}
                                        </CardTitle>
                                        <CardDescription>
                                            {sessionCount === 1
                                                ? "Pick a date and available time slot (Eastern Time)."
                                                : allSessionsScheduled
                                                    ? "Review your sessions below, or remove one to reschedule it."
                                                    : `Pick a date and time for session ${currentSessionIndex + 1}. You can schedule the remaining sessions on separate days.`}
                                        </CardDescription>
                                    </CardHeader>
                                    <CardContent className="space-y-6">

                                        {/* Progress pills for multi-session */}
                                        {sessionCount > 1 && (
                                            <div className="flex flex-wrap gap-2">
                                                {Array.from({ length: sessionCount }).map((_, i) => (
                                                    <span
                                                        key={i}
                                                        className={`text-xs font-medium px-3 py-1 rounded-full border ${i < selectedSlots.length
                                                            ? "bg-primary text-primary-foreground border-primary"
                                                            : i === currentSessionIndex
                                                                ? "border-primary text-primary"
                                                                : "border-border text-muted-foreground"
                                                            }`}
                                                    >
                                                        Session {i + 1}
                                                    </span>
                                                ))}
                                            </div>
                                        )}

                                        {/* Confirmed slots list */}
                                        {selectedSlots.length > 0 && (
                                            <div className="space-y-2">
                                                {selectedSlots.map((slot, i) => (
                                                    <div key={i} className="flex items-center justify-between bg-primary/5 border border-primary/20 rounded-lg px-4 py-3">
                                                        <div>
                                                            <span className="text-xs text-primary font-semibold uppercase tracking-wide mr-2">Session {i + 1}</span>
                                                            <span className="text-sm font-medium">{formatInTimeZone(slot.startTime, TIMEZONE, "EEEE, MMMM d 'at' h:mm a")} ET</span>
                                                        </div>
                                                        <button
                                                            onClick={() => removeSlot(i)}
                                                            className="text-muted-foreground hover:text-destructive transition-colors ml-2"
                                                            aria-label="Remove session"
                                                        >
                                                            <X className="h-4 w-4" />
                                                        </button>
                                                    </div>
                                                ))}
                                            </div>
                                        )}

                                        {/* Calendar + slot picker — shown until all sessions are scheduled */}
                                        {!allSessionsScheduled && (
                                            <>
                                                <div className="flex justify-center">
                                                    <Calendar mode="single" selected={selectedDate} onSelect={setSelectedDate} disabled={disabledDays} initialFocus />
                                                </div>

                                                {selectedDate && (
                                                    <div>
                                                        <p className="text-sm font-semibold mb-3 text-foreground">
                                                            Available slots for {format(selectedDate, "EEEE, MMMM d")}
                                                        </p>
                                                        {isLoadingSlots ? (
                                                            <div className="py-8 flex justify-center items-center">
                                                                <Loader2 className="h-6 w-6 animate-spin text-primary" />
                                                            </div>
                                                        ) : availableSlots.length === 0 ? (
                                                            <p className="text-sm text-muted-foreground text-center py-4 border rounded-lg">
                                                                No available slots for this day. Please try another date.
                                                            </p>
                                                        ) : (
                                                            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                                                                {availableSlots.map((slot, i) => {
                                                                    const conflict = isSlotConflict(slot)
                                                                    return (
                                                                        <button
                                                                            key={i}
                                                                            onClick={() => !conflict && confirmSlot(slot)}
                                                                            disabled={conflict}
                                                                            className={`py-2 px-3 rounded-md text-sm font-medium border transition-colors ${conflict
                                                                                ? "border-border text-muted-foreground opacity-40 cursor-not-allowed"
                                                                                : "border-border hover:border-primary hover:bg-primary/5 text-foreground"
                                                                                }`}
                                                                        >
                                                                            {slot.formattedTime}
                                                                        </button>
                                                                    )
                                                                })}
                                                            </div>
                                                        )}
                                                    </div>
                                                )}

                                                {!selectedDate && (
                                                    <p className="text-sm text-muted-foreground text-center">← Select a date to see available times</p>
                                                )}
                                            </>
                                        )}
                                    </CardContent>
                                    <CardFooter className="flex justify-between gap-4">
                                        <Button variant="outline" onClick={() => setStep(4)}>Back</Button>
                                        <Button
                                            onClick={() => setStep(6)}
                                            disabled={!allSessionsScheduled}
                                            className="flex-1 bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                                        >
                                            Continue to Payment
                                        </Button>
                                    </CardFooter>
                                </Card>
                            </motion.div>
                        )}

                        {/* ── STEP 6: Payment + Receipt ── */}
                        {step === 6 && (
                            <motion.div key="step6" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                                <Card>
                                    <CardHeader>
                                        <CardTitle>Payment & Confirmation</CardTitle>
                                        <CardDescription>Secure your spot.</CardDescription>
                                    </CardHeader>
                                    <CardContent className="space-y-6">
                                        {/* Booking summary */}
                                        <div className="bg-muted p-4 rounded-lg space-y-3">
                                            <div className="flex justify-between items-start">
                                                <div>
                                                    <div className="font-semibold">
                                                        {selectedService === "pack" ? "Transformation Pack (4 Sessions)"
                                                            : selectedService === "warrior" ? "Warrior Package (6 Sessions)"
                                                                : "Single Session"}
                                                    </div>
                                                    {selectedSlots.length > 1 ? (
                                                        <div className="mt-2 space-y-1">
                                                            {selectedSlots.map((slot, i) => (
                                                                <div key={i} className="text-sm text-muted-foreground">
                                                                    <span className="font-medium text-foreground">Session {i + 1}:</span>{" "}
                                                                    {formatInTimeZone(slot.startTime, TIMEZONE, "EEE, MMM d 'at' h:mm a")} ET
                                                                </div>
                                                            ))}
                                                        </div>
                                                    ) : selectedSlots[0] ? (
                                                        <div className="text-sm text-muted-foreground mt-1">
                                                            {formatInTimeZone(selectedSlots[0].startTime, TIMEZONE, "EEEE, MMMM d 'at' h:mm a")} ET
                                                        </div>
                                                    ) : null}
                                                </div>
                                                <div className="font-bold text-xl">${getPackagePrice()}</div>
                                            </div>
                                        </div>

                                        {/* Receipt type */}
                                        <div className="space-y-2">
                                            <Label className="text-sm font-medium">Do you need an insurance/training receipt?</Label>
                                            <RadioGroup value={receiptType} onValueChange={setReceiptType} className="flex gap-3">
                                                <div className={`flex items-center gap-2 border px-4 py-3 rounded-lg cursor-pointer transition-colors flex-1 ${receiptType === "none" ? "border-primary bg-primary/5" : "border-border"}`}>
                                                    <RadioGroupItem value="none" id="receipt-no" />
                                                    <label htmlFor="receipt-no" className="text-sm cursor-pointer font-medium">No Receipt Needed</label>
                                                </div>
                                                <div className={`flex items-center gap-2 border px-4 py-3 rounded-lg cursor-pointer transition-colors flex-1 ${receiptType === "yes" ? "border-primary bg-primary/5" : "border-border"}`}>
                                                    <RadioGroupItem value="yes" id="receipt-yes" />
                                                    <label htmlFor="receipt-yes" className="text-sm cursor-pointer font-medium">Yes, I need a receipt</label>
                                                </div>
                                            </RadioGroup>
                                        </div>

                                        {/* Payment recommendation */}
                                        <div className="flex items-start gap-3 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 p-4 rounded-lg text-sm">
                                            <span className="text-blue-500 text-lg leading-none mt-0.5">ℹ</span>
                                            <div className="text-blue-800 dark:text-blue-200">
                                                <p className="font-medium mb-1">Payment Recommendation</p>
                                                <ul className="space-y-0.5 text-blue-700 dark:text-blue-300">
                                                    <li>🇨🇦 <strong>In Canada?</strong> Use <strong>E-Transfer</strong> — no processing fees.</li>
                                                    <li>🌍 <strong>Outside Canada?</strong> Use <strong>Credit Card</strong> for easy international payment.</li>
                                                </ul>
                                            </div>
                                        </div>

                                        <Tabs defaultValue="etransfer" value={activePaymentTab} onValueChange={setActivePaymentTab} className="w-full">
                                            <TabsList className="grid w-full grid-cols-2">
                                                <TabsTrigger value="etransfer">E-Transfer</TabsTrigger>
                                                <TabsTrigger value="card">Credit Card</TabsTrigger>
                                            </TabsList>
                                            <TabsContent value="etransfer" className="space-y-4 pt-4">
                                                <div className="border border-primary/20 bg-primary/5 p-4 rounded-lg">
                                                    <div className="font-medium">E-Transfer Details</div>
                                                    <div className="mt-2 text-sm text-muted-foreground">
                                                        Please send <strong>${getPackagePrice()}</strong> to:
                                                    </div>
                                                    <div className="mt-2 font-mono bg-background p-2 rounded border border-border inline-block text-primary select-all">
                                                        yasir_gangat@hotmail.com
                                                    </div>
                                                    <p className="text-xs text-muted-foreground mt-2">*Auto-deposit enabled. Reference your name in the memo.</p>
                                                </div>
                                                <Button onClick={handleCompleteBooking} disabled={isLoading} className="w-full bg-primary text-primary-foreground hover:bg-primary/90">
                                                    {isLoading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Sending Request...</> : "Complete Booking (Pay via E-Transfer)"}
                                                </Button>
                                            </TabsContent>
                                            <TabsContent value="card" className="space-y-4 pt-4">
                                                {clientSecret && (
                                                    <Elements options={{ clientSecret, appearance: { theme: "stripe" } }} stripe={stripePromise}>
                                                        <CheckoutForm
                                                            amount={getPackagePrice()}
                                                            onStashBookingData={stashBookingData}
                                                            onPaymentSuccess={async () => {
                                                                sessionStorage.removeItem("pending_booking")
                                                                await handleBookingSubmit(buildBookingData("credit_card"))
                                                                setStep(7)
                                                            }}
                                                        />
                                                    </Elements>
                                                )}
                                            </TabsContent>
                                        </Tabs>
                                    </CardContent>
                                    <CardFooter>
                                        <Button variant="outline" onClick={() => setStep(5)}>Back</Button>
                                    </CardFooter>
                                </Card>
                            </motion.div>
                        )}

                        {/* ── STEP 7: Success ── */}
                        {step === 7 && (
                            <motion.div key="step7" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5, type: "spring" }}>
                                <Card className="border-border bg-card text-center py-12">
                                    <CardContent className="space-y-6">
                                        <motion.div
                                            initial={{ scale: 0 }}
                                            animate={{ scale: 1 }}
                                            transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
                                            className="mx-auto w-24 h-24 bg-green-100 rounded-full flex items-center justify-center mb-6"
                                        >
                                            <Check className="h-12 w-12 text-green-600" strokeWidth={3} />
                                        </motion.div>
                                        <div>
                                            <h2 className="text-3xl font-serif font-bold text-foreground">Booking Confirmed!</h2>
                                            <p className="text-muted-foreground mt-2 text-lg">You're all set{firstName ? `, ${firstName}` : ""}!</p>
                                        </div>
                                        <div className="bg-muted/50 p-6 rounded-lg max-w-sm mx-auto text-left border border-border space-y-3">
                                            <div className="flex justify-between items-center border-b border-border pb-2">
                                                <span className="text-muted-foreground">Total</span>
                                                <span className="font-bold text-xl">${getPackagePrice()}</span>
                                            </div>
                                            <div className="space-y-2 text-sm">
                                                {selectedSlots.map((slot, i) => (
                                                    <div key={i} className="text-muted-foreground">
                                                        <span className="font-semibold text-foreground">
                                                            {sessionCount > 1 ? `Session ${i + 1}: ` : "Session: "}
                                                        </span>
                                                        {formatInTimeZone(slot.startTime, TIMEZONE, "EEE, MMM d 'at' h:mm a")} ET
                                                    </div>
                                                ))}
                                            </div>
                                            <div className="space-y-2 text-sm text-muted-foreground mt-2">
                                                <p className="flex items-center gap-2"><Check className="h-4 w-4 text-green-500" />Your booking request has been received.</p>
                                            </div>
                                        </div>
                                        <div className="pt-4">
                                            <Button asChild className="w-full max-w-xs bg-primary hover:bg-primary/90">
                                                <Link href="/">Back to Home</Link>
                                            </Button>
                                        </div>
                                    </CardContent>
                                </Card>
                            </motion.div>
                        )}

                    </AnimatePresence>
                </div>
            </div>
        </div>
    )
}

export default function BookingPage() {
    return (
        <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Loading...</div>}>
            <BookingContent />
        </Suspense>
    )
}
