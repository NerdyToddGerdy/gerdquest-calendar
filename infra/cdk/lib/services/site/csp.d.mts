export function siteOrigins(envText: string): string[];
export function assetsOrigin(envText: string): string | null;
export function contentSecurityPolicy(hosts: { connect: string[]; images: string[] }): string;
