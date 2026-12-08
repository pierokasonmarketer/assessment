
 // SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";

contract CertificateVerification is Ownable {

    struct Certificate {
        address student;
        address issuer;
        uint64 issuedAt;
        bool revoked;
        string metadataURI;
    }

    mapping(bytes32 => Certificate) private certificates;

    error InvalidCertificateId();
    error InvalidStudentAddress();
    error InvalidMetadataURI();
    error CertificateAlreadyExists();
    error CertificateNotFound();
    error CertificateAlreadyRevoked();

    event CertificateIssued(
        bytes32 indexed certificateId,
        address indexed student,
        address indexed issuer,
        string metadataURI
    );

    event CertificateRevoked(
        bytes32 indexed certificateId,
        address indexed issuer
    );

    constructor() Ownable(msg.sender) {}

    function issueCertificate(
        bytes32 _certificateId,
        address _student,
        string calldata _metadataURI
    ) external onlyOwner {

        if (_certificateId == bytes32(0)) revert InvalidCertificateId();
        if (_student == address(0)) revert InvalidStudentAddress();
        if (bytes(_metadataURI).length == 0) revert InvalidMetadataURI();

        if (certificates[_certificateId].student != address(0)) {
            revert CertificateAlreadyExists();
        }

        certificates[_certificateId] = Certificate({
            student: _student,
            issuer: msg.sender,
            issuedAt: uint64(block.timestamp),
            revoked: false,
            metadataURI: _metadataURI
        });

        emit CertificateIssued(
            _certificateId,
            _student,
            msg.sender,
            _metadataURI
        );
    }

    function verifyCertificate(
        bytes32 _certificateId
    )
        external
        view
        returns (
            bool isValid,
            address student,
            address issuer,
            uint64 issuedAt,
            string memory metadataURI
        )
    {
        Certificate storage certificate = certificates[_certificateId];

        isValid = (
            certificate.student != address(0) &&
            !certificate.revoked
        );

        return (
            isValid,
            certificate.student,
            certificate.issuer,
            certificate.issuedAt,
            certificate.metadataURI
        );
    }

    function revokeCertificate(
        bytes32 _certificateId
    ) external onlyOwner {

        Certificate storage certificate = certificates[_certificateId];

        if (certificate.student == address(0)) {
            revert CertificateNotFound();
        }

        if (certificate.revoked) {
            revert CertificateAlreadyRevoked();
        }

        certificate.revoked = true;

        emit CertificateRevoked(_certificateId, msg.sender);
    }
}

