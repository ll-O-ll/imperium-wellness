"use server"

import { Resend } from "resend"
import { format } from "date-fns"
import { formatInTimeZone } from "date-fns-tz"
import { BookingEvent, insertBookings } from "@/lib/nhost"
import { generateReceipt } from "@/lib/generate-receipt"

const TIMEZONE = "America/New_York"
const resend = new Resend(process.env.RESEND_API_KEY)

export interface SlotData {
    startTime: string
    endTime: string
}

export interface BookingData {
    firstName: string
    lastName: string
    email: string
    phone: string
    notes: string
    receiptType: string
    sessionType: string
    serviceType: string
    sessionLocation: string
    requiresTravel: boolean
    address: string
    paymentMethod: string
    slots: SlotData[]
}

/**
 * Generate a single ICS file with one VEVENT per session.
 * All major calendar apps (Google, Outlook, Apple) support multi-event ICS.
 */
function generateMultiEventICS(events: {
    summary: string
    description: string
    location: string
    startTime: string
    endTime: string
}[]): string {
    const toICSDate = (iso: string) =>
        new Date(iso).toISOString().replace(/[-:]/g, "").split(".")[0] + "Z"
    const esc = (s: string) => s.replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;")
    const now = toICSDate(new Date().toISOString())

    const vevents = events.map((ev, i) => {
        const uid = `booking-${Date.now()}-${i}-${Math.random().toString(36).slice(2)}@yasirgangat`
        return [
            "BEGIN:VEVENT",
            `UID:${uid}`,
            `DTSTAMP:${now}`,
            `DTSTART:${toICSDate(ev.startTime)}`,
            `DTEND:${toICSDate(ev.endTime)}`,
            `SUMMARY:${esc(ev.summary)}`,
            `DESCRIPTION:${esc(ev.description)}`,
            `LOCATION:${esc(ev.location)}`,
            "STATUS:CONFIRMED",
            "SEQUENCE:0",
            "BEGIN:VALARM",
            "TRIGGER:-PT24H",
            "ACTION:DISPLAY",
            "DESCRIPTION:Reminder: Session tomorrow",
            "END:VALARM",
            "BEGIN:VALARM",
            "TRIGGER:-PT1H",
            "ACTION:DISPLAY",
            "DESCRIPTION:Reminder: Session in 1 hour",
            "END:VALARM",
            "END:VEVENT",
        ].join("\r\n")
    })

    return [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Yasir Gangat Coaching//Booking//EN",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        ...vevents,
        "END:VCALENDAR",
    ].join("\r\n")
}

export async function handleBookingSubmit(data: BookingData) {
    const {
        firstName,
        lastName,
        email,
        phone,
        notes,
        receiptType,
        sessionType,
        serviceType,
        sessionLocation,
        requiresTravel,
        address,
        paymentMethod,
        slots,
    } = data

    const isPaidByCard = paymentMethod === "credit_card"

    const fullName = `${firstName} ${lastName}`.trim() || "Client"
    const sessionLabel = ({ workout: "Workout", therapy: "Therapy", combo: "Workout / Therapy" })[sessionType] ?? sessionType
    const serviceLabel =
        serviceType === "warrior" ? "Warrior Package (6 Sessions)" :
            serviceType === "pack" ? "Transformation Pack (4 Sessions)" :
                "Single Session"
    const totalSessions = slots.length
    const locationLabel = sessionLocation === "onsite"
        ? (requiresTravel ? `In-Person — Travel to: ${address}` : "In-Person (Client comes to Yasir)")
        : "Remote / Online (Video Call) — https://meet.google.com/dvu-kpoa-rba"

    // ── Build one ICS with all sessions ───────────────────────────────────────
    const icsContent = generateMultiEventICS(
        slots.map((slot, i) => ({
            summary: totalSessions > 1
                ? `${sessionLabel} — Session ${i + 1} of ${totalSessions} — ${fullName}`
                : `${sessionLabel} Session — ${fullName}`,
            description: [
                `Service: ${serviceLabel}`,
                `Location: ${locationLabel}`,
                `Phone: ${phone}`,
                receiptType === "yes" ? "Receipt: Requested" : "",
                notes ? `Notes: ${notes}` : "",
            ].filter(Boolean).join("\n"),
            location: locationLabel,
            startTime: slot.startTime,
            endTime: slot.endTime,
        }))
    )

    const icsAttachment = {
        filename: totalSessions > 1 ? `${totalSessions}-sessions-booking.ics` : "booking.ics",
        content: Buffer.from(icsContent, "utf-8"),
        contentType: "text/calendar",
    }

    // ── Generate Receipt (if requested) ────────────────────────────────────────
    let receiptAttachment: any = null
    if (receiptType === "yes") {
        const totalPrice = serviceType === "warrior" ? 600 : serviceType === "pack" ? 440 : 125
        const tariff = totalPrice / totalSessions

        console.log(`Generating receipt for ${fullName}: $${totalPrice} total ($${tariff} per session)`)
        const receiptBuffer = await generateReceipt({
            clientName: fullName,
            sessionDates: slots.map(s => new Date(s.startTime)),
            tariffPerSession: tariff,
            totalPrice: totalPrice,
            sessionType: sessionType
        })

        if (receiptBuffer) {
            receiptAttachment = {
                filename: `receipt-${fullName.toLowerCase().replace(/\s+/g, "-")}.png`,
                content: receiptBuffer,
                contentType: "image/png",
            }
        }
    }

    // ── Session list rows (shared between admin + client emails) ──────────────
    const sessionRows = slots.map((slot, i) => {
        const ft = formatInTimeZone(new Date(slot.startTime), TIMEZONE, "EEEE, MMMM d 'at' h:mm a") + " ET"
        return `<tr>
            <td style="padding:6px 12px;font-weight:600;color:#6366f1;white-space:nowrap;">Session ${i + 1}</td>
            <td style="padding:6px 12px;">${ft}</td>
        </tr>`
    }).join("")

    const sessionTable = `
        <table style="border-collapse:collapse;width:100%;margin:12px 0;background:#f9fafb;border-radius:8px;overflow:hidden;">
            <thead><tr style="background:#e0e7ff;">
                <th style="padding:8px 12px;text-align:left;font-size:0.8em;color:#4338ca;text-transform:uppercase;letter-spacing:.05em;">Session</th>
                <th style="padding:8px 12px;text-align:left;font-size:0.8em;color:#4338ca;text-transform:uppercase;letter-spacing:.05em;">Date & Time (ET)</th>
            </tr></thead>
            <tbody>${sessionRows}</tbody>
        </table>`

    // ── Admin email ────────────────────────────────────────────────────────────
    const paymentStatusLabel = isPaidByCard ? "✅ Paid via Credit Card" : "⏳ Awaiting E-Transfer"
    const adminHtml = `
        <h2 style="margin-bottom:4px;">New Booking Request</h2>
        <p style="color:#6b7280;margin-top:0;">${serviceLabel}</p>
        <p><strong>Client:</strong> ${fullName}</p>
        <p><strong>Email:</strong> <a href="mailto:${email}">${email}</a></p>
        <p><strong>Phone:</strong> ${phone || "Not provided"}</p>
        <p><strong>Payment:</strong> ${paymentStatusLabel}</p>
        <hr/>
        <h3>Sessions (${totalSessions})</h3>
        ${sessionTable}
        <p><strong>Session Type:</strong> ${sessionLabel}</p>
        <p><strong>Location:</strong> ${locationLabel}</p>
        ${receiptType === "yes" ? "<p><strong>Receipt:</strong> Requested (Attached)</p>" : ""}
        <p><strong>Notes:</strong><br/>${notes || "None"}</p>
        <p style="color:#888;font-size:0.9em;">📅 All ${totalSessions} session(s) attached as a single calendar file.</p>
        ${!isPaidByCard ? '<p style="color:#888;">Please verify E-Transfer payment and confirm.</p>' : ''}
    `

    // ── Client email ───────────────────────────────────────────────────────────
    const clientHeading = isPaidByCard
        ? (totalSessions > 1 ? "All Sessions Confirmed! ✅" : "Booking Confirmed! ✅")
        : (totalSessions > 1 ? "All Sessions Booked!" : "Booking Received!")

    const paymentSection = isPaidByCard
        ? `<div style="border-left:4px solid #22c55e;padding-left:10px;margin-top:20px;">
                <p style="color:#16a34a;font-weight:bold;">✅ Payment Received</p>
                <p>Your credit card payment has been processed. Your ${serviceLabel} session${totalSessions > 1 ? 's are' : ' is'} confirmed!</p>
            </div>`
        : `<h3>Payment</h3>
            <p>To secure your spot, please send an E-Transfer to:</p>
            <p style="font-size:1.1em;font-weight:bold;background:#e5e7eb;padding:10px;display:inline-block;">yasir_gangat@hotmail.com</p>
            <p style="font-size:0.9em;color:#666;">(Auto-deposit enabled. Reference your name in the memo.)</p>`

    const closingLine = isPaidByCard
        ? "Your sessions are locked in. Looking forward to working with you!"
        : "I'll confirm your appointments once payment is received. Looking forward to working with you!"

    const clientHtml = `
        <div style="font-family:sans-serif;max-width:600px;">
            <h2 style="margin-bottom:4px;">${clientHeading}</h2>
            <p style="color:#6b7280;margin-top:0;">${serviceLabel}</p>
            <p>Hi ${firstName || "there"},</p>
            <p>Thanks for booking with Yasir. Here ${totalSessions > 1 ? "are your scheduled sessions" : "is your session"}:</p>
            ${sessionTable}
            <p><strong>📌 Session Type:</strong> ${sessionLabel}</p>
            <p><strong>📍 Location:</strong> ${locationLabel}</p>

            <p><strong>📎 Calendar Invite Attached</strong><br/>
            Open the attached <em>.ics</em> file to import all ${totalSessions > 1 ? `${totalSessions} sessions ` : ""}into Google Calendar, Outlook, or Apple Calendar in one click.</p>

            ${paymentSection}

            ${receiptType === "yes" ? `
            <div style="border-left:4px solid #f59e0b;padding-left:10px;margin-top:20px;">
                <p style="color:#b45309;font-weight:bold;">Receipt Attached 📄</p>
                <p>Your official insurance receipt has been generated and attached to this email. Please check it for your records.</p>
            </div>` : ""}

            <hr style="margin:30px 0;border:0;border-top:1px solid #eee;"/>
            <p>${closingLine}</p>
            <p>Best,<br/>Yasir Gangat</p>
        </div>
    `

    // ── Send core confirmation emails ───────────────────────────────────────────
    const adminSubjectPrefix = isPaidByCard ? "💳" : "⏳"
    const clientSubject = isPaidByCard
        ? (totalSessions > 1 ? `Your ${serviceLabel} — ${totalSessions} Sessions Confirmed ✅` : `Booking Confirmed ✅ — ${sessionLabel} Session`)
        : (totalSessions > 1 ? `Your ${serviceLabel} — ${totalSessions} Sessions Booked` : `Booking Received — ${sessionLabel} Session`)

    const attachments = [icsAttachment]
    if (receiptAttachment) {
        attachments.push(receiptAttachment)
    }

    const coreTasks = [
        resend.emails.send({
            from: "Booking System <noreply@yasirgangat.com>",
            to: "yasirgangat@gmail.com",
            subject: totalSessions > 1
                ? `${adminSubjectPrefix} New Booking (${totalSessions} Sessions): ${fullName}`
                : `${adminSubjectPrefix} New Booking: ${fullName} — ${formatInTimeZone(new Date(slots[0].startTime), TIMEZONE, "EEE, MMM d 'at' h:mm a")} ET`,
            html: adminHtml,
            attachments: attachments,
        }),
        ...(email?.includes("@") ? [
            resend.emails.send({
                from: "Yasir Gangat <noreply@yasirgangat.com>",
                to: email,
                subject: clientSubject,
                html: clientHtml,
                attachments: attachments,
            })
        ] : []),
    ]

    const coreResults = await Promise.allSettled(coreTasks)

    const failures = coreResults.filter(r => r.status === "rejected")
    if (failures.length > 0) {
        console.error(`${failures.length}/${coreResults.length} emails failed:`, failures)
        return { success: false, errors: failures.map(f => (f as PromiseRejectedResult).reason?.message ?? "Unknown") }
    }

    console.log(`Core booking emails sent: ${coreResults.length} total`)

    // ── Resend API Rate Limit Prevention (2 req / sec) ─────────────────────────
    await new Promise(resolve => setTimeout(resolve, 1000))

    // ── Schedule Reminders ─────────────────────────────────────────────────────
    const reminderTasks: { slotIndex: number; conf: any }[] = []
    const nowMs = Date.now()
    if (email?.includes("@")) {
        slots.forEach((slot, i) => {
            const startMs = new Date(slot.startTime).getTime()
            const sessionNumStr = totalSessions > 1 ? ` (Session ${i + 1} of ${totalSessions})` : ""
            const ft = formatInTimeZone(new Date(slot.startTime), TIMEZONE, "EEEE, MMMM d 'at' h:mm a") + " ET"

            const confirmationBanner = isPaidByCard
                ? `<div style="background:#dcfce7;border:1px solid #bbf7d0;padding:12px 16px;border-radius:8px;margin-bottom:16px;">
                    <p style="margin:0;color:#16a34a;font-weight:600;">✅ Your session is confirmed</p>
                   </div>`
                : `<div style="background:#fef9c3;border:1px solid #fde68a;padding:12px 16px;border-radius:8px;margin-bottom:16px;">
                    <p style="margin:0;color:#b45309;font-weight:600;">⚠️ Payment pending</p>
                    <p style="margin:4px 0 0;color:#92400e;font-size:0.9em;">Please send your E-Transfer to <strong>yasir_gangat@hotmail.com</strong> to confirm your spot.</p>
                   </div>`

            const reminderHtml = `
                <div style="font-family:sans-serif;max-width:600px;">
                    <h2>Session Reminder</h2>
                    ${confirmationBanner}
                    <p>Hi ${firstName || "there"},</p>
                    <p>This is a reminder for your upcoming ${sessionLabel} session${sessionNumStr} with Yasir Gangat.</p>
                    <p><strong>When:</strong> ${ft}</p>
                    <p><strong>Location:</strong> ${locationLabel}</p>
                    <hr style="margin:30px 0;border:0;border-top:1px solid #eee;"/>
                    <p>We look forward to seeing you!<br/>Yasir Gangat</p>
                </div>
            `

            // 24 hours before
            const ms24h = startMs - 24 * 60 * 60 * 1000
            if (ms24h > nowMs) {
                reminderTasks.push({
                    slotIndex: i,
                    conf: {
                        from: "Yasir Gangat <noreply@yasirgangat.com>",
                        to: email,
                        subject: `Reminder: Upcoming Session Tomorrow`,
                        html: reminderHtml,
                        scheduledAt: new Date(ms24h).toISOString(),
                    }
                })
            }

            // 2 hours before
            const ms2h = startMs - 2 * 60 * 60 * 1000
            if (ms2h > nowMs) {
                reminderTasks.push({
                    slotIndex: i,
                    conf: {
                        from: "Yasir Gangat <noreply@yasirgangat.com>",
                        to: email,
                        subject: `Reminder: Session in 2 Hours`,
                        html: reminderHtml,
                        scheduledAt: new Date(ms2h).toISOString(),
                    }
                })
            }
        })
    }

    // Schedule reminders sequentially to respect 2 req / sec limit further
    const slotReminderIds: string[][] = slots.map(() => [])

    for (const task of reminderTasks) {
        try {
            const res = await resend.emails.send(task.conf)
            const emailId = res?.data?.id
            if (emailId) {
                slotReminderIds[task.slotIndex].push(emailId)
                console.log(`Scheduled reminder ${emailId} for ${task.conf.to} at ${task.conf.scheduledAt}`)
            } else {
                console.error(`Resend returned no ID for reminder to ${task.conf.to}:`, JSON.stringify(res))
            }
        } catch (error) {
            console.error(`Failed to schedule reminder for ${task.conf.to}:`, error)
        }
        await new Promise(resolve => setTimeout(resolve, 500))
    }

    console.log(`Scheduled reminders for ${slots.length} slots.`)

    // ── Save bookings to Nhost ─────────────────────────────────────────────────
    const nhostBookings: BookingEvent[] = slots.map((slot, i) => ({
        client_name: fullName,
        client_email: email,
        start_time: new Date(slot.startTime).toISOString(),
        end_time: new Date(slot.endTime).toISOString(),
        service_type: serviceType,
        session_type: sessionType,
        payment_method: paymentMethod,
        payment_status: isPaidByCard ? "paid" : "pending",
        reminder_ids: slotReminderIds[i],
    }))

    const nhostResult = await insertBookings(nhostBookings)
    if (!nhostResult.success) {
        console.error("Failed to save bookings to Nhost:", nhostResult.error)
        // We could choose to return false here, but the user was already emailed,
        // so we probably still want to show success to the user.
    } else {
        console.log(`Successfully saved ${totalSessions} booking(s) to Nhost`)
    }

    return { success: true }
}
