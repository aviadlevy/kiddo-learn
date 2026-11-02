/// <reference types="node" />
/** Entry point of the self-hosted server (the Docker image). PORT, DATA_DIR and DIST_DIR override the defaults. */
import { createServer } from "node:http";
import { mkdirSync } from "node:fs";
import { createApp, fileKV } from "./node";

const port = Number(process.env.PORT ?? 8788);
const dataDir = process.env.DATA_DIR ?? "data";
mkdirSync(dataDir, { recursive: true });

const server = createServer(createApp({ distDir: process.env.DIST_DIR ?? "dist", kv: fileKV(dataDir) }));
server.listen(port, () => console.log(`English Fun on port ${port}, data in ${dataDir}`));
// As PID 1 in a container, Node ignores SIGTERM unless told to handle it.
process.on("SIGTERM", () => server.close(() => process.exit(0)));
