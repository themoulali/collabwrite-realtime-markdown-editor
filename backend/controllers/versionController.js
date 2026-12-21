import mongoose from "mongoose";
import Document from "../models/Document.js";
import DocumentSnapshot from "../models/DocumentSnapshot.js";

// Find a document accessible to the logged-in user.
const getAccessibleDocument = async (documentId, userId) => {
    if (!mongoose.Types.ObjectId.isValid(documentId)) {
        return null;
    }

    return Document.findOne({
        _id: documentId,
        $or: [
            { owner: userId },
            { "collaborators.user": userId },
        ],
    });
};

// Check whether the user can edit the document.
const canEditDocument = (document, userId) => {
    if (document.owner.equals(userId)) {
        return true;
    }

    const collaborator = document.collaborators.find(
        (item) => item.user.equals(userId)
    );

    return collaborator?.role === "editor";
};

// CREATE DOCUMENT SNAPSHOT
export const createSnapshot = async (req, res) => {
    try {
        const document = await getAccessibleDocument(
            req.params.id,
            req.user._id
        );

        if (!document) {
            return res.status(404).json({
                success: false,
                message: "Document not found or access denied",
            });
        }

        if (!canEditDocument(document, req.user._id)) {
            return res.status(403).json({
                success: false,
                message: "You do not have permission to create snapshots",
            });
        }

        const snapshot = await DocumentSnapshot.create({
            document: document._id,
            version: document.version,
            content: document.content,
            createdBy: req.user._id,
        });

        return res.status(201).json({
            success: true,
            message: "Document snapshot created successfully",
            snapshot,
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "A snapshot already exists for this document version",
            });
        }

        console.error("Create snapshot error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to create document snapshot",
        });
    }
};

// GET DOCUMENT VERSION HISTORY
export const getVersionHistory = async (req, res) => {
    try {
        const document = await getAccessibleDocument(
            req.params.id,
            req.user._id
        );

        if (!document) {
            return res.status(404).json({
                success: false,
                message: "Document not found or access denied",
            });
        }

        const snapshots = await DocumentSnapshot.find({
            document: document._id,
        })
            .populate("createdBy", "name email")
            .sort({ version: -1 });

        return res.status(200).json({
            success: true,
            documentId: document._id,
            currentVersion: document.version,
            count: snapshots.length,
            versions: snapshots,
        });
    } catch (error) {
        console.error("Get version history error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve version history",
        });
    }
};