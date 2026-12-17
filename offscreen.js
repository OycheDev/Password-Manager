"use strict";

let timer = null;
let pending = null;

document.addEventListener("copy", (e) => {
  if (pending === null) return;
  e.clipboardData.setData("text/plain", pending);
  e.preventDefault();
});

function write(text) {
  pending = text;
  const ta = document.getElementById("buf");
  ta.value = text || " ";
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {}
  ta.value = "";
  pending = null;
  return ok;
}

function arm(sec) {
  clearTimeout(timer);
  timer = setTimeout(() => {
    write("");
    timer = null;
    chrome.runtime.sendMessage({ type: "pm-clip-done" }).catch(() => {});
  }, sec * 1000);
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg || msg.target !== "offscreen" || sender.id !== chrome.runtime.id) return;
  if (msg.type === "write") {
    const ok = write(String(msg.text || ""));
    if (msg.sec > 0) arm(msg.sec);
    reply({ ok });
  } else if (msg.type === "arm") {
    arm(msg.sec);
    reply({ ok: true });
  }
});
