/* Procedural Pixel-Art Studio Sprites & Tycoon Props for Agência de Canais */

window.AgenciaSprites = (function () {
  function drawPixelRect(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function drawWoodFloor(ctx, x, y, w, h, baseTone = 0) {
    const c1 = baseTone % 2 === 0 ? "#8a5c36" : "#7b5438";
    const c2 = baseTone % 2 === 0 ? "#7a4f2c" : "#6d482f";
    const seam = "rgba(30, 18, 10, 0.28)";
    drawPixelRect(ctx, x, y, w, h, c1);
    const plankH = 8;
    for (let py = 0; py < h; py += plankH) {
      if ((py / plankH) % 2 === 1) {
        drawPixelRect(ctx, x, y + py, w, Math.min(plankH, h - py), c2);
      }
      drawPixelRect(ctx, x, y + py, w, 1, seam);
      const offset = ((py / plankH) % 2) * 18;
      for (let px = offset; px < w; px += 36) {
        drawPixelRect(ctx, x + px, y + py, 1, Math.min(plankH, h - py), seam);
      }
    }
  }

  function drawOfficeDecor(ctx, x, y, w, h, house, tick, lightsOn) {
    // Upper studio wall strip + baseboard
    drawPixelRect(ctx, x, y, w, 24, "#e6dec8");
    drawPixelRect(ctx, x, y + 22, w, 3, "#9c8b6e");

    // Studio window showing sky or starry night
    const wx = x + 12;
    const wy = y + 3;
    drawPixelRect(ctx, wx, wy, 38, 16, "#5c3d24");
    drawPixelRect(ctx, wx + 2, wy + 2, 34, 12, lightsOn ? "#7dd3fc" : "#0f172a");
    if (!lightsOn) {
      drawPixelRect(ctx, wx + 8, wy + 5, 2, 2, "#fef08a");
      drawPixelRect(ctx, wx + 24, wy + 7, 2, 2, "#e2e8f0");
    } else {
      drawPixelRect(ctx, wx + 6, wy + 5, 10, 4, "rgba(255,255,255,0.85)");
    }
    drawPixelRect(ctx, wx + 18, wy + 2, 2, 12, "#5c3d24");

    // Channel framed poster / plaque
    const px = x + 62;
    drawPixelRect(ctx, px, y + 4, 24, 15, "#334155");
    drawPixelRect(ctx, px + 2, y + 6, 20, 11, house.roof_color || "#2563eb");
    drawPixelRect(ctx, px + 8, y + 9, 8, 5, "#fef08a");

    // Trophy shelf (golden play buttons earned from deliveries)
    const sx = x + w - 82;
    drawPixelRect(ctx, sx, y + 16, 44, 3, "#6b4423");
    const trophies = Math.min(4, Math.max(0, house.deliveries || 0));
    for (let i = 0; i < trophies; i++) {
      drawPixelRect(ctx, sx + 4 + i * 10, y + 9, 7, 7, "#fbbf24");
      drawPixelRect(ctx, sx + 6 + i * 10, y + 11, 3, 3, "#78350f");
    }

    // Potted pixel plant in corner
    const plx = x + w - 24;
    const ply = y + 15;
    drawPixelRect(ctx, plx, ply + 2, 10, 7, "#b45309");
    drawPixelRect(ctx, plx - 1, ply + 1, 12, 2, "#d97706");
    drawPixelRect(ctx, plx + 1, ply - 5, 8, 6, "#16a34a");
    drawPixelRect(ctx, plx + 3, ply - 8, 4, 4, "#4ade80");

    // Coffee machine / water cooler on left edge
    drawPixelRect(ctx, x + w - 38, y + 10, 10, 13, "#475569");
    drawPixelRect(ctx, x + w - 36, y + 12, 6, 4, "#38bdf8");
    const steam = Math.floor(tick / 16) % 2;
    drawPixelRect(ctx, x + w - 34, y + 7 - steam, 2, 2, "rgba(255,255,255,0.6)");
  }

  function drawDesk(ctx, x, y, monitorOn, accentColor, roleId, tick) {
    // Office swivel chair back (behind worker)
    drawPixelRect(ctx, x - 9, y + 4, 18, 6, "#334155");

    // Warm wooden studio desk
    drawPixelRect(ctx, x - 23, y - 7, 46, 15, "#a46c3b");
    drawPixelRect(ctx, x - 23, y - 7, 46, 3, "#c58a54");
    drawPixelRect(ctx, x - 23, y + 6, 46, 2, "#6e4320");
    drawPixelRect(ctx, x - 20, y + 8, 5, 6, "#523015");
    drawPixelRect(ctx, x + 15, y + 8, 5, 6, "#523015");

    // Keyboard & coffee mug
    drawPixelRect(ctx, x - 8, y + 1, 16, 3, "#cbd5e1");
    drawPixelRect(ctx, x + 13, y - 2, 4, 4, "#f8fafc");
    drawPixelRect(ctx, x + 14, y - 2, 2, 2, "#78350f");

    // Main monitor (dual-monitor for editor/designer, standard for others)
    const screenCol = monitorOn ? accentColor : "#111827";
    if (roleId === "editor" || roleId === "designer") {
      drawPixelRect(ctx, x - 18, y - 21, 16, 12, "#1e293b");
      drawPixelRect(ctx, x - 16, y - 19, 12, 8, screenCol);
      drawPixelRect(ctx, x + 1, y - 21, 16, 12, "#1e293b");
      drawPixelRect(ctx, x + 3, y - 19, 12, 8, monitorOn ? "#38bdf8" : "#111827");
    } else {
      drawPixelRect(ctx, x - 11, y - 21, 22, 13, "#1e293b");
      drawPixelRect(ctx, x - 9, y - 19, 18, 9, screenCol);
      drawPixelRect(ctx, x - 2, y - 8, 4, 2, "#475569");
    }

    // Monitor code/timeline shimmer when working
    if (monitorOn) {
      const scan = Math.floor(tick / 6) % 3;
      drawPixelRect(ctx, x - 7, y - 17 + scan * 2, 10, 2, "rgba(255,255,255,0.65)");
    }

    // Role-specific desk prop
    if (roleId === "narrador") {
      // Studio boom mic
      drawPixelRect(ctx, x - 19, y - 18, 2, 12, "#64748b");
      drawPixelRect(ctx, x - 19, y - 19, 7, 2, "#94a3b8");
      drawPixelRect(ctx, x - 14, y - 17, 4, 5, "#0f172a");
    } else if (roleId === "pauteiro") {
      // Yellow sticky pad
      drawPixelRect(ctx, x - 19, y - 3, 7, 6, "#fde047");
    } else if (roleId === "roteirista") {
      // Clapperboard on desk corner
      drawPixelRect(ctx, x - 19, y - 5, 8, 6, "#0f172a");
      drawPixelRect(ctx, x - 19, y - 6, 8, 2, "#f8fafc");
    } else if (roleId === "auditor") {
      // Checklist clipboard
      drawPixelRect(ctx, x - 19, y - 4, 7, 7, "#ef4444");
      drawPixelRect(ctx, x - 18, y - 3, 5, 5, "#f8fafc");
    }
  }

  function drawTycoonBubble(ctx, x, y, bg, text, tick) {
    const floatOff = Math.sin(tick * 0.16) * 2.5;
    const bx = x - 18;
    const by = y - 36 + floatOff;
    drawPixelRect(ctx, bx + 1, by + 1, 36, 13, "rgba(0,0,0,0.35)");
    drawPixelRect(ctx, bx, by, 36, 13, bg);
    drawPixelRect(ctx, bx + 1, by + 1, 34, 11, "#0f172a");
    drawPixelRect(ctx, x - 2, by + 13, 4, 3, bg);
    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 8px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(text, x, by + 9);
  }

  function drawWorker(ctx, x, y, agent, tick) {
    const working = agent.status === "working";
    const waiting = agent.status === "waiting_approval";
    const err = agent.status === "error";
    const bob = working ? Math.sin(tick * 0.28) * 1.6 : 0;
    const role = agent.role_id || "";

    // Floor shadow
    ctx.fillStyle = "rgba(0,0,0,0.30)";
    ctx.fillRect(Math.round(x - 8), Math.round(y + 10), 16, 4);

    // Body (shirt/hoodie in role color + collar detail)
    drawPixelRect(ctx, x - 6, y - 2 + bob, 12, 11, agent.color || "#3b82f6");
    drawPixelRect(ctx, x - 3, y - 2 + bob, 6, 2, "rgba(255,255,255,0.35)");

    // Animated typing arms when working
    const armShift = working ? (Math.floor(tick / 5) % 2 === 0 ? -1 : 1) : 0;
    drawPixelRect(ctx, x - 8, y + bob + armShift, 2, 6, agent.color || "#3b82f6");
    drawPixelRect(ctx, x + 6, y + bob - armShift, 2, 6, agent.color || "#3b82f6");

    // Legs
    drawPixelRect(ctx, x - 5, y + 8, 4, 4, "#1e293b");
    drawPixelRect(ctx, x + 1, y + 8, 4, 4, "#1e293b");

    // Head
    drawPixelRect(ctx, x - 5, y - 12 + bob, 10, 10, "#f1c27d");

    // Hair & role accessory
    const hairCols = {
      designer: "#be185d",
      pauteiro: "#78350f",
      roteirista: "#1e293b",
      narrador: "#0f172a",
      editor: "#312e81",
      auditor: "#475569",
    };
    drawPixelRect(ctx, x - 5, y - 14 + bob, 10, 4, hairCols[role] || "#2d1b12");

    // Eyes
    drawPixelRect(ctx, x - 3, y - 8 + bob, 2, 2, "#0f172a");
    drawPixelRect(ctx, x + 1, y - 8 + bob, 2, 2, "#0f172a");

    // Role headwear / glasses
    if (role === "narrador") {
      // Studio headphones
      drawPixelRect(ctx, x - 6, y - 13 + bob, 12, 2, "#06b6d4");
      drawPixelRect(ctx, x - 7, y - 10 + bob, 2, 5, "#06b6d4");
      drawPixelRect(ctx, x + 5, y - 10 + bob, 2, 5, "#06b6d4");
    } else if (role === "designer") {
      // Beret
      drawPixelRect(ctx, x - 6, y - 16 + bob, 11, 3, "#ec4899");
    } else if (role === "pauteiro" || role === "auditor") {
      // Glasses
      drawPixelRect(ctx, x - 4, y - 9 + bob, 3, 3, "rgba(186,230,253,0.45)");
      drawPixelRect(ctx, x + 1, y - 9 + bob, 3, 3, "rgba(186,230,253,0.45)");
    }

    // Crisp Name Tag Pill
    ctx.font = "bold 9px Segoe UI, sans-serif";
    const label = agent.name;
    const tw = ctx.measureText(label).width;
    drawPixelRect(ctx, x - tw / 2 - 5, y + 14, tw + 10, 12, "rgba(15, 20, 30, 0.90)");
    drawPixelRect(ctx, x - tw / 2 - 5, y + 14, 2, 12, agent.color || "#38bdf8");
    ctx.fillStyle = "#f1f5f9";
    ctx.textAlign = "center";
    ctx.fillText(label, x + 1, y + 23);

    // Game Dev Tycoon style floating bubbles
    if (working) {
      const bubbleMap = {
        pauteiro: "PAUTA",
        roteirista: "ROTEIRO",
        designer: "ARTE 3D",
        narrador: "VOZ PT",
        editor: "60 FPS",
        auditor: "QA CHECK",
        cacador_nichos: "NICHOS",
        analista_viabilidade: "SCORE",
        pedreiro: "OBRA",
        carteiro: "ENTREGA",
      };
      drawTycoonBubble(ctx, x, y, agent.color || "#22d3ee", bubbleMap[role] || "ATIVO", tick);
      drawPixelRect(ctx, x - 16, y - 20 + bob, 32, 4, "#0f172a");
      drawPixelRect(
        ctx,
        x - 15,
        y - 19 + bob,
        30 * Math.max(0.2, (agent.progress || 45) / 100),
        2,
        "#22d3ee"
      );
    } else if (waiting) {
      const bounce = Math.sin(tick * 0.22) * 3;
      drawPixelRect(ctx, x - 8, y - 33 + bounce, 16, 15, "#f59e0b");
      drawPixelRect(ctx, x - 7, y - 32 + bounce, 14, 13, "#fbbf24");
      ctx.fillStyle = "#0f172a";
      ctx.font = "bold 11px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("!", x, y - 21 + bounce);
    } else if (err) {
      drawPixelRect(ctx, x - 7, y - 30, 14, 14, "#ef4444");
      ctx.fillStyle = "#fff";
      ctx.font = "bold 10px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("✕", x, y - 19);
    } else {
      const floatY = (tick * 0.35) % 8;
      ctx.fillStyle = "rgba(226,232,240,0.45)";
      ctx.font = "bold 7px monospace";
      ctx.textAlign = "center";
      ctx.fillText("zZ", x + 11, y - 13 - floatY);
    }
  }

  function drawTree(ctx, x, y) {
    drawPixelRect(ctx, x - 4, y + 8, 8, 4, "rgba(0,0,0,0.22)");
    drawPixelRect(ctx, x - 3, y, 6, 11, "#5c3a1a");
    drawPixelRect(ctx, x - 13, y - 14, 26, 17, "#166534");
    drawPixelRect(ctx, x - 10, y - 21, 20, 12, "#15803d");
    drawPixelRect(ctx, x - 6, y - 24, 12, 6, "#22c55e");
  }

  function drawLamp(ctx, x, y, lightsOn) {
    drawPixelRect(ctx, x - 2, y - 18, 4, 22, "#334155");
    drawPixelRect(ctx, x - 5, y - 22, 10, 5, lightsOn ? "#fef08a" : "#fbbf24");
    const grad = ctx.createRadialGradient(x, y - 18, 2, x, y - 18, lightsOn ? 24 : 42);
    grad.addColorStop(0, lightsOn ? "rgba(254, 240, 138, 0.22)" : "rgba(251, 191, 36, 0.42)");
    grad.addColorStop(1, "rgba(253, 224, 71, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y - 18, lightsOn ? 24 : 42, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawVehicle(ctx, x, y, color, isVan) {
    drawPixelRect(ctx, x - 16, y + 6, isVan ? 34 : 26, 4, "rgba(0,0,0,0.28)");
    drawPixelRect(ctx, x - 16, y - 6, isVan ? 34 : 26, 12, color);
    if (isVan) {
      drawPixelRect(ctx, x - 16, y - 1, 34, 3, "#ef4444");
    }
    drawPixelRect(ctx, x - 10, y - 12, isVan ? 20 : 14, 7, "#bae6fd");
    drawPixelRect(ctx, x - 12, y + 5, 6, 4, "#0f172a");
    drawPixelRect(ctx, x + 6, y + 5, 6, 4, "#0f172a");
  }

  function drawCloud(ctx, x, y, scale, lightsOn) {
    const s = scale || 1;
    const fillMain = lightsOn ? "rgba(255, 255, 255, 0.90)" : "rgba(148, 163, 184, 0.20)";
    const fillShade = lightsOn ? "rgba(224, 242, 254, 0.85)" : "rgba(100, 116, 139, 0.16)";
    ctx.fillStyle = fillShade;
    ctx.fillRect(Math.round(x + 4 * s), Math.round(y + 12 * s), Math.round(76 * s), Math.round(16 * s));
    ctx.fillStyle = fillMain;
    ctx.fillRect(Math.round(x), Math.round(y + 8 * s), Math.round(74 * s), Math.round(16 * s));
    ctx.fillRect(Math.round(x + 12 * s), Math.round(y - 2 * s), Math.round(46 * s), Math.round(14 * s));
    ctx.fillRect(Math.round(x + 24 * s), Math.round(y - 10 * s), Math.round(24 * s), Math.round(12 * s));
  }

  return {
    drawPixelRect,
    drawWoodFloor,
    drawOfficeDecor,
    drawDesk,
    drawWorker,
    drawTree,
    drawLamp,
    drawVehicle,
    drawCloud,
  };
})();
