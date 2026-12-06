import { device } from "@shared/device";
import manifest from "./appmeta/manifest.json";

// Phase 0: a launch/exit probe, deliberately no Jellyfin requests or fake data.
function main(): void {
  let stopped = false;
  let drawing = false;
  let pending = false;
  let alternate = false;
  function draw(): void {
    if (stopped) return;
    if (drawing) { pending = true; return; }
    drawing = true;
    pending = false;
    const complete = (): void => {
      drawing = false;
      if (!stopped && pending) draw();
    };
    void device.DisplayDraw({
      application_name: manifest.id,
      priority: 50,
      elements: [
        { type: "rectangle", id: "front-bg", x: 0, y: 0, width: 72, height: 16, fill: "solid", fill_colors: ["#000000FF"], border_width: 0, z_index: 0 },
        { type: "text", id: "front-probe", text: alternate ? "DEV TEST" : "BUSY JELLY", font: "small", x: 36, y: 8, align: "center", color: "#B5A5FFFF", z_index: 1 },
        { type: "rectangle", id: "rear-bg", display: "back", x: 0, y: 0, width: 148, height: 80, fill: "solid", fill_colors: ["#000000FF"], border_width: 0, z_index: 0 },
        { type: "text", id: "rear-heading", display: "back", text: "BUSY JELLY", font: "bold", x: 3, y: 3, align: "top_left", color: "#FFFFFFFF", z_index: 1 },
        { type: "text", id: "rear-phase", display: "back", text: alternate ? "INPUT TEST OK" : "DEVELOPMENT PROBE", font: "small", x: 3, y: 24, align: "top_left", color: "#FFFFFFFF", z_index: 1 },
        { type: "text", id: "rear-network", display: "back", text: "NO SERVER REQUESTS", font: "small", x: 3, y: 40, align: "top_left", color: "#B8B8B8FF", z_index: 1 },
        { type: "text", id: "rear-help", display: "back", text: "OK  TEST / BACK  EXIT", font: "small", x: 3, y: 66, align: "top_left", color: "#B8B8B8FF", z_index: 1 }
      ],
    }, { timeout: 1600 }).then(complete, () => {
      console.error("Busy Jelly probe display failed");
      complete();
    });
  }
  const unbind = listen("input", (event) => {
    if (stopped || event.action !== "short") return;
    if (event.key === "back") {
      stopped = true;
      pending = false;
      setTimeout(unbind, 0);
    } else if (event.key === "ok") {
      alternate = !alternate;
      draw();
    }
  });
  draw();
}
main();
