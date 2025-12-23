import express from "express";
import fetch from "node-fetch";
import { createClient } from "@supabase/supabase-js";

const app = express();
app.use(express.json());

// ====== ENV (ku beddel server-kaaga) ======
const PAGE_ACCESS_TOKEN = process.env.PAGE_ACCESS_TOKEN; // HA GELIN CHAT
const VERIFY_TOKEN = process.env.VERIFY_TOKEN;           // string aad dooratay
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY; // server key

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

// ====== Webhook Verify ======
app.get("/webhook", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === VERIFY_TOKEN) {
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
});

// ====== Receive Messages ======
app.post("/webhook", async (req, res) => {
  try {
    const entry = req.body.entry?.[0];
    const event = entry?.messaging?.[0];
    if (!event || !event.sender?.id) return res.sendStatus(200);

    const fb_id = event.sender.id;

    // 1) Hubi lead hore
    const { data: existing } = await supabase
      .from("leads")
      .select("id")
      .eq("fb_id", fb_id)
      .single();

    if (existing) return res.sendStatus(200);

    // 2) Qaado user profile
    const profileRes = await fetch(
      `https://graph.facebook.com/${fb_id}?fields=name,profile_pic&access_token=${PAGE_ACCESS_TOKEN}`
    );
    const profile = await profileRes.json();

    // 3) Hel stage default = New
    const { data: stage } = await supabase
      .from("stages")
      .select("id")
      .eq("name", "New")
      .single();

    // 4) Insert lead (MESSAGE LAMA KEYDINAYO)
    await supabase.from("leads").insert({
      fb_id,
      full_name: profile.name || null,
      profile_pic: profile.profile_pic || null,
      stage_id: stage?.id || null,
    });

    return res.sendStatus(200);
  } catch (err) {
    console.error(err);
    return res.sendStatus(200);
  }
});

// ====== Start ======
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log("Webhook running on", PORT));
