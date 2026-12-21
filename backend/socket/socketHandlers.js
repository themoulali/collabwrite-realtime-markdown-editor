import mongoose from "mongoose";
import { ChangeSet, Text } from "@codemirror/state";
import { rebaseUpdates } from "@codemirror/collab";
import Document from "../models/Document.js";
import DocumentUpdate from "../models/DocumentUpdate.js";
import DocumentSnapshot from "../models/DocumentSnapshot.js";

function deserializeUpdates(updates = []) {
    return updates.map((update) => ({
        changes: ChangeSet.fromJSON(update.changes),
        clientID: update.clientID,
    }));
}

function registerSocketHandlers(io) {
    // Track active users and their connections per document
    const documentPresence = new Map();

    function addUserToPresence(documentId, socket, role) {
        if (!documentPresence.has(documentId)) {
            documentPresence.set(documentId, new Map());
        }

        const users = documentPresence.get(documentId);
        const userId = socket.user._id.toString();

        if (!users.has(userId)) {
            users.set(userId, {
                userId,
                name: socket.user.name,
                role,
                socketIds: new Set(),
            });
        }

        const user = users.get(userId);
        user.socketIds.add(socket.id);

        return {
            userId: user.userId,
            name: user.name,
            role: user.role,
        };
    }

    function removeUserFromPresence(documentId, socketId) {
        const users = documentPresence.get(documentId);

        if (!users) return null;

        for (const [userId, user] of users.entries()) {
            if (user.socketIds.has(socketId)) {
                user.socketIds.delete(socketId);

                if (user.socketIds.size === 0) {
                    users.delete(userId);

                    if (users.size === 0) {
                        documentPresence.delete(documentId);
                    }

                    return {
                        userId: user.userId,
                        name: user.name,
                        role: user.role,
                    };
                }

                return null;
            }
        }

        return null;
    }
    const documentSyncLocks = new Map();
    function runDocumentSyncQueue(documentId, task) {
        const previous =
            documentSyncLocks.get(documentId) || Promise.resolve();

        const current = previous
            .catch(() => { })
            .then(task);

        documentSyncLocks.set(documentId, current);

        return current.finally(() => {
            if (documentSyncLocks.get(documentId) === current) {
                documentSyncLocks.delete(documentId);
            }
        });
    }
    io.on("connection", (socket) => {
        console.log(`User connected: ${socket.id}`);

        // Join a document room after verifying access permissions
        socket.on("join-document", async (documentId, callback) => {
            try {
                if (
                    typeof documentId !== "string" ||
                    !mongoose.Types.ObjectId.isValid(documentId)
                ) {
                    return callback?.({
                        success: false,
                        message: "Invalid document ID",
                    });
                }

                const document = await Document.findById(documentId);

                if (!document) {
                    return callback?.({
                        success: false,
                        message: "Document not found",
                    });
                }

                const isOwner = document.owner.equals(socket.user._id);

                const collaborator = document.collaborators.find(
                    (item) => item.user.equals(socket.user._id)
                );

                if (!isOwner && !collaborator) {
                    return callback?.({
                        success: false,
                        message: "You do not have access to this document",
                    });
                }

                const room = `document:${documentId}`;

                const role = isOwner ? "owner" : collaborator.role;

                await socket.join(room);

                const users = documentPresence.get(documentId);
                const userId = socket.user._id.toString();
                const isNewUser = !users?.has(userId);

                const currentUser = addUserToPresence(
                    documentId,
                    socket,
                    role
                );

                const activeUsers = Array.from(
                    documentPresence.get(documentId).values()
                ).map(({ userId, name, role }) => ({
                    userId,
                    name,
                    role,
                }));

                socket.emit("active-users", activeUsers);

                if (isNewUser) {
                    socket.to(room).emit("user-joined", currentUser);
                }

                console.log(
                    `Socket ${socket.id} joined authorized room ${room} as ${role}`
                );

                callback?.({
                    success: true,
                    message: "Joined document successfully",
                    documentId: document._id.toString(),
                    content: document.content ?? "",
                    version: document.version ?? 0,
                    role,
                });

            } catch (error) {
                console.error("Join document error:", error.message);

                callback?.({
                    success: false,
                    message: "Unable to join document",
                });
            }
        });

        // Leave a document room
        socket.on("leave-document", (documentId) => {
            if (
                typeof documentId !== "string" ||
                !mongoose.Types.ObjectId.isValid(documentId)
            ) {
                return;
            }

            const room = `document:${documentId}`;

            // Leave only rooms this socket has already joined
            if (socket.rooms.has(room)) {
                socket.leave(room);

                const removedUser = removeUserFromPresence(
                    documentId,
                    socket.id
                );

                if (removedUser) {
                    socket.to(room).emit("user-left", removedUser);
                }

                console.log(
                    `Socket ${socket.id} left room ${room}`
                );
            }
        });
        
        // Allow only document owners and editors to submit changes
        socket.on("document-change", async (data = {}, callback) => {
            try {
                const { documentId, baseVersion, updates } = data;

                // Validate incoming data
                if (
                    typeof documentId !== "string" ||
                    !mongoose.Types.ObjectId.isValid(documentId) ||
                    !Number.isInteger(baseVersion) ||
                    baseVersion < 0 ||
                    !Array.isArray(updates) ||
                    updates.length === 0 ||
                    updates.length > 100
                ) {
                    return callback?.({
                        success: false,
                        message: "Invalid document update data",
                    });
                }

                const room = `document:${documentId}`;

                if (!socket.rooms.has(room)) {
                    return callback?.({
                        success: false,
                        message: "You must join this document first",
                    });
                }

                // Serialize updates for this document
                const result = await runDocumentSyncQueue(
                    documentId,
                    async () => {
                        const document = await Document.findById(documentId);

                        if (!document) {
                            throw new Error("Document not found");
                        }

                        const isOwner = document.owner.equals(socket.user._id);

                        const collaborator = document.collaborators.find(
                            (item) => item.user.equals(socket.user._id)
                        );

                        const canEdit =
                            isOwner || collaborator?.role === "editor";

                        if (!canEdit) {
                            throw new Error("You have viewer-only access");
                        }

                        if (baseVersion > document.version) {
                            throw new Error("Invalid future document version");
                        }

                        // Deserialize incoming CodeMirror updates
                        const incomingUpdates = deserializeUpdates(updates);

                        for (const update of incomingUpdates) {
                            if (
                                typeof update.clientID !== "string" ||
                                update.clientID.length === 0 ||
                                update.clientID.length > 128
                            ) {
                                throw new Error("Invalid client ID");
                            }
                        }

                        // Retrieve updates accepted since the client's base version
                        const acceptedHistory = await DocumentUpdate.find({
                            document: document._id,
                            version: {
                                $gt: baseVersion,
                                $lte: document.version,
                            },
                        }).sort({ version: 1 });

                        const expectedHistoryCount =
                            document.version - baseVersion;

                        if (acceptedHistory.length !== expectedHistoryCount) {
                            throw new Error(
                                "Update history unavailable. Please resynchronize."
                            );
                        }

                        const changesSinceBase = acceptedHistory.map((item) => ({
                            changes: ChangeSet.fromJSON(item.changes),
                            clientID: item.clientID,
                        }));

                        // Rebase incoming updates over changes already accepted
                        const rebasedUpdates = rebaseUpdates(
                            incomingUpdates,
                            changesSinceBase
                        );

                        // Apply rebased changes to the current document
                        let updatedText = Text.of(
                            document.content.split("\n")
                        );

                        const acceptedUpdates = [];

                        let nextVersion = document.version;

                        for (const update of rebasedUpdates) {
                            if (update.changes.length !== updatedText.length) {
                                throw new Error("Document synchronization conflict");
                            }

                            if (update.changes.length !== updatedText.length) {
                                throw new Error(
                                    "Document synchronization conflict"
                                );
                            }

                            updatedText = update.changes.apply(updatedText);
                            nextVersion += 1;

                            acceptedUpdates.push({
                                document: document._id,
                                version: nextVersion,
                                clientID: update.clientID,
                                changes: update.changes.toJSON(),
                            });
                        }

                        // Persist the document and its update history atomically
                        const session = await mongoose.startSession();

                        try {
                            await session.withTransaction(async () => {
                                const latestDocument =
                                    await Document.findById(documentId).session(
                                        session
                                    );

                                if (
                                    !latestDocument ||
                                    latestDocument.version !== document.version
                                ) {
                                    throw new Error(
                                        "Document changed. Please retry synchronization."
                                    );
                                }

                                await DocumentUpdate.insertMany(
                                    acceptedUpdates,
                                    { session }
                                );

                                latestDocument.content = updatedText.toString();
                                latestDocument.version = nextVersion;

                                await latestDocument.save({ session });
                            });
                        } finally {
                            await session.endSession();
                        }

                        return {
                            documentId,
                            version: nextVersion,
                            updates: rebasedUpdates.map((update) => ({
                                changes: update.changes.toJSON(),
                                clientID: update.clientID,
                            })),
                        };
                    }
                );

                // Broadcast accepted incremental changes to every document client
                io.to(room).emit("document-update", result);

                callback?.({
                    success: true,
                    message: "Incremental updates synchronized successfully",
                    version: result.version,
                });
            } catch (error) {
                console.error("Document change error:", error.message);

                callback?.({
                    success: false,
                    message: error.message || "Unable to process document updates",
                });
            }
        });

        // Restore a previous document snapshot safely.
        socket.on("restore-document-version", async (data = {}, callback) => {
            try {
                const { documentId, version } = data;

                if (
                    typeof documentId !== "string" ||
                    !mongoose.Types.ObjectId.isValid(documentId) ||
                    !Number.isInteger(version) ||
                    version < 0
                ) {
                    return callback?.({
                        success: false,
                        message: "Invalid document ID or version",
                    });
                }

                const room = `document:${documentId}`;

                if (!socket.rooms.has(room)) {
                    return callback?.({
                        success: false,
                        message: "Join the document before restoring a version",
                    });
                }

                const result = await runDocumentSyncQueue(
                    documentId,
                    async () => {
                        const document = await Document.findById(documentId);

                        if (!document) {
                            throw new Error("Document not found");
                        }

                        const isOwner = document.owner.equals(socket.user._id);

                        const collaborator = document.collaborators.find(
                            (item) => item.user.equals(socket.user._id)
                        );

                        if (!isOwner && collaborator?.role !== "editor") {
                            throw new Error(
                                "You do not have permission to restore versions"
                            );
                        }

                        const snapshot = await DocumentSnapshot.findOne({
                            document: document._id,
                            version,
                        });

                        if (!snapshot) {
                            throw new Error("Requested snapshot not found");
                        }

                        const currentText = Text.of(
                            (document.content ?? "").split("\n")
                        );

                        const replacement = ChangeSet.of(
                            [{
                                from: 0,
                                to: currentText.length,
                                insert: snapshot.content,
                            }],
                            currentText.length
                        );

                        const nextVersion = document.version + 1;

                        const session = await mongoose.startSession();

                        try {
                            await session.withTransaction(async () => {
                                const latestDocument = await Document.findById(
                                    documentId
                                ).session(session);

                                if (
                                    !latestDocument ||
                                    latestDocument.version !== document.version
                                ) {
                                    throw new Error(
                                        "Document changed. Please retry restoration."
                                    );
                                }

                                await DocumentUpdate.create(
                                    [{
                                        document: latestDocument._id,
                                        version: nextVersion,
                                        clientID: `restore-${socket.user._id}`,
                                        changes: replacement.toJSON(),
                                    }],
                                    { session }
                                );

                                latestDocument.content =
                                    snapshot.content;

                                latestDocument.version = nextVersion;

                                await latestDocument.save({ session });
                            });
                        } finally {
                            await session.endSession();
                        }

                        return {
                            documentId,
                            version: nextVersion,
                            updates: [{
                                changes: replacement.toJSON(),
                                clientID: `restore-${socket.user._id}`,
                            }],
                        };
                    }
                );

                io.to(room).emit("document-update", result);

                callback?.({
                    success: true,
                    message: "Document version restored successfully",
                    version: result.version,
                });
            } catch (error) {
                console.error(
                    "Restore document version error:",
                    error.message
                );

                callback?.({
                    success: false,
                    message:
                        error.message || "Unable to restore document version",
                });
            }
        });

        // Broadcast live cursor and selection positions
        socket.on("cursor-update", (data = {}) => {
            const { documentId, anchor, head } = data;

            if (
                typeof documentId !== "string" ||
                !mongoose.Types.ObjectId.isValid(documentId) ||
                !Number.isInteger(anchor) ||
                !Number.isInteger(head) ||
                anchor < 0 ||
                head < 0 ||
                anchor > 1000000 ||
                head > 1000000
            ) {
                return;
            }

            const room = `document:${documentId}`;

            if (!socket.rooms.has(room)) {
                return;
            }

            socket.to(room).emit("remote-cursor-update", {
                documentId,
                userId: socket.user._id.toString(),
                name: socket.user.name,
                anchor,
                head,
            });
        });

        socket.on("disconnecting", () => {
            for (const room of socket.rooms) {
                if (!room.startsWith("document:")) {
                    continue;
                }

                const documentId = room.replace("document:", "");

                const removedUser = removeUserFromPresence(
                    documentId,
                    socket.id
                );

                if (removedUser) {
                    socket.to(room).emit("user-left", removedUser);
                }
            }

            console.log(`User disconnected: ${socket.id}`);
        });
    });
}

export default registerSocketHandlers;