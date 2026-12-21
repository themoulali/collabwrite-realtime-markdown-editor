import mongoose from "mongoose";

const documentSnapshotSchema = new mongoose.Schema(
    {
        document: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Document",
            required: true,
            index: true,
        },

        version: {
            type: Number,
            required: true,
            min: 0,
        },

        content: {
            type: String,
            required: true,
        },

        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
    },
    {
        timestamps: true,
    }
);

// Prevent duplicate snapshots for the same document version.
documentSnapshotSchema.index(
    { document: 1, version: 1 },
    { unique: true }
);

const DocumentSnapshot = mongoose.model(
    "DocumentSnapshot",
    documentSnapshotSchema
);

export default DocumentSnapshot;