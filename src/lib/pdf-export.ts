import jsPDF from "jspdf";
import { supabase } from "@/integrations/supabase/client";

interface PlayerInfo {
  id: string;
  name: string;
  jumper_number: number;
  date_of_birth?: string | null;
  team_name?: string | null;
}

export async function exportPlayerPdf(player: PlayerInfo) {
  const { data: events } = await supabase
    .from("stat_events")
    .select("stat,delta,match_id,quarter,game_clock_seconds,created_at")
    .eq("player_id", player.id)
    .order("created_at", { ascending: true });

  const totals: Record<string, number> = {};
  for (const e of (events ?? []) as any[]) {
    totals[e.stat] = (totals[e.stat] ?? 0) + e.delta;
  }

  const doc = new jsPDF();
  let y = 18;
  doc.setFontSize(18);
  doc.text(`${player.name} (#${player.jumper_number})`, 14, y);
  y += 10;
  doc.setFontSize(11);
  if (player.team_name) {
    doc.text(`Team: ${player.team_name}`, 14, y);
    y += 6;
  }
  if (player.date_of_birth) {
    doc.text(`DOB: ${player.date_of_birth}`, 14, y);
    y += 6;
  }
  doc.text(`Exported: ${new Date().toLocaleDateString()}`, 14, y);
  y += 10;

  doc.setFontSize(14);
  doc.text("Career totals", 14, y);
  y += 8;
  doc.setFontSize(11);
  const order = ["kick", "handball", "possession", "mark", "tackle", "goal", "behind"];
  for (const k of order) {
    const v = totals[k] ?? 0;
    doc.text(`${k.charAt(0).toUpperCase() + k.slice(1)}: ${v}`, 18, y);
    y += 6;
  }

  y += 6;
  doc.setFontSize(14);
  doc.text("Event log", 14, y);
  y += 8;
  doc.setFontSize(9);
  for (const e of ((events ?? []) as any[]).slice(0, 200)) {
    if (y > 280) {
      doc.addPage();
      y = 18;
    }
    const ts = new Date(e.created_at).toLocaleString();
    doc.text(
      `${ts} • Q${e.quarter} ${Math.floor(e.game_clock_seconds / 60)}:${String(
        e.game_clock_seconds % 60
      ).padStart(2, "0")} • ${e.stat} ${e.delta > 0 ? "+" : ""}${e.delta}`,
      14,
      y
    );
    y += 5;
  }

  doc.save(`${player.name.replace(/\s+/g, "_")}_stats.pdf`);
}
