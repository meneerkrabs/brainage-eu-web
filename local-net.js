/**
 * Local Wi-Fi Calculation Battle for Brain Age EU web port.
 *
 * Pure browser WebRTC DataChannel with manual offer/answer exchange:
 * no Worker, no TURN. Same-LAN host candidates connect directly; optional
 * Cloudflare STUN is only included as a fallback when browsers hide LAN IPs
 * behind unresolved mDNS candidates.
 *
 * The DS game's WhComm seam is virtualised by src/platform/web_net.c; this
 * module starts the same native 2-player VS Calc flow and forwards the tiny
 * 8-byte race packets (progress cmd=3, finish cmd=4) over the DataChannel.
 */

const STORE_NAME = "brainage.localnet.name";

function b64encode(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function b64decode(str) {
  const bin = atob(String(str || "").replace(/\s+/g, ""));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

function encodeSignal(type, sdp) {
  return `BG1:${b64encode(JSON.stringify({ v: 1, type, sdp }))}`;
}

function decodeSignal(text) {
  let raw = String(text || "").trim();
  if (raw.startsWith("BG1:")) raw = raw.slice(4);
  const obj = JSON.parse(b64decode(raw));
  if (!obj || obj.v !== 1 || (obj.type !== "offer" && obj.type !== "answer") || typeof obj.sdp !== "string") {
    throw new Error("Ongeldige koppelcode");
  }
  return obj;
}

function waitIceComplete(pc, timeoutMs = 2600) {
  if (pc.iceGatheringState === "complete") return Promise.resolve();
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      pc.removeEventListener("icegatheringstatechange", check);
      resolve();
    };
    const check = () => {
      if (pc.iceGatheringState === "complete") finish();
    };
    pc.addEventListener("icegatheringstatechange", check);
    setTimeout(finish, timeoutMs);
  });
}

export function createLocalNet() {
  const net = {
    mod: null,
    pc: null,
    dc: null,
    role: null, // "host" | "guest"
    connected: false,
    connectedName: "",
    inMatch: false,
    myAid: 0,
    remoteAid: 1,
    lastLocalSeq: 0,
    started: false,
    lastError: "",
    scene: -1,
  };

  let ui = null;
  let pendingName = "Player";
  try {
    pendingName = localStorage.getItem(STORE_NAME) || "Player";
  } catch {
    /* private mode */
  }

  function send(obj) {
    if (net.dc && net.dc.readyState === "open") {
      try {
        net.dc.send(JSON.stringify(obj));
        return true;
      } catch {
        /* fall through */
      }
    }
    return false;
  }

  function setStatus(text, kind = "") {
    if (!ui) return;
    ui.status.textContent = text;
    ui.status.dataset.kind = kind;
  }

  function setConnected(connected) {
    net.connected = connected;
    if (ui) {
      ui.hostBox.classList.toggle("ln-connected", connected && net.role === "host");
      ui.startWrap.hidden = !(connected && net.role === "host");
      ui.guestWait.hidden = !(connected && net.role === "guest");
      ui.answerHostRow.hidden = !(net.role === "host" && needHostAnswer());
      ui.answerGuestRow.hidden = !(net.role === "guest" && !!ui.answerCode.value);
    }
    if (connected) {
      setStatus(net.role === "host" ? "Verbonden. Kies aantal sommen en start." : "Verbonden. Wacht tot de host start.", "ok");
    }
  }

  function needHostAnswer() {
    return net.role === "host" && !!ui?.offerCode.value && !net.connected;
  }

  function resetPeer() {
    if (net.dc) {
      try {
        net.dc.close();
      } catch {
        /* ignore */
      }
    }
    if (net.pc) {
      try {
        net.pc.close();
      } catch {
        /* ignore */
      }
    }
    net.dc = null;
    net.pc = null;
    net.role = null;
    net.connected = false;
    net.inMatch = false;
    net.lastLocalSeq = 0;
    if (ui) {
      ui.offerCode.value = "";
      ui.answerCode.value = "";
      ui.pasteOffer.value = "";
      ui.pasteAnswer.value = "";
      ui.copyOffer.hidden = true;
      ui.copyAnswer.hidden = true;
      ui.answerGuestRow.hidden = true;
      ui.answerHostRow.hidden = true;
      ui.startWrap.hidden = true;
      ui.guestWait.hidden = true;
    }
    setStatus("Kies Host of Join. Houd beide toestellen op hetzelfde wifi-netwerk.");
  }

  function attachChannel(channel) {
    net.dc = channel;
    channel.binaryType = "arraybuffer";
    channel.onopen = () => {
      const name = (ui?.nameInput.value || pendingName || "Player").slice(0, 10) || "Player";
      send({ t: "hello", name, proto: 1 });
      setConnected(true);
    };
    channel.onclose = () => {
      net.connected = false;
      net.inMatch = false;
      if (ui) {
        ui.startWrap.hidden = true;
        ui.guestWait.hidden = true;
      }
      setStatus("Verbinding verbroken.", "err");
    };
    channel.onerror = () => {
      setStatus("WebRTC-verbinding fout.", "err");
    };
    channel.onmessage = (ev) => {
      let msg;
      try {
        msg = JSON.parse(typeof ev.data === "string" ? ev.data : new TextDecoder().decode(ev.data));
      } catch {
        return;
      }
      if (!msg || typeof msg !== "object") return;
      if (msg.t === "hello") {
        net.connectedName = String(msg.name || "").slice(0, 10);
        if (net.role === "host" && ui) {
          ui.opponentLabel.textContent = net.connectedName || "speler";
        }
        return;
      }
      if (msg.t === "start" && net.role === "guest") {
        const players = msg.players || {};
        startLocalBattle(1, msg.seed >>> 0, Number(msg.count) || 30, {
          0: String(players[0] || "Host"),
          1: String(players[1] || pendingName),
        });
        return;
      }
      if (msg.t === "packet" && net.inMatch && net.mod && net.dc) {
        try {
          net.mod._web_net_set_peer_packet(
            net.remoteAid,
            Number(msg.cmd) & 0xff,
            0,
            (Number(msg.payload) || 0) >>> 0
          );
        } catch {
          /* ignore */
        }
        return;
      }
      if (msg.t === "bye") {
        setStatus("Tegenstander heeft de verbinding gesloten.", "err");
        net.inMatch = false;
      }
    };
  }

  function makePeer() {
    const pc = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.cloudflare.com:3478" }] });
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed" || pc.connectionState === "disconnected") {
        setStatus("Verbinding mislukt. Zelfde wifi? Client-isolatie uit?", "err");
      }
    };
    pc.ondatachannel = (ev) => {
      if (net.role === "guest") attachChannel(ev.channel);
    };
    return pc;
  }

  async function hostCreateOffer() {
    resetPeer();
    net.role = "host";
    pendingName = (ui.nameInput.value || "Player").slice(0, 10) || "Player";
    try {
      localStorage.setItem(STORE_NAME, pendingName);
    } catch {
      /* ignore */
    }
    const pc = makePeer();
    net.pc = pc;
    const dc = pc.createDataChannel("brainage", { ordered: true });
    attachChannel(dc);
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await waitIceComplete(pc);
    const code = encodeSignal("offer", pc.localDescription.sdp);
    ui.offerCode.value = code;
    ui.copyOffer.hidden = false;
    ui.answerGuestRow.hidden = true;
    ui.answerHostRow.hidden = false;
    ui.startWrap.hidden = true;
    ui.guestWait.hidden = true;
    setStatus("Offer klaar. Stuur deze code naar de tweede telefoon en plak daar het antwoord terug.");
  }

  async function guestMakeAnswer() {
    const pastedOffer = ui.pasteOffer.value;
    resetPeer();
    ui.pasteOffer.value = pastedOffer;
    net.role = "guest";
    pendingName = (ui.nameInput.value || "Player").slice(0, 10) || "Player";
    try {
      localStorage.setItem(STORE_NAME, pendingName);
    } catch {
      /* ignore */
    }
    let sig;
    try {
      sig = decodeSignal(pastedOffer);
      if (sig.type !== "offer") throw new Error("Geen offer");
    } catch (e) {
      setStatus(`Offer ongeldig: ${e.message}`, "err");
      return;
    }
    try {
      const pc = makePeer();
      net.pc = pc;
      await pc.setRemoteDescription({ type: "offer", sdp: sig.sdp });
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await waitIceComplete(pc);
      const code = encodeSignal("answer", pc.localDescription.sdp);
      ui.answerCode.value = code;
      ui.copyAnswer.hidden = false;
      ui.answerGuestRow.hidden = false;
      ui.answerHostRow.hidden = true;
      setStatus("Antwoord klaar. Stuur deze code terug naar de host en wacht tot hij verbindt.");
    } catch (e) {
      setStatus(`Join mislukt: ${e.message}`, "err");
    }
  }

  async function hostAcceptAnswer() {
    if (net.role !== "host" || !net.pc) return;
    let sig;
    try {
      sig = decodeSignal(ui.pasteAnswer.value);
      if (sig.type !== "answer") throw new Error("Geen answer");
    } catch (e) {
      setStatus(`Antwoord ongeldig: ${e.message}`, "err");
      return;
    }
    try {
      await net.pc.setRemoteDescription({ type: "answer", sdp: sig.sdp });
      setStatus("Answer geaccepteerd. Verbinden…");
    } catch (e) {
      setStatus(`Verbindingsfout: ${e.message}`, "err");
    }
  }

  function startLocalBattle(aid, seed, count, players) {
    if (!net.mod) {
      setStatus("Wasm is nog niet geladen; herlaad de pagina.", "err");
      return;
    }
    const mod = net.mod;
    pendingName = (ui?.nameInput.value || pendingName || "Player").slice(0, 10) || "Player";
    try {
      mod._web_net_set_online_mode(1);
      mod._web_net_set_owner_info(pendingName, aid === 0 ? 2 : 3);
      mod._web_net_set_vs_question_count(count);
      mod._web_net_enter_vs_match(aid, 3, seed >>> 0, count, 0);
    } catch (e) {
      setStatus(`Starten mislukt: ${e?.message || e}`, "err");
      return;
    }
    net.inMatch = true;
    net.myAid = aid;
    net.remoteAid = aid === 0 ? 1 : 0;
    net.lastLocalSeq = mod._web_net_get_local_packet_seq() >>> 0;
    if (ui) ui.panel.hidden = true;
  }

  function hostStartBattle() {
    if (net.role !== "host" || !net.connected || !net.dc) return;
    const count = Number(ui.questionCount.value) || 30;
    const seed = (crypto.getRandomValues(new Uint32Array(1))[0] || Date.now()) >>> 0;
    const hostName = (ui.nameInput.value || "Player").slice(0, 10) || "Player";
    send({
      t: "start",
      seed,
      count,
      players: { 0: hostName, 1: net.connectedName || "Player" },
    });
    startLocalBattle(0, seed, count, { 0: hostName, 1: net.connectedName || "Player" });
  }

  function stopBattle() {
    if (net.mod) {
      try {
        net.mod._web_net_set_online_mode(0);
      } catch {
        /* ignore */
      }
    }
    send({ t: "bye" });
    net.inMatch = false;
    setStatus("Duel gestopt.");
  }

  function open() {
    if (ui) {
      ui.panel.hidden = false;
      if (!net.pc) setStatus("Kies Host of Join. Houd beide toestellen op hetzelfde wifi-netwerk.");
      return;
    }
    const style = document.createElement("style");
    style.textContent = `
      #localnet-panel { position: fixed; inset: 0; z-index: 9999; display: flex; align-items: center; justify-content: center; background: rgba(16, 28, 26, .55); padding: 16px; font-family: inherit; }
      #localnet-panel[hidden] { display: none; }
      .ln-card { width: min(560px, 100%); max-height: 92vh; overflow: auto; background: var(--card, #fffdf8); color: var(--foreground, #172522); border: 1px solid var(--border, #b8c9c3); border-radius: 18px; padding: 18px; box-shadow: 0 18px 60px rgba(0,0,0,.35); display: grid; gap: 10px; }
      .ln-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
      .ln-head h2 { margin: 0; font-size: 1.08rem; }
      .ln-card label { display: grid; gap: 4px; font-size: .78rem; font-weight: 700; letter-spacing: .02em; }
      .ln-card input, .ln-card select, .ln-card textarea { width: 100%; box-sizing: border-box; font: inherit; font-size: .8rem; padding: 8px 10px; border-radius: 10px; border: 1px solid var(--border, #b8c9c3); background: rgba(255,255,255,.65); color: inherit; }
      .ln-card textarea { min-height: 74px; resize: vertical; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: .68rem; }
      .ln-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
      .ln-btn { border: 0; border-radius: 999px; padding: 9px 14px; font: inherit; font-weight: 700; cursor: pointer; background: #1f8a70; color: #fff; }
      .ln-btn.alt { background: #e6f2ee; color: #17342c; border: 1px solid #a9c9bf; }
      .ln-btn.warn { background: #c93838; color: #fff; }
      .ln-btn:disabled { opacity: .45; cursor: default; }
      .ln-status { font-size: .78rem; line-height: 1.35; padding: 8px 10px; border-radius: 10px; background: #eef5f2; }
      .ln-status[data-kind="ok"] { background: #dff3e8; color: #0d543d; }
      .ln-status[data-kind="err"] { background: #fddede; color: #7d1717; }
      .ln-section { border-top: 1px dashed var(--border, #b8c9c3); padding-top: 10px; display: grid; gap: 8px; }
      .ln-pair-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
      @media (max-width: 520px) { .ln-pair-grid { grid-template-columns: 1fr; } }
    `;
    document.head.appendChild(style);
    const wrap = document.createElement("div");
    wrap.innerHTML = `
      <div class="ln-card" role="dialog" aria-modal="true" aria-labelledby="ln-title">
        <div class="ln-head">
          <h2 id="ln-title">Lokaal wifi-duel · Rekenduel</h2>
          <button type="button" class="ln-btn alt" id="ln-close">Sluiten</button>
        </div>
        <label>Naam (max 10 tekens)
          <input id="ln-name" maxlength="10" autocomplete="off" spellcheck="false" value="Player">
        </label>
        <div class="ln-row">
          <button type="button" class="ln-btn" id="ln-host">Ik host</button>
          <button type="button" class="ln-btn alt" id="ln-guest">Ik join</button>
          <button type="button" class="ln-btn alt" id="ln-reset">Opnieuw</button>
        </div>
        <div class="ln-status" id="ln-status">Kies Host of Join.</div>

        <div class="ln-section" id="ln-host-answer" hidden>
          <label>1 · Offer-code (stuur naar de tweede telefoon)
            <textarea id="ln-offer-code" readonly spellcheck="false"></textarea>
          </label>
          <div class="ln-row">
            <button type="button" class="ln-btn alt" id="ln-copy-offer">Kopieer offer</button>
          </div>
          <label>2 · Answer-code van de tweede telefoon hier plakken
            <textarea id="ln-paste-answer" spellcheck="false" placeholder="BG1:..."></textarea>
          </label>
          <div class="ln-row">
            <button type="button" class="ln-btn" id="ln-connect">Verbind</button>
            <span id="ln-opponent"></span>
          </div>
          <div class="ln-row" id="ln-start-wrap" hidden>
            <label>Aantal sommen
              <select id="ln-count">
                <option value="30">30</option>
                <option value="50">50</option>
                <option value="100">100</option>
              </select>
            </label>
            <button type="button" class="ln-btn" id="ln-start">Start duel</button>
          </div>
        </div>

        <div class="ln-section" id="ln-guest-answer" hidden>
          <label>1 · Offer-code van de host hier plakken
            <textarea id="ln-paste-offer" spellcheck="false" placeholder="BG1:..."></textarea>
          </label>
          <div class="ln-row">
            <button type="button" class="ln-btn" id="ln-make-answer">Maak antwoord</button>
          </div>
          <label>2 · Answer-code (stuur terug naar de host)
            <textarea id="ln-answer-code" readonly spellcheck="false"></textarea>
          </label>
          <div class="ln-row">
            <button type="button" class="ln-btn alt" id="ln-copy-answer">Kopieer antwoord</button>
          </div>
          <div class="ln-status" id="ln-guest-wait" hidden>Verbonden. De host start het duel.</div>
        </div>

        <div class="ln-row">
          <button type="button" class="ln-btn warn" id="ln-stop" hidden>Duel stoppen</button>
          <span style="font-size:.72rem;opacity:.7">WebRTC P2P op je netwerk · geen Worker/TURN · Cloudflare STUN als fallback</span>
        </div>
      </div>`;
    document.body.appendChild(wrap);
    const panel = wrap.firstElementChild ? wrap : wrap;
    // wrap itself is the card because innerHTML assigned directly; use it as panel
    panel.id = "localnet-panel";
    const g = (id) => document.getElementById(id);
    ui = {
      panel,
      nameInput: g("ln-name"),
      status: g("ln-status"),
      hostBtn: g("ln-host"),
      guestBtn: g("ln-guest"),
      resetBtn: g("ln-reset"),
      closeBtn: g("ln-close"),
      hostBox: g("ln-host-answer"),
      guestBox: g("ln-guest-answer"),
      offerCode: g("ln-offer-code"),
      copyOffer: g("ln-copy-offer"),
      pasteAnswer: g("ln-paste-answer"),
      connectBtn: g("ln-connect"),
      opponentLabel: g("ln-opponent"),
      startWrap: g("ln-start-wrap"),
      startBtn: g("ln-start"),
      questionCount: g("ln-count"),
      answerGuestRow: g("ln-guest-answer"),
      pasteOffer: g("ln-paste-offer"),
      makeAnswerBtn: g("ln-make-answer"),
      answerCode: g("ln-answer-code"),
      copyAnswer: g("ln-copy-answer"),
      guestWait: g("ln-guest-wait"),
      stopBtn: g("ln-stop"),
      answerHostRow: g("ln-host-answer"),
    };
    // The host panel contains both offer/answer and start controls; the guest
    // panel contains paste-offer/answer. Keep rows visible per role.
    const hostBoxEl = g("ln-host-answer");
    const guestBoxEl = g("ln-guest-answer");
    ui.hostBox = hostBoxEl;
    ui.guestBox = guestBoxEl;
    // The elements above with id ln-host-answer are the host section; adjust
    // aliases used by setStatus/reset logic.
    ui.answerHostRow = hostBoxEl;
    ui.answerGuestRow = guestBoxEl;
    // Rebind copy buttons
    ui.copyOffer = g("ln-copy-offer");
    ui.copyAnswer = g("ln-copy-answer");
    // Override the row visibility helpers by using section visibility:
    const updateVisibility = () => {
      hostBoxEl.hidden = net.role !== "host";
      guestBoxEl.hidden = net.role !== "guest";
      ui.startWrap.hidden = !(net.connected && net.role === "host");
      ui.guestWait.hidden = !(net.connected && net.role === "guest");
      ui.copyOffer.hidden = !ui.offerCode.value;
      ui.copyAnswer.hidden = !ui.answerCode.value;
      ui.stopBtn.hidden = !net.inMatch;
    };
    ui.updateVisibility = updateVisibility;
    const refresh = () => {
      updateVisibility();
      ui.stopBtn.hidden = !net.inMatch;
    };
    const oldSetStatus = setStatus;
    setStatus = (text, kind = "") => {
      oldSetStatus(text, kind);
      refresh();
    };
    // simplify connected handler to call refresh
    const oldSetConnected = setConnected;
    setConnected = (connected) => {
      net.connected = connected;
      if (connected) {
        setStatus(net.role === "host" ? "Verbonden. Kies aantal sommen en start." : "Verbonden. Wacht tot de host start.", "ok");
      }
      refresh();
    };
    ui.nameInput.value = pendingName;
    ui.hostBtn.addEventListener("click", () => hostCreateOffer());
    ui.guestBtn.addEventListener("click", () => {
      net.role = "guest";
      updateVisibility();
      setStatus("Plak de offer-code van de host en tik op Maak antwoord.");
      ui.pasteOffer.focus();
    });
    ui.resetBtn.addEventListener("click", () => {
      resetPeer();
      updateVisibility();
    });
    ui.closeBtn.addEventListener("click", () => {
      panel.hidden = true;
    });
    ui.copyOffer.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(ui.offerCode.value);
        setStatus("Offer gekopieerd. Stuur het naar de tweede telefoon.", "ok");
      } catch {
        ui.offerCode.select();
        setStatus("Selecteer en kopieer de offer-code handmatig.");
      }
    });
    ui.connectBtn.addEventListener("click", () => hostAcceptAnswer());
    ui.copyAnswer.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(ui.answerCode.value);
        setStatus("Antwoord gekopieerd. Stuur het terug naar de host.", "ok");
      } catch {
        ui.answerCode.select();
        setStatus("Selecteer en kopieer de answer-code handmatig.");
      }
    });
    ui.makeAnswerBtn.addEventListener("click", () => guestMakeAnswer());
    ui.startBtn.addEventListener("click", () => hostStartBattle());
    ui.stopBtn.addEventListener("click", () => stopBattle());
    panel.addEventListener("click", (ev) => {
      if (ev.target === panel) panel.hidden = true;
    });
    panel.hidden = false;
    ui.updateVisibility();
    // expose a tiny test hook
    window.__localNet = {
      state: net,
      hostCreateOffer,
      guestMakeAnswer,
      hostAcceptAnswer,
      hostStartBattle,
      startLocalBattle,
      stopBattle,
      open,
    };
  }

  function attachWasm(mod) {
    net.mod = mod;
    try {
      mod._web_net_set_online_mode(0);
    } catch {
      /* ignore */
    }
  }

  function stepFrame(mod = net.mod) {
    if (!mod) return;
    if (net.connected && net.dc && net.dc.readyState === "open" && net.inMatch) {
      const seq = mod._web_net_get_local_packet_seq() >>> 0;
      if (seq !== net.lastLocalSeq) {
        net.lastLocalSeq = seq;
        const cmd = mod._web_net_get_local_packet_cmd() & 0xff;
        const payload = mod._web_net_get_local_packet_payload() >>> 0;
        send({ t: "packet", seq, cmd, payload });
      }
      try {
        mod._web_net_set_link_level(3);
      } catch {
        /* ignore */
      }
    }
  }

  // Wire the quickbar button as soon as the module is created.
  const btn = document.getElementById("btn-wifi");
  if (btn) btn.addEventListener("click", () => open());

  return { attachWasm, stepFrame, open };
}
