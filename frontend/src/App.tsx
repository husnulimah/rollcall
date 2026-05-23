import { useState, useEffect } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { formatDistanceToNow, shortAddr } from "./utils";

const ADDR = import.meta.env.VITE_CONTRACT_ADDRESS as `0x${string}`;
const ABI = [
  { name: "createEvent", type: "function", stateMutability: "nonpayable", inputs: [{ name: "name", type: "string" }, { name: "description", type: "string" }, { name: "startAt", type: "uint256" }, { name: "endAt", type: "uint256" }], outputs: [{ name: "", type: "uint256" }] },
  { name: "checkIn", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "getEvent", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ name: "organizer", type: "address" }, { name: "name", type: "string" }, { name: "description", type: "string" }, { name: "startAt", type: "uint256" }, { name: "endAt", type: "uint256" }, { name: "attendeeCount", type: "uint256" }] },
  { name: "getAttendees", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ name: "", type: "address[]" }] },
  { name: "hasCheckedIn", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }, { name: "who", type: "address" }], outputs: [{ name: "", type: "bool" }] },
  { name: "getMyEventIds", type: "function", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256[]" }] },
  { name: "getAttendedIds", type: "function", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256[]" }] },
  { name: "totalEvents", type: "function", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256" }] },
] as const;

const ACCENT = "#a78bfa";

function EventCard({ id, userAddr, onRefetch }: { id: number; userAddr?: string; onRefetch: () => void }) {
  const { data: ev } = useReadContract({ address: ADDR, abi: ABI, functionName: "getEvent", args: [BigInt(id)] });
  const { data: checkedIn } = useReadContract({ address: ADDR, abi: ABI, functionName: "hasCheckedIn", args: userAddr ? [BigInt(id), userAddr as `0x${string}`] : undefined, query: { enabled: !!userAddr } });
  const { writeContract, isPending } = useWriteContract();
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();
  const { isSuccess } = useWaitForTransactionReceipt({ hash: txHash });
  useEffect(() => { if (isSuccess) onRefetch(); }, [isSuccess]);
  if (!ev) return <div style={{ background: "#1e293b", borderRadius: 10, padding: 14, marginBottom: 8, color: "#475569", fontSize: 13 }}>Loading...</div>;
  const [organizer, name, description, startAt, endAt, attendeeCount] = ev as any;
  const now = Date.now() / 1000;
  const isLive = now >= Number(startAt) && now <= Number(endAt);
  const isPast = now > Number(endAt);
  const isFuture = now < Number(startAt);
  return (
    <div style={{ background: "#1e293b", borderRadius: 10, padding: "14px 16px", marginBottom: 10, borderLeft: `3px solid ${isLive ? "#22c55e" : isPast ? "#475569" : ACCENT}` }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
        <div style={{ fontWeight: 600, color: "#e2e8f0", fontSize: 15 }}>{name}</div>
        <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 10, background: isLive ? "#22c55e22" : isPast ? "#33415522" : ACCENT + "22", color: isLive ? "#22c55e" : isPast ? "#64748b" : ACCENT }}>
          {isLive ? "🟢 LIVE" : isPast ? "Ended" : "Upcoming"}
        </span>
      </div>
      {description && <div style={{ fontSize: 12, color: "#64748b", marginBottom: 8 }}>{description}</div>}
      <div style={{ fontSize: 11, color: "#475569", marginBottom: 8 }}>
        By {shortAddr(organizer)} • {attendeeCount.toString()} attendees
      </div>
      <div style={{ fontSize: 11, color: "#64748b", marginBottom: 10 }}>
        {isFuture ? `Starts ${formatDistanceToNow(Number(startAt))}` : isLive ? `Ends ${formatDistanceToNow(Number(endAt))}` : `Ended ${formatDistanceToNow(Number(endAt))}`}
      </div>
      {isLive && userAddr && !checkedIn && (
        <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "checkIn", args: [BigInt(id)] }, { onSuccess: h => setTxHash(h) })} disabled={isPending} style={{ padding: "7px 16px", background: ACCENT, color: "#fff", border: "none", borderRadius: 6, cursor: "pointer", fontSize: 13, fontWeight: 600 }}>
          {isPending ? "..." : "✓ Check In"}
        </button>
      )}
      {checkedIn && <span style={{ fontSize: 12, color: "#22c55e" }}>✅ You checked in</span>}
    </div>
  );
}

export default function App() {
  const { address } = useAccount();
  const [tab, setTab] = useState<"browse" | "create">("browse");
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [startOffset, setStartOffset] = useState(0); // hours from now
  const [duration, setDuration] = useState(2); // hours
  const [lookupId, setLookupId] = useState("");
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();

  const { writeContract, isPending } = useWriteContract();
  const { isSuccess } = useWaitForTransactionReceipt({ hash: txHash });
  const { data: totalData, refetch } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalEvents" });
  const { data: myIds, refetch: refetchMy } = useReadContract({ address: ADDR, abi: ABI, functionName: "getMyEventIds", query: { enabled: !!address } });
  const { data: attendedIds } = useReadContract({ address: ADDR, abi: ABI, functionName: "getAttendedIds", query: { enabled: !!address } });

  useEffect(() => { if (isSuccess) { refetch(); refetchMy(); setName(""); setDesc(""); setTxHash(undefined); setTab("browse"); } }, [isSuccess]);

  function doCreate() {
    const now = Math.floor(Date.now() / 1000);
    const startAt = BigInt(now + startOffset * 3600);
    const endAt = BigInt(now + startOffset * 3600 + duration * 3600);
    writeContract({ address: ADDR, abi: ABI, functionName: "createEvent", args: [name, desc, startAt, endAt] }, { onSuccess: h => setTxHash(h) });
  }

  const total = Number(totalData ?? 0);
  const myIdList = (myIds as bigint[]) ?? [];
  const attendedList = (attendedIds as bigint[]) ?? [];
  const allIds = Array.from({ length: Math.min(total, 20) }, (_, i) => total - 1 - i).filter(i => i >= 0);

  return (
    <div style={{ minHeight: "100vh", background: "#080b14" }}>
      <div style={{ maxWidth: 600, margin: "0 auto", padding: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
          <div>
            <div style={{ fontSize: 22, fontWeight: 700, color: ACCENT }}>📋 RollCall</div>
            <div style={{ fontSize: 12, color: "#64748b" }}>{total} events created</div>
          </div>
          <ConnectButton />
        </div>

        <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
          {(["browse", "create"] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} style={{ flex: 1, padding: 8, borderRadius: 8, border: "none", cursor: "pointer", background: tab === t ? ACCENT : "#1e293b", color: "#fff", fontWeight: 600, fontSize: 13 }}>
              {t === "browse" ? "Browse Events" : "Create Event"}
            </button>
          ))}
        </div>

        {tab === "browse" && (
          <div>
            <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
              <input value={lookupId} onChange={e => setLookupId(e.target.value)} placeholder="Jump to Event ID..." type="number" style={{ flex: 1, background: "#1e293b", border: "1px solid #334155", borderRadius: 8, padding: "8px 12px", color: "#e2e8f0", fontSize: 13 }} />
            </div>
            {lookupId ? (
              <EventCard id={Number(lookupId)} userAddr={address} onRefetch={refetch} />
            ) : (
              <div>
                <div style={{ color: "#94a3b8", fontSize: 13, marginBottom: 8 }}>Recent events</div>
                {allIds.map(id => <EventCard key={id} id={id} userAddr={address} onRefetch={refetch} />)}
                {address && myIdList.length > 0 && (
                  <div style={{ marginTop: 16 }}>
                    <div style={{ color: "#94a3b8", fontSize: 13, marginBottom: 8 }}>Your events: [{myIdList.map(id => id.toString()).join(", ")}]</div>
                    <div style={{ color: "#94a3b8", fontSize: 13 }}>Attended: [{attendedList.map(id => id.toString()).join(", ")}]</div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {tab === "create" && (
          <div style={{ background: "#1e293b", borderRadius: 12, padding: 20 }}>
            {!address ? <div style={{ textAlign: "center", color: "#64748b", padding: 24 }}>Connect wallet to create events</div> : (
              <>
                <div style={{ marginBottom: 12 }}>
                  <div style={{ color: "#94a3b8", fontSize: 13, marginBottom: 6 }}>Event name</div>
                  <input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Weekly Dev Meetup" style={{ width: "100%", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#e2e8f0", fontSize: 14, boxSizing: "border-box" }} />
                </div>
                <div style={{ marginBottom: 12 }}>
                  <div style={{ color: "#94a3b8", fontSize: 13, marginBottom: 6 }}>Description (optional)</div>
                  <input value={desc} onChange={e => setDesc(e.target.value)} placeholder="Brief description..." style={{ width: "100%", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#e2e8f0", fontSize: 13, boxSizing: "border-box" }} />
                </div>
                <div style={{ marginBottom: 12 }}>
                  <div style={{ color: "#94a3b8", fontSize: 13, marginBottom: 8 }}>Starts in: <span style={{ color: ACCENT }}>{startOffset === 0 ? "Now" : `${startOffset}h`}</span></div>
                  <input type="range" min={0} max={72} value={startOffset} onChange={e => setStartOffset(Number(e.target.value))} style={{ width: "100%", accentColor: ACCENT }} />
                </div>
                <div style={{ marginBottom: 18 }}>
                  <div style={{ color: "#94a3b8", fontSize: 13, marginBottom: 8 }}>Duration: <span style={{ color: ACCENT }}>{duration}h</span></div>
                  <input type="range" min={1} max={72} value={duration} onChange={e => setDuration(Number(e.target.value))} style={{ width: "100%", accentColor: ACCENT }} />
                </div>
                <button onClick={doCreate} disabled={!name || isPending} style={{ width: "100%", padding: 12, background: name ? ACCENT : "#334155", color: "#fff", border: "none", borderRadius: 8, cursor: name ? "pointer" : "not-allowed", fontWeight: 700, fontSize: 15 }}>
                  {isPending ? "Creating..." : isSuccess ? "✅ Created!" : "Create Event"}
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
