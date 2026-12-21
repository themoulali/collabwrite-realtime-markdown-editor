
import express from "express";

import protect from "../middleware/authMiddleware.js";

import {
    createDocument,
    getDocuments,
    getDocumentById,
    updateDocument,
    deleteDocument
} from "../controllers/documentController.js";

import {
    shareDocument,
    updateCollaboratorRole,
    removeCollaborator
} from "../controllers/sharingController.js";

import {
    createSnapshot,
    getVersionHistory,
} from "../controllers/versionController.js";

const router = express.Router();

// All document routes require JWT authentication.
router.use(protect);

// Document CRUD routes.
router.post("/", createDocument);
router.get("/", getDocuments);
router.get("/:id", getDocumentById);
router.put("/:id", updateDocument);
router.delete("/:id", deleteDocument);

// Document sharing routes (owner only).
router.post("/:id/share", shareDocument);
router.patch("/:id/share/:userId", updateCollaboratorRole);
router.delete("/:id/share/:userId", removeCollaborator);

// Document version history routes.
router.post("/:id/snapshots", createSnapshot);
router.get("/:id/versions", getVersionHistory);

export default router;
