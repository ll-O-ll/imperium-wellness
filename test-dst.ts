import { getAvailableSlots } from './lib/availability';

const march8 = new Date('2026-03-08T00:00:00-05:00'); // the calendar picker returns a local midnight or something similar.
// actually let's just pass new Date(2026, 2, 8) 
const localMarch8 = new Date(2026, 2, 8); // month is 0-indexed, so 2 is March

console.log("Testing availability for", localMarch8.toString());

const slots = getAvailableSlots(localMarch8);

const slot6pm = slots.find(s => s.formattedTime.includes('6:00'));
if (slot6pm) {
    console.log("6 PM slot start time (Date object):", slot6pm.startTime);
    console.log("6 PM slot ISO:", slot6pm.startTime.toISOString());
    console.log("Is it UTC 22:00?", slot6pm.startTime.toISOString().includes('T22:00:00'));
} else {
    console.log("Could not find 6 PM slot");
    console.log("Available slots:", slots.map(s => s.formattedTime).join(', '));
}
