# Changelog

## 2026-03-31

- Added authenticated process lookup using `GET /api/processes/{process_id}` and document type resolution via `GET /api/document-types`.
- Implemented required-document mapping from process `required_documents` to full doc type objects using `document_type_id` with fallback to legacy `document_type_code`.
- Replaced presigned upload flow with authenticated multipart direct upload to `POST /api/process-upload/direct` using `files` plus `upload_data` JSON.
- Updated folder parsing to support `processId/docType/file` and `processId/docType-filename` patterns, with strict process root validation.
- Added `docTypeId` tracking in file upload items to support backend-required `document_type_id` payloads.
- Set default API base URL to `https://api.develop.iverif.fr/` and kept `VITE_API_BASE_URL`/`VITE_AUTH_URL` override support.
- Confirmed `installer_id` is treated as mandatory in upload flow.
- Added login integration (`POST /api/auth/login`) to obtain `accessToken` using email/password (+ optional `client_code`) before fetching process doc types and uploading dossiers.
- Switched folder-root validation to process code and added file-name doc type matching (`{docTypeName}.pdf`) with extension ignored.
- Added explicit upload feedback for silent no-op cases (no matched files, no pending files, missing installer ID, and upload API failures).
- Updated workflow to sign in first, then pick installer and process from authenticated dropdown catalog before loading doc types.
- Switched catalog sources to explicit endpoints `GET /api/installers` and `GET /api/processes` for dropdown population.
- Filtered process dropdown to active processes only and updated installer dropdown labels to prefer installer company name fields.
