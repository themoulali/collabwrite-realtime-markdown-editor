
import {
    lazy,
    Suspense,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import {
    collab,
    sendableUpdates,
    getSyncedVersion,
    receiveUpdates,
} from "@codemirror/collab";
import { ChangeSet, Compartment } from "@codemirror/state";
const Auth = lazy(() => import("./components/Auth"));
const MarkdownEditor = lazy(() => import("./components/MarkdownEditor"));
const MarkdownPreview = lazy(() => import("./components/MarkdownPreview"));
const VersionHistory = lazy(() => import("./components/VersionHistory"));
import {
    exportAsHTML,
    exportAsPDF,
} from "./utils/exportDocument";
import {
    remoteCursorField,
    setRemoteCursors as setRemoteCursorsEffect,
} from "./extensions/remoteCursors";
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
    const [activeUsers, setActiveUsers] = useState([]);
    const [remoteCursors, setRemoteCursors] = useState([]);

    const [content, setContent] = useState("");
    const [documentVersion, setDocumentVersion] = useState(0);
    const [documentReady, setDocumentReady] = useState(false);
    const [documentRole, setDocumentRole] = useState(null);
    const [exportStatus, setExportStatus] = useState("");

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

    const editorExtensions = useMemo(
        () => [
            collaborationExtension,
            remoteCursorField,
        ],
        [collaborationExtension]
    );

    const handleAuthenticated = (authToken, authUser) => {
        setToken(authToken);
        setUser(authUser);
    };

    const handleExportHTML = () => {
        try {
            exportAsHTML("CollabWrite Document", content);
            setExportStatus("HTML downloaded successfully.");
        } catch (error) {
            console.error("HTML export failed:", error);
            setExportStatus("Failed to export HTML.");
        }
    };

    const handleExportPDF = async () => {
        try {
            setExportStatus("Generating PDF...");

            await exportAsPDF("CollabWrite Document", content);

            setExportStatus("PDF downloaded successfully.");
        } catch (error) {
            console.error("PDF export failed:", error);
            setExportStatus("Failed to export PDF.");
        }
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
        setActiveUsers([]);
        setRemoteCursors([]);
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

        if (viewUpdate.selectionSet && socket.connected) {
            const selection = viewUpdate.state.selection.main;

            socket.emit("cursor-update", {
                documentId: DOCUMENT_ID,
                anchor: selection.anchor,
                head: selection.head,
            });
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
                setDocumentRole(response.role);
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

        const handleActiveUsers = (users) => {
            setActiveUsers(Array.isArray(users) ? users : []);
        };

        const handleUserJoined = (newUser) => {
            setActiveUsers((previousUsers) => {
                const alreadyExists = previousUsers.some(
                    (item) => item.userId === newUser.userId
                );

                return alreadyExists
                    ? previousUsers
                    : [...previousUsers, newUser];
            });
        };

        const handleUserLeft = (removedUser) => {
            setActiveUsers((previousUsers) =>
                previousUsers.filter(
                    (item) => item.userId !== removedUser.userId
                )
            );

            setRemoteCursors((previousCursors) =>
                previousCursors.filter(
                    (cursor) => cursor.userId !== removedUser.userId
                )
            );
        };

        const handleRemoteCursorUpdate = (cursor) => {
            setRemoteCursors((previousCursors) => {
                const existingCursor = previousCursors.filter(
                    (item) => item.userId !== cursor.userId
                );

                return [...existingCursor, cursor];
            });
        };

        socket.on("connect", handleConnect);
        socket.on("connect_error", handleConnectError);
        socket.on("disconnect", handleDisconnect);
        socket.on("document-update", handleDocumentUpdate);
        socket.on("active-users", handleActiveUsers);
        socket.on("user-joined", handleUserJoined);
        socket.on("user-left", handleUserLeft);
        socket.on("remote-cursor-update", handleRemoteCursorUpdate);

        connectSocket(token);

        return () => {
            socket.off("connect", handleConnect);
            socket.off("connect_error", handleConnectError);
            socket.off("disconnect", handleDisconnect);
            socket.off("document-update", handleDocumentUpdate);
            socket.off("active-users", handleActiveUsers);
            socket.off("user-joined", handleUserJoined);
            socket.off("user-left", handleUserLeft);
            socket.off("remote-cursor-update", handleRemoteCursorUpdate);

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

    useEffect(() => {
        const view = editorViewRef.current;

        if (!view) {
            return;
        }

        view.dispatch({
            effects: setRemoteCursorsEffect.of(remoteCursors),
        });
    }, [remoteCursors]);

    if (!token || !user) {
        return (
            <Suspense fallback={<p>Loading authentication...</p>}>
                <Auth onAuthenticated={handleAuthenticated} />
            </Suspense>
        );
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

                <div className="presence-container">
                    <h3>Active Collaborators ({activeUsers.length})</h3>

                    <div className="presence-list">
                        {activeUsers.map((collaborator) => (
                            <div
                                className="presence-user"
                                key={collaborator.userId}
                            >
                                <span className="presence-avatar">
                                    {collaborator.name.charAt(0).toUpperCase()}
                                </span>

                                <span>{collaborator.name}</span>

                                <span className="presence-role">
                                    {collaborator.role}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="header-actions">
                    <button
                        type="button"
                        className="export-button"
                        onClick={handleExportHTML}
                        disabled={!documentReady}
                    >
                        Export HTML
                    </button>

                    <button
                        type="button"
                        className="export-button"
                        onClick={handleExportPDF}
                        disabled={!documentReady}
                    >
                        Export PDF
                    </button>

                    <button
                        type="button"
                        className="logout-button"
                        onClick={handleLogout}
                    >
                        Logout
                    </button>
                </div>
            </header>

            {exportStatus && (
                <p className="export-status">
                    {exportStatus}
                </p>
            )}

            <main className="workspace">
                <section className="editor-panel">
                    <h2>Markdown Editor</h2>

                    {documentReady ? (
                        <Suspense fallback={<p>Loading Markdown editor...</p>}>
                            <MarkdownEditor
                                key={`${documentVersion}-${clientID}`}
                                value={content}
                                extensions={editorExtensions}
                                onUpdate={handleEditorUpdate}
                                onCreateEditor={handleEditorCreate}
                            />
                        </Suspense>
                    ) : (
                        <p>Loading document from server...</p>
                    )}
                </section>

                <section className="preview-panel">
                    <h2>Live Preview</h2>
                    <Suspense fallback={<p>Loading preview...</p>}>
                        <MarkdownPreview content={content} />
                    </Suspense>
                </section>
            </main>
            {documentReady && (
                <Suspense fallback={<p>Loading version history...</p>}>
                    <VersionHistory
                        documentId={DOCUMENT_ID}
                        token={token}
                        role={documentRole}
                        socket={socket}
                    />
                </Suspense>
            )}
        </div>
    );
}

export default App;