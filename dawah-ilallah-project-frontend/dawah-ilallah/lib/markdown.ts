/**
 * Extremely lightweight and safe regex-based markdown to HTML parser.
 * Supports: H1-H4 headings, bold, italics, links, inline code, fenced code blocks, and lists.
 */
function sanitizeMarkdownUrl(rawUrl: string): string | null {
    const url = rawUrl.trim();

    // Reject anything that could break out of the `href="..."` attribute or
    // smuggle a new attribute/tag (quotes, angle brackets, whitespace).
    if (/["'<>\s]/.test(url)) return null;

    if (/^(https?:|mailto:)/i.test(url)) return url;

    // Root-relative paths are safe, but exclude protocol-relative "//host"
    // URLs, which would let an attacker point off-site.
    if (url.startsWith("/") && !url.startsWith("//")) return url;

    return null;
}

export function parseMarkdown(md: string): string {
    if (!md) return "";
    
    // First, escape HTML characters to prevent XSS
    let html = md
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");

    // Code blocks: ```code```
    html = html.replace(/```([\s\S]*?)```/g, '<pre class="bg-muted p-4 rounded-md my-4 font-mono text-sm overflow-x-auto border border-border"><code>$1</code></pre>');

    // Inline code: `code`
    html = html.replace(/`([^`\n]+)`/g, '<code class="bg-muted px-1.5 py-0.5 rounded font-mono text-xs text-primary">$1</code>');

    // Headings (H1 to H4)
    html = html.replace(/^#\s+(.+)$/gm, '<h1 class="text-3xl font-extrabold my-4 border-b pb-1">$1</h1>');
    html = html.replace(/^##\s+(.+)$/gm, '<h2 class="text-2xl font-bold my-3">$1</h2>');
    html = html.replace(/^###\s+(.+)$/gm, '<h3 class="text-xl font-bold my-2">$1</h3>');
    html = html.replace(/^####\s+(.+)$/gm, '<h4 class="text-lg font-bold my-2">$1</h4>');

    // Bold
    html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");

    // Italic
    html = html.replace(/\*([^*]+)\*/g, "<em>$1</em>");
    html = html.replace(/_([^_]+)_/g, "<em>$1</em>");

    // Links: [text](url)
    // The href is the only unescaped sink in this parser (HTML entities were
    // escaped above, but attribute-breaking characters like `"` are not), so
    // it must be validated: only allow http(s), mailto, and root-relative
    // ("/", not "//" which is protocol-relative) URLs with no quotes/
    // whitespace/angle-brackets. Anything else (javascript:, data:, vbscript:,
    // a bare quote used to break out of the attribute, etc.) is rendered as
    // inert text instead of a live link.
    html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (match, text, url) => {
        const safeUrl = sanitizeMarkdownUrl(url);
        if (!safeUrl) return text;
        return `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer" class="text-primary hover:underline">${text}</a>`;
    });

    // Lists items
    html = html.replace(/^\s*-\s+(.+)$/gm, '<li class="list-disc ml-6 my-1">$1</li>');
    html = html.replace(/^\s*\*\s+(.+)$/gm, '<li class="list-disc ml-6 my-1">$1</li>');

    // Paragraph mapping
    const lines = html.split("\n");
    let result = "";
    let inList = false;

    for (let line of lines) {
        line = line.trim();
        if (!line) {
            if (inList) {
                result += "</ul>";
                inList = false;
            }
            continue;
        }

        if (line.startsWith("<li")) {
            if (!inList) {
                result += '<ul class="list-inside space-y-1 my-3">';
                inList = true;
            }
            result += line;
        } else if (line.startsWith("<h") || line.startsWith("<pre") || line.startsWith("<code")) {
            if (inList) {
                result += "</ul>";
                inList = false;
            }
            result += line;
        } else {
            if (inList) {
                result += "</ul>";
                inList = false;
            }
            result += `<p class="my-2 text-foreground/90 leading-relaxed text-sm md:text-base">${line}</p>`;
        }
    }

    if (inList) {
        result += "</ul>";
    }

    return result;
}
