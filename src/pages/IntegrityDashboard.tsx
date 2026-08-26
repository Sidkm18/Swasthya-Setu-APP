import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Battery, CheckCircle2, Cloud, LockKeyhole, RefreshCw, ShieldCheck, Thermometer, Wifi, XCircle } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";

type Dashboard = {
  demoMode: boolean;
  syntheticDataLabel: string;
  summary: { activeDevices: number; normalDevices: number; warnings: number; criticalEvents: number; vaccinesOnHold: number };
  devices: Array<{ id: string; facilityName: string; status: string; currentTemperature: number; currentHumidity: number; battery: number; lastSeenAt: string }>;
  anomalies: Array<{ id: string; type: string; severity: string; detectedAt: string; evidence: Record<string, unknown>; recommendedAction: string; affectedBatchId?: string | null }>;
  recentVerifications: Array<{ id: string; vialId: string; result: string; scannedAt: string }>;
};

const scenarios = [
  ["NORMAL", "Normal conditions"],
  ["TEMPERATURE_EXCURSION", "Simulate temperature excursion"],
  ["TAMPER_EVENT", "Simulate tamper event"],
  ["DEVICE_OFFLINE", "Simulate device offline"],
  ["LOW_BATTERY", "Simulate low battery"],
];

function formatTime(value: string) { return new Date(value).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); }

export default function IntegrityDashboard() {
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState("");
  const [error, setError] = useState("");
  const [verificationCode, setVerificationCode] = useState("SSVIAL:VIAL-SS-0001");
  const [verification, setVerification] = useState<any>(null);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/integrity/dashboard", { cache: "no-store" });
      if (!response.ok) throw new Error("Unable to load integrity dashboard");
      setDashboard(await response.json());
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to load integrity dashboard"); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const runScenario = async (scenario: string) => {
    setWorking(scenario); setError("");
    try {
      const response = await fetch(`/api/integrity/demo/${scenario}`, { method: "POST" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Unable to run scenario");
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to run scenario"); }
    finally { setWorking(""); }
  };

  const verify = async () => {
    setWorking("verify"); setError("");
    try {
      const response = await fetch("/api/integrity/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: verificationCode }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Unable to verify vial");
      setVerification(body); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to verify vial"); }
    finally { setWorking(""); }
  };

  const summary = dashboard?.summary;
  const metricCards: Array<[string, number | undefined, React.ComponentType<{ size?: number; className?: string }>]> = [['Active devices', summary?.activeDevices, Wifi], ['Normal', summary?.normalDevices, CheckCircle2], ['Warnings', summary?.warnings, AlertTriangle], ['Critical', summary?.criticalEvents, XCircle], ['On hold', summary?.vaccinesOnHold, LockKeyhole]];
  return <div className="min-h-full bg-gray-50 px-4 py-5 dark:bg-gray-950">
    <div className="mx-auto max-w-3xl space-y-5">
      <header className="flex items-start justify-between gap-4">
        <div><p className="text-xs font-bold uppercase tracking-widest text-primary">Healthcare worker view</p><h1 className="mt-1 text-2xl font-bold">Vaccine Integrity</h1><p className="mt-1 text-sm text-muted-foreground">Sensor monitoring, explainable alerts, and tamper-evident verification.</p></div>
        <Button variant="outline" size="icon" onClick={() => void load()} aria-label="Refresh"><RefreshCw size={16} /></Button>
      </header>
      <div className="flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-800"><Cloud size={15} /> {dashboard?.syntheticDataLabel || "Demo / Synthetic Data"} — real hardware is optional.</div>
      {error && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      {loading && !dashboard ? <div className="rounded-xl border bg-white p-6 text-sm text-muted-foreground">Loading integrity status…</div> : <>
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {metricCards.map(([label, value, Icon]) => <div key={String(label)} className="rounded-xl border bg-white p-3 dark:bg-gray-900"><Icon size={16} className="text-primary" /><p className="mt-3 text-2xl font-bold">{value ?? 0}</p><p className="text-xs text-muted-foreground">{label}</p></div>)}
        </section>
        <section className="rounded-xl border bg-white p-4 dark:bg-gray-900"><div className="flex items-center justify-between"><h2 className="font-bold">Cold-chain devices</h2><span className="text-xs text-muted-foreground">Live API status</span></div><div className="mt-3 space-y-2">{dashboard?.devices.map((device) => <div key={device.id} className="grid gap-2 rounded-lg border p-3 sm:grid-cols-[1fr_auto]"><div><div className="flex items-center gap-2"><span className="font-bold">{device.id}</span><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${device.status === "online" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>{device.status}</span></div><p className="text-xs text-muted-foreground">{device.facilityName}</p></div><div className="flex flex-wrap gap-3 text-xs"><span className="inline-flex items-center gap-1"><Thermometer size={13} /> {device.currentTemperature}°C</span><span>{device.currentHumidity}% RH</span><span className="inline-flex items-center gap-1"><Battery size={13} /> {device.battery}%</span><span className="text-muted-foreground">{formatTime(device.lastSeenAt)}</span></div></div>)}</div></section>
        <section className="rounded-xl border bg-white p-4 dark:bg-gray-900"><div className="flex items-center justify-between"><h2 className="font-bold">Deterministic demo controls</h2><span className="text-xs text-muted-foreground">Same ingestion API as hardware</span></div><div className="mt-3 grid gap-2 sm:grid-cols-2">{scenarios.map(([scenario, label]) => <Button key={scenario} variant={scenario === "NORMAL" ? "outline" : "secondary"} disabled={Boolean(working)} onClick={() => void runScenario(scenario)}>{working === scenario ? "Running…" : label}</Button>)}</div></section>
        <section className="rounded-xl border bg-white p-4 dark:bg-gray-900"><div className="flex items-center gap-2"><ShieldCheck size={18} className="text-primary" /><h2 className="font-bold">Vaccine verification</h2></div><p className="mt-1 text-sm text-muted-foreground">Enter the vial QR payload or vial ID. The result includes the evidence used.</p><div className="mt-3 flex flex-col gap-2 sm:flex-row"><input className="h-10 flex-1 rounded-md border bg-transparent px-3 text-sm" value={verificationCode} onChange={(event) => setVerificationCode(event.target.value)} /><Button onClick={() => void verify()} disabled={Boolean(working)}>{working === "verify" ? "Verifying…" : "Verify vial"}</Button></div>{verification && <div className={`mt-4 rounded-lg border p-4 ${verification.verification.result === "SAFE" ? "border-green-200 bg-green-50" : verification.verification.result === "HOLD" ? "border-amber-200 bg-amber-50" : "border-red-200 bg-red-50"}`}><div className="flex items-center gap-2 text-lg font-bold"><span>{verification.verification.result}</span><span className="text-sm font-normal">{verification.vial.id} · {verification.batch.batchNumber}</span></div><ul className="mt-2 space-y-1 text-sm">{verification.verification.reasons.map((reason: any) => <li key={reason.code}>• {reason.message}{reason.evidence?.currentTemperatureC ? ` (${reason.evidence.currentTemperatureC}°C)` : ""}</li>)}</ul><p className="mt-3 text-xs font-semibold">Provenance: {verification.verification.provenance.valid ? "valid" : "invalid"}</p></div>}</section>
        <section className="rounded-xl border bg-white p-4 dark:bg-gray-900"><h2 className="font-bold">Recent integrity events</h2>{dashboard?.anomalies.length ? <div className="mt-3 space-y-2">{dashboard.anomalies.map((event) => <div key={event.id} className="flex items-start justify-between gap-3 rounded-lg border p-3"><div><p className="text-sm font-bold">{event.type.replaceAll("_", " ")}</p><p className="text-xs text-muted-foreground">{event.affectedBatchId || "Device event"} · {formatTime(event.detectedAt)}</p></div><span className={`rounded-full px-2 py-1 text-[10px] font-bold ${event.severity === "CRITICAL" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700"}`}>{event.severity}</span></div>)}</div> : <p className="mt-2 text-sm text-muted-foreground">No open anomaly events.</p>}</section>
      </>}
      <div className="flex gap-3 text-sm"><Link href="/" className="text-primary underline">Back to parent app</Link><Link href="/pin-status" className="text-primary underline">Legacy PIN lookup</Link></div>
    </div>
  </div>;
}
