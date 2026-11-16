/** Serializes JSON-LD for a <script> tag; escaping `<` prevents closing the tag from content. */
export const jsonLd = (data: unknown): string => JSON.stringify(data).replace(/</g, '\\u003c')
