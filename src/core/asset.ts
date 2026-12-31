/**
 * Address of a game file for fetch(). Download managers such as IDM take every address that ends in .bin or .mp3
 * for a download and hand the page an empty answer; with a query at the end they leave it alone.
 */
export const assetUrl = (path: string): string => `${path}?game`;
