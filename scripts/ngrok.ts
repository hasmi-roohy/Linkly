import { spawn } from "node:child_process";
import { tunnelOrigin } from "../src/lib/tunnel";

const origin = tunnelOrigin(process.env.NGROK_URL);
if (process.env.NGROK_URL?.trim() && !origin) {
  throw new Error("NGROK_URL must be a single HTTPS origin.");
}

// npm scripts include local binaries on PATH. Windows also searches the
// working directory for ngrok.exe. No shell variable expansion is needed.
const args = ["http", ...(origin ? ["--url=" + origin] : []), "3000"];
const child = spawn("ngrok", args, { stdio: "inherit" });
child.on("error", (error) => {
  console.error("Could not start ngrok. Check your ngrok installation.", error.message);
  process.exitCode = 1;
});
child.on("exit", (code) => { process.exitCode = code ?? 1; });
