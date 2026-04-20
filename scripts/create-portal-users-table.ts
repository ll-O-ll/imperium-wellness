import { loadEnvConfig } from "@next/env";
loadEnvConfig(process.cwd());
import fetch from "node-fetch";

const NHOST_SUBDOMAIN = process.env.NEXT_PUBLIC_NHOST_SUBDOMAIN || "";
const NHOST_REGION = process.env.NEXT_PUBLIC_NHOST_REGION || "";
const ADMIN_SECRET = process.env.NHOST_ADMIN_SECRET || "";

const BASE_URL = `https://${NHOST_SUBDOMAIN}.hasura.${NHOST_REGION}.nhost.run`;
const QUERY_URL = `${BASE_URL}/v2/query`;

async function createTable() {
    console.log(`Sending API request to: ${QUERY_URL}`);

    // Step 1: Create table via run_sql
    const sqlPayload = {
        type: "run_sql",
        args: {
            sql: `
            CREATE TABLE IF NOT EXISTS public.portal_users (
                email text PRIMARY KEY,
                password_hash text NOT NULL,
                created_at timestamp with time zone DEFAULT now()
            );
            `
        }
    };

    try {
        const sqlRes = await fetch(QUERY_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-hasura-admin-secret": ADMIN_SECRET
            },
            body: JSON.stringify(sqlPayload)
        });

        const sqlData = await sqlRes.json();
        
        if (sqlRes.ok) {
            console.log("SQL executed successfully. Table created (if it didn't already exist).");
        } else {
            console.error("SQL Error:", sqlData);
            return;
        }

        const trackPayload = {
            type: "pg_track_table",
            args: {
                source: "default",
                schema: "public",
                name: "portal_users"
            }
        };

        const trackRes = await fetch(`${BASE_URL}/v1/metadata`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-hasura-admin-secret": ADMIN_SECRET
            },
            body: JSON.stringify(trackPayload)
        });

        const trackData = await trackRes.json();

        if (trackRes.ok) {
            console.log("Table successfully tracked in Hasura GraphQL schema.");
        } else if (trackData.code === "already-tracked") {
            console.log("Table is already tracked in Hasura.");
        } else {
            console.error("Track Table Error:", trackData);
        }

    } catch (e: any) {
        console.error("Fetch Error:", e.message);
    }
}

createTable();
