"use client"

import { Button } from "@/components/ui/button"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useState } from "react"
import { toast } from "sonner"
import { createAdminBooking } from "@/app/actions/dashboard-actions"
import { format, parse } from "date-fns"

export function AddBookingDialog({ onBookingAdded }: { onBookingAdded: () => void }) {
    const [open, setOpen] = useState(false)
    const [isLoading, setIsLoading] = useState(false)

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        setIsLoading(true)
        const formData = new FormData(e.currentTarget)

        // Parse the date and time strings into proper ISO timestamps with timezone
        const dateStr = formData.get("date") as string
        const startTimeStr = formData.get("startTime") as string
        const endTimeStr = formData.get("endTime") as string

        // Simple timezone parsing assuming local input matches intended timezone (ET)
        // For a robust production app, a proper timezone library is recommended here.
        const startDateTimeStr = `${dateStr}T${startTimeStr}:00`
        const endDateTimeStr = `${dateStr}T${endTimeStr}:00`

        // Assuming America/New_York (We construct the ISO manually or just let JS handle it as local)
        // A quick hack for parsing local datetime inputs to ISO
        const startIso = new Date(startDateTimeStr).toISOString()
        const endIso = new Date(endDateTimeStr).toISOString()


        const data = {
            clientName: formData.get("clientName") as string,
            clientEmail: formData.get("clientEmail") as string,
            startTime: startIso,
            endTime: endIso,
            serviceType: formData.get("serviceType") as string,
            sessionType: formData.get("sessionType") as string,
        }

        const res = await createAdminBooking(data)

        if (res.success) {
            toast.success("Manual booking created successfully")
            setOpen(false)
            onBookingAdded()
        } else {
            toast.error("Failed to create manual booking")
        }

        setIsLoading(false)
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button size="sm">Add Manual Appointment</Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
                <form onSubmit={handleSubmit} autoComplete="off">
                    <DialogHeader>
                        <DialogTitle>Add Manual Appointment</DialogTitle>
                        <DialogDescription>
                            Block out time on your calendar for a client without requiring payment.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="clientName" className="text-right">
                                Name
                            </Label>
                            <Input id="clientName" name="clientName" autoComplete="off" className="col-span-3" required />
                        </div>
                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="clientEmail" className="text-right">
                                Email
                            </Label>
                            <Input id="clientEmail" name="clientEmail" type="email" autoComplete="off" className="col-span-3" required />
                        </div>
                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="date" className="text-right">
                                Date
                            </Label>
                            <Input id="date" name="date" type="date" className="col-span-3" required />
                        </div>
                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="startTime" className="text-right">
                                Start Time
                            </Label>
                            <Input id="startTime" name="startTime" type="time" className="col-span-3" required />
                        </div>
                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="endTime" className="text-right">
                                End Time
                            </Label>
                            <Input id="endTime" name="endTime" type="time" className="col-span-3" required />
                        </div>

                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="serviceType" className="text-right">Service</Label>
                            <div className="col-span-3">
                                <Select name="serviceType" defaultValue="assessment" required>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select a service" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="assessment">Assessment ($125)</SelectItem>
                                        <SelectItem value="individual">Individual Session ($125)</SelectItem>
                                        <SelectItem value="transformation">Transformation Pack</SelectItem>
                                        <SelectItem value="warrior">Warrior Pack</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="sessionType" className="text-right">Location</Label>
                            <div className="col-span-3">
                                <Select name="sessionType" defaultValue="in-person" required>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select location" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="in-person">In-Person</SelectItem>
                                        <SelectItem value="virtual">Virtual</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                    </div>
                    <DialogFooter>
                        <Button type="submit" disabled={isLoading}>{isLoading ? "Saving..." : "Save Appointment"}</Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    )
}
