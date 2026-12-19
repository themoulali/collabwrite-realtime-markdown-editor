
import mongoose from "mongoose";

const collaboratorSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        role: {
            type: String,
            enum: ["editor", "viewer"],
            default: "viewer",
            required: true
        }
    },
    {
        _id: false
    }
);

const documentSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: [true, "Document title is required"],
            trim: true,
            minlength: 1,
            maxlength: 150
        },

        content: {
            type: String,
            default: ""
        },

        version: {
            type: Number,
            default: 0,
            min: 0
        },

        owner: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },

        collaborators: {
            type: [collaboratorSchema],
            default: []
        }
    },
    {
        timestamps: true
    }
);

// Find documents owned by or shared with a user.
documentSchema.index({
    "collaborators.user": 1
});

const Document = mongoose.model("Document", documentSchema);

export default Document;
