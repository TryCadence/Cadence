import { normalize, resolve, sep } from "node:path";

const PORT = Number(process.env.PORT ?? 3000);
const HOST = process.env.HOST ?? "0.0.0.0";
const CLIENT_DIR = resolve(import.meta.dir, "dist/client");

const serverEntry = resolve(import.meta.dir, "dist/server/server.js");
const { default: handler } = (await import(serverEntry)) as {
	default: { fetch: (request: Request) => Response | Promise<Response> };
};

function staticPath(pathname: string): string | null {
	let decoded: string;
	try {
		decoded = decodeURIComponent(pathname);
	} catch {
		return null;
	}
	if (decoded.includes("\0")) return null;
	const file = resolve(CLIENT_DIR, `.${normalize(`/${decoded}`)}`);
	return file.startsWith(CLIENT_DIR + sep) ? file : null;
}

async function serveStatic(request: Request): Promise<Response | null> {
	if (request.method !== "GET" && request.method !== "HEAD") return null;
	const { pathname } = new URL(request.url);
	if (pathname === "/" || pathname.endsWith("/")) return null;

	const path = staticPath(pathname);
	if (!path) return null;
	const file = Bun.file(path);
	if (!(await file.exists())) return null;

	const cacheControl = pathname.startsWith("/assets/")
		? "public, max-age=31536000, immutable"
		: "public, max-age=3600";
	return new Response(request.method === "HEAD" ? null : file, {
		headers: {
			"Content-Type": file.type,
			"Content-Length": String(file.size),
			"Cache-Control": cacheControl,
		},
	});
}

const server = Bun.serve({
	port: PORT,
	hostname: HOST,
	async fetch(request) {
		const { pathname } = new URL(request.url);
		if (pathname === "/healthz") return new Response("ok");
		return (await serveStatic(request)) ?? handler.fetch(request);
	},
	error(err) {
		console.error(err);
		return new Response("Internal Server Error", { status: 500 });
	},
});

console.log(
	`cadence-web listening on http://${server.hostname}:${server.port}`,
);

for (const signal of ["SIGINT", "SIGTERM"] as const) {
	process.on(signal, () => {
		server.stop();
		process.exit(0);
	});
}
