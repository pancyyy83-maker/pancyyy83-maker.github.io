(() => {
  "use strict";

  function readData(id) {
    const element = document.getElementById(id);
    return element ? JSON.parse(element.textContent) : null;
  }

  function applySelection(buttons, selected) {
    buttons.forEach(button => button.setAttribute("aria-pressed", String(button === selected)));
  }

  function responsiveCanvas(canvas, draw) {
    function redraw() {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height) return;
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      const context = canvas.getContext("2d");
      if (!context) return;
      context.scale(scale, scale);
      draw(context, width, height);
    }
    if ("ResizeObserver" in window) {
      new ResizeObserver(redraw).observe(canvas);
    } else {
      window.addEventListener("resize", redraw);
    }
    redraw();
    return redraw;
  }

  function polynomialResidues(prime) {
    return Array.from({ length: prime }, (_, x) => {
      const t = (x * x - x) % prime;
      return (t * t + t + 1) % prime;
    });
  }

  function paintRing(ctx, width, height, residues) {
    const prime = residues.length;
    const cx = width * 0.5;
    const cy = height * 0.515;
    const outside = Math.min(height * 0.433, width * 0.33);
    const inside = outside * 0.71;
    const tau = Math.PI * 2;
    const point = (index, radius) => {
      const angle = tau * index / prime - Math.PI / 2;
      return { x: cx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius };
    };
    function path(a, b, color, thickness) {
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = color;
      ctx.lineWidth = thickness;
      ctx.stroke();
    }
    function dot(p, radius, fill) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, tau);
      ctx.fillStyle = fill;
      ctx.fill();
    }
    for (const radius of [outside, inside]) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, tau);
      ctx.strokeStyle = radius === outside ? "#c2bce8" : "#8984ae";
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }
    for (let x = 0; x < prime; x++) {
      const target = residues[x];
      const input = point(x, outside);
      const output = point(target, inside);
      if (target !== 0) path(input, output, prime > 100 ? "#aaa2dc50" : "#c6beef7a", 0.85);
      dot(input, prime > 100 ? 1 : 1.9, "#cac4f1");
      dot(output, 1.8, "#a9bbec");
    }
    const zeroPoint = point(0, inside);
    residues.forEach((target, x) => {
      if (target !== 0) return;
      const input = point(x, outside);
      path(input, zeroPoint, "#ffcb78", 1.9);
      dot(input, 3.5, "#ffcf81");
    });
    dot(zeroPoint, 3.6, "#ffcf81");
    ctx.font = '13px Consolas, monospace';
    ctx.textBaseline = "middle";
    const labelLeft = Math.max(0, cx - outside - 76);
    const labelRight = Math.min(width - 1, cx + outside + 69);
    if (width > 290) {
      const sample = point(Math.round(prime * .77), outside);
      path(sample, {x:labelLeft + 43, y:sample.y}, "#aca7d488", .8);
      ctx.fillStyle = "#e0dbfa";
      ctx.textAlign = "left";
      ctx.fillText("input x", labelLeft, sample.y - 10);
      const elbow = {x:cx + inside * .35, y:zeroPoint.y - 13};
      path(zeroPoint, elbow, "#e1b779a0", .9);
      path(elbow, {x:labelRight, y:elbow.y}, "#e1b779a0", .9);
      ctx.fillStyle = "#ffcf81";
      ctx.textAlign = "right";
      ctx.fillText("remainder 0", labelRight, elbow.y - 11);
    }
  }

  function setupMath(lab) {
    const canvas = lab.querySelector("canvas");
    const buttons = [...lab.querySelectorAll("[data-prime]")];
    let residues = polynomialResidues(43);
    const repaint = responsiveCanvas(canvas, (ctx, w, h) => paintRing(ctx, w, h, residues));
    for (const button of buttons) {
      button.addEventListener("click", () => {
        const prime = Number(button.dataset.prime);
        residues = polynomialResidues(prime);
        const roots = residues.flatMap((value, x) => value === 0 ? [x] : []);
        lab.querySelector(".root-count").textContent = roots.length + (roots.length === 1 ? " root" : " roots");
        lab.querySelector(".root-label").textContent = roots.length
          ? "Inputs with remainder zero are " + new Intl.ListFormat("en-GB").format(roots.map(String)) + "."
          : "Every input from 0 to " + (prime - 1) + " gives a nonzero remainder.";
        applySelection(buttons, button);
        repaint();
      });
    }
  }

  function clauseSatisfied(clause, mask) {
    return clause.some(literal => {
      const on = Boolean(mask & (1 << (Math.abs(literal) - 1)));
      return literal > 0 ? on : !on;
    });
  }

  function paintMatrix(canvas, clauses) {
    const counts = Array.from({length: 512}, (_, mask) =>
      clauses.filter(clause => !clauseSatisfied(clause, mask)).length
    );
    responsiveCanvas(canvas, (ctx, width, height) => {
      const step = Math.min(width / 33.4, height / 18.3);
      const left = (width - 31 * step) / 2;
      const top = (height - 15 * step) / 2;
      for (let mask = 0; mask < counts.length; mask++) {
        const intensity = (counts[mask] - 2) / 17;
        ctx.fillStyle = "rgba(67, 57, 132," + (.16 + intensity * .82) + ")";
        const side = step * (.29 + .55 * intensity);
        const x = left + (mask % 32) * step - side / 2;
        const y = top + Math.floor(mask / 32) * step - side / 2;
        ctx.fillRect(x, y, side, side);
      }
    });
  }

  function setupSwitches(board, clauses) {
    const buttons = [...document.querySelectorAll("[data-bit]")];
    const cells = clauses.map(() => {
      const cell = document.createElement("span");
      cell.className = "clause-dot";
      board.append(cell);
      return cell;
    });
    let mask = 0;
    function refresh() {
      buttons.forEach((button, index) => {
        const on = Boolean(mask & (1 << index));
        button.setAttribute("aria-pressed", String(on));
        button.querySelector("strong").textContent = on ? "1" : "0";
      });
      const failed = [];
      clauses.forEach((clause, index) => {
        const fail = !clauseSatisfied(clause, mask);
        cells[index].classList.toggle("fail", fail);
        if (fail) failed.push(index);
      });
      document.getElementById("fail-count").textContent = String(failed.length);
      const first = failed[0];
      const example = document.getElementById("clause-example");
      if (first === undefined) {
        example.textContent = "This assignment satisfies every clause.";
      } else {
        const terms = clauses[first].map(v => (v < 0 ? "¬" : "") + "x" + Math.abs(v));
        example.textContent = "For example, clause " + (first + 1) + " fails (" + terms.join(" ∨ ") + ").";
      }
    }
    buttons.forEach(button => button.addEventListener("click", () => {
      mask ^= 1 << Number(button.dataset.bit);
      refresh();
    }));
    document.getElementById("reset-bits").addEventListener("click", () => { mask = 0; refresh(); });
    document.getElementById("nearest").addEventListener("click", () => {
      let minimum = clauses.length + 1;
      for (let candidate = 0; candidate < 1 << buttons.length; candidate++) {
        const failed = clauses.filter(c => !clauseSatisfied(c, candidate)).length;
        if (failed < minimum) {
          mask = candidate;
          minimum = failed;
        }
      }
      refresh();
    });
    refresh();
  }

  function setupReplay(data) {
    const buttons = [...document.querySelectorAll("[data-seed]")];
    let seed = "41";
    let side = 0;
    function refresh() {
      const run = data[seed][side];
      document.getElementById("story").textContent = run.story;
      document.getElementById("actor-pred").textContent = run.actor;
      document.getElementById("patient-pred").textContent = run.patient;
      const correct = run.actor === run.true_actor && run.patient === run.true_patient;
      document.getElementById("pred-note").textContent = (correct ? "Both answers are correct. " : "One role is wrong. ") +
        "In the sentence, " + run.true_actor + " called " + run.true_patient + ".";
    }
    for (const button of buttons) {
      button.addEventListener("click", () => {
        seed = button.dataset.seed;
        applySelection(buttons, button);
        refresh();
      });
    }
    document.getElementById("swap").addEventListener("click", () => { side = 1 - side; refresh(); });
    refresh();
  }

  function setupGallery(frames) {
    const buttons = [...document.querySelectorAll("[data-shot]")];
    const image = document.getElementById("game-shot");
    for (const button of buttons) {
      button.addEventListener("click", () => {
        const frame = frames[Number(button.dataset.shot)];
        image.src = frame.file;
        image.alt = frame.caption;
        document.getElementById("shot-title").textContent = frame.title;
        document.getElementById("shot-caption").textContent = frame.caption;
        applySelection(buttons, button);
      });
    }
  }

  document.querySelectorAll("[data-math]").forEach(setupMath);
  const clauses = readData("clause-data");
  const matrix = document.querySelector(".matrix-mini");
  const board = document.getElementById("clause-board");
  if (matrix && clauses) paintMatrix(matrix, clauses);
  if (board && clauses) setupSwitches(board, clauses);
  const replays = readData("replay-data");
  if (replays) setupReplay(replays);
  const frames = readData("frame-data");
  if (frames) setupGallery(frames);
})();
