let selectedFile = null;

document.getElementById("attach").onclick = () => document.getElementById("picker").click();

document.getElementById("picker").onchange = e => {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    const base64Data = reader.result.split(",")[1];
    selectedFile = {
      name: file.name,
      mime_type: file.type || "application/octet-stream",
      data: base64Data
    };
    input.placeholder = `📎 Attached: ${file.name} — Add a question or press Send...`;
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

async function fetchWithRetry(payload, retries = 2) {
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
      await new Promise(r => setTimeout(r, 800));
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
