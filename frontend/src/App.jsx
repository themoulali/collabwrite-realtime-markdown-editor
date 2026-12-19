
import { useEffect, useMemo, useRef, useState } from "react";
import {
    collab,
    sendableUpdates,
    getSyncedVersion,
    receiveUpdates,
} from "@codemirror/collab";
import { ChangeSet, Compartment } from "@codemirror/state";
import Auth from "./components/Auth";
import MarkdownEditor from "./components/MarkdownEditor";
import MarkdownPreview from "./components/MarkdownPreview";
import socket, {
    connectSocket,
    disconnectSocket,
} from "./socket/socket";
import "./App.css";

const DOCUMENT_ID = "6b240c2d057ebb40ab4795c4";

function App() {
    const [token, setToken] = useState(null);
    const [user, setUser] = useState(null);
    const [socketStatus, setSocketStatus] = useState("Disconnected");

    const [content, setContent] = useState("");
    const [documentVersion, setDocumentVersion] = useState(0);
    const [documentReady, setDocumentReady] = useState(false);

    const editorViewRef = useRef(null);
    const updateInFlightRef = useRef(false);
    const pendingRemoteUpdatesRef = useRef([]);

    const clientID = useMemo(() => crypto.randomUUID(), []);

    const collaborationCompartment = useMemo(
        () => new Compartment(),
        []
    );

    const collaborationExtension = useMemo(
        () =>
            collaborationCompartment.of(
                collab({
                    clientID,
                    startVersion: documentVersion,
                })
            ),
        [clientID, collaborationCompartment, documentVersion]
    );

    const handleAuthenticated = (authToken, authUser) => {
        setToken(authToken);
        setUser(authUser);
    };

    const handleLogout = () => {
        disconnectSocket();
        editorViewRef.current = null;
        pendingRemoteUpdatesRef.current = [];
        updateInFlightRef.current = false;

        setDocumentReady(false);
        setToken(null);
        setUser(null);
        setSocketStatus("Disconnected");
    };

    const applyRemoteUpdates = (view, updates, version) => {
        try {
            const decodedUpdates = updates.map((update) => ({
                changes: ChangeSet.fromJSON(update.changes),
                clientID: update.clientID,
            }));

            const transaction = receiveUpdates(
                view.state,
                decodedUpdates
            );

            view.dispatch(transaction);

            setContent(view.state.doc.toString());

            console.log("Received synchronized updates:", {
                version,
                count: decodedUpdates.length,
            });
        } catch (error) {
            console.error("Failed to apply document updates:", error);
        }
    };

    const flushPendingUpdates = () => {
        const view = editorViewRef.current;

        if (
            !view ||
            !socket.connected ||
            updateInFlightRef.current
        ) {
            return;
        }

        const pendingUpdates = sendableUpdates(view.state);

        if (pendingUpdates.length === 0) {
            return;
        }

        updateInFlightRef.current = true;

        const updates = pendingUpdates.map(
            ({ changes, clientID }) => ({
                changes: changes.toJSON(),
                clientID,
            })
        );

        socket.emit(
            "document-change",
            {
                documentId: DOCUMENT_ID,
                baseVersion: getSyncedVersion(view.state),
                updates,
            },
            (response) => {
                updateInFlightRef.current = false;

                if (!response?.success) {
                    console.error(
                        "Document synchronization failed:",
                        response?.message
                    );
                    return;
                }

                console.log(
                    "Incremental updates synchronized:",
                    response.version
                );

                flushPendingUpdates();
            }
        );
    };

    const handleEditorUpdate = (viewUpdate) => {
        if (viewUpdate.docChanged) {
            setContent(viewUpdate.state.doc.toString());
            flushPendingUpdates();
        }
    };

    useEffect(() => {
        if (!token) {
            return;
        }

        const handleConnect = () => {
            console.log("Authenticated Socket.IO connection:", socket.id);

            setSocketStatus("Connected");
            setDocumentReady(false);

            editorViewRef.current = null;
            updateInFlightRef.current = false;
            pendingRemoteUpdatesRef.current = [];

            socket.emit("join-document", DOCUMENT_ID, (response) => {
                if (!response?.success) {
                    console.error(
                        "Document join failed:",
                        response?.message
                    );
                    return;
                }

                // Initialize the editor from the server document.
                // No placeholder-to-server replacement transaction is used.
                setContent(response.content ?? "");
                setDocumentVersion(response.version ?? 0);
                setDocumentReady(true);

                console.log("Document synchronized:", {
                    version: response.version,
                    role: response.role,
                });
            });
        };

        const handleConnectError = (error) => {
            console.error(
                "Socket.IO connection failed:",
                error.message
            );
            setSocketStatus("Connection failed");
        };

        const handleDisconnect = () => {
            setSocketStatus("Disconnected");
            setDocumentReady(false);
            editorViewRef.current = null;
            updateInFlightRef.current = false;
        };

        const handleDocumentUpdate = ({
            documentId,
            version,
            updates,
        }) => {
            if (
                documentId !== DOCUMENT_ID ||
                !Array.isArray(updates) ||
                updates.length === 0
            ) {
                return;
            }

            const view = editorViewRef.current;

            if (!view) {
                pendingRemoteUpdatesRef.current.push({
                    updates,
                    version,
                });
                return;
            }

            applyRemoteUpdates(view, updates, version);
        };

        socket.on("connect", handleConnect);
        socket.on("connect_error", handleConnectError);
        socket.on("disconnect", handleDisconnect);
        socket.on("document-update", handleDocumentUpdate);

        connectSocket(token);

        return () => {
            socket.off("connect", handleConnect);
            socket.off("connect_error", handleConnectError);
            socket.off("disconnect", handleDisconnect);
            socket.off("document-update", handleDocumentUpdate);

            disconnectSocket();
        };
    }, [token]);

    const handleEditorCreate = (view) => {
        editorViewRef.current = view;

        // Apply any remote updates received before the editor was ready.
        const queuedUpdates = pendingRemoteUpdatesRef.current;
        pendingRemoteUpdatesRef.current = [];

        for (const item of queuedUpdates) {
            applyRemoteUpdates(
                view,
                item.updates,
                item.version
            );
        }
    };

    if (!token || !user) {
        return <Auth onAuthenticated={handleAuthenticated} />;
    }

    return (
        <div className="app-container">
            <header className="app-header">
                <div>
                    <h1>CollabWrite</h1>
                    <p>Real-Time Collaborative Markdown Editor</p>
                    <p>Welcome, {user.name}!</p>
                    <p>Socket Status: {socketStatus}</p>
                </div>

                <button type="button" onClick={handleLogout}>
                    Logout
                </button>
            </header>

            <main className="workspace">
                <section className="editor-panel">
                    <h2>Markdown Editor</h2>

                    {documentReady ? (
                        <MarkdownEditor
                            key={`${documentVersion}-${clientID}`}
                            value={content}
                            extensions={[collaborationExtension]}
                            onUpdate={handleEditorUpdate}
                            onCreateEditor={handleEditorCreate}
                        />
                    ) : (
                        <p>Loading document from server...</p>
                    )}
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