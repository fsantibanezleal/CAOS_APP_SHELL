/** The response capabilities actually consumed by the complete-JSON verifier. */
export interface ArtifactResponse {
  url(): string;
  status(): number;
  request(): { allHeaders(): Promise<Record<string, string>> };
  text(): Promise<string>;
}
export type ArtifactResult = {
  first: string;
  transportRetry: boolean;
  originalReadError?: string;
} & ({ ok: true } | { ok: false; error: string });
export function readJsonArtifact(response: ArtifactResponse): Promise<ArtifactResult>;
