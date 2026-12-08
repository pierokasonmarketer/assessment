const express = require("express");
const router = express.Router();
const ipfsController = require("./ipfs-controller");
const { checkApiAccess, isUserAdmin } = require("../../middlewares");

router.post(
  "/upload",
  checkApiAccess,
  isUserAdmin,
  ipfsController.handleUploadCertificateMetadata
);

module.exports = { ipfsRoutes: router };
