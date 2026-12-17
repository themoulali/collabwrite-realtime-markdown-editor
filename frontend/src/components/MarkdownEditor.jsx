
import CodeMirror from "@uiw/react-codemirror";
import { markdown } from "@codemirror/lang-markdown";
import { oneDark } from "@codemirror/theme-one-dark";

function MarkdownEditor({ value, onChange }) {
    return (
        <div className="markdown-editor">
            <CodeMirror
                value={value}
                height="500px"
                theme={oneDark}
                extensions={[markdown()]}
                onChange={onChange}
                basicSetup={{
                    lineNumbers: true,
                    foldGutter: true,
                    highlightActiveLine: true,
                    bracketMatching: true,
                    autocompletion: true,
                }}
            />
        </div>
    );
}

export default MarkdownEditor;