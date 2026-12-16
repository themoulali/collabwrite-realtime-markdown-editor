
import mongoose from "mongoose";
import Document from "../models/Document.js";

// Find a document that the logged-in user owns or can access.
const getAccessibleDocument = async (documentId, userId) => {
    if (!mongoose.Types.ObjectId.isValid(documentId)) {
        return null;
    }

    return Document.findOne({
        _id: documentId,
        $or: [
            { owner: userId },
            { "collaborators.user": userId }
        ]
    });
};

// Check whether the user is the owner or an editor.
const canEditDocument = (document, userId) => {
    if (document.owner.equals(userId)) {
        return true;
    }

    const collaborator = document.collaborators.find(
        (item) => item.user.equals(userId)
    );

    return collaborator?.role === "editor";
};

// CREATE DOCUMENT
export const createDocument = async (req, res) => {
    try {
        const { title, content } = req.body;

        if (typeof title !== "string" || !title.trim()) {
            return res.status(400).json({
                success: false,
                message: "Document title is required"
            });
        }

        if (title.trim().length > 150) {
            return res.status(400).json({
                success: false,
                message: "Title cannot exceed 150 characters"
            });
        }

        if (content !== undefined && typeof content !== "string") {
            return res.status(400).json({
                success: false,
                message: "Document content must be a string"
            });
        }

        const document = await Document.create({
            title: title.trim(),
            content: content ?? "",
            owner: req.user._id
        });

        return res.status(201).json({
            success: true,
            message: "Document created successfully",
            document
        });
    } catch (error) {
        console.error("Create document error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to create document"
        });
    }
};

// GET ALL DOCUMENTS ACCESSIBLE TO THE USER
export const getDocuments = async (req, res) => {
    try {
        const documents = await Document.find({
            $or: [
                { owner: req.user._id },
                { "collaborators.user": req.user._id }
            ]
        })
            .populate("owner", "name email")
            .sort({ updatedAt: -1 });

        return res.status(200).json({
            success: true,
            count: documents.length,
            documents
        });
    } catch (error) {
        console.error("Get documents error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve documents"
        });
    }
};

// GET A SINGLE DOCUMENT
export const getDocumentById = async (req, res) => {
    try {
        const document = await getAccessibleDocument(
            req.params.id,
            req.user._id
        );

        if (!document) {
            return res.status(404).json({
                success: false,
                message: "Document not found or access denied"
            });
        }

        await document.populate("owner", "name email");
        await document.populate("collaborators.user", "name email");

        return res.status(200).json({
            success: true,
            document
        });
    } catch (error) {
        console.error("Get document error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve document"
        });
    }
};

// UPDATE DOCUMENT
export const updateDocument = async (req, res) => {
    try {
        const { title, content } = req.body;

        if (title === undefined && content === undefined) {
            return res.status(400).json({
                success: false,
                message: "Provide a title or content to update"
            });
        }

        if (title !== undefined) {
            if (
                typeof title !== "string" ||
                !title.trim() ||
                title.trim().length > 150
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Title must contain 1 to 150 characters"
                });
            }
        }

        if (content !== undefined && typeof content !== "string") {
            return res.status(400).json({
                success: false,
                message: "Document content must be a string"
            });
        }

        const document = await getAccessibleDocument(
            req.params.id,
            req.user._id
        );

        if (!document) {
            return res.status(404).json({
                success: false,
                message: "Document not found or access denied"
            });
        }

        if (!canEditDocument(document, req.user._id)) {
            return res.status(403).json({
                success: false,
                message: "You have viewer-only access to this document"
            });
        }

        if (title !== undefined) {
            document.title = title.trim();
        }

        if (content !== undefined) {
            document.content = content;
        }

        await document.save();

        return res.status(200).json({
            success: true,
            message: "Document updated successfully",
            document
        });
    } catch (error) {
        console.error("Update document error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to update document"
        });
    }
};

// DELETE DOCUMENT (OWNER ONLY)
export const deleteDocument = async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({
                success: false,
                message: "Document not found"
            });
        }

        const document = await Document.findOne({
            _id: req.params.id,
            owner: req.user._id
        });

        if (!document) {
            return res.status(404).json({
                success: false,
                message: "Document not found or you are not the owner"
            });
        }

        await document.deleteOne();

        return res.status(200).json({
            success: true,
            message: "Document deleted successfully"
        });
    } catch (error) {
        console.error("Delete document error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to delete document"
        });
    }
};
