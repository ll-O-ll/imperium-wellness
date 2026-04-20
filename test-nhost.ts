import { insertBookings, getBusySlots } from './lib/nhost';

async function testNhost() {
    console.log("Testing Nhost backend integration...");

    // We are simulating an insert for testing purposes
    const testBoookings = [{
        client_name: "Test User",
        client_email: "test@example.com",
        start_time: new Date("2026-03-10T14:00:00Z").toISOString(),
        end_time: new Date("2026-03-10T15:00:00Z").toISOString(),
        service_type: "single",
        session_type: "workout"
    }];

    console.log("Attempting to insert booking...");
    const insertResult = await insertBookings(testBoookings);
    console.log("Insert Result:", JSON.stringify(insertResult, null, 2));

    console.log("Attempting to fetch busy slots...");
    const fetchResult = await getBusySlots(
        new Date("2026-03-09T00:00:00Z").toISOString(),
        new Date("2026-03-11T00:00:00Z").toISOString()
    );
    console.log("Fetch Result:", JSON.stringify(fetchResult, null, 2));
}

testNhost();
