import { useEffect, useState } from "react";
import { listCamps } from "./api/client";
import { CreateCampForm } from "./components/CreateCampForm";
import type { Camp } from "./types";

function App() {
  const [camps, setCamps] = useState<Camp[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listCamps()
      .then((data) => setCamps(data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p>Loading camps...</p>;
  if (error) return <p>Error: {error}</p>;

  return (
    <main style={{ padding: "2rem", fontFamily: "system-ui" }}>
      <h1>camp-it</h1>
      <CreateCampForm onCreated={(newCamp) => setCamps([...camps, newCamp])} />
      <ul>
        {camps.map(camp => <li key={camp.id}>
          {camp.name} ({camp.join_code}) - {camp.start_date} to {camp.end_date}
        </li>)}
      </ul>
    </main>
  );
}

export default App;