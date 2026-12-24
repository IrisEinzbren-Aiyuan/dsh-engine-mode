export declare const BIBLIOGRAPHY_STYLES: readonly [{
    readonly id: "apa";
    readonly label: "APA 7";
}, {
    readonly id: "china-national-standard-gb-t-7714-2025-numeric";
    readonly label: "GB/T 7714-2025";
}];
export type BibliographyStyle = (typeof BIBLIOGRAPHY_STYLES)[number]['id'];
export declare function isBibliographyStyle(value: string | null): value is BibliographyStyle;
export declare function isBibliographicItem(type: string | undefined): boolean;
/** Keep the complete selection within a single Zotero request. */
export declare const MAX_BIBLIOGRAPHY_ITEMS = 50;
export interface ZoteroBibliography {
    html: string;
    count: number;
    skippedKeys: string[];
}
