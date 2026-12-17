
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

function MarkdownPreview({ content }) {
    return (
        <div className="markdown-preview">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {content}
            </ReactMarkdown>
        </div>
    );
}

export default MarkdownPreview;