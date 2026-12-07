/* Agência de Canais — Frontend App & SSE Sync */

(function () {
  let state = null;
  let searchFilter = "";
  let firstFit = false;
  let openModalKind = null;
  let openModalId = null;
  let demoMode = false;
  let demoSeq = 0;

  const els = {
    modeBadge: document.getElementById("mode-badge"),
    statHouses: document.getElementById("stat-houses"),
    statAgents: document.getElementById("stat-agents"),
    statWorking: document.getElementById("stat-working"),
    statWaiting: document.getElementById("stat-waiting"),
    statEnergy: document.getElementById("stat-energy"),
    approvalCount: document.getElementById("approval-count"),
    btnApprovals: document.getElementById("btn-approvals"),
    btnCensorship: document.getElementById("btn-censorship"),
    btnProduceAll: document.getElementById("btn-produce-all"),
    btnNewChannel: document.getElementById("btn-new-channel"),
    btnLights: document.getElementById("btn-lights"),
    btnFit: document.getElementById("btn-fit"),
    btnConfig: document.getElementById("btn-config"),
    searchInput: document.getElementById("search-input"),
    sidebarList: document.getElementById("sidebar-list"),
    activityDrawer: document.getElementById("activity-drawer"),
    activityToggle: document.getElementById("activity-toggle"),
    activityLatest: document.getElementById("activity-latest"),
    activityBody: document.getElementById("activity-body"),
    modalBackdrop: document.getElementById("modal-backdrop"),
    modalTitle: document.getElementById("modal-title"),
    modalContent: document.getElementById("modal-content"),
    modalClose: document.getElementById("modal-close"),
  };

  const map = new window.AgenciaCanvas.AgenciaMap(
    document.getElementById("agencia-canvas"),
    (kind, payload) => {
      if (kind === "house") openHouseModal(payload.id);
      else if (kind === "new_channel") openNewChannelModal();
      else if (kind === "lab") openLabModal();
      else if (kind === "correio") openCorreioModal();
      else if (kind === "config") openConfigModal();
      else if (kind === "agent") {
        if (payload.house_id === "lab") openLabModal();
        else if (payload.house_id === "city") openConfigModal();
        else openHouseModal(payload.house_id);
      }
    }
  );

  async function api(url, opts = {}) {
    const path = String(url).replace(/^\//, "");
    if (demoMode) return demoApi(path, opts);
    const res = await fetch(path, {
      headers: { "Content-Type": "application/json" },
      ...opts,
    });
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(txt || res.statusText);
    }
    return res.json();
  }

  function applyState(next) {
    state = next;
    map.setState(state);
    if (!firstFit) {
      firstFit = true;
      map.fitToScreen();
    }
    renderTopbar();
    renderSidebar();
    renderActivity();

    // Refresh open modal if needed
    if (!els.modalBackdrop.classList.contains("hidden")) {
      if (openModalKind === "approvals") openApprovalsModal();
      else if (openModalKind === "house" && openModalId) openHouseModal(openModalId);
      else if (openModalKind === "lab") openLabModal();
      else if (openModalKind === "correio") openCorreioModal();
    }
  }

  function allAgents(st) {
    const arr = [...(st.lab_agents || []), ...(st.city_agents || [])];
    for (const h of st.houses || []) arr.push(...(h.agents || []));
    return arr;
  }

  function renderTopbar() {
    const agents = allAgents(state);
    const working = agents.filter((a) => a.status === "working").length;
    const pendingApr = (state.approvals || []).filter((a) => a.status === "pending").length;

    els.modeBadge.textContent = state.mode || "MVP";
    els.modeBadge.className = `badge badge-mode ${state.mode === "REAL" ? "real" : ""}`;

    els.statHouses.textContent = (state.houses || []).length;
    els.statAgents.textContent = agents.length;
    els.statWorking.textContent = working;
    els.statWaiting.textContent = pendingApr;
    els.statEnergy.textContent = `${state.energy ?? 100}%`;
    els.approvalCount.textContent = pendingApr;

    els.btnCensorship.textContent = `Censura: ${state.censorship ? "LIGADA" : "DESLIGADA"}`;
    els.btnCensorship.className = `btn btn-purple ${state.censorship ? "" : "off"}`;
    els.btnLights.textContent = state.lights_on ? "Luzes: ON" : "Luzes: OFF";
  }

  function statusLabel(s) {
    if (s === "working") return "trabalhando";
    if (s === "waiting_approval") return "espera OK";
    if (s === "error") return "erro";
    return "ocioso";
  }

  function renderSidebar() {
    const q = searchFilter.trim().toLowerCase();
    const parts = [];

    // Lab
    const labAgents = (state.lab_agents || []).filter(
      (a) => !q || a.name.toLowerCase().includes(q) || "laboratório".includes(q)
    );
    if (labAgents.length || !q) {
      parts.push(`
        <div class="group-box">
          <div class="group-header" data-open="lab">
            <span>Laboratório de Pesquisa</span>
            <span class="tier-badge">${(state.research_findings || []).length} nichos</span>
          </div>
          ${labAgents
            .map(
              (a) => `
            <div class="agent-row" data-open="lab">
              <div class="agent-left">
                <span class="dot" style="background:${a.color}"></span>
                <span class="agent-name">${a.name}</span>
              </div>
              <span class="agent-status ${a.status}">${statusLabel(a.status)}</span>
            </div>`
            )
            .join("")}
        </div>`);
    }

    // City
    const cityAgents = (state.city_agents || []).filter(
      (a) => !q || a.name.toLowerCase().includes(q) || "cidade".includes(q)
    );
    if (cityAgents.length) {
      parts.push(`
        <div class="group-box">
          <div class="group-header" data-open="correio">
            <span>Cidade (fora das casas)</span>
            <span class="tier-badge">${cityAgents.length}</span>
          </div>
          ${cityAgents
            .map(
              (a) => `
            <div class="agent-row" data-open="${a.role_id === "carteiro" ? "correio" : "config"}">
              <div class="agent-left">
                <span class="dot" style="background:${a.color}"></span>
                <span class="agent-name">${a.name}</span>
              </div>
              <span class="agent-status ${a.status}">${statusLabel(a.status)}</span>
            </div>`
            )
            .join("")}
        </div>`);
    }

    // Buildings (up to 4 channels per Prédio)
    const houses = state.houses || [];
    houses.forEach((h, idx) => {
      const buildingNum = Math.floor(idx / 4) + 1;
      const floorNum = (idx % 4) + 1;
      const houseMatches =
        !q ||
        h.name.toLowerCase().includes(q) ||
        h.label.toLowerCase().includes(q) ||
        h.niche.toLowerCase().includes(q) ||
        `prédio ${buildingNum}`.includes(q) ||
        `predio ${buildingNum}`.includes(q);
      const agents = (h.agents || []).filter((a) => houseMatches || a.name.toLowerCase().includes(q));
      if (!agents.length) return;
      parts.push(`
        <div class="group-box">
          <div class="group-header" data-house="${h.id}">
            <span>P${buildingNum} • ${floorNum}º • ${h.name}</span>
            <span class="group-meta">
              <span class="tier-badge">${h.tier}</span>
              <span class="tier-badge">${h.deliveries || 0}</span>
            </span>
          </div>
          ${agents
            .map(
              (a) => `
            <div class="agent-row" data-house="${h.id}">
              <div class="agent-left">
                <span class="dot" style="background:${a.color}"></span>
                <span class="agent-name">${a.name}</span>
              </div>
              <span class="agent-status ${a.status}">${statusLabel(a.status)}</span>
            </div>`
            )
            .join("")}
        </div>`);
    });

    els.sidebarList.innerHTML = parts.join("");
    els.sidebarList.querySelectorAll("[data-house]").forEach((el) => {
      el.addEventListener("click", () => openHouseModal(el.getAttribute("data-house")));
    });
    els.sidebarList.querySelectorAll("[data-open]").forEach((el) => {
      el.addEventListener("click", () => {
        const k = el.getAttribute("data-open");
        if (k === "lab") openLabModal();
        else if (k === "correio") openCorreioModal();
        else openConfigModal();
      });
    });
  }

  function renderActivity() {
    const acts = state.activities || [];
    if (acts.length) {
      els.activityLatest.textContent = `${acts[0].source}: ${acts[0].message}`;
      els.activityLatest.title = els.activityLatest.textContent;
    }
    els.activityBody.innerHTML = acts
      .slice(0, 40)
      .map((a) => {
        const t = (a.time || "").slice(11, 19);
        return `<div class="act-item ${a.level || "info"}"><span class="act-time">${t}</span><span class="act-src">${a.source}</span><span>${a.message}</span></div>`;
      })
      .join("");
  }

  function showModal(title, html, kind, id = null) {
    openModalKind = kind;
    openModalId = id;
    els.modalTitle.textContent = title;
    els.modalContent.innerHTML = html;
    els.modalBackdrop.classList.remove("hidden");
  }

  function closeModal() {
    openModalKind = null;
    openModalId = null;
    els.modalBackdrop.classList.add("hidden");
  }

  const ANIMATION_OPTIONS = [
    {
      id: "stick_3d",
      short: "Stickman (Wish Toll)",
      label: "Stickman 3D (Ref: Wish Toll / Ricks Clips)",
      directive:
        "Animação estilo Stickman expressivo em cenário 3D (referência Wish Toll / Ricks Clips): personagem palito dinâmico com gestos exagerados, cortes rápidos e narrativa POV / 'E Se'.",
    },
    {
      id: "classic_3d",
      short: "Low Poly (Fern)",
      label: "Low Poly 3D / Diorama (Ref: Fern)",
      directive:
        "Animação estilo Low Poly 3D facetado com dioramas cinematográficos (referência Fern): geometria low-poly limpa, iluminação direcional marcada e movimentos suaves de câmera.",
    },
    {
      id: "vox_doc_3d",
      short: "Doc Motion (Vox)",
      label: "Documentário Motion 2.5D (Ref: Vox)",
      directive:
        "Animação estilo Documentário explicativo 2.5D (referência Vox): quadros informativos flutuantes, mapas, linhas de conexão e estética editorial clara.",
    },
    {
      id: "voxel_3d",
      short: "Blocos / Voxel (Roblox)",
      label: "Blocos / Pixel Voxel 3D (Ref: Roblox)",
      directive:
        "Animação estilo Blocos / Voxel 3D (referência histórias Roblox e explicativos em pixel): personagens e objetos formados por cubos vibrantes e ação dinâmica.",
    },
    {
      id: "realistic_3d",
      short: "3D Realista (Zack D.)",
      label: "3D Explicativo Realista (Ref: Zack D. Films)",
      directive:
        "Animação estilo 3D demonstrativo realista (referência Zack D. Films): iluminação de estúdio limpa, foco visual em mecanismos, corpo ou física com câmera precisa.",
    },
    {
      id: "cartoon_3d",
      short: "Cartoon (Zelva/Kids)",
      label: "Cartoon Estilizado (Ref: Zelva / Infantil)",
      directive:
        "Animação estilo Cartoon colorido e expressivo (referência histórias 2D/3D estilizadas): paleta alegre, formas arredondadas e ritmo leve e envolvente.",
    },
    {
      id: "astronaut_3d",
      short: "Sci-Fi 3D (Cosmos)",
      label: "Espacial / Sci-Fi 3D (Cosmos)",
      directive:
        "Animação estilo Espacial / Sci-Fi 3D: traje espacial com visor reflexivo, anéis orbitais, planetas e iluminação cósmica.",
    },
  ];

  function getAnimOption(id) {
    return ANIMATION_OPTIONS.find((o) => o.id === id) || ANIMATION_OPTIONS[0];
  }

  function buildInitialPrompt(niche, animId, tone) {
    const opt = getAnimOption(animId);
    const nTxt = (niche || "histórias envolventes no YouTube").trim();
    const tTxt = (tone || "envolvente, ágil e claro").trim();
    return `Canal focado em '${nTxt}' com tom ${tTxt}. ${opt.directive} Sempre abrir com hook forte nos 0-3s e finalizar com CTA para curtir e se inscrever.`;
  }

  function openApprovalsModal() {
    const pending = (state.approvals || []).filter((a) => a.status === "pending");
    const html = pending.length
      ? pending
          .map((a) => {
            const pAnim = a.payload?.animation_style || "stick_3d";
            const animSelectHtml =
              a.type === "new_channel"
                ? `<div style="margin-top:8px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                    <label style="font-size:11px;color:var(--muted);">Estilo de Animação Inicial:</label>
                    <select id="apr-anim-${a.id}" style="background:#0d1118;border:1px solid var(--border);color:var(--text);padding:5px 8px;border-radius:6px;">
                      ${ANIMATION_OPTIONS.map((o) => `<option value="${o.id}" ${o.id === pAnim ? "selected" : ""}>${o.label}</option>`).join("")}
                    </select>
                    <button class="btn btn-ghost" data-customize-apr="${a.id}">✎ Editar Prompt & Boneco</button>
                  </div>`
                : "";
            return `
          <div class="card">
            <div class="card-row">
              <div>
                <strong>[${a.house_label}] ${a.title}</strong>
                <div style="color:var(--muted);margin-top:4px;">${a.agent_name} • ${a.summary}</div>
              </div>
              <span class="tier-badge">${a.type}</span>
            </div>
            ${animSelectHtml}
            <div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap;">
              <input id="fb-${a.id}" type="text" placeholder="Feedback opcional para ajuste..." style="flex:1;min-width:200px;background:#0d1118;border:1px solid var(--border);color:var(--text);padding:6px 8px;border-radius:6px;" />
              <button class="btn btn-emerald" data-decide="${a.id}" data-val="approve">✓ Aprovar</button>
              <button class="btn btn-blue" data-decide="${a.id}" data-val="revise">↻ Pedir Ajuste</button>
              <button class="btn btn-danger" data-decide="${a.id}" data-val="reject">✕ Rejeitar</button>
            </div>
          </div>`;
          })
          .join("")
      : `<div class="card">Nenhum item aguardando sua aprovação no momento.</div>`;

    showModal(`Caixa de Aprovação (${pending.length})`, html, "approvals");
    els.modalContent.querySelectorAll("[data-customize-apr]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-customize-apr");
        const apr = pending.find((x) => x.id === id);
        if (apr) {
          const selAnim = document.getElementById(`apr-anim-${id}`)?.value || apr.payload?.animation_style || "stick_3d";
          openNewChannelModal({ ...(apr.payload || {}), animation_style: selAnim }, id);
        }
      });
    });
    els.modalContent.querySelectorAll("[data-decide]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-decide");
        const val = btn.getAttribute("data-val");
        const fb = document.getElementById(`fb-${id}`)?.value || "";
        const selAnim = document.getElementById(`apr-anim-${id}`)?.value || "";
        await api(`api/approvals/${id}/decide`, {
          method: "POST",
          body: JSON.stringify({ decision: val, feedback: fb, animation_style: selAnim }),
        });
      });
    });
  }

  function openHouseModal(houseId) {
    const h = (state.houses || []).find((x) => x.id === houseId);
    if (!h) return closeModal();
    const jobs = (state.jobs || []).filter((j) => j.house_id === houseId);
    const ch = h.character || {};

    const hIdx = (state.houses || []).findIndex((x) => x.id === houseId);
    const buildingNum = hIdx >= 0 ? Math.floor(hIdx / 4) + 1 : 1;
    const floorNum = hIdx >= 0 ? (hIdx % 4) + 1 : 1;
    const animCode = h.animation_style || ch.model || "stick_3d";
    const animLabel = h.animation_style_label || getAnimOption(animCode).label;

    const html = `
      <div class="card">
        <div class="card-row">
          <div>
            <strong>PRÉDIO ${buildingNum} • ${floorNum}º ANDAR — ${h.name}</strong>
            <div style="color:var(--muted);margin-top:4px;">Estilo: <strong>${h.style_label || h.style_key || "Histórias"}</strong> • Nicho: ${h.niche}</div>
            <div style="color:var(--muted);">Tom: ${h.tone}</div>
            ${h.initial_prompt ? `<div style="color:#94a3b8;font-size:11px;margin-top:4px;background:#0d1118;padding:6px 8px;border-radius:6px;border:1px solid var(--border);"><strong>Prompt base:</strong> ${h.initial_prompt.replace(/</g, "&lt;")}</div>` : ""}
            <div style="color:var(--muted);margin-top:4px;display:flex;align-items:center;gap:6px;">
              Apresentador 3D: <strong>${ch.name || "Apresentador"}</strong> (${animLabel} • ${ch.outfit || "jaqueta"})
              <span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${ch.primary_color || "#38bdf8"};border:1px solid #fff;"></span>
              <span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${ch.outfit_color || "#f59e0b"};border:1px solid #fff;"></span>
            </div>
            ${h.voice_profile ? `<div style="color:#67e8f9;font-size:11px;margin-top:4px;">🎙 Voz: <strong>${h.voice_profile.voice || "pt-BR-AntonioNeural"}</strong> (${h.voice_profile.engine || "edge_tts"}, vel. ${h.voice_profile.rate || "+0%"})</div>` : ""}
            <div style="margin-top:8px;display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:6px;">
              ${(h.agents || []).map((ag) => `<div style="background:#0d1118;border:1px solid var(--border);border-radius:6px;padding:6px 8px;font-size:10px;"><strong style="color:${ag.color}">${ag.name}</strong><div style="color:#94a3b8;margin-top:2px;">${ag.mission || ""}</div></div>`).join("")}
            </div>
          </div>
          <span class="tier-badge">Tier ${h.tier} • ${h.deliveries || 0} ${(h.deliveries || 0) === 1 ? "entrega" : "entregas"}</span>
        </div>

        <div style="margin-top:12px;display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <div>
            <label style="display:block;font-size:11px;color:var(--muted);margin-bottom:4px;">Tamanho do Vídeo</label>
            <select id="custom-length" style="width:100%;background:#0d1118;border:1px solid var(--border);color:var(--text);padding:7px 10px;border-radius:6px;">
              <option value="shorts">Shorts / TikTok (30–60s • 9:16)</option>
              <option value="youtube_medium">YouTube Médio (4–6 min • 16:9)</option>
              <option value="youtube_long">YouTube Longo (7–10 min • 16:9)</option>
            </select>
          </div>
          <div>
            <label style="display:block;font-size:11px;color:var(--muted);margin-bottom:4px;">Estilo de Animação (Fixo do Canal)</label>
            <div style="background:#0d1118;border:1px solid var(--border);color:#93c5fd;padding:7px 10px;border-radius:6px;font-weight:600;font-size:12px;">
              🔒 ${animLabel}
            </div>
          </div>
        </div>

        <div style="margin-top:8px;">
          <label style="display:block;font-size:11px;color:var(--muted);margin-bottom:4px;">Prompt básico da história (Pauteiro + Roteirista adaptam ao nicho com Hook 0-3s e CTA)</label>
          <textarea id="custom-topic" rows="2" placeholder="Ex.: Conte a história de um astronauta que descobriu um planeta feito de cristal..." style="width:100%;box-sizing:border-box;background:#0d1118;border:1px solid var(--border);color:var(--text);padding:7px 10px;border-radius:6px;resize:vertical;"></textarea>
        </div>

        <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <input id="custom-ref" type="text" placeholder="Link de referência opcional (inspiração apenas, sem cópia)..." style="flex:1;min-width:220px;background:#0d1118;border:1px solid var(--border);color:var(--text);padding:7px 10px;border-radius:6px;" />
          <button id="btn-start-job" class="btn btn-emerald">▶ Criar Vídeo 3D</button>
          <button id="btn-del-house" class="btn btn-danger">Demolir</button>
        </div>
      </div>

      <div class="card">
        <strong>Esteira desta Casa (${jobs.length} ${jobs.length === 1 ? "vídeo" : "vídeos"})</strong>
        <div style="margin-top:8px;display:flex;flex-direction:column;gap:8px;">
          ${
            jobs.length
              ? jobs
                  .slice(0, 12)
                  .map(
                    (j) => `
                <div style="padding:8px;background:#11161f;border:1px solid var(--border);border-radius:6px;">
                  <div class="card-row">
                    <div>
                      <strong>${j.title}</strong>
                      <div style="color:var(--muted);font-size:11px;">
                        Etapa: <strong style="color:var(--cyan)">${j.stage}</strong>
                        • Motor: <strong>${j.render_engine || "threejs_r186_webgl2"}</strong>
                        • Formato: <strong>${j.aspect_ratio || "auto"}</strong>
                      </div>
                    </div>
                    <button class="btn btn-ghost" data-inspect="${j.id}">Ver Arquivos</button>
                  </div>
                  ${
                    j.files?.video
                      ? `<div class="media-preview">
                          <img src="${j.files.thumbnail}" alt="Thumbnail" />
                          <video src="${j.files.video}" controls></video>
                        </div>`
                      : ""
                  }
                </div>`
                  )
                  .join("")
              : `<div style="color:var(--muted)">Nenhum vídeo na esteira ainda. Clique em "▶ Novo Vídeo".</div>`
          }
        </div>
      </div>`;

    showModal(`${h.label} • ${h.name}`, html, "house", houseId);

    document.getElementById("btn-start-job").addEventListener("click", async () => {
      const topic = document.getElementById("custom-topic").value;
      const reference_url = document.getElementById("custom-ref").value;
      const video_length = document.getElementById("custom-length").value;
      await api(`api/houses/${houseId}/produce`, {
        method: "POST",
        body: JSON.stringify({ topic, reference_url, video_length, aspect_ratio: "auto" }),
      });
    });

    document.getElementById("btn-del-house").addEventListener("click", async () => {
      await api(`api/houses/${houseId}`, { method: "DELETE" });
      closeModal();
    });

    els.modalContent.querySelectorAll("[data-inspect]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const jid = btn.getAttribute("data-inspect");
        const data = await api(`api/jobs/${jid}/files`);
        const docs = Object.entries(data.texts || {})
          .map(([k, v]) => `<div><strong>${k}</strong><pre class="doc-box">${v.replace(/</g, "&lt;")}</pre></div>`)
          .join("");
        showModal(`Arquivos: ${data.job.title}`, docs || "<div class='card'>Sem arquivos ainda.</div>", "job_files");
      });
    });
  }

  function openLabModal() {
    const findings = state.research_findings || [];
    const isRunning = Boolean(state.research_running);
    const html = `
      <div class="card">
        <div class="card-row">
          <div>
            <strong>Laboratório de Pesquisa</strong>
            <div style="color:var(--muted);margin-top:4px;">Caçador de Nichos (Analisa Stickman E Se/POV, Low Poly, Vox, 3D Realista, Voxel, Kids e Cosmos no YouTube)</div>
          </div>
          <button id="btn-run-research" class="btn btn-blue" ${isRunning ? "disabled" : ""}>${isRunning ? "⏳ Analisando YouTube..." : "🔍 Gerar Novos Nichos"}</button>
        </div>
      </div>
      ${
        isRunning
          ? `<div class="card" style="border-color:var(--cyan);">
              <strong>⏳ Retirando ideias antigas e pesquisando novos nichos de história no YouTube...</strong>
              <div style="color:var(--muted);margin-top:4px;">Consultando tendências reais (Wish Toll Stickman, Fern Low Poly, Vox, Zack D. Films, Kids, Cosmos) e calculando RPM.</div>
            </div>`
          : findings.length
            ? findings
                .map(
                  (f, idx) => `
              <div class="card">
                <div class="card-row">
                  <div>
                    <strong>${f.channel_name}</strong>
                    <span class="tier-badge">Score ${f.score}/100 • Tier ${f.tier}</span>
                    ${f.animation_style ? `<span class="tier-badge" style="color:#67e8f9;">${getAnimOption(f.animation_style).short}</span>` : ""}
                    <div style="color:#cbd5e1;margin-top:4px;">Nicho: ${f.niche}</div>
                    <div style="color:var(--muted);font-size:11px;margin-top:3px;">${f.rationale}</div>
                    ${f.youtube_benchmark ? `<div style="color:#38bdf8;font-size:11px;margin-top:2px;">▶ YouTube Ref: ${f.youtube_benchmark}</div>` : ""}
                    ${f.brand_caution ? `<div style="color:#fbbf24;font-size:11px;margin-top:3px;">⚠ Tema sombrio/mistério: score com desconto de 15 pts — revisar monetização antes de aprovar.</div>` : ""}
                    ${f.growth_outlook ? `<div style="color:#86efac;font-size:11px;margin-top:3px;">📈 ${f.growth_outlook}${f.rpm_confidence ? ` RPM estimado (confiança ${f.rpm_confidence}).` : ""}</div>` : ""}
                    ${Array.isArray(f.growth_plan) && f.growth_plan.length ? `<div style="color:var(--muted);font-size:11px;margin-top:3px;">Plano 90 dias: ${f.growth_plan.join(" → ")}</div>` : ""}
                    ${f.target_audience ? `<div style="color:var(--muted);font-size:11px;margin-top:3px;">Público: ${f.target_audience}</div>` : ""}
                    ${f.differentiation ? `<div style="color:var(--muted);font-size:11px;margin-top:3px;">Diferencial: ${f.differentiation}</div>` : ""}
                    ${Array.isArray(f.content_pillars) && f.content_pillars.length ? `<div style="color:var(--muted);font-size:11px;margin-top:3px;">Séries: ${f.content_pillars.join(" • ")}</div>` : ""}
                    <div style="color:var(--muted);font-size:11px;">RPM est.: ${f.rpm_estimate || "$5+"} • Concorrência: ${f.competition || "Média"}</div>
                    ${f.metrics ? `<div style="color:#7dd3fc;font-size:11px;margin-top:3px;">📊 YouTube ao vivo: ${f.metrics.videos_analyzed} vídeos • mediana ${Math.round(f.metrics.median_velocity || 0).toLocaleString("pt-BR")} views/dia • canais novos em alta ${Math.round((f.metrics.breakout_ratio || 0) * 100)}% • recentes ${Math.round((f.metrics.recent_share || 0) * 100)}%</div>` : `<div style="color:#fbbf24;font-size:11px;margin-top:3px;">⚠ Sem sonda ao vivo nesta rodada — score estimado por prior do formato.</div>`}
                  </div>
                  <button class="btn btn-emerald" data-build-niche="${idx}">+ Escolher Animação & Criar</button>
                </div>
              </div>`
                )
                .join("")
            : `<div class="card">Nenhuma pesquisa ativa. Clique em "🔍 Gerar Novos Nichos" para buscar ideias inéditas em todos os nichos do YouTube.</div>`
      }`;

    showModal("Laboratório de Pesquisa", html, "lab");
    const runBtn = document.getElementById("btn-run-research");
    if (runBtn) {
      runBtn.addEventListener("click", async () => {
        runBtn.disabled = true;
        runBtn.textContent = "⏳ Analisando YouTube...";
        await api("api/research/run", { method: "POST", body: "{}" });
      });
    }
    els.modalContent.querySelectorAll("[data-build-niche]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const f = findings[Number(btn.getAttribute("data-build-niche"))];
        openNewChannelModal(f);
      });
    });
  }

  function openCorreioModal() {
    const pkgs = state.mail_packages || [];
    const html = pkgs.length
      ? pkgs
          .map(
            (p) => `
          <div class="card">
            <div class="card-row">
              <div>
                <strong>${p.title}</strong>
                <div style="color:var(--muted);font-size:11px;">${p.house_label} (${p.channel_name}) • ${p.duration_sec}s • ${p.size_kb} KB</div>
              </div>
              <a class="btn btn-blue" href="${p.video_url}" download="${p.id}.mp4" style="text-decoration:none;">⬇ Baixar MP4</a>
            </div>
            <div class="media-preview">
              <img src="${p.thumb_url}" alt="Thumb" />
              <video src="${p.video_url}" controls></video>
            </div>
          </div>`
          )
          .join("")
      : `<div class="card">O Correio ainda está vazio. Inicie a esteira de uma Casa e aprove a pauta para gerar o vídeo MP4.</div>`;
    showModal(`Correio — Pacotes Prontos (${pkgs.length})`, html, "correio");
  }

  function openNewChannelModal(prefill = null, approvalId = null) {
    const defaultTones = {
      historias: "Narrativo, envolvente e dinâmico",
      universo: "Épico, curioso e inspirador",
      infantil: "Alegre, divertido, leve e educativo",
      curiosidades: "Ágil, claro e surpreendente",
      misterio: "Investigativo, envolvente e cinematográfico",
    };
    const paletteSwatches = ["#38bdf8", "#a855f7", "#4ade80", "#facc15", "#fb7185", "#f97316"];
    const randPrimary = paletteSwatches[Math.floor(Math.random() * paletteSwatches.length)];
    const randOutfit = paletteSwatches[Math.floor(Math.random() * paletteSwatches.length)];
    const p = prefill || {};
    const pStyle = p.style_key || "historias";
    const pTier = p.tier || "B";
    const pAnim = ANIMATION_OPTIONS.some((o) => o.id === p.animation_style) ? p.animation_style : "stick_3d";
    const pTone = p.tone || defaultTones[pStyle] || defaultTones.historias;
    const pPrompt = p.initial_prompt || buildInitialPrompt(p.niche || "", pAnim, pTone);

    const html = `
      <div class="card">
        <div class="form-group">
          <label>Nome do Canal (Faceless)</label>
          <input id="nc-name" placeholder="Ex.: E Se POV Stickman ou Crônicas Low Poly" value="${(p.channel_name || "").replace(/"/g, "&quot;")}" />
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <div class="form-group">
            <label>Estilo / Categoria do Canal</label>
            <select id="nc-style">
              <option value="historias" ${pStyle === "historias" ? "selected" : ""}>Histórias & Entretenimento</option>
              <option value="universo" ${pStyle === "universo" ? "selected" : ""}>Universo, Ciência & Espaço</option>
              <option value="infantil" ${pStyle === "infantil" ? "selected" : ""}>Infantil & Cartoon Divertido</option>
              <option value="curiosidades" ${pStyle === "curiosidades" ? "selected" : ""}>Curiosidades, Fatos & Explicativos</option>
              <option value="misterio" ${pStyle === "misterio" ? "selected" : ""}>Mistério & Investigação</option>
            </select>
          </div>
          <div class="form-group">
            <label>Tier inicial</label>
            <select id="nc-tier">
              <option value="A" ${pTier === "A" ? "selected" : ""}>A</option>
              <option value="B" ${pTier === "B" ? "selected" : ""}>B</option>
              <option value="C" ${pTier === "C" ? "selected" : ""}>C</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label>Nicho específico</label>
          <input id="nc-niche" placeholder="Ex.: Histórias POV Stickman (Wish Toll), história em Low Poly (Fern)..." value="${(p.niche || "").replace(/"/g, "&quot;")}" />
        </div>
        <div class="form-group">
          <label>Tom / Estilo da Narração</label>
          <input id="nc-tone" value="${pTone.replace(/"/g, "&quot;")}" />
        </div>

        <div class="card" style="background:#0d1118;margin-top:8px;">
          <strong style="font-size:12px;">1) Escolha o Estilo de Animação do Canal (7 estilos de referência)</strong>
          <div id="nc-anim-pills" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;">
            ${ANIMATION_OPTIONS.map(
              (o) => `<button type="button" class="btn ${o.id === pAnim ? "btn-blue" : "btn-ghost"}" data-anim-pick="${o.id}" style="font-size:11px;padding:5px 9px;">${o.short}</button>`
            ).join("")}
          </div>
          <div class="form-group" style="margin-top:8px;">
            <label>Estilo de Animação Selecionado (Fixo do Canal)</label>
            <select id="nc-char-model">
              ${ANIMATION_OPTIONS.map((o) => `<option value="${o.id}" ${pAnim === o.id ? "selected" : ""}>${o.label}</option>`).join("")}
            </select>
          </div>
          <div class="form-group" style="margin-top:8px;">
            <label>2) Prompt Inicial do Canal (enviado ao Pauteiro e Roteirista com o estilo escolhido)</label>
            <textarea id="nc-initial-prompt" rows="3" style="width:100%;box-sizing:border-box;background:#0a0e14;border:1px solid var(--border);color:var(--text);padding:7px 10px;border-radius:6px;resize:vertical;">${pPrompt.replace(/</g, "&lt;")}</textarea>
          </div>
        </div>

        <div class="card" style="background:#0d1118;margin-top:8px;">
          <strong style="font-size:12px;">3) Identidade do Boneco Apresentador 3D</strong>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px;">
            <div class="form-group">
              <label>Nome do Boneco</label>
              <input id="nc-char-name" placeholder="Ex.: Stick Max ou Léo LowPoly" />
            </div>
            <div class="form-group">
              <label>Roupa / Acessório</label>
              <select id="nc-char-outfit">
                <option value="jaqueta">Jaqueta</option>
                <option value="capa">Capa</option>
                <option value="gravata">Gravata</option>
                <option value="colete">Colete</option>
                <option value="mochila">Mochila</option>
                <option value="chapeu">Chapéu / Boné</option>
              </select>
            </div>
            <div class="form-group" style="display:flex;gap:10px;align-items:center;">
              <div>
                <label>Cor Boneco</label>
                <input id="nc-char-primary" type="color" value="${randPrimary}" style="height:32px;padding:2px;" />
              </div>
              <div>
                <label>Cor Roupa</label>
                <input id="nc-char-outfit-col" type="color" value="${randOutfit}" style="height:32px;padding:2px;" />
              </div>
            </div>
          </div>
        </div>
        <button id="nc-submit" class="btn btn-emerald" style="margin-top:10px;">Construir Andar no Prédio (Pedreiro)</button>
      </div>`;
    showModal("Novo Canal Faceless (+ Andar)", html, "new_channel");

    const styleSel = document.getElementById("nc-style");
    const nicheInp = document.getElementById("nc-niche");
    const toneInp = document.getElementById("nc-tone");
    const modelSel = document.getElementById("nc-char-model");
    const promptArea = document.getElementById("nc-initial-prompt");
    let promptEdited = false;

    promptArea.addEventListener("input", () => {
      promptEdited = true;
    });

    function syncAnimUI(animId, forcePromptUpdate = false) {
      modelSel.value = animId;
      els.modalContent.querySelectorAll("[data-anim-pick]").forEach((b) => {
        const active = b.getAttribute("data-anim-pick") === animId;
        b.className = `btn ${active ? "btn-blue" : "btn-ghost"}`;
      });
      if (forcePromptUpdate || !promptEdited) {
        promptArea.value = buildInitialPrompt(nicheInp.value, animId, toneInp.value);
      }
    }

    els.modalContent.querySelectorAll("[data-anim-pick]").forEach((btn) => {
      btn.addEventListener("click", () => {
        syncAnimUI(btn.getAttribute("data-anim-pick"), true);
      });
    });

    modelSel.addEventListener("change", () => {
      syncAnimUI(modelSel.value, true);
    });

    nicheInp.addEventListener("input", () => {
      if (!promptEdited) promptArea.value = buildInitialPrompt(nicheInp.value, modelSel.value, toneInp.value);
    });
    toneInp.addEventListener("input", () => {
      if (!promptEdited) promptArea.value = buildInitialPrompt(nicheInp.value, modelSel.value, toneInp.value);
    });

    styleSel.addEventListener("change", () => {
      const sk = styleSel.value;
      toneInp.value = defaultTones[sk] || defaultTones.historias;
      if (!prefill) {
        let nextAnim = "stick_3d";
        if (sk === "infantil") nextAnim = "cartoon_3d";
        else if (sk === "universo") nextAnim = "astronaut_3d";
        else if (sk === "curiosidades") nextAnim = "vox_doc_3d";
        syncAnimUI(nextAnim, false);
      }
    });

    document.getElementById("nc-submit").addEventListener("click", async () => {
      const animStyle = modelSel.value;
      await api("api/houses", {
        method: "POST",
        body: JSON.stringify({
          name: document.getElementById("nc-name").value,
          style_key: styleSel.value,
          animation_style: animStyle,
          initial_prompt: promptArea.value.trim(),
          niche: nicheInp.value,
          tone: toneInp.value,
          tier: document.getElementById("nc-tier").value,
          finding_id: p.id || "",
          approval_id: approvalId || "",
          character: {
            name: document.getElementById("nc-char-name").value.trim(),
            model: animStyle,
            outfit: document.getElementById("nc-char-outfit").value,
            primary_color: document.getElementById("nc-char-primary").value,
            outfit_color: document.getElementById("nc-char-outfit-col").value,
          },
        }),
      });
      closeModal();
    });
  }

  function openConfigModal() {
    const h = state.health || {};
    const html = `
      <div class="card">
        <strong>Saúde do Sistema (Consultório & Servidor)</strong>
        <div style="color:var(--muted);margin-top:6px;">
          FFmpeg/FFprobe: <strong>${h.ffmpeg ? "OK" : "Ausente"}</strong> •
          Modo IA ativo: <strong>${h.llm_mode || "offline"}</strong> •
          Gemini Key: <strong>${h.gemini_configured ? "Configurada" : "Não"}</strong> •
          OpenAI Key: <strong>${h.openai_configured ? "Configurada" : "Não"}</strong>
        </div>
        ${h.key_error ? `<div style="color:#f87171;font-size:12px;margin-top:6px;">⚠ ${h.key_error}</div>` : ""}
      </div>
      <div class="card">
        <div class="form-group">
          <label>Provedor de IA para os Agentes</label>
          <select id="cfg-provider">
            <option value="auto" ${state.llm_provider === "auto" ? "selected" : ""}>Automático (usa chave configurada ou offline)</option>
            <option value="gemini" ${state.llm_provider === "gemini" ? "selected" : ""}>Gemini</option>
            <option value="openai" ${state.llm_provider === "openai" ? "selected" : ""}>OpenAI</option>
            <option value="offline" ${state.llm_provider === "offline" ? "selected" : ""}>Offline (MVP local gratuito)</option>
          </select>
        </div>
        <div class="form-group">
          <label>Chave Gemini API (opcional — salva localmente em .env)</label>
          <input id="cfg-gemini" type="password" placeholder="Deixe vazio para manter a atual" />
        </div>
        <div class="form-group">
          <label>Chave OpenAI API (opcional — salva localmente em .env)</label>
          <input id="cfg-openai" type="password" placeholder="Deixe vazio para manter a atual" />
        </div>
        <div class="form-group">
          <label><input id="cfg-autoapr" type="checkbox" ${state.auto_approve ? "checked" : ""} /> Aprovar pautas automaticamente (pular Caixa de aprovação)</label>
        </div>
        <div class="form-group">
          <label><input id="cfg-tts" type="checkbox" ${state.tts_enabled ? "checked" : ""} /> Gerar narração com voz neural PT-BR (edge-tts / fallback OneCore PT-BR)</label>
        </div>
        <div style="display:flex;gap:8px;">
          <button id="cfg-save" class="btn btn-blue">Salvar Configurações</button>
          <button id="cfg-recharge" class="btn btn-emerald">⚡ Recarregar Energia (100%)</button>
        </div>
      </div>`;
    showModal("Configurações & Servidor", html, "config");

    document.getElementById("cfg-save").addEventListener("click", async () => {
      const payload = {
        llm_provider: document.getElementById("cfg-provider").value,
        auto_approve: document.getElementById("cfg-autoapr").checked,
        tts_enabled: document.getElementById("cfg-tts").checked,
      };
      const gk = document.getElementById("cfg-gemini").value.trim();
      const ok = document.getElementById("cfg-openai").value.trim();
      if (gk) payload.gemini_api_key = gk;
      if (ok) payload.openai_api_key = ok;
      try {
        await api("api/config", { method: "POST", body: JSON.stringify(payload) });
        closeModal();
      } catch (err) {
        alert("Erro ao salvar configuração: " + err.message);
      }
    });

    document.getElementById("cfg-recharge").addEventListener("click", async () => {
      await api("api/config", { method: "POST", body: JSON.stringify({ energy: 100 }) });
    });
  }

  // Wire topbar & controls
  els.btnApprovals.addEventListener("click", openApprovalsModal);
  els.btnNewChannel.addEventListener("click", () => openNewChannelModal(null, null));
  els.btnConfig.addEventListener("click", openConfigModal);
  els.btnFit.addEventListener("click", () => map.fitToScreen());
  els.btnCensorship.addEventListener("click", async () => {
    await api("api/config", { method: "POST", body: JSON.stringify({ censorship: !state.censorship }) });
  });
  els.btnLights.addEventListener("click", async () => {
    await api("api/config", { method: "POST", body: JSON.stringify({ lights_on: !state.lights_on }) });
  });
  els.btnProduceAll.addEventListener("click", async () => {
    await api("api/agencia/produce-all", { method: "POST", body: "{}" });
  });
  els.searchInput.addEventListener("input", (e) => {
    searchFilter = e.target.value;
    if (state) renderSidebar();
  });
  els.activityToggle.addEventListener("click", () => {
    els.activityDrawer.classList.toggle("open");
    document.getElementById("activity-arrow").textContent = els.activityDrawer.classList.contains("open") ? "▼" : "▲";
  });
  els.modalClose.addEventListener("click", closeModal);
  els.modalBackdrop.addEventListener("click", (e) => {
    if (e.target === els.modalBackdrop) closeModal();
  });

  // ===== Modo demonstração (GitHub Pages, sem backend) =====
  const DEMO_ROLES = [
    { role_id: "designer", name: "Designer", color: "#ec4899", mission: "Direção de arte 3D e thumbnail" },
    { role_id: "pauteiro", name: "Pauteiro", color: "#f59e0b", mission: "Pauta original com hook 0-3s" },
    { role_id: "roteirista", name: "Roteirista", color: "#8b5cf6", mission: "Roteiro shot-director e beat sheet" },
    { role_id: "narrador", name: "Narrador", color: "#06b6d4", mission: "Voz neural PT-BR e loudnorm" },
    { role_id: "editor", name: "Editor", color: "#10b981", mission: "Montagem Three.js e sincronia" },
    { role_id: "auditor", name: "Auditor", color: "#ef4444", mission: "Gate final técnico e editorial" },
  ];

  function demoAgents(houseId, zone) {
    return DEMO_ROLES.map((r) => ({
      id: `${houseId}_${r.role_id}`,
      role_id: r.role_id,
      name: r.name,
      color: r.color,
      mission: r.mission,
      verifies: ["Verificação de demonstração"],
      house_id: houseId,
      zone: zone || "house",
      status: "idle",
      task: "",
      progress: 0,
      job_id: null,
    }));
  }

  function demoHouse(id, index, name, niche, styleKey, styleLabel, anim, animLabel, tier, tone, roof, character) {
    return {
      id, index, label: `CANAL ${index}`, name, niche,
      style_key: styleKey, style_label: styleLabel,
      animation_style: anim, animation_style_label: animLabel,
      initial_prompt: `Canal focado em '${niche}' com tom ${tone}. (prompt de demonstração)`,
      voice_profile: { engine: "edge_tts", voice: "pt-BR-AntonioNeural", rate: "+4%", pitch: "-2Hz" },
      tier, tone, roof_color: roof, character, deliveries: 0,
      agents: demoAgents(id),
    };
  }

  function demoState() {
    const houses = [
      demoHouse("casa_1", 1, "Contos da Estrela", "Histórias divertidas e aventuras no espaço para jovens", "universo", "Universo, Ciência & Espaço", "astronaut_3d", "Espacial / Sci-Fi 3D (Cosmos)", "B", "Épico, curioso e inspirador", "#2563eb", { name: "Astro Léo", model: "astronaut_3d", outfit: "capa", primary_color: "#38bdf8", outfit_color: "#f59e0b", skin_color: "#fde68a" }),
      demoHouse("casa_2", 2, "Turma do Lápis 3D", "Histórias infantis animadas e fábulas criativas", "infantil", "Infantil & Cartoon Divertido", "cartoon_3d", "Cartoon Estilizado (Ref: Zelva / Infantil)", "B", "Alegre, leve e divertido", "#16a34a", { name: "Bibi Cartoon", model: "cartoon_3d", outfit: "chapeu", primary_color: "#facc15", outfit_color: "#ec4899", skin_color: "#fed7aa" }),
      demoHouse("casa_3", 3, "Crônicas & Fatos", "Histórias reais, curiosidades e narrativas envolventes", "historias", "Histórias & Entretenimento", "stick_3d", "Stickman 3D (Ref: Wish Toll / Ricks Clips)", "C", "Narrativo, ágil e envolvente", "#f97316", { name: "Stick Max", model: "stick_3d", outfit: "gravata", primary_color: "#4ade80", outfit_color: "#3b82f6", skin_color: "#fef08a" }),
    ];
    houses[0].agents.forEach((a) => {
      if (a.role_id === "roteirista") { a.status = "working"; a.task = "Escrevendo roteiro (demo)"; }
      if (a.role_id === "editor") { a.status = "working"; a.task = "Montando cenas (demo)"; }
    });
    return {
      version: 2, agency_name: "Agência de Canais", mode: "DEMO",
      energy: 100, censorship: true, lights_on: true, auto_approve: false,
      llm_provider: "auto", tts_enabled: true, tts_engine: "edge_tts", tts_default_voice: "pt-BR-AntonioNeural",
      houses,
      lab_agents: [
        { id: "lab_cacador", role_id: "cacador_nichos", name: "Caçador de Nichos", color: "#38bdf8", mission: "Analisa tendências do YouTube", verifies: [], house_id: "lab", zone: "lab", status: "idle", task: "", progress: 0, job_id: null },
        { id: "lab_analista", role_id: "analista_viabilidade", name: "Analista de Viabilidade", color: "#34d399", mission: "Score, RPM e concorrência", verifies: [], house_id: "lab", zone: "lab", status: "idle", task: "", progress: 0, job_id: null },
      ],
      city_agents: [
        { id: "city_pedreiro", role_id: "pedreiro", name: "Pedreiro", color: "#fb923c", mission: "Constrói novos canais", verifies: [], house_id: "city", zone: "city", status: "idle", task: "", progress: 0, job_id: null },
        { id: "city_demolidor", role_id: "demolidor", name: "Demolidor", color: "#f87171", mission: "Remove canais", verifies: [], house_id: "city", zone: "city", status: "idle", task: "", progress: 0, job_id: null },
        { id: "city_desempenho", role_id: "analista_desempenho", name: "Analista de Desempenho", color: "#60a5fa", mission: "Métricas dos canais", verifies: [], house_id: "city", zone: "city", status: "idle", task: "", progress: 0, job_id: null },
        { id: "city_carteiro", role_id: "carteiro", name: "Carteiro", color: "#fbbf24", mission: "Entregas e correio", verifies: [], house_id: "city", zone: "city", status: "idle", task: "", progress: 0, job_id: null },
        { id: "city_shorteiro", role_id: "shorteiro", name: "Shorteiro", color: "#c084fc", mission: "Cortes e Shorts", verifies: [], house_id: "city", zone: "city", status: "idle", task: "", progress: 0, job_id: null },
      ],
      jobs: [
        { id: "job_demo_1", house_id: "casa_1", title: "O planeta que chove vidro", stage: "aguardando aprovação", render_engine: "demo", aspect_ratio: "9:16", files: {} },
      ],
      approvals: [
        { id: "demo_apr_1", type: "video", house_id: "casa_1", house_label: "CANAL 1", title: "O planeta que chove vidro", agent_name: "Auditor", summary: "Vídeo de demonstração aguardando sua aprovação", status: "pending", payload: {}, job_id: "job_demo_1" },
      ],
      mail_packages: [],
      research_findings: [
        { channel_name: "Mistérios em 60s", score: 87, tier: "A", niche: "Curiosidades rápidas em formato vertical", rationale: "Exemplo demo: no servidor local, este texto traz a demanda medida no YouTube.", youtube_benchmark: "Canais de curiosidades 9:16", rpm_estimate: "$8+", competition: "Média", animation_style: "vox_doc_3d", metrics: { videos_analyzed: 24, distinct_channels: 11, median_velocity: 18400, breakout_ratio: 0.5, recent_share: 0.62, score: 87 }, target_audience: "Jovens curiosos 16-30", differentiation: "Exemplo demo: no servidor local, o diferencial é escrito a partir das métricas medidas.", content_pillars: ["Mistério do Dia", "E Se Acontecesse?", "Ranking Impossível"], growth_outlook: "Crescimento alto (72/100): 3 canais novos já vencendo nos destaques; ritmo dos vencedores ~8 vídeos/mês.", rpm_confidence: "média", growth_plan: ["Validar com 6 Shorts", "Sustentar 3 vídeos/semana", "Escalar a série vencedora"] },
        { channel_name: "Fábulas do Quintal", score: 79, tier: "B", niche: "Fábulas infantis com moral leve", rationale: "Exemplo demo: no servidor local, este texto traz a demanda medida no YouTube.", youtube_benchmark: "Canais kids de fábulas", rpm_estimate: "$5+", competition: "Alta", animation_style: "cartoon_3d", metrics: { videos_analyzed: 19, distinct_channels: 13, median_velocity: 9200, breakout_ratio: 0.33, recent_share: 0.47, score: 79 } },
      ],
      research_running: false,
      seen_niche_names: [],
      activities: [
        { source: "Agência", message: "Modo demonstração ativo: dados de exemplo, produção real no servidor local.", time: "", level: "info" },
        { source: "CANAL 1", message: "Roteirista e Editor trabalhando no vídeo demo.", time: "", level: "info" },
      ],
      health: { ffmpeg: false, llm_mode: "demo (sem backend)", errors: 0, gemini_configured: false, openai_configured: false, key_error: "" },
    };
  }

  function demoActivity(source, message) {
    state.activities = [{ source, message, time: "", level: "info" }, ...(state.activities || [])].slice(0, 60);
  }

  function demoProduce(house, topic) {
    if (!house) return;
    const job = {
      id: `job_demo_${++demoSeq}`, house_id: house.id,
      title: (topic || "").trim() || `Vídeo demo ${demoSeq} — ${house.name}`,
      stage: "pauta e roteiro", render_engine: "demo", aspect_ratio: "auto", files: {},
    };
    state.jobs = [job, ...(state.jobs || [])];
    house.agents.forEach((a) => { a.status = "working"; a.task = `Produzindo: ${job.title}`; a.job_id = job.id; });
    demoActivity(house.label, `Produção demo iniciada: ${job.title}`);
    applyState(state);
    setTimeout(() => {
      job.stage = "aguardando aprovação";
      house.agents.forEach((a) => { a.status = a.role_id === "auditor" ? "waiting_approval" : "idle"; a.task = ""; });
      state.approvals = [{
        id: `demo_apr_${++demoSeq}`, type: "video", house_id: house.id, house_label: house.label,
        title: job.title, agent_name: "Auditor", summary: "Vídeo de demonstração pronto para aprovação",
        status: "pending", payload: {}, job_id: job.id,
      }, ...(state.approvals || [])];
      demoActivity(house.label, `Vídeo demo aguardando aprovação: ${job.title}`);
      applyState(state);
    }, 3500);
  }

  function demoApi(path, opts = {}) {
    const method = (opts.method || "GET").toUpperCase();
    const body = opts.body ? JSON.parse(opts.body) : {};
    const findHouse = (id) => (state.houses || []).find((h) => h.id === id);
    let m;
    if (path === "api/state") return state;
    if (path === "api/config" && method === "POST") {
      Object.assign(state, body);
      demoActivity("Agência", "Configuração atualizada (demonstração).");
      applyState(state);
      return { ok: true };
    }
    if (path === "api/houses" && method === "POST") {
      const idx = (state.houses || []).length + 1;
      const palette = ["#2563eb", "#16a34a", "#f97316", "#9333ea", "#0891b2", "#db2777"];
      const house = demoHouse(
        `casa_demo_${++demoSeq}`, idx, body.name || "Novo Canal", body.niche || "Histórias envolventes",
        body.style_key || "historias", "Histórias & Entretenimento",
        body.animation_style || "stick_3d", getAnimOption(body.animation_style || "stick_3d").label,
        body.tier || "C", body.tone || "Envolvente, ágil e claro", palette[(idx - 1) % palette.length],
        { name: "Novo Personagem", model: body.animation_style || "stick_3d", outfit: "capa", primary_color: "#38bdf8", outfit_color: "#f59e0b", skin_color: "#fde68a" }
      );
      if (body.initial_prompt) house.initial_prompt = body.initial_prompt;
      state.houses = [...(state.houses || []), house];
      demoActivity("Pedreiro", `Canal demo criado: ${house.name}`);
      applyState(state);
      return { ok: true, house };
    }
    if ((m = path.match(/^api\/houses\/([^/]+)$/)) && method === "DELETE") {
      state.houses = (state.houses || []).filter((h) => h.id !== m[1]);
      demoActivity("Demolidor", "Canal demo removido.");
      applyState(state);
      return { ok: true };
    }
    if ((m = path.match(/^api\/houses\/([^/]+)\/produce$/)) && method === "POST") {
      demoProduce(findHouse(m[1]), body.topic);
      return { ok: true };
    }
    if (path === "api/agencia/produce-all" && method === "POST") {
      (state.houses || []).forEach((h, i) => setTimeout(() => demoProduce(h, ""), i * 900));
      return { ok: true };
    }
    if ((m = path.match(/^api\/approvals\/([^/]+)\/decide$/)) && method === "POST") {
      const apr = (state.approvals || []).find((a) => a.id === m[1]);
      if (apr) {
        const house = findHouse(apr.house_id);
        const job = (state.jobs || []).find((j) => j.id === apr.job_id) || (state.jobs || []).find((j) => j.house_id === apr.house_id && j.title === apr.title);
        if (body.decision === "approve") {
          apr.status = "approved";
          if (job) job.stage = "concluído (demo)";
          if (house) { house.deliveries = (house.deliveries || 0) + 1; house.agents.forEach((a) => { a.status = "idle"; a.task = ""; }); }
          demoActivity(apr.house_label, `Aprovado (demo): ${apr.title}`);
        } else if (body.decision === "reject") {
          apr.status = "rejected";
          if (job) job.stage = "rejeitado (demo)";
          if (house) house.agents.forEach((a) => { a.status = "idle"; a.task = ""; });
          demoActivity(apr.house_label, `Rejeitado (demo): ${apr.title}`);
        } else {
          apr.summary = `Ajuste pedido: ${body.feedback || "revisar e reenviar"}`;
          if (house) house.agents.forEach((a) => { a.status = "working"; a.task = "Ajustando após feedback (demo)"; });
          demoActivity(apr.house_label, `Ajuste pedido (demo): ${apr.title}`);
          setTimeout(() => { if (house) house.agents.forEach((a) => { a.status = a.role_id === "auditor" ? "waiting_approval" : "idle"; a.task = ""; }); applyState(state); }, 2500);
        }
      }
      applyState(state);
      return { ok: true };
    }
    if (path === "api/research/run" && method === "POST") {
      state.research_running = true;
      (state.lab_agents || []).forEach((a) => { a.status = "working"; a.task = "Pesquisando nichos (demo)"; });
      applyState(state);
      setTimeout(() => {
        state.research_running = false;
        (state.lab_agents || []).forEach((a) => { a.status = "idle"; a.task = ""; });
        state.research_findings = [{
          channel_name: `Nicho Demo ${++demoSeq}`, score: 82, tier: "B",
          niche: "Histórias curtas com reviravolta final", rationale: "Resultado de demonstração do laboratório.",
          youtube_benchmark: "Referência demo", rpm_estimate: "$6+", competition: "Média", animation_style: "stick_3d",
        }, ...(state.research_findings || [])];
        demoActivity("Laboratório", "Pesquisa demo concluída: novo nicho encontrado.");
        applyState(state);
      }, 2200);
      return { ok: true };
    }
    if ((m = path.match(/^api\/jobs\/([^/]+)\/files$/))) {
      const job = (state.jobs || []).find((j) => j.id === m[1]) || { title: "Vídeo demo" };
      return { job, texts: { "roteiro-demo.txt": "Conteúdo de demonstração.\nNo servidor local, aqui aparecem a pauta, o roteiro e os relatórios reais da produção." } };
    }
    return { ok: true };
  }

  function startDemoMode() {
    demoMode = true;
    document.body.classList.add("demo-mode");
    const banner = document.getElementById("demo-banner");
    if (banner) banner.classList.remove("hidden");
    applyState(demoState());
  }

  // Boot: tenta o backend local; sem backend (GitHub Pages), entra em modo demonstração.
  (async () => {
    try {
      const res = await fetch("api/state", { headers: { "Content-Type": "application/json" } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      applyState(await res.json());
      const sse = new EventSource("api/events");
      sse.addEventListener("state", (ev) => {
        try {
          applyState(JSON.parse(ev.data));
        } catch (err) {
          console.error(err);
        }
      });
    } catch (err) {
      startDemoMode();
    }
  })();
})();
