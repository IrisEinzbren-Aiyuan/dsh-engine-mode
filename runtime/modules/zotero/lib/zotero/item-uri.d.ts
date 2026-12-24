/** Zotero stores object URIs with this exact prefix, not the website's HTTPS/www URL. */
export declare function canonicalItemURI(value: unknown): string | undefined;
export declare function itemURIFromLinks(links?: {
    alternate?: {
        href?: string;
    };
    self?: {
        href?: string;
    };
}): string | undefined;
