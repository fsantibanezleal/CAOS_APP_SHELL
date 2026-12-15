export interface PagesServer { url: string; close(): Promise<void> }
export interface ServePagesOptions { spaFallback?: boolean }
export function servePages(dir: string, basePath?: string, port?: number, options?: ServePagesOptions): Promise<PagesServer>;
