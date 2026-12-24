import { useEffect, useState } from "react";

const PILLARS = [
  {
    title: "Identify & Prioritize",
    description: "Field teams report urgent needs with geo-location and severity validation.",
  },
  {
    title: "Donate & Match",
    description: "Contributions are matched directly to verified, high-priority relief requirements.",
  },
  {
    title: "Coordinate & Deliver",
    description: "NGOs, suppliers, and volunteers coordinate procurement and live dispatch.",
  },
  {
    title: "Track & Verify",
    description: "QR-verified handoffs and media evidence provide end-to-end transparency.",
  },
];

export default function App() {
  const [apiStatus, setApiStatus] = useState("checking...");

  useEffect(() => {
    fetch("/api/health")
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("Offline"))))
      .then((data) => setApiStatus(data.status ?? "ok"))
      .catch(() => setApiStatus("offline (start server on :5001)"));
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800/80 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500 font-bold text-white">
              A
            </span>
            <span className="text-lg font-semibold tracking-tight">AegisRelief</span>
          </div>
          <span className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-xs text-slate-300">
            API: {apiStatus}
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-16">
        <section className="max-w-3xl space-y-5">
          <p className="text-xs font-semibold uppercase tracking-widest text-indigo-400">
            Right Resource · Right Place · Right Time
          </p>
          <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Transparent, real-time disaster relief coordination.
          </h1>
          <p className="text-base leading-relaxed text-slate-300 sm:text-lg">
            AegisRelief connects donors, NGOs, suppliers, and volunteers in one unified network—eliminating duplication, accelerating aid delivery, and verifying every handoff.
          </p>
        </section>

        <section className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {PILLARS.map((pillar) => (
            <div
              key={pillar.title}
              className="rounded-xl border border-slate-800 bg-slate-900/60 p-5"
            >
              <h2 className="text-base font-semibold text-white">{pillar.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">
                {pillar.description}
              </p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}
