## API Versioning

PMS has never used API versioning before the creation of this document.  The first published API is considered `1.0` with the API prior to publication considered `0.0`.  A client species its version via the `X-Plex-Pms-Api-Version` header on requests.  If no header is provided, the version `0.0` is assumed.

### API Changes
 - 1.0.0 (Supported in PMS >= 1.41.9)
  - Added `/downloadQueue` endpoints.
  - Public release of API.
  - The `includeFields` parameter has been renamed to `includeOptionalFields`.  The `includeFields` parameter now means "include only these fields" where in the past it meant "please add these fields you wouldn't normally include."  This was changed to be consistent with the cloud provider API.


- 1.1.0 (Supported in PMS >= 1.42.0)
  - Added ability to filter '/media/providers/metadata' endpoint by metadata types (PM-3702)
  - Changed `types` in `/playlists/{playlistId}/items` to array of integers.
  - Document the `/photo/:/transcode` endpoints
  - Fixed serialization of MetadataType objects for '/media/providers/metadata' calls.


- 1.1.1 (Supported in PMS >= 1.42.2)
  - Added 'metadataAgentProviderGroupId' query param to create and edit library section (PM-3577)
  - Fixed Add library section method type.


- 1.2.0 (Supported in PMS >= 1.43.0)
  - Added 'squareArt' as additional element type for image assets (PM-2959)
  - Added `/media/providers/metadata` endpoints (PM-1012)
  - Added delete method for /library/metadata/{id}/{element} (PM-4094)
  - Added documentation for Metadata-type Media Providers (PM-3051)


- 1.2.1 (Supported in PMS >= 1.43.1)
  - Added `/tv.plex.providers.epg.{identifier}:{deviceId}` endpoints (PM-4017)
  - Added new state to itemsGeneratorItems endpoint (PM-3475)


- 1.2.2 (Supported in PMS >= 1.43.2)
  - Added `audioLayout` endpoint (PM-5118)
  - Added `videoCodec`, `audioCodec`, and `subtitleCodec` endpoints (PM-5117)


- 1.2.3 (Supported in PMS >= 1.43.4)
  - Added support for audio enhancements including new MediaContainer fields and the analyzeLoudness endpoint
