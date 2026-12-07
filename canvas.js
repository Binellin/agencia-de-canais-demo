/* Interactive 2D Pixel-Art Canvas Renderer for Agência de Canais */

window.AgenciaCanvas = (function () {
  const S = window.AgenciaSprites;

  class AgenciaMap {
    constructor(canvas, onSelect) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.onSelect = onSelect;
      this.state = null;
      this.tick = 0;

      this.cam = { x: 40, y: 20, zoom: 0.92 };
      this.dragging = false;
      this.dragStart = { x: 0, y: 0 };
      this.camStart = { x: 0, y: 0 };
      this.movedDist = 0;
      this.hitBoxes = [];

      this._bindEvents();
      this._resize();
      window.addEventListener("resize", () => this._resize());
      requestAnimationFrame(() => this._loop());
    }

    setState(st) {
      this.state = st;
    }

    fitToScreen() {
      const houses = this.state?.houses?.length || 3;
      const numBuildings = Math.max(1, Math.ceil(houses / 4));
      const worldW = Math.max(1180, numBuildings * 410 + 60);
      const worldH = 1120;
      const rect = this.canvas.getBoundingClientRect();
      const zx = (rect.width - 40) / worldW;
      const zy = (rect.height - 60) / worldH;
      this.cam.zoom = Math.max(0.35, Math.min(1.25, Math.min(zx, zy)));
      this.cam.x = (rect.width - worldW * this.cam.zoom) / 2;
      this.cam.y = 44;
    }

    _resize() {
      const parent = this.canvas.parentElement;
      const dpr = window.devicePixelRatio || 1;
      const w = parent.clientWidth;
      const h = parent.clientHeight;
      this.canvas.width = w * dpr;
      this.canvas.height = h * dpr;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    _bindEvents() {
      this.canvas.addEventListener("mousedown", (e) => {
        this.dragging = true;
        this.movedDist = 0;
        this.dragStart = { x: e.clientX, y: e.clientY };
        this.camStart = { x: this.cam.x, y: this.cam.y };
      });
      window.addEventListener("mousemove", (e) => {
        if (!this.dragging) return;
        const dx = e.clientX - this.dragStart.x;
        const dy = e.clientY - this.dragStart.y;
        this.movedDist = Math.hypot(dx, dy);
        this.cam.x = this.camStart.x + dx;
        this.cam.y = this.camStart.y + dy;
      });
      window.addEventListener("mouseup", (e) => {
        if (!this.dragging) return;
        this.dragging = false;
        if (this.movedDist < 5) {
          this._handleClick(e);
        }
      });
      this.canvas.addEventListener(
        "wheel",
        (e) => {
          e.preventDefault();
          const rect = this.canvas.getBoundingClientRect();
          const mx = e.clientX - rect.left;
          const my = e.clientY - rect.top;
          const factor = e.deltaY < 0 ? 1.1 : 0.9;
          const nextZoom = Math.max(0.4, Math.min(2.0, this.cam.zoom * factor));
          this.cam.x = mx - ((mx - this.cam.x) / this.cam.zoom) * nextZoom;
          this.cam.y = my - ((my - this.cam.y) / this.cam.zoom) * nextZoom;
          this.cam.zoom = nextZoom;
        },
        { passive: false }
      );
    }

    _handleClick(e) {
      const rect = this.canvas.getBoundingClientRect();
      const wx = (e.clientX - rect.left - this.cam.x) / this.cam.zoom;
      const wy = (e.clientY - rect.top - this.cam.y) / this.cam.zoom;
      for (let i = this.hitBoxes.length - 1; i >= 0; i--) {
        const b = this.hitBoxes[i];
        if (wx >= b.x && wx <= b.x + b.w && wy >= b.y && wy <= b.y + b.h) {
          this.onSelect(b.kind, b.payload);
          return;
        }
      }
    }

    _loop() {
      this.tick += 1;
      this._draw();
      requestAnimationFrame(() => this._loop());
    }

    _draw() {
      const ctx = this.ctx;
      const cw = this.canvas.clientWidth;
      const ch = this.canvas.clientHeight;
      const lightsOn = this.state?.lights_on ?? true;

      // Warm Indie-Tycoon Sky & Distant City Skyline Backdrop
      const skyGrad = ctx.createLinearGradient(0, 0, 0, ch);
      if (lightsOn) {
        skyGrad.addColorStop(0, "#1d4ed8");
        skyGrad.addColorStop(0.45, "#38bdf8");
        skyGrad.addColorStop(0.82, "#bae6fd");
        skyGrad.addColorStop(1, "#dcfce7");
      } else {
        skyGrad.addColorStop(0, "#090d16");
        skyGrad.addColorStop(0.55, "#172554");
        skyGrad.addColorStop(1, "#0f172a");
      }
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, cw, ch);

      // Stars at night when lights are off
      if (!lightsOn) {
        ctx.fillStyle = "rgba(248, 250, 252, 0.55)";
        for (let sx = 24; sx < cw; sx += 76) {
          for (let sy = 20; sy < ch * 0.65; sy += 64) {
            ctx.fillRect(sx + ((sy * 13) % 30), sy + ((sx * 7) % 20), 2, 2);
          }
        }
      } else {
        // Warm pixel sun
        S.drawPixelRect(ctx, cw - 92, 26, 34, 34, "rgba(254, 240, 138, 0.35)");
        S.drawPixelRect(ctx, cw - 86, 32, 22, 22, "#fef08a");
      }

      // Distant pixel skyline silhouette
      const horizonY = Math.round(ch * 0.72);
      ctx.fillStyle = lightsOn ? "rgba(30, 58, 138, 0.16)" : "rgba(15, 23, 42, 0.55)";
      for (let bx = 0; bx < cw; bx += 48) {
        const bh = 42 + ((bx * 37) % 95);
        ctx.fillRect(bx, horizonY - bh, 42, bh + ch - horizonY);
      }

      // Drifting clouds across the blue sky
      const cloudDefs = [
        { y: 38, speed: 0.28, scale: 1.15, offset: 40 },
        { y: 112, speed: 0.18, scale: 0.9, offset: 340 },
        { y: 74, speed: 0.34, scale: 1.35, offset: 690 },
        { y: 168, speed: 0.22, scale: 1.0, offset: 1020 },
        { y: 240, speed: 0.15, scale: 0.85, offset: 210 },
        { y: 310, speed: 0.25, scale: 1.1, offset: 830 },
      ];
      const span = Math.max(1400, cw + 260);
      for (const cd of cloudDefs) {
        const cx = ((cd.offset + this.tick * cd.speed) % span) - 130;
        S.drawCloud(ctx, cx, cd.y, cd.scale, lightsOn);
      }

      if (!this.state) return;
      this.hitBoxes = [];

      ctx.save();
      ctx.translate(this.cam.x, this.cam.y);
      ctx.scale(this.cam.zoom, this.cam.zoom);

      const houses = this.state.houses || [];
      const numBuildings = Math.max(1, Math.ceil(houses.length / 4));
      const avenueW = Math.max(1140, numBuildings * 410 + 40);

      // Studio Campus Courtyard Lawn & Sidewalks
      const buildingY = 274;
      const roadY = buildingY + 32 + 4 * 172 + 26;
      S.drawPixelRect(ctx, 14, 16, avenueW + 12, 204, lightsOn ? "#3f7d4b" : "#142c1d");
      S.drawPixelRect(ctx, 14, 210, avenueW + 12, 14, "#94a3b8");

      // Top Avenue & Hub Row
      this._drawRoad(ctx, 20, 224, avenueW, lightsOn);
      this._drawLab(ctx, 40, 24);
      this._drawServer(ctx, 355, 24);
      this._drawCorreio(ctx, 520, 24);
      this._drawPraca(ctx, 695, 24);
      this._drawConsultorio(ctx, 945, 24);

      // Animated Mail Van on Top Avenue
      const vanX = 60 + ((this.tick * 1.1) % (avenueW - 90));
      S.drawVehicle(ctx, vanX, 236, "#f8fafc", true);

      // City Skyline Studio Buildings (up to 4 channels per building, infinite buildings horizontally)
      S.drawPixelRect(ctx, 14, roadY - 12, avenueW + 12, 12, "#94a3b8");
      this._drawRoad(ctx, 20, roadY, avenueW, lightsOn);
      const car1X = avenueW - ((this.tick * 0.95) % (avenueW - 80));
      S.drawVehicle(ctx, car1X, roadY + 12, "#3b82f6", false);
      const car2X = 60 + ((this.tick * 1.35) % (avenueW - 100));
      S.drawVehicle(ctx, car2X, roadY + 12, "#f59e0b", false);

      for (let b = 0; b < numBuildings; b++) {
        const bx = 40 + b * 410;
        const chunk = houses.slice(b * 4, b * 4 + 4);
        this._drawBuilding(ctx, bx, buildingY, b + 1, chunk, lightsOn);
      }

      ctx.restore();
    }

    _drawRoad(ctx, x, y, w, lightsOn) {
      S.drawPixelRect(ctx, x, y, w, 26, "#374151");
      S.drawPixelRect(ctx, x, y, w, 2, "#6b7280");
      S.drawPixelRect(ctx, x, y + 24, w, 2, "#1f2937");
      for (let dx = x + 16; dx < x + w - 20; dx += 36) {
        S.drawPixelRect(ctx, dx, y + 12, 16, 2, "#eab308");
      }
      for (let tx = x + 30; tx < x + w - 20; tx += 120) {
        S.drawTree(ctx, tx, y + 38);
        S.drawLamp(ctx, tx + 55, y + 4, lightsOn);
      }
    }

    _drawBuildingShell(ctx, x, y, w, h, roofColor, title, rightLabel) {
      // Pixel drop shadow
      S.drawPixelRect(ctx, x + 6, y + 6, w, h, "rgba(15, 23, 42, 0.34)");
      // Warm brick/stone studio walls + interior wood floor
      S.drawPixelRect(ctx, x, y, w, h, "#c8b99c");
      S.drawPixelRect(ctx, x + 2, y + 2, w - 4, h - 4, "#dfd3bc");
      S.drawWoodFloor(ctx, x + 6, y + 32, w - 12, h - 38, 1);
      // Tiled pixel roof header + bevel
      S.drawPixelRect(ctx, x - 2, y - 3, w + 4, 31, roofColor);
      S.drawPixelRect(ctx, x - 2, y - 3, w + 4, 3, "rgba(255,255,255,0.22)");
      S.drawPixelRect(ctx, x - 2, y + 25, w + 4, 3, "rgba(0,0,0,0.28)");
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 11px Segoe UI, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(title, x + 10, y + 17);
      if (rightLabel) {
        ctx.textAlign = "right";
        ctx.fillText(rightLabel, x + w - 10, y + 17);
      }
    }

    _drawLab(ctx, x, y) {
      const w = 295, h = 184;
      this._drawBuildingShell(ctx, x, y, w, h, "#1d4ed8", "LABORATÓRIO DE PESQUISA", "IA");
      this.hitBoxes.push({ x, y, w, h, kind: "lab", payload: null });

      // Central brain monitor
      S.drawPixelRect(ctx, x + 115, y + 92, 65, 42, "#0f172a");
      const pulse = 0.6 + 0.4 * Math.sin(this.tick * 0.12);
      S.drawPixelRect(ctx, x + 132, y + 100, 30, 24, `rgba(236,72,153,${pulse})`);

      // Top data screens
      S.drawPixelRect(ctx, x + 18, y + 40, 120, 30, "#0f172a");
      for (let i = 0; i < 8; i++) {
        const bh = 8 + ((i * 7 + Math.floor(this.tick / 10)) % 16);
        S.drawPixelRect(ctx, x + 26 + i * 13, y + 66 - bh, 8, bh, "#22d3ee");
      }

      const labAgents = this.state.lab_agents || [];
      labAgents.forEach((ag, i) => {
        const ax = x + 62 + i * 170;
        const ay = y + 132;
        S.drawDesk(ctx, ax, ay, ag.status === "working", ag.color, ag.role_id, this.tick);
        S.drawWorker(ctx, ax, ay + 6, ag, this.tick);
        this.hitBoxes.push({ x: ax - 24, y: ay - 26, w: 48, h: 52, kind: "agent", payload: ag });
      });
    }

    _drawServer(ctx, x, y) {
      const w = 148, h = 184;
      const energy = this.state.energy ?? 100;
      this._drawBuildingShell(ctx, x, y, w, h, "#475569", "SERVIDOR", `${energy}%`);
      this.hitBoxes.push({ x, y, w, h, kind: "config", payload: null });

      for (let r = 0; r < 3; r++) {
        S.drawPixelRect(ctx, x + 18 + r * 38, y + 44, 30, 58, "#0f172a");
        const blink = (Math.floor(this.tick / 12) + r) % 2 === 0;
        S.drawPixelRect(ctx, x + 22 + r * 38, y + 52, 6, 4, blink ? "#22c55e" : "#14532d");
        S.drawPixelRect(ctx, x + 22 + r * 38, y + 64, 6, 4, "#38bdf8");
      }
      // Energy bar
      S.drawPixelRect(ctx, x + 18, y + 118, 112, 42, "#0f172a");
      const fillW = Math.round(100 * (energy / 100));
      S.drawPixelRect(ctx, x + 24, y + 136, fillW, 12, energy > 30 ? "#22c55e" : "#ef4444");
      ctx.fillStyle = "#cbd5e1";
      ctx.font = "bold 10px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`ENERGIA ${energy}%`, x + 74, y + 131);
    }

    _drawCorreio(ctx, x, y) {
      const w = 158, h = 184;
      const pkgs = (this.state.mail_packages || []).length;
      this._drawBuildingShell(ctx, x, y, w, h, "#b91c1c", "CORREIO", `${pkgs}`);
      this.hitBoxes.push({ x, y, w, h, kind: "correio", payload: null });

      for (let i = 0; i < Math.min(8, Math.max(2, pkgs)); i++) {
        const px = x + 20 + (i % 4) * 30;
        const py = y + 54 + Math.floor(i / 4) * 28;
        S.drawPixelRect(ctx, px, py, 22, 18, "#d97706");
        S.drawPixelRect(ctx, px, py + 7, 22, 3, "#92400e");
      }

      ctx.fillStyle = "#fcd34d";
      ctx.font = "bold 11px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`${pkgs} pacotes`, x + w / 2, y + 140);
      ctx.fillStyle = "#94a3b8";
      ctx.font = "10px Segoe UI, sans-serif";
      ctx.fillText("PRONTOS PARA POSTAR", x + w / 2, y + 156);
    }

    _drawPraca(ctx, x, y) {
      const w = 232, h = 184;
      this._drawBuildingShell(ctx, x, y, w, h, "#15803d", "PRAÇA", "CIDADE");
      // Outdoor cobblestone & grass courtyard instead of indoor wood
      S.drawPixelRect(ctx, x + 6, y + 32, w - 12, h - 38, "#a68a64");
      S.drawPixelRect(ctx, x + 12, y + 38, w - 24, 18, "#4d7c0f");
      S.drawPixelRect(ctx, x + 100, y + 102, 32, 24, "#38bdf8");
      S.drawPixelRect(ctx, x + 96, y + 98, 40, 4, "#cbd5e1");

      // Kiosk awning + park benches
      S.drawPixelRect(ctx, x + 154, y + 46, 56, 22, "#ef4444");
      S.drawPixelRect(ctx, x + 154, y + 46, 56, 5, "#f8fafc");
      S.drawPixelRect(ctx, x + 20, y + 130, 44, 10, "#78350f");

      const city = this.state.city_agents || [];
      city.forEach((ag, i) => {
        const ax = x + 36 + (i % 3) * 74 + Math.sin(this.tick * 0.04 + i) * 6;
        const ay = y + 84 + Math.floor(i / 3) * 58;
        S.drawWorker(ctx, ax, ay, ag, this.tick);
        this.hitBoxes.push({ x: ax - 20, y: ay - 20, w: 40, h: 46, kind: "agent", payload: ag });
      });
    }

    _drawConsultorio(ctx, x, y) {
      const w = 185, h = 184;
      const errs = this.state.health?.errors || 0;
      this._drawBuildingShell(ctx, x, y, w, h, "#047857", "CONSULTÓRIO", errs ? `${errs} ERRO` : "OK");
      this.hitBoxes.push({ x, y, w, h, kind: "config", payload: null });

      S.drawPixelRect(ctx, x + 22, y + 48, 140, 44, "#0f172a");
      ctx.fillStyle = errs ? "#f87171" : "#34d399";
      ctx.font = "bold 11px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(errs ? "VERIFICAR LOGS" : "SISTEMA SAUDÁVEL", x + 92, y + 74);

      ctx.fillStyle = "#cbd5e1";
      ctx.font = "10px Segoe UI, sans-serif";
      ctx.fillText(`FFmpeg: ${this.state.health?.ffmpeg ? "ON" : "OFF"}`, x + 92, y + 124);
      ctx.fillText(`Modo: ${this.state.health?.llm_mode || "offline"}`, x + 92, y + 142);
    }

    _drawBuilding(ctx, x, y, buildingNumber, chunk, lightsOn) {
      const bw = 382;
      const floorH = 168;
      const floorGap = 4;
      const roofH = 28;
      const lobbyH = 24;
      const totalH = roofH + 4 * (floorH + floorGap) + lobbyH;

      // Building shadow & warm brick-and-slate tycoon tower frame
      S.drawPixelRect(ctx, x + 8, y + 8, bw, totalH, "rgba(15, 23, 42, 0.34)");
      S.drawPixelRect(ctx, x, y, bw, totalH, "#475569");
      S.drawPixelRect(ctx, x + 4, y + 4, bw - 8, totalH - 8, "#293241");

      // Rooftop antenna & studio dish
      S.drawPixelRect(ctx, x + bw / 2 - 2, y - 16, 4, 16, "#64748b");
      const blink = Math.floor(this.tick / 18) % 2 === 0;
      S.drawPixelRect(ctx, x + bw / 2 - 3, y - 20, 6, 5, blink ? "#ef4444" : "#7f1d1d");

      // Building header bar
      S.drawPixelRect(ctx, x, y, bw, roofH, "#1e293b");
      S.drawPixelRect(ctx, x, y, bw, 3, "rgba(255,255,255,0.16)");
      ctx.fillStyle = "#fef3c7";
      ctx.font = "bold 12px Segoe UI, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(`ESTÚDIO ${buildingNumber}`, x + 12, y + 18);
      ctx.fillStyle = "#38bdf8";
      ctx.textAlign = "right";
      ctx.fillText(`${chunk.length}/4 canais`, x + bw - 12, y + 18);

      // 4 Floors (channels) inside the building
      for (let slot = 0; slot < 4; slot++) {
        const fx = x + 8;
        const fy = y + roofH + 4 + slot * (floorH + floorGap);
        const fw = bw - 16;
        const house = chunk[slot];
        if (house) {
          this._drawChannelFloor(ctx, fx, fy, fw, floorH, house, slot + 1, lightsOn);
        } else {
          S.drawPixelRect(ctx, fx, fy, fw, floorH, "#111827");
          S.drawPixelRect(ctx, fx + 4, fy + 4, fw - 8, floorH - 8, "#1b2434");
          ctx.fillStyle = "#94a3b8";
          ctx.font = "bold 11px Segoe UI, sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(`ANDAR ${slot + 1} DISPONÍVEL`, fx + fw / 2, fy + floorH / 2 - 4);
          ctx.fillStyle = "#fbbf24";
          ctx.font = "10px Segoe UI, sans-serif";
          ctx.fillText("Clique para abrir + Canal", fx + fw / 2, fy + floorH / 2 + 14);
          this.hitBoxes.push({ x: fx, y: fy, w: fw, h: floorH, kind: "new_channel", payload: null });
        }
      }

      // Ground Lobby
      const ly = y + totalH - lobbyH;
      S.drawPixelRect(ctx, x + 8, ly, bw - 16, lobbyH - 4, "#0f172a");
      S.drawPixelRect(ctx, x + bw / 2 - 22, ly + 2, 44, lobbyH - 6, lightsOn ? "#38bdf8" : "#f59e0b");
      S.drawPixelRect(ctx, x + bw / 2 - 1, ly + 2, 2, lobbyH - 6, "#0f172a");
    }

    _drawChannelFloor(ctx, x, y, w, h, house, floorNum, lightsOn = true) {
      // Cozy Game-Dev-Tycoon style office loft: wood plank floor + wall decor + glowing pipeline
      S.drawWoodFloor(ctx, x, y + 22, w, h - 22, floorNum);
      S.drawOfficeDecor(ctx, x, y + 22, w, h - 22, house, this.tick, lightsOn);

      // Floor header banner
      S.drawPixelRect(ctx, x, y, w, 22, house.roof_color || "#2563eb");
      S.drawPixelRect(ctx, x, y, w, 2, "rgba(255,255,255,0.22)");

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 10px Segoe UI, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(`${floorNum}º ANDAR • ${house.name}`, x + 8, y + 14);
      ctx.textAlign = "right";
      ctx.fillText(`${house.animation_style || "stick_3d"} • T${house.tier} (${house.deliveries || 0})`, x + w - 8, y + 14);

      this.hitBoxes.push({ x, y, w, h, kind: "house", payload: house });

      // Compact LED Esteira bar mounted on the studio wall
      const jobs = (this.state.jobs || []).filter((j) => j.house_id === house.id);
      const counts = {
        pauta: jobs.filter((j) => j.stage === "pauta" || j.stage === "aprovacao").length,
        roteiro: jobs.filter((j) => j.stage === "roteiro").length,
        design: jobs.filter((j) => j.stage === "design").length,
        narracao: jobs.filter((j) => j.stage === "narracao").length,
        edicao: jobs.filter((j) => j.stage === "edicao" || j.stage === "auditoria").length,
        pronto: jobs.filter((j) => j.stage === "pronto").length,
      };
      S.drawPixelRect(ctx, x + 92, y + 25, w - 180, 17, "#0f172a");
      ctx.font = "bold 8px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      const cols = [
        ["Pau", counts.pauta],
        ["Rot", counts.roteiro],
        ["Des", counts.design],
        ["Nar", counts.narracao],
        ["Edi", counts.edicao],
        ["Prt", counts.pronto],
      ];
      cols.forEach(([lbl, val], i) => {
        const cx = x + 108 + i * 29;
        ctx.fillStyle = val > 0 ? "#22d3ee" : "#94a3b8";
        ctx.fillText(`${lbl}:${val}`, cx, y + 36);
      });

      // 6 Studio Desks & Role-Customized Workers (2 rows x 3 cols)
      const agents = house.agents || [];
      agents.forEach((ag, i) => {
        const col = i % 3;
        const row = Math.floor(i / 3);
        const ax = x + 62 + col * 118;
        const ay = y + 78 + row * 50;
        S.drawDesk(ctx, ax, ay, ag.status === "working", ag.color, ag.role_id, this.tick);
        S.drawWorker(ctx, ax, ay + 6, ag, this.tick);
        this.hitBoxes.push({ x: ax - 24, y: ay - 26, w: 48, h: 46, kind: "agent", payload: ag });
      });
    }
  }

  return { AgenciaMap };
})();
