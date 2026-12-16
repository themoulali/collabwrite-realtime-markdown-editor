
import mongoose from "mongoose";
import Document from "../models/Document.js";
import User from "../models/User.js";

// Share a document with an existing registered user.
export const shareDocument = async (req, res) => {
    try {
        const { email, role } = req.body;

        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({
                success: false,
                message: "Document not found"
            });
        }

        if (typeof email !== "string" || !email.trim()) {
            return res.status(400).json({
                success: false,
                message: "A valid user email is required"
            });
        }

        if (!["editor", "viewer"].includes(role)) {
            return res.status(400).json({
                success: false,
                message: "Role must be editor or viewer"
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

        const targetUser = await User.findOne({
            email: email.trim().toLowerCase()
        });

        if (!targetUser) {
            return res.status(404).json({
                success: false,
                message: "Registered user not found"
            });
        }

        if (targetUser._id.equals(document.owner)) {
            return res.status(400).json({
                success: false,
                message: "The document owner already has full access"
            });
        }

        const existingCollaborator = document.collaborators.find(
            (item) => item.user.equals(targetUser._id)
        );

        if (existingCollaborator) {
            existingCollaborator.role = role;
        } else {
            document.collaborators.push({
                user: targetUser._id,
                role
            });
        }

        await document.save();

        await document.populate("collaborators.user", "name email");

        return res.status(200).json({
            success: true,
            message: existingCollaborator
                ? "Collaborator role updated successfully"
                : "Document shared successfully",
            document
        });
    } catch (error) {
        console.error("Share document error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to share document"
        });
    }
};

// Change an existing collaborator's role.
export const updateCollaboratorRole = async (req, res) => {
    try {
        const { role } = req.body;
        const { id, userId } = req.params;

        if (
            !mongoose.Types.ObjectId.isValid(id) ||
            !mongoose.Types.ObjectId.isValid(userId)
        ) {
            return res.status(404).json({
                success: false,
                message: "Document or user not found"
            });
        }

        if (!["editor", "viewer"].includes(role)) {
            return res.status(400).json({
                success: false,
                message: "Role must be editor or viewer"
            });
        }

        const document = await Document.findOne({
            _id: id,
            owner: req.user._id
        });

        if (!document) {
            return res.status(404).json({
                success: false,
                message: "Document not found or you are not the owner"
            });
        }

        const collaborator = document.collaborators.find(
            (item) => item.user.equals(userId)
        );

        if (!collaborator) {
            return res.status(404).json({
                success: false,
                message: "Collaborator not found"
            });
        }

        collaborator.role = role;

        await document.save();
        await document.populate("collaborators.user", "name email");

        return res.status(200).json({
            success: true,
            message: "Collaborator role updated successfully",
            document
        });
    } catch (error) {
        console.error("Update collaborator error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to update collaborator role"
        });
    }
};

// Remove a collaborator from a document.
export const removeCollaborator = async (req, res) => {
    try {
        const { id, userId } = req.params;

        if (
            !mongoose.Types.ObjectId.isValid(id) ||
            !mongoose.Types.ObjectId.isValid(userId)
        ) {
            return res.status(404).json({
                success: false,
                message: "Document or user not found"
            });
        }

        const document = await Document.findOne({
            _id: id,
            owner: req.user._id
        });

        if (!document) {
            return res.status(404).json({
                success: false,
                message: "Document not found or you are not the owner"
            });
        }

        const originalCount = document.collaborators.length;

        document.collaborators = document.collaborators.filter(
            (item) => !item.user.equals(userId)
        );

        if (document.collaborators.length === originalCount) {
            return res.status(404).json({
                success: false,
                message: "Collaborator not found"
            });
        }

        await document.save();

        return res.status(200).json({
            success: true,
            message: "Collaborator removed successfully"
        });
    } catch (error) {
        console.error("Remove collaborator error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to remove collaborator"
        });
    }
};