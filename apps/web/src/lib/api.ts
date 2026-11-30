import { CadenceClient } from "@cadence/client";

/** Production API used when VITE_CADENCE_API_URL is not set. */
export const DEFAULT_API_URL = "https://api.noslop.tech";

export const API_URL: string =
	import.meta.env.VITE_CADENCE_API_URL || DEFAULT_API_URL;

export function createCadenceClient(baseUrl: string = API_URL): CadenceClient {
	return new CadenceClient({ baseUrl });
}
