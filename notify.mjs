#!/usr/bin/env node
/**
 * Telegram notification helper.
 *
 * Sends a message (or a document attachment) to a chat via the Telegram
 * Bot API. Reads the bot token from ~/.hermes/.env so HTML-specs shares
 * Hermes's bot identity.
 *
 * If a token isn't set up, falls back to console.log so the CLI flow
 * still works for local testing.
 */

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import dotenv from "dotenv";

dotenv.config({ path: path.join(os.homedir(), ".hermes", ".env"), override: true });

const TOKEN = process.env.TELEGRAM_BOT_TOKEN;

/**
 * Send a plain text message.
 */
export async function sendMessage({ chatId, text }) {
  if (!TOKEN) {
    console.log(`[notify] (no token) Would send to ${chatId}:\n${text}`);
    return;
  }
  const res = await fetch(`https://api.telegram.org/bot${TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: "MarkdownV2" }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Telegram sendMessage failed: ${res.status} ${err.slice(0, 200)}`);
  }
}

/**
 * Send a document (file) to a chat.
 */
export async function sendDocument({ chatId, filePath, caption }) {
  if (!TOKEN) {
    console.log(`[notify] (no token) Would send document ${filePath} to ${chatId}`);
    return;
  }
  const form = new FormData();
  form.append("chat_id", String(chatId));
  if (caption) form.append("caption", caption);
  form.append("document", new Blob([fs.readFileSync(filePath)]), path.basename(filePath));
  const res = await fetch(`https://api.telegram.org/bot${TOKEN}/sendDocument`, {
    method: "POST",
    body: form,
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Telegram sendDocument failed: ${res.status} ${err.slice(0, 200)}`);
  }
}
