import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import YugiohApp from "@/yugioh/App";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(true);
  }, []);
  if (!ready) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center gap-3 bg-[#050310] text-amber-200">
        <div className="text-2xl font-black">مبارزة يوغي يو</div>
        <p className="text-sm text-stone-400">جاري تجهيز الحلبة والبطاقات...</p>
      </main>
    );
  }
  return <YugiohApp />;
}
