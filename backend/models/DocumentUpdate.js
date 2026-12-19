import mongoose from "mongoose";

const documentUpdateSchema = new mongoose.Schema(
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
            min: 1,
        },
        clientID: {
            type: String,
            required: true,
        },
        changes: {
            type: mongoose.Schema.Types.Mixed,
            required: true,
        },
    },
    { timestamps: true }
);

documentUpdateSchema.index(
    { document: 1, version: 1 },
    { unique: true }
);

const DocumentUpdate = mongoose.model(
    "DocumentUpdate",
    documentUpdateSchema
);

export default DocumentUpdate;