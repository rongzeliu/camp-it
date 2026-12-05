import { useState, type SubmitEvent } from "react";
import { createCamp } from "../api/client";
import type { Camp } from "../types";

interface Props {
    onCreated: (camp: Camp) => void;
}

export function CreateCampForm({ onCreated }: Props) {
    const [name, setName] = useState("");
    const [joinCode, setJoinCode] = useState("");
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");
    const [error, setError] = useState<string | null>(null);

    async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
        e.preventDefault(); // stops the browser from reloading the page
        setError(null);
        try {
            const camp = await createCamp({
                name,
                join_code: joinCode,
                start_date: startDate,
                end_date: endDate,
            });
            onCreated(camp);
            setName("");
            setJoinCode("");
            setStartDate("");
            setEndDate("");
        } catch (err) {
            setError(err instanceof Error ? err.message : "Failed to create camp");
        }
    }

    return (
        <form onSubmit={handleSubmit} style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "1.5rem" }}>
            <input
                placeholder="Camp name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
            />
            <input
                placeholder="Join code"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
                required
            />
            <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
            />
            <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
            />
            <button type="submit">Create Camp</button>
            {error && <p style={{ color: "red", width: "100%" }}>{error}</p>}
        </form>
    );
}