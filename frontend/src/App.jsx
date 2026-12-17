
import { useState } from "react";
import MarkdownEditor from "./components/MarkdownEditor";
import MarkdownPreview from "./components/MarkdownPreview";
import "./App.css";

function App() {
    const [content, setContent] = useState(
        "# Welcome to CollabWrite\n\nStart writing your Markdown here!\n\n## Features\n\n- Live Markdown editing\n- Real-time preview\n- Easy document formatting\n\n**Happy Writing!**"
    );

    return (
        <div className="app-container">
            <header className="app-header">
                <div>
                    <h1>CollabWrite</h1>
                    <p>Real-Time Collaborative Markdown Editor</p>
                </div>
            </header>

            <main className="workspace">
                <section className="editor-panel">
                    <h2>Markdown Editor</h2>
                    <MarkdownEditor
                        value={content}
                        onChange={(value) => setContent(value)}
                    />
                </section>

                <section className="preview-panel">
                    <h2>Live Preview</h2>
                    <MarkdownPreview content={content} />
                </section>
            </main>
        </div>
    );
}

export default App;
