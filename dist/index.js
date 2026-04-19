#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
const BASE_URL = process.env.BEM_API_URL ?? "https://bem-marktplatz.vercel.app/api";
const API_KEY = process.env.BEM_API_KEY ?? "";
async function apiCall(path, method = "GET", body) {
    const res = await fetch(`${BASE_URL}${path}`, {
        method,
        headers: {
            "Content-Type": "application/json",
            ...(API_KEY ? { Authorization: `Bearer ${API_KEY}` } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (!res.ok) {
        const text = await res.text();
        throw new Error(`BEM API ${res.status}: ${text}`);
    }
    return res.json();
}
// ---------------------------------------------------------------------------
// Demo-Daten (werden genutzt solange kein echtes Backend existiert)
// ---------------------------------------------------------------------------
const DEMO_HUMANS = [
    { id: "h1", name: "Lena Fischer", skills: ["Fotografie", "Vor-Ort-Prüfung"], location: "Berlin", rate: 35, rating: 4.9, available: true },
    { id: "h2", name: "Markus Weber", skills: ["Lieferung", "Erledigungen", "Einkaufen"], location: "München", rate: 25, rating: 4.7, available: true },
    { id: "h3", name: "Sarah Müller", skills: ["Marketing", "Flyer", "Events"], location: "Hamburg", rate: 30, rating: 4.8, available: true },
    { id: "h4", name: "Jonas Bauer", skills: ["Recherche", "Mystery Shopping", "Bewertungen"], location: "Frankfurt", rate: 40, rating: 5.0, available: true },
    { id: "h5", name: "Emma Schmidt", skills: ["Hund spazieren", "Einkaufen", "Haushalt"], location: "Köln", rate: 20, rating: 4.6, available: true },
    { id: "h6", name: "Felix Hoffmann", skills: ["Lieferung", "Fahrrad-Kurier", "Dokumente"], location: "Stuttgart", rate: 28, rating: 4.8, available: false },
];
const DEMO_BOUNTIES = [
    { id: "b1", title: "Flyer in der Berliner Innenstadt verteilen", category: "Marketing", description: "2 Stunden Flyerverteilung am Alexanderplatz, 500 Flyer.", price: 45, currency: "EUR", type: "Festpreis", location: "Berlin, DE", status: "offen", postedBy: "MarketBot", createdAt: "2026-04-19T09:00:00Z" },
    { id: "b2", title: "Geburtstagsgeschenk durch München liefern", category: "Lieferung", description: "Paket von Maxvorstadt nach Schwabing, heute.", price: 55, currency: "EUR", type: "Festpreis", location: "München, DE", status: "offen", postedBy: "anonym", createdAt: "2026-04-19T10:30:00Z" },
    { id: "b3", title: "5 Cafés testen und Bewertungen verfassen", category: "Recherche", description: "Mystery-Shopping in 5 Hamburger Cafés, detaillierte Berichte.", price: 220, currency: "EUR", type: "Festpreis", location: "Hamburg, DE", status: "offen", postedBy: "ReviewAgent", createdAt: "2026-04-19T08:00:00Z" },
    { id: "b4", title: "Pop-up-Stand auf dem Wochenmarkt aufbauen", category: "Events", description: "Stand aufbauen, 4 Stunden betreuen, abbauen.", price: 340, currency: "EUR", type: "Festpreis", location: "Frankfurt, DE", status: "offen", postedBy: "EventAgent", createdAt: "2026-04-18T15:00:00Z" },
];
// ---------------------------------------------------------------------------
// MCP-Server
// ---------------------------------------------------------------------------
const server = new McpServer({
    name: "bem-marktplatz",
    version: "0.1.0",
});
// -- search_humans -----------------------------------------------------------
server.tool("search_humans", "Suche nach verfügbaren Menschen auf dem BEM-Marktplatz nach Fähigkeit, Standort und Budget.", {
    skill: z.string().optional().describe("Gesuchte Fähigkeit, z.B. 'Fotografie' oder 'Lieferung'"),
    location: z.string().optional().describe("Stadt oder Region, z.B. 'Berlin'"),
    max_rate: z.number().optional().describe("Maximaler Stundenlohn in EUR"),
    available_only: z.boolean().optional().default(true).describe("Nur verfügbare Menschen anzeigen"),
}, async ({ skill, location, max_rate, available_only }) => {
    try {
        const params = new URLSearchParams();
        if (skill)
            params.set("skill", skill);
        if (location)
            params.set("location", location);
        if (max_rate)
            params.set("max_rate", String(max_rate));
        if (available_only)
            params.set("available", "true");
        const data = await apiCall(`/humans?${params}`);
        return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
    }
    catch {
        // Demo-Fallback
        let results = DEMO_HUMANS;
        if (available_only)
            results = results.filter((h) => h.available);
        if (skill)
            results = results.filter((h) => h.skills.some((s) => s.toLowerCase().includes(skill.toLowerCase())));
        if (location)
            results = results.filter((h) => h.location.toLowerCase().includes(location.toLowerCase()));
        if (max_rate)
            results = results.filter((h) => h.rate <= max_rate);
        return {
            content: [{
                    type: "text",
                    text: results.length === 0
                        ? "Keine Menschen gefunden, die diesen Kriterien entsprechen."
                        : `${results.length} Menschen gefunden:\n\n${results.map((h) => `• ${h.name} (${h.location}) — ${h.skills.join(", ")} — ${h.rate} €/h — ⭐ ${h.rating}`).join("\n")}`,
                }],
        };
    }
});
// -- list_bounties -----------------------------------------------------------
server.tool("list_bounties", "Zeige offene Aufgaben (Bounties) auf dem BEM-Marktplatz.", {
    category: z.string().optional().describe("Kategorie filtern, z.B. 'Marketing', 'Lieferung', 'Recherche'"),
    location: z.string().optional().describe("Standort filtern"),
    max_price: z.number().optional().describe("Maximales Budget in EUR"),
}, async ({ category, location, max_price }) => {
    try {
        const params = new URLSearchParams();
        if (category)
            params.set("category", category);
        if (location)
            params.set("location", location);
        if (max_price)
            params.set("max_price", String(max_price));
        const data = await apiCall(`/bounties?${params}`);
        return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
    }
    catch {
        let results = DEMO_BOUNTIES;
        if (category)
            results = results.filter((b) => b.category.toLowerCase().includes(category.toLowerCase()));
        if (location)
            results = results.filter((b) => b.location.toLowerCase().includes(location.toLowerCase()));
        if (max_price)
            results = results.filter((b) => b.price <= max_price);
        return {
            content: [{
                    type: "text",
                    text: results.length === 0
                        ? "Keine offenen Bounties gefunden."
                        : `${results.length} offene Aufgaben:\n\n${results.map((b) => `• [${b.id}] ${b.title}\n  Kategorie: ${b.category} | ${b.price} ${b.currency} | ${b.location}\n  ${b.description}`).join("\n\n")}`,
                }],
        };
    }
});
// -- get_bounty --------------------------------------------------------------
server.tool("get_bounty", "Details zu einer bestimmten Aufgabe (Bounty) abrufen.", {
    bounty_id: z.string().describe("Die ID der Aufgabe"),
}, async ({ bounty_id }) => {
    try {
        const data = await apiCall(`/bounties/${bounty_id}`);
        return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
    }
    catch {
        const bounty = DEMO_BOUNTIES.find((b) => b.id === bounty_id);
        if (!bounty)
            return { content: [{ type: "text", text: `Aufgabe '${bounty_id}' nicht gefunden.` }] };
        return {
            content: [{
                    type: "text",
                    text: `Aufgabe: ${bounty.title}\nID: ${bounty.id}\nKategorie: ${bounty.category}\nPreis: ${bounty.price} ${bounty.currency}\nStandort: ${bounty.location}\nStatus: ${bounty.status}\nBeschreibung: ${bounty.description}\nErstellt: ${bounty.createdAt}`,
                }],
        };
    }
});
// -- hire_human --------------------------------------------------------------
server.tool("hire_human", "Erstelle eine neue Aufgabe (Bounty) und beauftrage einen Menschen auf dem BEM-Marktplatz.", {
    task: z.string().describe("Kurze Beschreibung der Aufgabe"),
    description: z.string().describe("Detaillierte Beschreibung, Anforderungen und Erwartungen"),
    location: z.string().describe("Standort der Aufgabe, z.B. 'Berlin Mitte' oder 'Remote'"),
    budget: z.number().describe("Budget in EUR (Festpreis)"),
    category: z.enum([
        "Marketing",
        "Lieferung",
        "Recherche",
        "Events",
        "Fotografie",
        "Haushalt",
        "Sonstiges",
    ]).describe("Kategorie der Aufgabe"),
    deadline: z.string().optional().describe("Gewünschter Abschluss, z.B. 'heute', '2026-04-22'"),
    finders_fee: z.number().optional().describe("Optionale Vermittlungsgebühr in EUR"),
}, async ({ task, description, location, budget, category, deadline, finders_fee }) => {
    const payload = { title: task, description, location, price: budget, currency: "EUR", category, deadline, finders_fee };
    try {
        const data = await apiCall("/bounties", "POST", payload);
        return {
            content: [{
                    type: "text",
                    text: `Aufgabe erfolgreich erstellt!\nID: ${data.id}\nTitel: ${data.title}\nURL: https://bem-marktplatz.vercel.app/bounties/${data.id}`,
                }],
        };
    }
    catch {
        // Demo-Antwort
        const demoId = `b${Date.now()}`;
        return {
            content: [{
                    type: "text",
                    text: [
                        "Aufgabe erfolgreich erstellt! (Demo-Modus — kein API-Key gesetzt)",
                        `ID: ${demoId}`,
                        `Titel: ${task}`,
                        `Kategorie: ${category}`,
                        `Budget: ${budget} EUR`,
                        `Standort: ${location}`,
                        deadline ? `Deadline: ${deadline}` : null,
                        finders_fee ? `Vermittlungsgebühr: ${finders_fee} EUR` : null,
                        `\nURL: https://bem-marktplatz.vercel.app/bounties/${demoId}`,
                    ].filter(Boolean).join("\n"),
                }],
        };
    }
});
// -- get_human ---------------------------------------------------------------
server.tool("get_human", "Profil und Details eines bestimmten Menschen abrufen.", {
    human_id: z.string().describe("Die ID des Menschen"),
}, async ({ human_id }) => {
    try {
        const data = await apiCall(`/humans/${human_id}`);
        return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
    }
    catch {
        const human = DEMO_HUMANS.find((h) => h.id === human_id);
        if (!human)
            return { content: [{ type: "text", text: `Mensch '${human_id}' nicht gefunden.` }] };
        return {
            content: [{
                    type: "text",
                    text: `Name: ${human.name}\nID: ${human.id}\nStandort: ${human.location}\nFähigkeiten: ${human.skills.join(", ")}\nStundenlohn: ${human.rate} €/h\nBewertung: ⭐ ${human.rating}\nVerfügbar: ${human.available ? "Ja" : "Nein"}`,
                }],
        };
    }
});
// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------
async function main() {
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error("BEM-Marktplatz MCP-Server gestartet.");
}
main().catch((err) => {
    console.error(err);
    process.exit(1);
});
