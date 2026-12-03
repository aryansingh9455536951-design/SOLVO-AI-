fetch("/ping").catch(() => {});

const quotes = [
  "“Gratitude turns what we have into enough.”",
  "“Stillness is where clarity and quiet strength begin.”",
  "“Small moments of appreciation reshape the entire day.”",
  "“Curiosity expands the mind; gratitude anchors the soul.”"
];
const quoteEl = document.getElementById("quote");
if (quoteEl) quoteEl.textContent = quotes[Math.floor(Math.random() * quotes.length)];

// 1. Live Wave Ribbons & Dust Particles
const canvas = document.getElementById("ambient-canvas");
const ctx = canvas.getContext("2d");
let w = 0, h = 0, pts = [], t = 0;

function resize() {
  w = canvas.width = window.innerWidth;
  h = canvas.height = window.innerHeight;
}
window.addEventListener("resize", resize);
resize();

for (let i = 0; i < 45; i++) {
  pts.push({
    x: Math.random() * w,
    y: Math.random() * h,
    r: Math.random() * 1.5 + 0.4,
    vy: -(Math.random() * 0.25 + 0.08),
    a: Math.random() * 0.4 + 0.1
  });
}

function ribbon(baseY, amp, freq, spd) {
  for (let l = 0; l < 8; l++) {
    ctx.beginPath();
    for (let x = 0; x <= w; x += 22) {
      const y = baseY + l * 9 + Math.sin(x * freq + t * spd + l * 0.2) * amp;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = "rgba(255,255,255," + (0.06 * (1 - l / 10)) + ")";
    ctx.stroke();
  }
}

function loop() {
  ctx.clearRect(0, 0, w, h);
  t += 0.008;
  ribbon(h * 0.14, 24, 0.003, 0.9);
  ribbon(h * 0.84, 28, 0.0025, -0.75);

  for (const p of pts) {
    p.y += p.vy;
    if (p.y < -10) {
      p.y = h + 10;
      p.x = Math.random() * w;
    }
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255," + p.a + ")";
    ctx.fill();
  }
  requestAnimationFrame(loop);
}
loop();

// 2. Smart Formatting Engine
function formatText(text) {
  if (window.marked) {
    marked.setOptions({ breaks: true, gfm: true });
    return marked.parse(text);
  }
  return text
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/^### (.*$)/gim, "<h3 style='margin:14px 0 6px;color:#fff;'>$1</h3>")
    .replace(/^## (.*$)/gim, "<h2 style='margin:16px 0 8px;color:#fff;'>$1</h2>")
    .replace(/\*\*(.*?)\*\*/g, "<strong style='color:#fff;'>$1</strong>")
    .replace(/^\* (.*$)/gim, "<li style='margin-left:20px;margin-bottom:6px;'>$1</li>")
    .replace(/\n\n/g, "</p><p style='margin-bottom:12px;'>")
    .replace(/\n/g, "<br>");
}

// 3. Elements, State & Controls
const stage = document.getElementById("stage");
const hero = document.getElementById("hero");
const chips = document.getElementById("chips");
const feed = document.getElementById("feed");
const input = document.getElementById("chat-input");
let history = [];
let isGenerating = false;
let selectedFile = null;

document.querySelectorAll(".chip").forEach(c => {
  c.onclick = () => { input.value = c.dataset.p; input.focus(); };
});

document.getElementById("attach").onclick = () => document.getElementById("picker").click();

document.getElementById("picker").onchange = e => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    selectedFile = {
      name: file.name,
      mime_type: file.type || "application/octet-stream",
      data: reader.result.split(",")[1]
    };
    input.placeholder = `📎 Attached: ${file.name} — Ask a question or press Send...`;
    input.focus();
  };
  reader.readAsDataURL(file);
};

document.getElementById("mic").onclick = () => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return;
  const r = new SR();
  r.onresult = e => { input.value = e.results[0][0].transcript; };
  r.start();
};

function addMsg(role, text, isTemp = false) {
  const row = document.createElement("div");
  row.className = "msg " + role;
  const b = document.createElement("div");
  b.className = "bubble";

  if (role === "ai") {
    b.innerHTML = isTemp ? `<span style="opacity:0.7;">${text}</span>` : formatText(text);
    if (!isTemp && window.renderMathInElement) {
      renderMathInElement(b, {
        delimiters: [
          { left: "$$", right: "$$", display: true },
          { left: "$", right: "$", display: false }
        ]
      });
    }
    if (!isTemp) {
      const copyBtn = document.createElement("button");
      copyBtn.textContent = "Copy answer";
      copyBtn.style.cssText = "display:block;margin-top:10px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.15);color:#9A9AA0;font-size:0.72rem;padding:4px 10px;border-radius:999px;cursor:pointer;";
      copyBtn.onclick = () => {
        navigator.clipboard.writeText(text);
        copyBtn.textContent = "Copied ✓";
        setTimeout(() => copyBtn.textContent = "Copy answer", 1500);
      };
      b.appendChild(copyBtn);
    }
  } else {
    b.textContent = text;
  }

  row.appendChild(b);
  feed.appendChild(row);
  feed.scrollTop = feed.scrollHeight;
  return row;
}

function resetChat() {
  if (isGenerating) return;
  history = [];
  selectedFile = null;
  input.placeholder = "Ask Solvo anything... ✨";
  feed.innerHTML = "";
  feed.classList.remove("visible");
  stage.classList.remove("chat-active");
  hero.classList.remove("hidden");
  chips.classList.remove("hidden");
}

async function fetchWithRetry(payload, retries = 3) {
  for (let i = 0; i <= retries; i++) {
    try {
      const res = await fetch("/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error("Server error " + res.status);
      return await res.json();
    } catch (err) {
      if (i === retries) throw err;
      await new Promise(r => setTimeout(r, 3500));
    }
  }
}

document.getElementById("form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (isGenerating) return;

  const textPrompt = input.value.trim();
  if (!textPrompt && !selectedFile) return;

  const promptToSend = textPrompt || "Please examine this attached file and explain or solve it step-by-step.";
  const displayPrompt = selectedFile ? `📎 [${selectedFile.name}]\n${promptToSend}` : promptToSend;

  isGenerating = true;
  hero.classList.add("hidden");
  chips.classList.add("hidden");
  stage.classList.add("chat-active");
  feed.classList.add("visible");

  addMsg("user", displayPrompt);
  history.push({ role: "user", content: promptToSend });

  const payload = { history, attachment: selectedFile };
  selectedFile = null;
  document.getElementById("picker").value = "";
  input.value = "";
  input.placeholder = "Ask Solvo anything... ✨";

  const wait = addMsg("ai", "Solvo is analyzing & thinking...", true);
  try {
    const data = await fetchWithRetry(payload);
    wait.remove();
    const reply = data.reply || "No response received.";
    addMsg("ai", reply);
    history.push({ role: "assistant", content: reply });
  } catch (err) {
    wait.remove();
    addMsg("ai", "Connection error: " + err.message);
  } finally {
    isGenerating = false;
  }
});
