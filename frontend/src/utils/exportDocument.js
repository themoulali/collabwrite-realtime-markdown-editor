import { marked } from "marked";
import DOMPurify from "dompurify";

marked.setOptions({
    gfm: true,
    breaks: true,
});

const createSafeHTML = (markdownContent) => {
    const rawHTML = marked.parse(markdownContent || "");

    return DOMPurify.sanitize(rawHTML);
};

const createDocumentHTML = (title, markdownContent) => {
    const safeHTML = createSafeHTML(markdownContent);

    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${DOMPurify.sanitize(title)}</title>
    <style>
        body {
            font-family: Arial, sans-serif;
            max-width: 900px;
            margin: 40px auto;
            padding: 20px;
            line-height: 1.7;
            color: #1e293b;
        }

        h1, h2, h3, h4 {
            color: #0f172a;
            margin-top: 24px;
        }

        pre {
            background: #f1f5f9;
            padding: 16px;
            border-radius: 8px;
            overflow-wrap: anywhere;
            white-space: pre-wrap;
        }

        code {
            font-family: Consolas, monospace;
        }

        blockquote {
            border-left: 4px solid #94a3b8;
            padding-left: 16px;
            color: #475569;
        }

        table {
            width: 100%;
            border-collapse: collapse;
        }

        th, td {
            border: 1px solid #cbd5e1;
            padding: 8px;
            text-align: left;
        }

        img {
            max-width: 100%;
        }

        a {
            color: #2563eb;
        }
    </style>
</head>
<body>
    <h1>${DOMPurify.sanitize(title)}</h1>
    <hr>
    ${safeHTML}
</body>
</html>`;
};

// Download document as HTML.
export const exportAsHTML = (title, markdownContent) => {
    const html = createDocumentHTML(title, markdownContent);

    const blob = new Blob([html], {
        type: "text/html;charset=utf-8",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `${title || "collabwrite-document"}.html`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
};

// Download document as PDF.
export const exportAsPDF = async (title, markdownContent) => {
    const { default: html2pdf } = await import("html2pdf.js");

    const safeHTML = createSafeHTML(markdownContent);

    const container = document.createElement("div");

    container.innerHTML = `
        <div style="
            font-family: Arial, sans-serif;
            color: #1e293b;
            line-height: 1.6;
            padding: 20px;
        ">
            <h1>${DOMPurify.sanitize(title)}</h1>
            <hr>
            ${safeHTML}
        </div>
    `;

    document.body.appendChild(container);

    try {
        await html2pdf()
            .set({
                margin: 10,
                filename: `${title || "collabwrite-document"}.pdf`,
                image: {
                    type: "jpeg",
                    quality: 0.98,
                },
                html2canvas: {
                    scale: 2,
                    useCORS: true,
                },
                jsPDF: {
                    unit: "mm",
                    format: "a4",
                    orientation: "portrait",
                },
            })
            .from(container)
            .save();
    } finally {
        container.remove();
    }
};