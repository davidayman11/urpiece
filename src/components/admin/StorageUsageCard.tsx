"use client";

import { useEffect, useState } from "react";

interface Usage {
  provider: string; error?: string; plan?: string; percent?: number;
  credits?: { used: number; limit: number }; storageBytes?: number; bandwidthBytes?: number; images?: number;
}

const mb = (b = 0) => (b >= 1024 ** 3 ? `${(b / 1024 ** 3).toFixed(2)} GB` : `${(b / 1024 ** 2).toFixed(0)} MB`);

export default function StorageUsageCard() {
  const [u, setU] = useState<Usage | null>(null);
  useEffect(() => {
    fetch("/api/admin/storage-usage").then((r) => r.json()).then(setU).catch(() => setU({ provider: "cloudinary", error: "Could not load" }));
  }, []);
  if (!u || u.provider === "other") return null;

  const pct = Math.min(100, u.percent || 0);
  const tone = pct >= 90 ? "bg-red-500" : pct >= 70 ? "bg-amber-500" : "bg-emerald-500";
  return (
    <div className={`mt-6 bg-white rounded-lg border p-5 ${pct >= 70 ? "border-amber-200" : "border-gray-100"}`}>
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-medium text-gray-800">Photo storage <span className="text-sm text-gray-400 font-normal">· Cloudinary {u.plan ? `(${u.plan})` : ""}</span></h2>
        {!u.error && <span className="text-sm text-gray-600">{pct}% of this month&apos;s free limit used</span>}
      </div>
      {u.error ? (
        <p className="text-sm text-gray-400">{u.error}</p>
      ) : (
        <>
          <div className="h-2.5 bg-gray-100 rounded-full overflow-hidden">
            <div className={`h-full ${tone}`} style={{ width: `${pct}%` }} />
          </div>
          <p className="text-xs text-gray-500 mt-3">
            {u.images ? `${u.images} photos · ` : ""}stored {mb(u.storageBytes)} · downloaded this month {mb(u.bandwidthBytes)}
          </p>
          {pct >= 70 && (
            <p className="text-xs text-amber-700 mt-2">
              {pct >= 90 ? "Almost full! Photos may stop loading soon." : "Getting full."} The limit resets monthly. If this keeps happening, ask for a bigger plan or a second storage.
            </p>
          )}
        </>
      )}
    </div>
  );
}
