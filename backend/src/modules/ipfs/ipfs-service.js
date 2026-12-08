const axios = require("axios");
const { env } = require("../../config");
const { ApiError } = require("../../utils");

const REQUIRED_FIELDS = [
  "certificateId",
  "studentName",
  "courseOrAchievement",
  "issueDate",
  "issuingInstitution",
];

const validateMetadata = (metadata) => {
  if (!metadata || typeof metadata !== "object") {
    throw new ApiError(400, "Certificate metadata is required");
  }

  const missingFields = REQUIRED_FIELDS.filter(
    (field) =>
      typeof metadata[field] !== "string" || metadata[field].trim() === ""
  );
  if (missingFields.length > 0) {
    throw new ApiError(
      400,
      `Missing required certificate metadata: ${missingFields.join(", ")}`
    );
  }

  return Object.fromEntries(
    REQUIRED_FIELDS.map((field) => [field, metadata[field].trim()])
  );
};

const uploadCertificateMetadata = async (metadata) => {
  const validatedMetadata = validateMetadata(metadata);
  if (!env.PINATA_JWT) {
    throw new ApiError(
      500,
      "IPFS upload is not configured: PINATA_JWT is missing"
    );
  }

  try {
    const response = await axios.post(
      "https://api.pinata.cloud/pinning/pinJSONToIPFS",
      {
        pinataContent: validatedMetadata,
        pinataMetadata: {
          name: `certificate-${validatedMetadata.certificateId}`,
        },
      },
      {
        headers: {
          Authorization: `Bearer ${env.PINATA_JWT}`,
          "Content-Type": "application/json",
        },
        timeout: 30000,
      }
    );

    const cid =
      response.data?.IpfsHash ||
      response.data?.PinataMetadata?.IpfsHash ||
      null;
    if (
      typeof cid !== "string" ||
      cid.trim() === "" ||
      !/^([a-zA-Z0-9]+)$/.test(cid.trim())
    ) {
      throw new ApiError(502, "Pinata returned an invalid IPFS CID");
    }

    return `ipfs://${cid.trim()}`;
  } catch (error) {
    if (error instanceof ApiError) throw error;

    const pinataMessage =
      error.response?.data?.error ||
      error.response?.data?.message ||
      error.message ||
      "Unknown Pinata error";
    throw new ApiError(
      502,
      `Unable to upload certificate metadata to IPFS: ${pinataMessage}`
    );
  }
};

module.exports = { uploadCertificateMetadata, validateMetadata };
