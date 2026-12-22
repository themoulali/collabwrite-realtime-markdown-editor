import { useCallback, useEffect, useState } from "react";

const API_URL =
    import.meta.env.VITE_API_URL || "http://localhost:5000";

function VersionHistory({ documentId, token, role, socket }) {
    const [versions, setVersions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [creating, setCreating] = useState(false);
    const [restoringVersion, setRestoringVersion] = useState(null);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const canEdit = role === "owner" || role === "editor";

    const fetchVersions = useCallback(async () => {
        if (!token || !documentId) return;

        setLoading(true);
        setError("");

        try {
            const response = await fetch(
                `${API_URL}/api/documents/${documentId}/versions`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message || "Unable to retrieve version history"
                );
            }

            setVersions(data.versions || []);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [documentId, token]);

    useEffect(() => {
        let cancelled = false;

        const loadVersions = async () => {
            try {
                const response = await fetch(
                    `${API_URL}/api/documents/${documentId}/versions`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                    }
                );

                const data = await response.json();

                if (!response.ok || !data.success) {
                    throw new Error(
                        data.message || "Unable to retrieve version history"
                    );
                }

                if (!cancelled) {
                    setVersions(data.versions || []);
                    setError("");
                }
            } catch (err) {
                if (!cancelled) {
                    setError(err.message);
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        };

        if (token && documentId) {
            loadVersions();
        }

        return () => {
            cancelled = true;
        };
    }, [documentId, token]);

    const createSnapshot = async () => {
        setCreating(true);
        setMessage("");
        setError("");

        try {
            const response = await fetch(
                `${API_URL}/api/documents/${documentId}/snapshots`,
                {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message || "Unable to create snapshot"
                );
            }

            setMessage("Snapshot created successfully.");
            await fetchVersions();
        } catch (err) {
            setError(err.message);
        } finally {
            setCreating(false);
        }
    };

    const restoreVersion = (version) => {
        const confirmed = window.confirm(
            `Restore document version ${version}? Current content will be replaced.`
        );

        if (!confirmed) return;

        if (!socket?.connected) {
            setError("Socket connection is unavailable.");
            return;
        }

        setRestoringVersion(version);
        setMessage("");
        setError("");

        socket.emit(
            "restore-document-version",
            {
                documentId,
                version,
            },
            async (response) => {
                setRestoringVersion(null);

                if (!response?.success) {
                    setError(
                        response?.message || "Unable to restore version"
                    );
                    return;
                }

                setMessage(
                    `Version ${version} restored successfully.`
                );

                await fetchVersions();
            }
        );
    };

    return (
        <section className="version-history">
            <div className="version-history-header">
                <div>
                    <h2>Version History</h2>
                    <p>Saved document snapshots</p>
                </div>

                {canEdit && (
                    <button
                        type="button"
                        onClick={createSnapshot}
                        disabled={creating}
                        className="snapshot-button"
                    >
                        {creating ? "Creating..." : "Create Snapshot"}
                    </button>
                )}
            </div>

            {message && (
                <p className="version-success">{message}</p>
            )}

            {error && (
                <p className="version-error">{error}</p>
            )}

            {loading ? (
                <p>Loading version history...</p>
            ) : versions.length === 0 ? (
                <p className="version-empty">
                    No saved snapshots available.
                </p>
            ) : (
                <div className="version-list">
                    {versions.map((item) => (
                        <article
                            className="version-item"
                            key={item._id}
                        >
                            <div className="version-details">
                                <h3>Version {item.version}</h3>

                                <p>
                                    Created by:{" "}
                                    {item.createdBy?.name || "Unknown"}
                                </p>

                                <p>
                                    {new Date(
                                        item.createdAt
                                    ).toLocaleString()}
                                </p>
                            </div>

                            {canEdit && (
                                <button
                                    type="button"
                                    className="restore-button"
                                    disabled={
                                        restoringVersion !== null
                                    }
                                    onClick={() =>
                                        restoreVersion(item.version)
                                    }
                                >
                                    {restoringVersion === item.version
                                        ? "Restoring..."
                                        : "Restore"}
                                </button>
                            )}
                        </article>
                    ))}
                </div>
            )}

            <button
                type="button"
                className="refresh-versions-button"
                onClick={fetchVersions}
                disabled={loading}
            >
                Refresh History
            </button>
        </section>
    );
}

export default VersionHistory;