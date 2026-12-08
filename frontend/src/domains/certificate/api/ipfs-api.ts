import { api } from '@/api';

export type CertificateMetadata = {
  certificateId: string;
  studentName: string;
  courseOrAchievement: string;
  issueDate: string;
  issuingInstitution: string;
};

export type CertificateMetadataUploadResponse = {
  uri: string;
};

export const ipfsApi = api.injectEndpoints({
  endpoints: (builder) => ({
    uploadCertificateMetadata: builder.mutation<
      CertificateMetadataUploadResponse,
      CertificateMetadata
    >({
      query: (metadata) => ({
        url: '/ipfs/upload',
        method: 'POST',
        body: metadata
      })
    })
  })
});

export const { useUploadCertificateMetadataMutation } = ipfsApi;

export function formatIpfsUploadError(error: unknown): string {
  if (typeof error !== 'object' || error === null) {
    return 'IPFS upload failed';
  }

  const responseError = error as {
    status?: number | string;
    data?: { error?: string; message?: string } | string;
  };
  if (typeof responseError.data === 'string') {
    return responseError.data;
  }
  if (responseError.data?.error) {
    return responseError.data.error;
  }
  if (responseError.data?.message) {
    return responseError.data.message;
  }
  if (responseError.status === 401) {
    return 'Unauthorized: please sign in again';
  }
  if (responseError.status === 403) {
    return 'Forbidden: you do not have permission to upload certificate metadata';
  }
  return 'IPFS upload failed';
}
