import * as React from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Divider,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography
} from '@mui/material';
import { AccountBalanceWallet, Verified, WarningAmber } from '@mui/icons-material';

import { PageContentHeader } from '@/components/page-content-header';
import { TabPanel } from '@/components/tab-panel';
import {
  CertificateDetails,
  connectWallet,
  formatContractError,
  generateCertificateId,
  getReadOnlyContract,
  isContractOwner,
  issueCertificate,
  revokeCertificate,
  formatIpfsUploadError,
  useUploadCertificateMetadataMutation,
  verifyCertificate
} from '../api';

export const CertificateManagementPage: React.FC = () => {
  const [uploadMetadata] = useUploadCertificateMetadataMutation();
  const [tab, setTab] = React.useState(0);
  const [certificateId, setCertificateId] = React.useState(generateCertificateId);
  const [studentAddress, setStudentAddress] = React.useState('');
  const [studentName, setStudentName] = React.useState('');
  const [courseOrAchievement, setCourseOrAchievement] = React.useState('');
  const [issueDate, setIssueDate] = React.useState(
    () => new Date().toISOString().slice(0, 10)
  );
  const [institution, setInstitution] = React.useState('');
  const [metadataURI, setMetadataURI] = React.useState('');
  const [verifyId, setVerifyId] = React.useState('');
  const [details, setDetails] = React.useState<CertificateDetails | null>(null);
  const [account, setAccount] = React.useState('');
  const [isOwner, setIsOwner] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [status, setStatus] = React.useState<{
    severity: 'success' | 'error' | 'info';
    message: string;
  } | null>(null);

  const handleConnect = async () => {
    setBusy(true);
    setStatus(null);
    try {
      const connection = await connectWallet();
      setAccount(connection.account);
      setIsOwner(await isContractOwner(connection.contract, connection.account));
      setStatus({
        severity: 'success',
        message: `Connected ${connection.account}`
      });
    } catch (error) {
      setStatus({ severity: 'error', message: formatContractError(error) });
    } finally {
      setBusy(false);
    }
  };

  const handleIssue = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setStatus(null);
    try {
      const connection = await connectWallet();
      setAccount(connection.account);
      const owner = await isContractOwner(connection.contract, connection.account);
      setIsOwner(owner);
      if (!owner) {
        throw new Error('Only the deployed contract owner can issue certificates');
      }

      let finalMetadataURI = metadataURI.trim();
      if (!finalMetadataURI) {
        try {
          const uploadResult = await uploadMetadata({
            certificateId,
            studentName,
            courseOrAchievement,
            issueDate,
            issuingInstitution: institution
          }).unwrap();
          finalMetadataURI = uploadResult.uri;
          if (!/^ipfs:\/\/.+/.test(finalMetadataURI)) {
            throw new Error('The upload endpoint did not return a valid ipfs:// URI');
          }
          setMetadataURI(finalMetadataURI);
        } catch (error) {
          throw new Error(formatIpfsUploadError(error));
        }
      }

      setStatus({ severity: 'info', message: 'Confirm the issue transaction in MetaMask' });
      const transactionHash = await issueCertificate(
        connection.contract,
        certificateId,
        studentAddress,
        finalMetadataURI
      );
      setStatus({
        severity: 'success',
        message: `Certificate issued. Transaction: ${transactionHash}`
      });
      setCertificateId(generateCertificateId());
    } catch (error) {
      setStatus({ severity: 'error', message: formatContractError(error) });
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyCertificate = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setStatus(null);
    setDetails(null);
    try {
      const contract = await getReadOnlyContract();
      const result = await verifyCertificate(contract, verifyId);
      setDetails(result);
      setStatus({
        severity: result.isValid ? 'success' : 'info',
        message: result.isValid
          ? 'Certificate is valid'
          : 'Certificate was not found or has been revoked'
      });
    } catch (error) {
      setStatus({ severity: 'error', message: formatContractError(error) });
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async () => {
    setBusy(true);
    setStatus(null);
    try {
      const connection = await connectWallet();
      setAccount(connection.account);
      const owner = await isContractOwner(connection.contract, connection.account);
      setIsOwner(owner);
      if (!owner) {
        throw new Error('Only the deployed contract owner can revoke certificates');
      }

      setStatus({ severity: 'info', message: 'Confirm the revoke transaction in MetaMask' });
      const transactionHash = await revokeCertificate(connection.contract, verifyId);
      setStatus({
        severity: 'success',
        message: `Certificate revoked. Transaction: ${transactionHash}`
      });
      setDetails(null);
    } catch (error) {
      setStatus({ severity: 'error', message: formatContractError(error) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageContentHeader
        icon={<Verified sx={{ mr: 1 }} />}
        heading='Certificate Management'
      />
      <Card variant='outlined'>
        <CardContent>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems='center'>
            <Button
              variant='outlined'
              startIcon={<AccountBalanceWallet />}
              onClick={handleConnect}
              disabled={busy}
            >
              Connect MetaMask
            </Button>
            <Typography variant='body2' color='text.secondary'>
              {account
                ? `Connected: ${account}${isOwner ? ' (contract owner)' : ' (not owner)'}`
                : 'Sepolia network required'}
            </Typography>
          </Stack>
          {status && (
            <Alert severity={status.severity} sx={{ mt: 2 }}>
              {status.message}
            </Alert>
          )}
          <Tabs
            value={tab}
            onChange={(_event, value: number) => setTab(value)}
            sx={{ mt: 2 }}
          >
            <Tab label='Issue Certificate' />
            <Tab label='Verify & Revoke' />
          </Tabs>

          <TabPanel value={tab} index={0}>
            <Box component='form' onSubmit={handleIssue}>
              <Stack spacing={2} sx={{ maxWidth: 760 }}>
                <TextField
                  label='Certificate ID'
                  value={certificateId}
                  onChange={(event) => setCertificateId(event.target.value)}
                  required
                  helperText='Unique 32-byte bytes32 ID'
                  slotProps={{
                    input: {
                      endAdornment: (
                        <Button
                          size='small'
                          onClick={() => setCertificateId(generateCertificateId())}
                        >
                          Generate
                        </Button>
                      )
                    }
                  }}
                />
                <TextField
                  label='Student wallet address'
                  value={studentAddress}
                  onChange={(event) => setStudentAddress(event.target.value)}
                  required
                />
                <TextField
                  label='Student name'
                  value={studentName}
                  onChange={(event) => setStudentName(event.target.value)}
                />
                <TextField
                  label='Course or achievement'
                  value={courseOrAchievement}
                  onChange={(event) => setCourseOrAchievement(event.target.value)}
                />
                <TextField
                  label='Issue date'
                  type='date'
                  value={issueDate}
                  onChange={(event) => setIssueDate(event.target.value)}
                  slotProps={{ inputLabel: { shrink: true } }}
                />
                <TextField
                  label='Issuing institution'
                  value={institution}
                  onChange={(event) => setInstitution(event.target.value)}
                />
                <TextField
                  label='Metadata URI'
                  value={metadataURI}
                  onChange={(event) => setMetadataURI(event.target.value)}
                  helperText='Optional when a secure IPFS upload endpoint is configured'
                />
                <Button
                  type='submit'
                  variant='contained'
                  disabled={busy}
                  startIcon={busy ? <CircularProgress size={16} /> : undefined}
                >
                  Issue Certificate
                </Button>
              </Stack>
            </Box>
          </TabPanel>

          <TabPanel value={tab} index={1}>
            <Box component='form' onSubmit={handleVerifyCertificate}>
              <Stack spacing={2} sx={{ maxWidth: 760 }}>
                <TextField
                  label='Certificate ID'
                  value={verifyId}
                  onChange={(event) => setVerifyId(event.target.value)}
                  required
                />
                <Button type='submit' variant='contained' disabled={busy}>
                  Verify Certificate
                </Button>
              </Stack>
            </Box>
            {details && (
              <Card variant='outlined' sx={{ mt: 3, maxWidth: 760 }}>
                <CardContent>
                  <Typography variant='h6'>Verification Result</Typography>
                  <Divider sx={{ my: 1 }} />
                  <Typography>
                    Valid: {details.isValid ? 'Yes' : 'No'}
                  </Typography>
                  <Typography sx={{ wordBreak: 'break-all' }}>
                    Student: {details.student || 'Not found'}
                  </Typography>
                  <Typography sx={{ wordBreak: 'break-all' }}>
                    Issuer: {details.issuer || 'Not found'}
                  </Typography>
                  <Typography>
                    Issue date:{' '}
                    {details.issuedAt > 0n
                      ? new Date(Number(details.issuedAt) * 1000).toLocaleString()
                      : 'Not found'}
                  </Typography>
                  <Typography sx={{ wordBreak: 'break-all' }}>
                    Metadata URI: {details.metadataURI || 'Not found'}
                  </Typography>
                  {details.metadataURI && (
                    <Button
                      size='small'
                      href={
                        details.metadataURI.startsWith('ipfs://')
                          ? `https://ipfs.io/ipfs/${details.metadataURI.slice(7)}`
                          : details.metadataURI
                      }
                      target='_blank'
                      rel='noopener noreferrer'
                    >
                      Open metadata
                    </Button>
                  )}
                  {isOwner && (
                    <Box sx={{ mt: 2 }}>
                      <Alert severity='warning' icon={<WarningAmber />} sx={{ mb: 1 }}>
                        Revocation is permanent and restricted to the contract owner.
                      </Alert>
                      <Button
                        variant='outlined'
                        color='error'
                        onClick={handleRevoke}
                        disabled={busy}
                      >
                        Revoke Certificate
                      </Button>
                    </Box>
                  )}
                </CardContent>
              </Card>
            )}
          </TabPanel>
        </CardContent>
      </Card>
    </>
  );
};
