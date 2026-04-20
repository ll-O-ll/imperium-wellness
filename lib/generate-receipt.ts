"use server"

import { GoogleGenAI } from "@google/genai"
import * as fs from "node:fs"
import * as path from "node:path"

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })

interface ReceiptData {
    clientName: string
    sessionDates: Date[]       // Array of session dates
    tariffPerSession: number   // e.g. 125
    totalPrice: number         // e.g. 440
    sessionType: string        // "workout" | "therapy" | "combo"
}

/**
 * Generate a filled receipt image using Gemini's image editing capabilities.
 * Takes the blank receipt template and fills in client details.
 * Returns the filled receipt as a PNG Buffer, or null on failure.
 */
export async function generateReceipt(data: ReceiptData): Promise<Buffer | null> {
    try {
        // Read the blank receipt template
        const templatePath = path.join(process.cwd(), "public", "images", "receipt-yasir-blank.png")
        const imageData = fs.readFileSync(templatePath)
        const base64Image = imageData.toString("base64")

        // Build the session date descriptions for the prompt
        const months = [...new Set(data.sessionDates.map(d => d.toLocaleString("en-US", { month: "long" })))]
        const year = data.sessionDates[0].getFullYear()
        const dayNumbers = data.sessionDates.map(d => d.getDate())
        const numberOfVisits = data.sessionDates.length

        const dateDescription = data.sessionDates
            .map(d => d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" }))
            .join(", ")

        const treatmentType = data.sessionType === "therapy"
            ? "Massage Therapy Treatment (already checked)"
            : "Massage Therapy Treatment (already checked)"

        const prompt = `You are filling in a massage therapist receipt form. This is a real official form that needs to be filled in accurately.

IMPORTANT: Keep the entire form EXACTLY as it is — do NOT change, move, or redraw any existing elements (logos, borders, checkboxes, text, signature, phone number, address, membership number). Only ADD text in the blank fields.

Fill in ONLY the following fields with neat, clean, dark text (use a simple sans-serif font style, similar to what you'd write by hand with a pen — like the filled example where someone wrote "Ahmed ROSANALLY"):

1. **CLIENT line**: Write "${data.clientName}" on the blank line next to "CLIENT :"

2. **Year/Month/Day grid** (the calendar grid area):
   - In the "Année/Year" box on the first row: write "${year}"
   - In the "Mois/Month" box on the first row: write "${months[0]}"
   - Place a small "X" mark in the day column(s) for day(s): ${dayNumbers.join(", ")} on the first row

3. **Number of visits**: The "Nombre de visite(s)" section has boxes labeled 1-14 with X marks. Mark an "X" in box number ${numberOfVisits} (the first box already has an X for 1 visit, so put X marks up to ${numberOfVisits}).

4. **Tariff per consultation**: Write "${data.tariffPerSession.toFixed(2)} $" on the line next to "Tarif par consultation"

5. **Montant avant taxe / Amount before tax**: Write "${data.totalPrice.toFixed(2)} $" on the line

6. **Total**: Write "${data.totalPrice.toFixed(2)} $" on the Total line

Do NOT modify anything else on the form. Keep it clean and professional. The text should look handwritten but legible, similar to how "Ahmed ROSANALLY", "2026", "Mars", "125,00 $" were written in the reference.`

        const response = await ai.models.generateContent({
            model: "gemini-2.0-flash-preview-image-generation",
            contents: [
                {
                    role: "user",
                    parts: [
                        { text: prompt },
                        {
                            inlineData: {
                                mimeType: "image/png",
                                data: base64Image,
                            },
                        },
                    ],
                },
            ],
            config: {
                responseModalities: ["TEXT", "IMAGE"],
            },
        })

        // Extract the generated image from the response
        if (response.candidates && response.candidates[0]?.content?.parts) {
            for (const part of response.candidates[0].content.parts) {
                if (part.inlineData?.data) {
                    const buffer = Buffer.from(part.inlineData.data, "base64")
                    console.log(`Receipt generated successfully for ${data.clientName} (${buffer.length} bytes)`)
                    return buffer
                }
            }
        }

        console.error("Gemini response did not contain an image")
        return null
    } catch (error) {
        console.error("Failed to generate receipt:", error)
        return null
    }
}
