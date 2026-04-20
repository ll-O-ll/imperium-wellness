"use server"

import { nhostGraphqlClient } from "@/lib/nhost"
import { revalidatePath } from "next/cache"
import { Resend } from "resend"
import { formatInTimeZone } from "date-fns-tz"

const TIMEZONE = "America/New_York"
const resend = new Resend(process.env.RESEND_API_KEY)

export async function getDashboardBookings() {
  const query = `
    query GetDashboardBookings {
      bookings(order_by: {start_time: desc}) {
        id
        client_name
        client_email
        start_time
        end_time
        service_type
        session_type
        status
        payment_status
        payment_method
        created_at
      }
    }
  `

  try {
    const data: any = await nhostGraphqlClient.request(query)
    return { success: true, bookings: data.bookings }
  } catch (error) {
    console.error("Error fetching admin bookings:", error)
    return { success: false, bookings: [], error }
  }
}

export async function updateBookingStatus(id: string, newStatus: string) {
  const mutation = `
    mutation UpdateBookingStatus($id: uuid!, $status: String!) {
      update_bookings_by_pk(pk_columns: {id: $id}, _set: {status: $status}) {
        id
        status
        client_name
        client_email
        start_time
        reminder_ids
      }
    }
  `

  try {
    const response: any = await nhostGraphqlClient.request(mutation, { id, status: newStatus })
    const updatedBooking = response.update_bookings_by_pk

    if (newStatus === "cancelled" && updatedBooking && updatedBooking.client_email) {
      // ── Cancel Scheduled Reminders ──
      if (updatedBooking.reminder_ids && Array.isArray(updatedBooking.reminder_ids) && updatedBooking.reminder_ids.length > 0) {
        console.log(`Cancelling ${updatedBooking.reminder_ids.length} reminders for cancelled booking ${id}:`, updatedBooking.reminder_ids)
        for (const remId of updatedBooking.reminder_ids) {
          try {
            const cancelRes = await resend.emails.cancel(remId)
            console.log(`Cancelled reminder ${remId}:`, JSON.stringify(cancelRes))
          } catch (err) {
            console.error(`Failed to cancel reminder ${remId}:`, err)
          }
        }
      } else {
        console.log(`No reminder_ids found for cancelled booking ${id}`)
      }

      const ft = formatInTimeZone(new Date(updatedBooking.start_time), TIMEZONE, "EEEE, MMMM d, yyyy 'at' h:mm a") + " ET"

      const emailHtml = `
        <div style="font-family:sans-serif;max-width:600px;">
          <h2>Appointment Cancelled</h2>
          <p>Hi ${updatedBooking.client_name},</p>
          <p>Your appointment scheduled for <strong>${ft}</strong> has been cancelled by the administrator.</p>
          <p>If you have any questions or would like to reschedule, please let Yasir know.</p>
          <p>Best,<br/>Yasir Gangat</p>
        </div>
      `

      const tasks = [
        resend.emails.send({
          from: "Booking System <noreply@yasirgangat.com>",
          to: "yasirgangat@gmail.com",
          subject: `Cancelled Booking: ${updatedBooking.client_name}`,
          html: `
              <h2>Booking Cancelled</h2>
              <p>You have cancelled the booking for <strong>${updatedBooking.client_name}</strong> on ${ft}.</p>
              <p>The client has been notified.</p>
            `,
        }),
        ...(updatedBooking.client_email.includes("@") ? [
          resend.emails.send({
            from: "Yasir Gangat <noreply@yasirgangat.com>",
            to: updatedBooking.client_email,
            subject: "Appointment Cancelled — Yasir Gangat Coaching",
            html: emailHtml,
          })
        ] : []),
      ]

      await Promise.allSettled(tasks)
    }

    revalidatePath("/dashboard")
    return { success: true }
  } catch (error) {
    console.error("Error updating booking status:", error)
    return { success: false, error }
  }
}

export async function updatePaymentStatus(id: string, newPaymentStatus: string) {
  // First fetch the booking details needed for rescheduling reminders
  const fetchQuery = `
    query GetBookingForReminders($id: uuid!) {
      bookings_by_pk(id: $id) {
        id
        client_name
        client_email
        start_time
        session_type
        reminder_ids
        payment_status
      }
    }
  `

  const updateMutation = `
    mutation UpdatePaymentStatus($id: uuid!, $payment_status: String!, $reminder_ids: jsonb) {
      update_bookings_by_pk(pk_columns: {id: $id}, _set: {payment_status: $payment_status, reminder_ids: $reminder_ids}) {
        id
        payment_status
      }
    }
  `

  try {
    const bookingRes: any = await nhostGraphqlClient.request(fetchQuery, { id })
    const booking = bookingRes.bookings_by_pk

    if (!booking) {
      return { success: false, error: "Booking not found" }
    }

    // If marking as paid, cancel old reminders and schedule new "confirmed" ones
    let newReminderIds: string[] = booking.reminder_ids || []

    if (newPaymentStatus === "paid" && booking.payment_status !== "paid") {
      // 1. Cancel old scheduled reminders
      if (booking.reminder_ids && Array.isArray(booking.reminder_ids) && booking.reminder_ids.length > 0) {
        console.log(`Cancelling ${booking.reminder_ids.length} old reminders for booking ${id} (marking as paid):`, booking.reminder_ids)
        for (const remId of booking.reminder_ids) {
          try {
            const cancelRes = await resend.emails.cancel(remId)
            console.log(`Cancelled reminder ${remId}:`, JSON.stringify(cancelRes))
          } catch (err) {
            console.error(`Failed to cancel reminder ${remId}:`, err)
          }
        }
      } else {
        console.warn(`No reminder_ids to cancel for booking ${id}. DB value:`, booking.reminder_ids)
      }

      // 2. Schedule new reminders with "confirmed" messaging
      const sessionLabel = ({ workout: "Workout", therapy: "Therapy", combo: "Workout / Therapy" } as Record<string, string>)[booking.session_type] ?? booking.session_type
      const ft = formatInTimeZone(new Date(booking.start_time), TIMEZONE, "EEEE, MMMM d 'at' h:mm a") + " ET"

      const confirmedReminderHtml = `
        <div style="font-family:sans-serif;max-width:600px;">
            <h2>Session Reminder</h2>
            <div style="background:#dcfce7;border:1px solid #bbf7d0;padding:12px 16px;border-radius:8px;margin-bottom:16px;">
                <p style="margin:0;color:#16a34a;font-weight:600;">✅ Your session is confirmed</p>
            </div>
            <p>Hi ${booking.client_name},</p>
            <p>This is a reminder for your upcoming ${sessionLabel} session with Yasir Gangat.</p>
            <p><strong>When:</strong> ${ft}</p>
            <hr style="margin:30px 0;border:0;border-top:1px solid #eee;"/>
            <p>We look forward to seeing you!<br/>Yasir Gangat</p>
        </div>
      `

      const reminderTasks: any[] = []
      const nowMs = Date.now()
      if (booking.client_email?.includes("@")) {
        const startMs = new Date(booking.start_time).getTime()

        const scheduleReminder = (hours: number, subject: string) => {
          const ms = startMs - hours * 60 * 60 * 1000
          if (ms > nowMs) {
            reminderTasks.push({
              from: "Yasir Gangat <noreply@yasirgangat.com>",
              to: booking.client_email,
              subject,
              html: confirmedReminderHtml,
              scheduledAt: new Date(ms).toISOString(),
            })
          }
        }

        scheduleReminder(24, "Reminder: Upcoming Session Tomorrow ✅")
        scheduleReminder(2, "Reminder: Session in 2 Hours ✅")
      }

      newReminderIds = []
      if (reminderTasks.length > 0) {
        for (const taskConf of reminderTasks) {
          try {
            const res = await resend.emails.send(taskConf)
            const emailId = res?.data?.id
            if (emailId) {
              newReminderIds.push(emailId)
              console.log(`Scheduled confirmed reminder ${emailId} for ${taskConf.to} at ${taskConf.scheduledAt}`)
            } else {
              console.error(`Resend returned no ID for confirmed reminder to ${taskConf.to}:`, JSON.stringify(res))
            }
          } catch (error) {
            console.error(`Failed to schedule confirmed reminder for ${taskConf.to}:`, error)
          }
          await new Promise(resolve => setTimeout(resolve, 500))
        }
        console.log(`Scheduled ${newReminderIds.length}/${reminderTasks.length} confirmed reminders for booking ${id}. IDs: ${JSON.stringify(newReminderIds)}`)
      }
      
      // 3. Send immediate confirmation to the user
      try {
        const immediateHtml = `
          <div style="font-family:sans-serif;max-width:600px;">
              <h2>Payment Received ✅</h2>
              <p>Hi ${booking.client_name},</p>
              <p>Yasir has received your E-Transfer payment. Your ${sessionLabel} session is now fully confirmed!</p>
              <p><strong>When:</strong> ${ft}</p>
              <hr style="margin:30px 0;border:0;border-top:1px solid #eee;"/>
              <p>We look forward to seeing you!<br/>Yasir Gangat</p>
          </div>
        `
        await resend.emails.send({
            from: "Yasir Gangat <noreply@yasirgangat.com>",
            to: booking.client_email,
            subject: "Payment Received — Session Confirmed ✅",
            html: immediateHtml
        })
      } catch (err) {
          console.error("Failed to send immediate payment confirmation email:", err);
      }
    }

    await nhostGraphqlClient.request(updateMutation, { id, payment_status: newPaymentStatus, reminder_ids: newReminderIds })
    revalidatePath("/dashboard")
    return { success: true }
  } catch (error) {
    console.error("Error updating payment status:", error)
    return { success: false, error }
  }
}

export async function createAdminBooking(data: {
  clientName: string
  clientEmail: string
  startTime: string
  endTime: string
  serviceType: string
  sessionType: string
}) {
  const mutation = `
    mutation CreateAdminBooking($object: bookings_insert_input!) {
      insert_bookings_one(object: $object) {
        id
      }
    }
  `

  const object = {
    client_name: data.clientName,
    client_email: data.clientEmail,
    start_time: data.startTime,
    end_time: data.endTime,
    service_type: data.serviceType,
    session_type: data.sessionType,
    status: "confirmed",
    payment_status: "paid", // Admin created ones don't need payment tracking
  }

  try {

    // --- Schedule Reminders ---
    const reminderTasks: any[] = []
    const nowMs = Date.now()
    if (data.clientEmail?.includes("@")) {
      const startMs = new Date(data.startTime).getTime()
      const ft = formatInTimeZone(new Date(data.startTime), TIMEZONE, "EEEE, MMMM d, yyyy 'at' h:mm a") + " ET"
      const sessionLabel = ({ workout: "Workout", therapy: "Therapy", combo: "Workout / Therapy" })[data.sessionType] ?? data.sessionType

      const reminderHtml = `
            <div style="font-family:sans-serif;max-width:600px;">
                <h2>Session Reminder</h2>
                <p>Hi ${data.clientName},</p>
                <p>This is a reminder for your upcoming ${sessionLabel} session with Yasir Gangat.</p>
                <p><strong>When:</strong> ${ft}</p>
                <hr style="margin:30px 0;border:0;border-top:1px solid #eee;"/>
                <p>We look forward to seeing you!<br/>Yasir Gangat</p>
            </div>
        `

      const scheduleReminder = (hours: number, subject: string) => {
        const ms = startMs - hours * 60 * 60 * 1000
        if (ms > nowMs) {
          reminderTasks.push({
            from: "Yasir Gangat <noreply@yasirgangat.com>",
            to: data.clientEmail,
            subject,
            html: reminderHtml,
            scheduledAt: new Date(ms).toISOString(),
          })
        }
      }

      scheduleReminder(24, "Reminder: Upcoming Session Tomorrow")
      scheduleReminder(2, "Reminder: Session in 2 Hours")
    }

    const scheduledReminderIds: string[] = []

    if (reminderTasks.length > 0) {
      for (const taskConf of reminderTasks) {
        try {
          const res = await resend.emails.send(taskConf)
          const emailId = res?.data?.id
          if (emailId) {
            scheduledReminderIds.push(emailId)
            console.log(`[createAdminBooking] Scheduled reminder ${emailId} for ${taskConf.to} at ${taskConf.scheduledAt}`)
          } else {
            console.error(`[createAdminBooking] Resend returned no ID for reminder to ${taskConf.to}:`, JSON.stringify(res))
          }
        } catch (error) {
          console.error(`[createAdminBooking] Failed to schedule reminder for ${taskConf.to}:`, error)
        }
        await new Promise(resolve => setTimeout(resolve, 500))
      }
      console.log(`[createAdminBooking] Scheduled ${scheduledReminderIds.length}/${reminderTasks.length} reminders. IDs: ${JSON.stringify(scheduledReminderIds)}`)
    }

    const object = {
      client_name: data.clientName,
      client_email: data.clientEmail,
      start_time: data.startTime,
      end_time: data.endTime,
      service_type: data.serviceType,
      session_type: data.sessionType,
      status: "confirmed",
      payment_status: "paid", // Admin created ones don't need payment tracking
      reminder_ids: scheduledReminderIds,
    }

    await nhostGraphqlClient.request(mutation, { object })
    return { success: true }
  } catch (error) {
    console.error("Error creating admin booking:", error)
    return { success: false, error }
  }
}

export async function deleteBooking(id: string) {
  const mutation = `
    mutation DeleteBooking($id: uuid!) {
      delete_bookings_by_pk(id: $id) {
        id
      }
    }
  `

  try {
    await nhostGraphqlClient.request(mutation, { id })
    revalidatePath("/dashboard")
    return { success: true }
  } catch (error) {
    console.error("Error deleting booking:", error)
    return { success: false, error }
  }
}

export async function updateBookingDetails(id: string, data: {
  clientName: string
  clientEmail: string
  startTime: string
  endTime: string
  serviceType: string
  sessionType: string
}) {
  const mutation = `
    mutation UpdateBookingDetails($id: uuid!, $client_name: String!, $client_email: String!, $start_time: timestamptz!, $end_time: timestamptz!, $service_type: String!, $session_type: String!, $reminder_ids: jsonb) {
      update_bookings_by_pk(
        pk_columns: {id: $id}, 
        _set: {
          client_name: $client_name, 
          client_email: $client_email, 
          start_time: $start_time, 
          end_time: $end_time, 
          service_type: $service_type, 
          session_type: $session_type,
          reminder_ids: $reminder_ids
        }
      ) {
        id
      }
    }
  `

  try {
    // 1. Fetch current booking to get old reminder_ids
    const getQuery = `
      query GetOldReminders($id: uuid!) {
        bookings_by_pk(id: $id) {
          reminder_ids
        }
      }
    `
    const oldRes: any = await nhostGraphqlClient.request(getQuery, { id })
    const oldReminderIds = oldRes.bookings_by_pk?.reminder_ids

    // 2. Cancel old reminders
    if (oldReminderIds && Array.isArray(oldReminderIds) && oldReminderIds.length > 0) {
      console.log(`[updateBookingDetails] Cancelling ${oldReminderIds.length} old reminders:`, oldReminderIds)
      for (const remId of oldReminderIds) {
        try {
          const cancelRes = await resend.emails.cancel(remId)
          console.log(`[updateBookingDetails] Cancelled reminder ${remId}:`, JSON.stringify(cancelRes))
        } catch (err) {
          console.error(`[updateBookingDetails] Failed to cancel old reminder ${remId}:`, err)
        }
      }
    } else {
      console.log(`[updateBookingDetails] No old reminder_ids to cancel for booking ${id}`)
    }

    // --- Send Email Notifications for Update ---
    const sessionLabel = ({ workout: "Workout", therapy: "Therapy", combo: "Workout / Therapy" })[data.sessionType] ?? data.sessionType
    const ft = formatInTimeZone(new Date(data.startTime), TIMEZONE, "EEEE, MMMM d, yyyy 'at' h:mm a") + " ET"

    // Generate new ICS for the updated time
    const toICSDate = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").split(".")[0] + "Z"
    const now = toICSDate(new Date().toISOString())
    const uid = `booking-${Date.now()}-${Math.random().toString(36).slice(2)}@yasirgangat`

    const icsContent = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Yasir Gangat Coaching//Booking//EN",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      "BEGIN:VEVENT",
      `UID:${uid}`,
      `DTSTAMP:${now}`,
      `DTSTART:${toICSDate(data.startTime)}`,
      `DTEND:${toICSDate(data.endTime)}`,
      `SUMMARY:UPDATED: ${sessionLabel} Session — ${data.clientName}`,
      `DESCRIPTION:This session time has been updated by the admin.`,
      "STATUS:CONFIRMED",
      "SEQUENCE:1",
      "BEGIN:VALARM",
      "TRIGGER:-PT24H",
      "ACTION:DISPLAY",
      "DESCRIPTION:Reminder: Session tomorrow",
      "END:VALARM",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n")

    const icsAttachment = {
      filename: "updated-booking.ics",
      content: Buffer.from(icsContent, "utf-8"),
      contentType: "text/calendar",
    }

    const emailHtml = `
      <div style="font-family:sans-serif;max-width:600px;">
        <h2>Booking Modification Notice</h2>
        <p>Hi ${data.clientName},</p>
        <p>Your booking details have been updated by the administrator. Please review the new details below:</p>
        <div style="background:#f9fafb;padding:15px;border-radius:8px;margin:20px 0;">
          <p><strong>Service:</strong> <span style="text-transform: capitalize;">${data.serviceType} (${sessionLabel})</span></p>
          <p><strong>New Time:</strong> ${ft}</p>
        </div>
        <p><strong>📎 Updated Calendar Invite Attached</strong><br/>
        Please open the attached <em>.ics</em> file to register the new time in your calendar. You may need to manually remove the old event from your calendar if it duplicated.</p>
        <p>If you have any questions or this change does not work for you, please let Yasir know.</p>
        <p>Best,<br/>Yasir Gangat</p>
      </div>
    `

    const tasks = [
      resend.emails.send({
        from: "Booking System <noreply@yasirgangat.com>",
        to: "yasirgangat@gmail.com",
        subject: `Updated Booking: ${data.clientName}`,
        html: `
              <h2>Booking Updated by Admin</h2>
              <p>You have updated the booking for <strong>${data.clientName}</strong>.</p>
              <p><strong>New Time:</strong> ${ft}</p>
              <p><strong>Service:</strong> <span style="text-transform: capitalize;">${data.serviceType} (${sessionLabel})</span></p>
              <p>The client has been notified.</p>
            `,
        attachments: [icsAttachment],
      }),
      ...(data.clientEmail?.includes("@") ? [
        resend.emails.send({
          from: "Yasir Gangat <noreply@yasirgangat.com>",
          to: data.clientEmail,
          subject: "Booking Time Updated — Yasir Gangat Coaching",
          html: emailHtml,
          attachments: [icsAttachment],
        })
      ] : []),
    ]

    const results = await Promise.allSettled(tasks)
    const failures = results.filter(r => r.status === "rejected")
    if (failures.length > 0) {
      console.error("Failed to send update emails:", failures)
    } else {
      console.log("Update emails sent successfully.")
    }

    // ── Resend API Rate Limit Prevention (2 req / sec) ─────────────────────────
    await new Promise(resolve => setTimeout(resolve, 1000))

    // --- Schedule New Reminders ---
    const reminderTasks: any[] = []
    const nowMs = Date.now()
    if (data.clientEmail?.includes("@")) {
      const startMs = new Date(data.startTime).getTime()
      const reminderHtml = `
            <div style="font-family:sans-serif;max-width:600px;">
                <h2>Session Reminder</h2>
                <p>Hi ${data.clientName},</p>
                <p>This is a reminder for your upcoming ${sessionLabel} session with Yasir Gangat.</p>
                <p><strong>When:</strong> ${ft}</p>
                <hr style="margin:30px 0;border:0;border-top:1px solid #eee;"/>
                <p>We look forward to seeing you!<br/>Yasir Gangat</p>
            </div>
        `

      const scheduleReminder = (hours: number, subject: string) => {
        const ms = startMs - hours * 60 * 60 * 1000
        if (ms > nowMs) {
          reminderTasks.push({
            from: "Yasir Gangat <noreply@yasirgangat.com>",
            to: data.clientEmail,
            subject,
            html: reminderHtml,
            scheduledAt: new Date(ms).toISOString(),
          })
        }
      }

      scheduleReminder(24, "Reminder: Upcoming Session Tomorrow")
      scheduleReminder(2, "Reminder: Session in 2 Hours")
    }

    const scheduledReminderIds: string[] = []

    if (reminderTasks.length > 0) {
      for (const taskConf of reminderTasks) {
        try {
          const res = await resend.emails.send(taskConf)
          const emailId = res?.data?.id
          if (emailId) {
            scheduledReminderIds.push(emailId)
            console.log(`[updateBookingDetails] Scheduled reminder ${emailId} for ${taskConf.to} at ${taskConf.scheduledAt}`)
          } else {
            console.error(`[updateBookingDetails] Resend returned no ID for reminder to ${taskConf.to}:`, JSON.stringify(res))
          }
        } catch (error) {
          console.error(`[updateBookingDetails] Failed to schedule reminder for ${taskConf.to}:`, error)
        }
        await new Promise(resolve => setTimeout(resolve, 500))
      }
      console.log(`[updateBookingDetails] Scheduled ${scheduledReminderIds.length}/${reminderTasks.length} reminders. IDs: ${JSON.stringify(scheduledReminderIds)}`)
    }

    // 3. Update the booking with new details AND new reminder_ids
    await nhostGraphqlClient.request(mutation, {
      id,
      client_name: data.clientName,
      client_email: data.clientEmail,
      start_time: data.startTime,
      end_time: data.endTime,
      service_type: data.serviceType,
      session_type: data.sessionType,
      reminder_ids: scheduledReminderIds
    })

    revalidatePath("/dashboard")
    return { success: true }
  } catch (error) {
    console.error("Error updating booking details:", error)
    return { success: false, error }
  }
}
