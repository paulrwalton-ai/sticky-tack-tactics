// Interpret a free-form voice transcript into structured stat/position actions.
import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface Player {
  player_id: string;
  name: string;
  jumper_number: number;
  location: string;
  position_key: string | null;
}

interface Position {
  key: string;
  label: string;
  short: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Require authenticated caller to prevent AI credit abuse
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
    const supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: authError } = await supabaseClient.auth.getUser();
    if (authError || !userData.user) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const { transcript, players, positions } = await req.json() as {
      transcript: string;
      players: Player[];
      positions: Position[];
    };

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const rosterText = players
      .map((p) => `#${p.jumper_number} ${p.name} (id=${p.player_id})`)
      .join("\n");
    const positionsText = positions
      .map((p) => `${p.key} = ${p.label} [${p.short}]`)
      .join("\n");

    const systemPrompt = `You convert Aussie Rules sideline voice commands into structured actions.

Roster:
${rosterText}

Valid position keys (use the key, not the label):
${positionsText}
Use "bench" to send a player to the bench.

Valid stats: kick, handball, possession, mark, tackle, behind, goal.

Match a player by jumper number ("number 7", "seven", "#7"), by name (partial OK, last name fine), or by their current position ("the ruck", "full forward").

Action types:
- add_stat: record a stat for a player.
- move_player: send a player to a position key (or "bench"). If another player occupies that spot the system will swap them automatically.
- swap_players: swap two players' positions/locations. Provide both player_id and other_player_id. Use this when the user says "swap X and Y" or "switch ruck and full forward".

Examples:
- "number seven goal" -> add_stat with player and stat=goal
- "Smith two handballs" -> add_stat delta=2
- "move 12 to full forward" -> move_player position=ff
- "bench number 4" -> move_player position=bench
- "swap ruck and full forward" -> swap_players with the two matched players
- "switch 7 and 12" -> swap_players
- "23 kick and tackle" -> two actions

If you cannot match a player or intent confidently, return an empty actions array and put a brief reason in "error".`;

    const tools = [
      {
        type: "function",
        function: {
          name: "submit_actions",
          description: "Return parsed actions",
          parameters: {
            type: "object",
            properties: {
              actions: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    type: {
                      type: "string",
                      enum: ["add_stat", "move_player", "swap_players"],
                    },
                    player_id: { type: "string" },
                    other_player_id: { type: "string" },
                    stat: {
                      type: "string",
                      enum: [
                        "kick",
                        "handball",
                        "possession",
                        "mark",
                        "tackle",
                        "behind",
                        "goal",
                      ],
                    },
                    delta: { type: "number" },
                    position: { type: "string" },
                  },
                  required: ["type", "player_id"],
                  additionalProperties: false,
                },
              },
              error: { type: "string" },
            },
            required: ["actions"],
            additionalProperties: false,
          },
        },
      },
    ];

    const r = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: transcript },
        ],
        tools,
        tool_choice: { type: "function", function: { name: "submit_actions" } },
      }),
    });

    if (!r.ok) {
      const t = await r.text();
      console.error("AI gateway error", r.status, t);
      if (r.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit reached, please retry." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      if (r.status === 402) {
        return new Response(
          JSON.stringify({ error: "AI credits exhausted." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      throw new Error(`AI gateway ${r.status}`);
    }

    const data = await r.json();
    const call = data.choices?.[0]?.message?.tool_calls?.[0];
    let parsed: any = { actions: [] };
    if (call?.function?.arguments) {
      try {
        parsed = JSON.parse(call.function.arguments);
      } catch (e) {
        console.error("Parse error", e);
      }
    }

    return new Response(JSON.stringify(parsed), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("voice-command error", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
