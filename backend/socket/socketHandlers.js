
function registerSocketHandlers(io) {
    io.on("connection", (socket) => {
        console.log(`User connected: ${socket.id}`);

        // Join a document room
        socket.on("join-document", (documentId) => {
            if (typeof documentId !== "string" || !documentId.trim()) {
                return;
            }

            const room = `document:${documentId}`;

            socket.join(room);

            console.log(
                `Socket ${socket.id} joined room ${room}`
            );
        });

        // Leave a document room
        socket.on("leave-document", (documentId) => {
            if (typeof documentId !== "string" || !documentId.trim()) {
                return;
            }

            const room = `document:${documentId}`;

            socket.leave(room);

            console.log(
                `Socket ${socket.id} left room ${room}`
            );
        });

        // Broadcast document changes to other users
        socket.on("document-change", ({ documentId, content } = {}) => {
            if (
                typeof documentId !== "string" ||
                !documentId.trim() ||
                typeof content !== "string"
            ) {
                return;
            }

            const room = `document:${documentId}`;

            socket.to(room).emit("document-update", {
                documentId,
                content,
            });
        });

        socket.on("disconnect", () => {
            console.log(`User disconnected: ${socket.id}`);
        });
    });
}

export default registerSocketHandlers;