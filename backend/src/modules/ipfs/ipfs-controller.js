const asyncHandler = require("express-async-handler");
const { uploadCertificateMetadata } = require("./ipfs-service");

const handleUploadCertificateMetadata = asyncHandler(async (req, res) => {
  const uri = await uploadCertificateMetadata(req.body);
  res.status(201).json({ uri });
});

module.exports = { handleUploadCertificateMetadata };
