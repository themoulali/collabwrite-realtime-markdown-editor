
import { useEffect, useState } from "react";
import MarkdownEditor from "./components/MarkdownEditor";
import MarkdownPreview from "./components/MarkdownPreview";
import socket from "./socket/socket";
import "./App.css";

const DOCUMENT_ID = "collabwrite-demo";

function App() {
    const [content, setContent] = useState(
        "# Welcome to CollabWrite\n\nStart writing your Markdown here!\n\n## Features\n\n- Live Markdown editing\n- Real-time preview\n- Easy document formatting\n\n**Happy Writing!**"
    );

    useEffect(() => {
        const handleConnect = () => {
            console.log("Connected to Socket.IO:", socket.id);
            socket.emit("join-document", DOCUMENT_ID);
        };

        const handleDocumentUpdate = ({ content: updatedContent }) => {
            setContent(updatedContent);
        };

        socket.on("connect", handleConnect);
        socket.on("document-update", handleDocumentUpdate);

        socket.connect();

        return () => {
            socket.off("connect", handleConnect);
            socket.off("document-update", handleDocumentUpdate);
            socket.disconnect();
        };
    }, []);

    const handleContentChange = (value) => {
        setContent(value);

        if (socket.connected) {
            socket.emit("document-change", {
                documentId: DOCUMENT_ID,
                content: value,
            });
        }
    };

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
                        onChange={handleContentChange}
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